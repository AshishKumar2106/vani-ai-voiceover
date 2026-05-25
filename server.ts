import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Lazy-loaded GenAI Client
let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is missing. Please configure your Gemini API key in Settings > Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// Convert Raw PCM bytes (from Gemini TTS 24kHz Mono 16-bit) to standard WAV format
function pcmToWav(pcmBuffer: Buffer, sampleRate: number = 24000): Buffer {
  const header = Buffer.alloc(44);
  const dataLength = pcmBuffer.length;
  const fileLength = dataLength + 36;
  
  header.write('RIFF', 0);
  header.writeUInt32LE(fileLength, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // Linear PCM
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // 24000 * 2 (16-bit rate)
  header.writeUInt16LE(2, 32); // Block Align = 2 bytes
  header.writeUInt16LE(16, 34); // 16-bit
  header.write('data', 36);
  header.writeUInt32LE(dataLength, 40);
  
  return Buffer.concat([header, pcmBuffer]);
}

// API routes
// Main speech rendering route
app.post("/api/generate-voiceover", async (req, res) => {
  const { 
    text = "", 
    voice = "Zephyr", 
    tone = "Default", 
    mode = "direct",
    speed = 1.0,
    pitch = "normal",
    dictionary = []
  } = req.body;
  
  let processedText = text;

  try {
    if (!text || typeof text !== "string" || text.trim() === "") {
      return res.status(400).json({ error: "Please enter some text to generate a voiceover." });
    }

    if (text.length > 2000) {
      return res.status(400).json({ error: "Text exceeds the limit of 2000 characters. Please shorten it." });
    }

    const ai = getAi();

    // Translate or optimize text via Gemini if requested
    if (mode !== "direct") {
      let promptText = "";
      if (mode === "translation-hindi") {
        promptText = `Translate the following Hinglish (Hindi in Roman script) or English text into formal and beautiful pure Hindi written in clean Devanagari script. Ensure it is highly readable and sounds extremely natural for voiceovers. Output ONLY the translated text, do not add any quotes, markdown formatting, explanations, or preambles.\n\nInput text:\n"${text}"`;
      } else if (mode === "translation-english") {
        promptText = `Translate the following Hinglish (Hindi in Roman script) or Hindi text into clear, warm, fluent English optimized for voiceovers. Output ONLY the translated text, do not add any quotes, markdown formatting, explanations, or preambles.\n\nInput text:\n"${text}"`;
      } else if (mode === "perfect-hinglish") {
        promptText = `Prepare the following Hinglish text (Hindi written in Roman characters) so that a bilingual AI text-to-speech engine pronounces individual Hindi words beautifully and with natural Indian inflections. You can optimize formatting, slightly adjust phonetic spelling of words (e.g. keeping double 'aa' for long vowels, or adding minor hyphens to space out complex compound sounds), but keep the original meaning and mixed language vocabulary fully intact. Output ONLY the phonetic speech-optimized romanized text, do not add any quotes, markdown formatting, or explanations.\n\nInput text:\n"${text}"`;
      }

      const transformResponse = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
      });

      if (transformResponse.text) {
        processedText = transformResponse.text.trim();
      }
    }

    // Apply custom phonetic dictionary overrides if defined
    if (dictionary && Array.isArray(dictionary)) {
      for (const entry of dictionary) {
        if (entry.originalWord && entry.phoneticSub) {
          try {
            const escaped = entry.originalWord.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
            const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
            processedText = processedText.replace(regex, entry.phoneticSub);
          } catch (regErr) {
            console.warn("Skipping dynamic regex error for dictionary entry:", entry, regErr);
          }
        }
      }
    }

    // Incorporate Voiceover Tone guidelines, Speed and Pitch instructions for custom generation synthesis
    let styleInstructions: string[] = [];
    
    if (tone && tone !== "Default") {
      switch (tone) {
        case "Cheerful":
          styleInstructions.push("speak cheerfully, brightly, with a warm animated smiling tone");
          break;
        case "Professional":
          styleInstructions.push("speak professionally, with highly articulated clear steady delivery");
          break;
        case "Dramatic":
          styleInstructions.push("speak dramatically, with deep emotional weight, gravity, and strategic expressive pauses");
          break;
        case "Soft":
          styleInstructions.push("speak softly, gently, soothingly, and warmly with low effort");
          break;
        case "Excited":
          styleInstructions.push("speak with high excitement, high energetic pitch, and vibrant enthusiasm");
          break;
        case "Relieved":
          styleInstructions.push("speak with a relaxed tone, comfortable warm breathing, and smooth steady relief");
          break;
      }
    } else {
      styleInstructions.push("speak naturally and conversationally");
    }

    // Speed setting guidance
    const parsedSpeed = parseFloat(speed.toString());
    if (parsedSpeed <= 0.85) {
      styleInstructions.push("speak at a slow, very deliberate, and relaxed tempo, spacing out words clearly");
    } else if (parsedSpeed >= 1.35) {
      styleInstructions.push("speak at a fast, rapid, high-tempo pace with minimal silence");
    } else if (parsedSpeed > 1.1) {
      styleInstructions.push("speak at a swift, energetic, and slightly accelerated conversational tempo");
    }

    // Pitch setting guidance
    if (pitch === "low" || pitch === "very-low") {
      styleInstructions.push("speak in a lower register with deep, resonant, chesty tone frequencies");
    } else if (pitch === "high" || pitch === "very-high") {
      styleInstructions.push("speak in a higher register with bright, crisp, head-voice tone frequencies");
    }

    const speechPrompt = `[Voice Style: ${styleInstructions.join(", ")}] ${processedText}`;

    // Perform Text to Speech using the dedicated gemini-3.1-flash-tts-preview model
    const ttsResponse = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text: speechPrompt }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice } // 'Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'
          }
        }
      }
    });

    const base64Audio = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("The AI model did not return audio data. Try tweaking prompt styles or model availability.");
    }

    const pcmBuffer = Buffer.from(base64Audio, 'base64');
    const wavBuffer = pcmToWav(pcmBuffer, 24000);
    const audioDataUrl = `data:audio/wav;base64,${wavBuffer.toString('base64')}`;

    res.json({
      originalText: text,
      processedText: processedText,
      audioUrl: audioDataUrl,
      voice: voice,
      tone: tone,
      mode: mode,
      speed: parsedSpeed,
      pitch: pitch
    });

  } catch (error: any) {
    console.error("TTS Server Error:", error);
    
    // Check if it's a rate limit or quota exceeded error from Gemini
    const errorMessage = error?.message || "";
    const isQuotaError = 
      error?.status === 429 || 
      error?.code === 429 || 
      errorMessage.toLowerCase().includes("quota") || 
      errorMessage.toLowerCase().includes("rate") || 
      errorMessage.toLowerCase().includes("limit") || 
      errorMessage.toLowerCase().includes("exhausted") || 
      errorMessage.toLowerCase().includes("429");

    if (isQuotaError) {
      return res.status(429).json({
        error: "Vani.AI Cloud Quota Limit Reached (Free-tier 10 requests/day). Seamless offline browser synthesis fallback initiated.",
        quotaExceeded: true,
        originalText: text,
        processedText: typeof processedText === "string" ? processedText : text,
        voice: voice,
        tone: tone,
        mode: mode,
        speed: parseFloat(speed.toString()) || 1.0,
        pitch: pitch
      });
    }

    res.status(500).json({ error: errorMessage || "An unexpected error occurred during audio generation." });
  }
});

// Speech-to-text transcription endpoint
app.post("/api/transcribe", async (req, res) => {
  try {
    const { audioData, mimeType = "audio/webm", languageMode = "auto" } = req.body;

    if (!audioData) {
      return res.status(400).json({ error: "Missing recorded speech audio bytes." });
    }

    const ai = getAi();

    let transcriptionPrompt = "Transcribe the spoken audio with high phonetic accuracy. Follow these strict language rules:\n";
    if (languageMode === "hinglish") {
      transcriptionPrompt += "1. The speaker is talking in Hinglish (a mix of Hindi and English, written in the Roman/Latin alphabet).\n";
      transcriptionPrompt += "2. Transcribe exactly what is said using Latin/Roman characters (e.g. write 'aaj hum seekhenge kaise create karte hain' or 'welcome dosto').\n";
    } else if (languageMode === "hindi") {
      transcriptionPrompt += "1. The speaker is talking in Hindi.\n";
      transcriptionPrompt += "2. Transcribe completely in beautiful and clean written Devanagari script (Hindi characters).\n";
    } else if (languageMode === "english") {
      transcriptionPrompt += "1. The speaker is talking in English.\n";
      transcriptionPrompt += "2. Transcribe thoroughly in fluid, accurate English text.\n";
    } else {
      transcriptionPrompt += "1. Detect if the speaker is talking in Hindi, English, or mixed Roman Hinglish.\n";
      transcriptionPrompt += "2. If Hinglish, transcribe in Roman script. If Hindi, transcribe in Devanagari script. If English, transcribe in English.\n";
    }
    transcriptionPrompt += "\nOutput ONLY the plain written transcript text. Do not add any extra preambles, introductory words, labels, quotes, markdown formatting, or commentary. Keep it clean and direct.";

    const transformResponse = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: mimeType,
            data: audioData
          }
        },
        {
          text: transcriptionPrompt
        }
      ]
    });

    const transcript = transformResponse.text ? transformResponse.text.trim() : "";
    res.json({ transcript });

  } catch (error: any) {
    console.error("STT Server Transcription Error:", error);
    res.status(500).json({ error: error.message || "An error occurred during Gemini AI transcription." });
  }
});

// Start dev mode or static production mode
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server started on http://0.0.0.0:${PORT}`);
  });
}

startServer();
