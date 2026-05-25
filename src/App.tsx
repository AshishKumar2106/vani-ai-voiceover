import React, { useState, useEffect, useRef } from "react";
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  HelpCircle, 
  Download, 
  Trash2, 
  Music, 
  Radio, 
  Mic, 
  MicOff,
  StopCircle,
  Globe,
  Sliders,
  ArrowRight, 
  Check, 
  RefreshCw, 
  Speech, 
  BookOpen, 
  AlertTriangle,
  Flame,
  Briefcase,
  Sun,
  Heart,
  Smile,
  Megaphone,
  Plus
} from "lucide-react";
import AudioVisualizer from "./components/AudioVisualizer";
import VoiceoverHistory from "./components/VoiceoverHistory";
import DictionaryPanel, { DictionaryItem } from "./components/DictionaryPanel";
import { VOICE_OPTIONS, TONE_OPTIONS, MODE_OPTIONS, PRESET_TEMPLATES } from "./data";
import { VoiceoverItem, VoiceName, ToneType, TranslationMode } from "./types";
import { 
  auth, 
  loginWithGoogle, 
  logoutUser, 
  createDictionaryEntry, 
  updateDictionaryEntry, 
  deleteDictionaryEntry, 
  subscribeToDictionary, 
  subscribeToVoiceoverHistory, 
  saveVoiceoverHistoryDoc, 
  validateConnection,
  syncUserProfile,
  deleteVoiceoverHistoryDoc
} from "./lib/firebase";
import { onAuthStateChanged } from "firebase/auth";

export default function App() {
  const [text, setText] = useState<string>("");
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>("Zephyr");
  const [selectedTone, setSelectedTone] = useState<ToneType>("Default");
  const [selectedMode, setSelectedMode] = useState<TranslationMode>("direct");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Voiceover Customization parameters
  const [generationPitch, setGenerationPitch] = useState<string>("normal");
  const [generationSpeed, setGenerationSpeed] = useState<number>(1.0);

  // Speech-to-Text State
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [sttLanguage, setSttLanguage] = useState<string>("auto");
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [isProcessingStt, setIsProcessingStt] = useState<boolean>(false);
  const [sttRealtimeText, setSttRealtimeText] = useState<string>("");
  const [sttSuccessMessage, setSttSuccessMessage] = useState<string | null>(null);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);

  // Audio Playback states
  const [activeItem, setActiveItem] = useState<VoiceoverItem | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [volume, setVolume] = useState<number>(0.8);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // History State
  const [historyItems, setHistoryItems] = useState<VoiceoverItem[]>([]);

  // DOM Refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<any>(null);
  const fallbackTimerRef = useRef<any>(null);
  const fallbackUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Firebase Auth State Tracking
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [dictionaryEntries, setDictionaryEntries] = useState<DictionaryItem[]>([]);
  const [localDictionary, setLocalDictionary] = useState<DictionaryItem[]>([]);

  // Load history on mount
  useEffect(() => {
    const saved = localStorage.getItem("hinglish_voiceover_history");
    if (saved) {
      try {
        setHistoryItems(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse local history:", e);
      }
    }

    const savedDict = localStorage.getItem("hinglish_vocal_dictionary_v1");
    if (savedDict) {
      try {
        setLocalDictionary(JSON.parse(savedDict));
      } catch (e) {
        console.error("Local dict parsing failure:", e);
      }
    }
  }, []);

  // Firebase auth sync triggers
  useEffect(() => {
    const initFirebaseConnection = async () => {
      try {
        await validateConnection();
      } catch (e) {}
    };
    initFirebaseConnection();

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setIsAuthLoading(true);

setTimeout(() => {
  setIsAuthLoading(false);
}, 2000);
      if (user) {
        setCurrentUser(user);
        syncUserProfile(user).catch((e) => console.warn("Sync Profile issue:", e));

        // Listen to cloud dictionary overrides
        const unsubDict = subscribeToDictionary(
          user.uid,
          (cloudEntries) => {
            setDictionaryEntries(cloudEntries);
          },
          (err) => {
            console.error("Dictionary subscription error:", err);
          }
        );

        // Listen to cloud voiceover items
        const unsubHistory = subscribeToVoiceoverHistory(
          user.uid,
          (cloudHistory) => {
            setHistoryItems(cloudHistory);
          },
          (err) => {
            console.error("History subscription error:", err);
          }
        );

        return () => {
          unsubDict();
          unsubHistory();
        };
      } else {
        setCurrentUser(null);
        setDictionaryEntries([]);
        
        // Pivot key-value structures back to local disk persistence for guest experience
        const savedHistory = localStorage.getItem("hinglish_voiceover_history");
        if (savedHistory) {
          try {
            setHistoryItems(JSON.parse(savedHistory));
          } catch (e) {}
        } else {
          setHistoryItems([]);
        }
      }
      setIsAuthLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // Sync dictionary action callbacks (cloud persistent vs local private browser storage)
  const handleAddDictionaryEntry = async (word: string, sub: string, desc: string) => {
    if (currentUser) {
      await createDictionaryEntry(currentUser.uid, word, sub, desc);
    } else {
      const newEntry: DictionaryItem = {
        id: `dict-${Date.now()}`,
        originalWord: word,
        phoneticSub: sub,
        description: desc
      };
      const updated = [...localDictionary, newEntry];
      setLocalDictionary(updated);
      localStorage.setItem("hinglish_vocal_dictionary_v1", JSON.stringify(updated));
    }
  };

  const handleDeleteDictionaryEntry = async (id: string) => {
    if (currentUser) {
      await deleteDictionaryEntry(currentUser.uid, id);
    } else {
      const updated = localDictionary.filter((item) => item.id !== id);
      setLocalDictionary(updated);
      localStorage.setItem("hinglish_vocal_dictionary_v1", JSON.stringify(updated));
    }
  };

  const handleUpdateDictionaryEntry = async (id: string, sub: string, desc: string) => {
    if (currentUser) {
      await updateDictionaryEntry(currentUser.uid, id, sub, desc);
    } else {
      const updated = localDictionary.map((item) => {
        if (item.id === id) {
          return { ...item, phoneticSub: sub, description: desc };
        }
        return item;
      });
      setLocalDictionary(updated);
      localStorage.setItem("hinglish_vocal_dictionary_v1", JSON.stringify(updated));
    }
  };

  // Sync volume state to audio element
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  // Sync playback rate to audio element
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Clean timers/speech resources on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, []);

  // Listen to audio element events
  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleScrubberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const togglePlayPause = () => {
    if (!activeItem) return;

    if (activeItem.isFallback) {
      if (isPlaying) {
        window.speechSynthesis.cancel();
        setIsPlaying(false);
        if (fallbackTimerRef.current) {
          clearInterval(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }
      } else {
        playFallbackSpeech(activeItem);
      }
      return;
    }

    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          console.error("Playback failed:", err);
          setError("Your browser blocked audio autoplay. Please click Play again.");
        });
    }
  };

  // Dedicated Play toggle for specific track (e.g. from history list)
  const handlePlayToggleFromHistory = (id: string, audioUrl: string) => {
    setError(null);
    if (activeItem && activeItem.id === id) {
      togglePlayPause();
    } else {
      // Find the item matching this ID
      const matching = historyItems.find(item => item.id === id);
      if (matching) {
        // Stop any active fallback synthesizers first
        window.speechSynthesis.cancel();
        if (fallbackTimerRef.current) {
          clearInterval(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }

        setActiveItem(matching);
        setIsPlaying(false);
        setCurrentTime(0);
        
        // Match player speed rate with pre-synthesized rate automatically
        if (matching.speed) {
          setPlaybackRate(matching.speed);
        } else {
          setPlaybackRate(1.0);
        }

        if (matching.isFallback) {
          const textToSpeak = matching.processedText || matching.originalText;
          const estDuration = Math.max(1.5, (textToSpeak.split(/\s+/).length / 2.3) / (matching.speed || 1.0));
          setDuration(estDuration);

          setTimeout(() => {
            playFallbackSpeech(matching);
          }, 80);
        } else {
          // Wait for audio element src update
          setTimeout(() => {
            if (audioRef.current) {
              audioRef.current.load();
              audioRef.current.play()
                .then(() => setIsPlaying(true))
                .catch((err) => {
                  console.error("Audio Load and Play err:", err);
                  setError("Unable to play voiceover file. Try reloading the application.");
                });
            }
          }, 50);
        }
      }
    }
  };

  // Deletion helper
  const handleDeleteHistory = async (id: string) => {
    if (currentUser) {
      try {
        await deleteVoiceoverHistoryDoc(currentUser.uid, id);
      } catch (e) {
        console.error("Cloud deletion error:", e);
      }
    } else {
      const updated = historyItems.filter(item => item.id !== id);
      setHistoryItems(updated);
      localStorage.setItem("hinglish_voiceover_history", JSON.stringify(updated));
    }

    if (activeItem && activeItem.id === id) {
      setIsPlaying(false);
      setActiveItem(null);
      setCurrentTime(0);
    }
  };

  const handleLoadTextFromHistory = (
    origText: string, 
    voiceValue: string, 
    toneValue: string, 
    modeValue: any,
    speedValue?: number,
    pitchValue?: string
  ) => {
    setText(origText);
    setSelectedVoice(voiceValue as VoiceName);
    setSelectedTone(toneValue as ToneType);
    setSelectedMode(modeValue as TranslationMode);
    if (speedValue) setGenerationSpeed(speedValue);
    if (pitchValue) setGenerationPitch(pitchValue);
    setError(null);
    setSttSuccessMessage(null);

    // Scroll back to the editor container
    const editor = document.getElementById("studio-editor-panel");
    if (editor) {
      editor.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Sound Duration formattings
  const formatSeconds = (sec: number) => {
    if (isNaN(sec)) return "0:00";
    const minutes = Math.floor(sec / 60);
    const seconds = Math.floor(sec % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  // Tone Icons Mapper 
  const renderToneIcon = (tone: string) => {
    const styles = "w-4 h-4 text-slate-400";
    switch (tone) {
      case "Cheerful": return <Sun className={`${styles} text-amber-400`} />;
      case "Professional": return <Briefcase className={`${styles} text-blue-400`} />;
      case "Dramatic": return <Flame className={`${styles} text-red-400`} />;
      case "Soft": return <Heart className={`${styles} text-rose-400`} />;
      case "Excited": return <Sparkles className={`${styles} text-indigo-400`} />;
      case "Relieved": return <Smile className={`${styles} text-emerald-400`} />;
      default: return <Megaphone className={styles} />;
    }
  };

  // Speech-To-Text Audio Recorder Methods
  const handleStartStt = async () => {
    setError(null);
    setSttSuccessMessage(null);
    setSttRealtimeText("");
    setRecordingSeconds(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      let options = {};
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        options = { mimeType: 'audio/webm;codecs=opus' };
      } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
        options = { mimeType: 'audio/ogg;codecs=opus' };
      }
      
      const recorder = new MediaRecorder(stream, options);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        const audioBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        await transcribeBlob(audioBlob);
      };

      setMediaRecorder(recorder);
      recorder.start(250);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);

      const SpeechGen = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechGen) {
        const recognition = new SpeechGen();
        recognition.continuous = true;
        recognition.interimResults = true;
        
        if (sttLanguage === "hindi") {
          recognition.lang = "hi-IN";
        } else if (sttLanguage === "english") {
          recognition.lang = "en-IN"; // Prefer Indian accented English for robust Hinglish crossover
        } else {
          recognition.lang = "en-IN";
        }

        recognition.onresult = (event: any) => {
          let liveSpeech = "";
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            liveSpeech += event.results[i][0].transcript;
          }
          if (liveSpeech) {
            setSttRealtimeText(liveSpeech);
          }
        };

        recognition.onerror = (evt: any) => {
          console.warn("SpeechRec error (non-blocking):", evt);
        };

        recognitionRef.current = recognition;
        recognition.start();
      }

    } catch (err: any) {
      console.error("Microphone check failure:", err);
      setError("Cannot access your microphone. Please authorize mic permissions in browser settings first.");
    }
  };

  const handleStopStt = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    setIsRecording(false);
  };

  const transcribeBlob = async (blob: Blob) => {
    setIsProcessingStt(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64Url = reader.result as string;
        const base64Bytes = baseUrlToBase64Raw(base64Url);

        const response = await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioData: base64Bytes,
            mimeType: blob.type,
            languageMode: sttLanguage
          })
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Gemini transcript server rejected request.");
        }

        const resultText = data.transcript?.trim();
        if (resultText) {
          setText(prev => prev.trim() ? prev.trim() + " " + resultText : resultText);
          setSttSuccessMessage("Perfect! Speech successfully transcribed into text.");
        } else if (sttRealtimeText) {
          setText(prev => prev.trim() ? prev.trim() + " " + sttRealtimeText : sttRealtimeText);
          setSttSuccessMessage("Speech captured from local browser typing!");
        } else {
          setError("Transcription returned empty. Please speak closer to your microphone.");
        }
      };
    } catch (err: any) {
      console.error("Transcribing fail:", err);
      setError("Transcription failed. Try talking clearly or selecting a distinct language option.");
    } finally {
      setIsProcessingStt(false);
    }
  };

  const baseUrlToBase64Raw = (dataUrl: string): string => {
    return dataUrl.split(",")[1];
  };

  // Browser offline speech synthesis fallback speaker
  const playFallbackSpeech = (item: VoiceoverItem) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setError("Speech synthesis is not supported on this browser.");
      return;
    }

    // Cancel any active speech
    window.speechSynthesis.cancel();
    if (fallbackTimerRef.current) {
      clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }

    const textToSpeak = item.processedText || item.originalText;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);

    // Map selected model voice profile to browser voices
    const voices = window.speechSynthesis.getVoices();
    let selectedVoiceObj = null;

    // Check voice map guidelines
    if (item.voice === "Puck" || item.voice === "Fenrir") {
      selectedVoiceObj = voices.find(v => 
        (v.lang.includes("en-IN") || v.lang.includes("hi-IN")) && 
        v.name.toLowerCase().includes("male")
      ) || voices.find(v => v.lang.includes("en-IN")) 
        || voices.find(v => v.lang.includes("hi-IN"))
        || voices.find(v => v.name.toLowerCase().includes("male"));
    } else {
      selectedVoiceObj = voices.find(v => 
        (v.lang.includes("en-IN") || v.lang.includes("hi-IN")) && 
        (v.name.toLowerCase().includes("female") || v.name.toLowerCase().includes("heera") || v.name.toLowerCase().includes("veena"))
      ) || voices.find(v => v.lang.includes("hi-IN"))
        || voices.find(v => v.lang.includes("en-IN"))
        || voices.find(v => v.name.toLowerCase().includes("female"));
    }

    if (!selectedVoiceObj) {
      selectedVoiceObj = voices.find(v => v.lang.includes("hi")) ||
                         voices.find(v => v.lang.includes("en")) ||
                         voices[0];
    }

    if (selectedVoiceObj) {
      utterance.voice = selectedVoiceObj;
    }

    const itemSpeed = item.speed || 1.0;
    utterance.rate = Math.max(0.5, Math.min(2.0, itemSpeed));
    
    // Set pitch approximation
    utterance.pitch = item.pitch === "low" || item.pitch === "very-low" ? 0.85 : 
                      item.pitch === "high" || item.pitch === "very-high" ? 1.15 : 1.0;

    const estDuration = Math.max(1.5, (textToSpeak.split(/\s+/).length / 2.3) / itemSpeed);
    setDuration(estDuration);

    utterance.onstart = () => {
      setIsPlaying(true);
      
      // Start fallback timer
      let elapsed = 0;
      setCurrentTime(0);
      
      fallbackTimerRef.current = setInterval(() => {
        elapsed += 0.1;
        if (elapsed >= estDuration) {
          clearInterval(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
          setIsPlaying(false);
          setCurrentTime(0);
          window.speechSynthesis.cancel();
        } else {
          setCurrentTime(elapsed);
        }
      }, 100);
    };

    utterance.onend = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      if (fallbackTimerRef.current) {
        clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };

    utterance.onerror = (e) => {
      console.warn("SpeechSynthesis utterance error:", e);
      setIsPlaying(false);
      setCurrentTime(0);
      if (fallbackTimerRef.current) {
        clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };

    fallbackUtteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  // Synthesize Speech Submission Handler
  const handleGenerateVoiceover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setError("Please insert some text, dictate speech, or tap a preset below first.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    setSttSuccessMessage(null);

    try {
      const activeDict = currentUser ? dictionaryEntries : localDictionary;

      const response = await fetch("/api/generate-voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voice: selectedVoice,
          tone: selectedTone,
          mode: selectedMode,
          speed: generationSpeed,
          pitch: generationPitch,
          dictionary: activeDict
        })
      });

      const data = await response.json();

      // Check for quota exceeded or rate limit errors
      if (response.status === 429 || data.quotaExceeded) {
        const processedText = data.processedText || text;
        const newItem: VoiceoverItem = {
          id: `vo-${Date.now()}`,
          originalText: text,
          processedText: processedText,
          audioUrl: "", // Empty URL denotes client-side speech fallback
          voice: selectedVoice,
          tone: selectedTone,
          mode: selectedMode,
          speed: generationSpeed,
          pitch: generationPitch,
          timestamp: new Date().toISOString(),
          isFallback: true
        };

        setSttSuccessMessage("📢 Cloud quota limit engaged. Successfully switched into local high-fidelity offline synthesis fallback!");

        if (currentUser) {
          try {
            await saveVoiceoverHistoryDoc(currentUser.uid, {
              originalText: newItem.originalText,
              processedText: newItem.processedText,
              audioUrl: newItem.audioUrl,
              voice: newItem.voice,
              tone: newItem.tone,
              mode: newItem.mode,
              speed: newItem.speed,
              pitch: newItem.pitch || "normal",
              isFallback: true
            });
          } catch (dbErr) {
            console.error("Could not save fallback history to firestore:", dbErr);
          }
        } else {
          const updatedHistory = [newItem, ...historyItems];
          setHistoryItems(updatedHistory);
          localStorage.setItem("hinglish_voiceover_history", JSON.stringify(updatedHistory));
        }

        setActiveItem(newItem);
        setIsPlaying(false);
        setCurrentTime(0);
        setPlaybackRate(generationSpeed);

        setTimeout(() => {
          playFallbackSpeech(newItem);
        }, 100);

        return; // Success path completed via fallback
      }

      if (!response.ok) {
        throw new Error(data.error || "Server was unable to complete the text-to-speech request.");
      }

      const newItem: VoiceoverItem = {
        id: `vo-${Date.now()}`,
        originalText: data.originalText,
        processedText: data.processedText,
        audioUrl: data.audioUrl,
        voice: data.voice,
        tone: data.tone,
        mode: data.mode,
        speed: data.speed || generationSpeed,
        pitch: data.pitch || generationPitch,
        timestamp: new Date().toISOString()
      };

      if (currentUser) {
        try {
          await saveVoiceoverHistoryDoc(currentUser.uid, {
            originalText: newItem.originalText,
            processedText: newItem.processedText,
            audioUrl: newItem.audioUrl,
            voice: newItem.voice,
            tone: newItem.tone,
            mode: newItem.mode,
            speed: newItem.speed,
            pitch: newItem.pitch || "normal"
          });
        } catch (dbErr) {
          console.error("Could not save history to firestore (non-blocking):", dbErr);
        }
      } else {
        // Add to local state and localStorage safely
        const updatedHistory = [newItem, ...historyItems];
        setHistoryItems(updatedHistory);
        localStorage.setItem("hinglish_voiceover_history", JSON.stringify(updatedHistory));
      }

      // Load it to our master player automatically!
      setActiveItem(newItem);
      setIsPlaying(false);
      setCurrentTime(0);
      setPlaybackRate(newItem.speed || 1.0);

      // Play immediately after state initialization complete
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.load();
          audioRef.current.play()
            .then(() => setIsPlaying(true))
            .catch(() => {
              // Benign user action required by browser exception catch
            });
        }
      }, 80);

    } catch (err: any) {
      console.error("Synthesize service error:", err);
      setError(err?.message || "Synthesize session failed. Check that the server is online and matching your API keys.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-100 flex flex-col font-sans selection:bg-indigo-500/30 selection:text-indigo-200 relative overflow-hidden">
      
      {/* Hidden native audio tag */}
      {activeItem && (
        <audio
          ref={audioRef}
          src={activeItem.audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleAudioEnded}
        />
      )}

      {/* Decorative ambient glowing grids behind dashboard (Frosted Glass Mesh Gradients) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-600/30 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-rose-600/20 rounded-full blur-[100px]"></div>
        <div className="absolute top-[20%] right-[10%] w-[30%] h-[30%] bg-blue-500/20 rounded-full blur-[80px]"></div>
      </div>

      {/* Top Navigation Bar in Frosted Glass theme */}
      <header className="relative z-10 flex items-center justify-between px-6 sm:px-8 h-20 border-b border-white/10 bg-white/5 backdrop-blur-md sticky top-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-rose-500 rounded-xl flex items-center justify-center shadow-lg transition-transform hover:scale-105 duration-200">
            <Speech className="w-5 h-5 text-white" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60">Vani.AI</span>
            <span className="hidden sm:inline-block text-[10px] uppercase font-mono tracking-wider bg-white/10 border border-white/10 px-1.5 py-0.5 rounded text-indigo-300">Studio</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden lg:flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] uppercase tracking-wider font-mono text-slate-300">Active</span>
          </div>
          
          {isAuthLoading ? (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
              <span>Checking account...</span>
            </div>
          ) : currentUser ? (
            <div className="flex items-center gap-3 bg-white/5 p-1 rounded-full border border-white/10 pl-3">
              <div className="text-right hidden sm:block">
                <span className="text-xs font-semibold text-slate-200 block max-w-[120px] truncate">{currentUser.displayName || "Google User"}</span>
                <span className="text-[9px] text-indigo-300 block font-mono">Cloud Synced</span>
              </div>
              {currentUser.photoURL ? (
                <img referrerPolicy="no-referrer" src={currentUser.photoURL} alt="Avatar" className="w-8 h-8 rounded-full border border-indigo-500/30" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold font-mono flex items-center justify-center">
                  {(currentUser.displayName || currentUser.email || "?")[0].toUpperCase()}
                </div>
              )}
              <button
                onClick={logoutUser}
                className="text-[11px] font-bold text-slate-300 hover:text-white bg-white/5 hover:bg-slate-800 p-1.5 px-3 rounded-full border border-white/5 hover:border-white/20 transition-all cursor-pointer mr-0.5"
              >
                Log Out
              </button>
            </div>
          ) : (
            <button
              onClick={loginWithGoogle}
              className="px-4 py-2 text-xs font-bold text-white bg-indigo-500 hover:bg-indigo-600 rounded-lg flex items-center gap-2 border border-indigo-400/30 hover:border-indigo-400/50 transition-all duration-200 shadow-md shadow-indigo-500/15 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 01-3-3h5" />
              </svg>
              <span>Login with Gmail</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Layout Container */}
      <main className="flex-1 relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 md:py-8 space-y-8">
        
        {/* Main creation workflow grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          
          {/* Left Side: Creation Box & Tuning, spans 7 columns */}
          <div id="studio-editor-panel" className="lg:col-span-7 space-y-6">
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5 md:p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold text-slate-300 uppercase tracking-widest font-mono flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-400" />
                Script Editor
              </span>
              <span className="text-xs text-slate-400 font-mono">{text.length}/2000 chars</span>
            </div>

            {/* Instant Web-Microphone Speech-to-Text (STT) Recorder Panel */}
            <div className="mb-6 p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 font-mono flex items-center gap-1.5">
                  <Mic className="w-4 h-4 text-rose-400" />
                  Voice Dictation (STT Hindi / English)
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Microphone transcription</span>
              </div>
              
              <div className="flex flex-wrap items-center gap-3">
                {/* Language Select */}
                <div className="flex items-center gap-1.5 bg-slate-900 border border-white/10 p-1 px-2.5 rounded-lg">
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[10px] font-mono text-slate-400 mr-1">Input speech:</span>
                  <select
                    value={sttLanguage}
                    onChange={(e) => setSttLanguage(e.target.value)}
                    className="text-[10px] font-semibold bg-transparent text-slate-200 outline-none cursor-pointer"
                  >
                    <option value="auto">Auto-Detect (Hinglish/Hindi/English)</option>
                    <option value="hinglish">Mixed Roman Hinglish</option>
                    <option value="hindi">Pure Hindi (Devanagari)</option>
                    <option value="english">Pure English</option>
                  </select>
                </div>

                {/* Main Mic Button */}
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={handleStartStt}
                    disabled={isProcessingStt}
                    className={`text-[11px] font-bold py-1.5 px-3 rounded-lg border flex items-center gap-1.5 transition-all duration-200 cursor-pointer ${
                      isProcessingStt 
                        ? "bg-amber-500/10 border-amber-500/20 text-amber-300"
                        : "bg-white/5 hover:bg-rose-500/10 border-white/10 hover:border-rose-500/20 text-slate-300 hover:text-rose-300"
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5 animate-pulse text-rose-400" />
                    <span>{isProcessingStt ? "Refinement with Gemini..." : "Start Recording"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopStt}
                    className="text-[11px] font-bold py-1.5 px-3 rounded-lg bg-rose-650 hover:bg-rose-700 border border-rose-500/20 text-white flex items-center gap-1.5 transition-all animate-pulse duration-200 cursor-pointer"
                  >
                    <StopCircle className="w-3.5 h-3.5" />
                    <span>Stop Recording ({formatSeconds(recordingSeconds)})</span>
                  </button>
                )}
              </div>

              {/* Status information or live realtime transcript text */}
              {isRecording && (
                <div className="p-2.5 rounded-lg bg-rose-950/20 border border-rose-900/30 text-rose-300 text-xs space-y-1 animate-pulse">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span className="font-mono text-[10px] uppercase font-bold tracking-tight">Listening live... speak now</span>
                  </div>
                  {sttRealtimeText && (
                    <p className="italic text-slate-300 pl-4 border-l border-rose-500/30 font-sans">
                      "{sttRealtimeText}"
                    </p>
                  )}
                </div>
              )}

              {isProcessingStt && (
                <div className="p-2.5 rounded-lg bg-indigo-950/20 border border-indigo-900/30 text-indigo-300 text-xs flex items-center gap-2 font-mono">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                  <span>Gemini AI is transcribing and preparing your script text...</span>
                </div>
              )}

              {sttSuccessMessage && (
                <div className="p-2 bg-emerald-950/20 border border-emerald-900/30 text-emerald-300 rounded-lg text-xs flex items-center gap-1.5 font-sans">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{sttSuccessMessage}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleGenerateVoiceover} className="space-y-6">
              {/* Core Text Input */}
              <div className="relative group">
                <textarea
                  id="script-text-input"
                  rows={6}
                  placeholder="Type or paste your English, Hindi, or mixed Roman 'Hinglish' text here... (Example: Welcome! Aaj hum aapka swagat karte hain.)"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full text-sm sm:text-base text-slate-200 placeholder-slate-500 bg-white/5 outline-none p-4 rounded-xl border border-white/10 focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400/30 transition-all duration-200 resize-none font-sans leading-relaxed text-slate-200"
                />
              </div>

              {/* Translation Process Mode Selector (Row/Grid of options) */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono">
                  1. Script Preparation & AI Translator
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {MODE_OPTIONS.map((mode) => (
                    <button
                      key={mode.value}
                      type="button"
                      id={`mode-card-${mode.value}`}
                      onClick={() => setSelectedMode(mode.value)}
                      className={`p-3 text-left rounded-xl border transition-all duration-200 cursor-pointer ${
                        selectedMode === mode.value
                          ? "bg-indigo-500/20 border-indigo-500/40 shadow-[0_0_12px_rgba(99,102,241,0.2)] text-white"
                          : "bg-white/5 border-white/10 hover:bg-white/10 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">{mode.label}</span>
                        <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                          selectedMode === mode.value
                            ? "bg-indigo-500/20 text-indigo-300"
                            : "bg-white/10 text-slate-500"
                        }`}>
                          {mode.badge}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 leading-snug">{mode.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice Choice Cards Selection (Satisfies request for different genders, ages, speaking styles) */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-indigo-400" />
                  2. Choose Speaker Voice Model (Multiple Styles & Genders)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {VOICE_OPTIONS.map((vo) => {
                    const isSelected = selectedVoice === vo.value;
                    return (
                      <button
                        key={vo.value}
                        type="button"
                        onClick={() => setSelectedVoice(vo.value as VoiceName)}
                        className={`text-left p-3.5 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? "bg-indigo-500/15 border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.25)] text-white"
                            : "bg-white/5 border-white/10 hover:bg-white/10 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-sm text-slate-200">{vo.label}</span>
                            <div className="flex items-center gap-1">
                              <span className={`text-[8.5px] uppercase tracking-tight font-mono px-1.5 py-0.5 rounded ${
                                vo.gender === "Male" ? "bg-indigo-500/35 text-indigo-200" : "bg-rose-500/35 text-rose-200"
                              }`}>
                                {vo.gender}
                              </span>
                              <span className="text-[8.5px] font-mono uppercase bg-white/10 text-slate-300 px-1 py-0.5 rounded">
                                {vo.age}
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-indigo-400 block mb-1.5">
                            {vo.style}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-400 leading-relaxed mt-1 border-t border-white/5 pt-1.5">
                          {vo.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mood and Custom Speaking Customization Tuning Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
                {/* Tone / Expressiveness Style Select */}
                <div className="space-y-2.5">
                  <label htmlFor="tone-select" className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-indigo-400" />
                    3. Speaking Mood & Emotion
                  </label>
                  <select
                    id="tone-select"
                    value={selectedTone}
                    onChange={(e) => setSelectedTone(e.target.value as ToneType)}
                    className="w-full text-xs font-semibold bg-slate-900 border border-white/10 focus:border-indigo-400 p-3 rounded-xl text-slate-200 outline-none hover:bg-slate-900/80 transition"
                  >
                    {TONE_OPTIONS.map((to) => (
                      <option key={to.value} value={to.value}>
                        {to.label} - {to.description}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Generation Pitch Setting */}
                <div className="space-y-2.5">
                  <label htmlFor="pitch-select" className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                    4. Generation Pitch register
                  </label>
                  <select
                    id="pitch-select"
                    value={generationPitch}
                    onChange={(e) => setGenerationPitch(e.target.value)}
                    className="w-full text-xs font-semibold bg-slate-900 border border-white/10 focus:border-indigo-400 p-3 rounded-xl text-slate-200 outline-none hover:bg-slate-900/80 transition"
                  >
                    <option value="very-low">Deep Bass (Very Low)</option>
                    <option value="low">Low Register Pitch</option>
                    <option value="normal">Normal Conversational Pitch</option>
                    <option value="high">High Register Vocal Pitch</option>
                    <option value="very-high">Bright Soprano (Very High)</option>
                  </select>
                </div>
              </div>

              {/* Generation Speaking Rhythm Slider (Tuning Speed) */}
              <div className="bg-white/5 p-4 rounded-xl border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                    5. Generation Tempo Speaking Speed
                  </span>
                  <span className="text-xs font-semibold text-indigo-300 font-mono">
                    {generationSpeed}x Speed
                  </span>
                </div>
                <input
                  type="range"
                  min={0.70}
                  max={2.00}
                  step={0.05}
                  value={generationSpeed}
                  onChange={(e) => setGenerationSpeed(parseFloat(e.target.value))}
                  className="w-full h-1.5 rounded-lg bg-white/10 accent-indigo-400 appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[9px] font-mono text-slate-500">
                  <span>Slower (0.7x)</span>
                  <span>Normal (1.0x)</span>
                  <span>Faster (2.0x)</span>
                </div>
              </div>

              {/* Dynamic Error Banner */}
              {error && (
                <div className="p-3.5 bg-rose-950/30 border border-rose-900/40 text-rose-300 rounded-xl text-xs flex gap-2.5 items-start backdrop-blur-md">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block mb-0.5">Synthesis Alert</span>
                    <span className="leading-relaxed">{error}</span>
                  </div>
                </div>
              )}

              {/* Action Submit Button */}
              <button
                type="submit"
                id="btn-generate-voiceover"
                disabled={isGenerating}
                className={`w-full py-3.5 px-4 rounded-xl font-bold tracking-tight transition-all duration-300 cursor-pointer relative overflow-hidden flex items-center justify-center gap-2 border border-white/15 ${
                  isGenerating 
                    ? "bg-indigo-950 border-indigo-800 text-indigo-400 cursor-not-allowed" 
                    : "bg-gradient-to-r from-indigo-600 to-rose-600 hover:opacity-95 text-white shadow-[0_0_20px_rgba(99,102,241,0.4)] active:scale-[0.99]"
                }`}
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Preparing & Generating Audio Speech...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 fill-white animate-pulse" />
                    <span>Generate AI Voiceover</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Quick Preset Templates section */}
          <div className="space-y-2.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono pl-1">Quick Template Presets</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRESET_TEMPLATES.map((tmpl, idx) => (
                <button
                  id={`btn-preset-tmpl-${idx}`}
                  key={idx}
                  onClick={() => {
                    setText(tmpl.text);
                    setError(null);
                  }}
                  className="p-3 text-left rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1.5">
                    <span className="group-hover:text-indigo-400 transition">{tmpl.category}</span>
                    <span className="text-[9px] bg-white/10 px-1.5 py-0.5 rounded border border-white/10">Try Script</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-200 block mb-0.5 line-clamp-1">{tmpl.label}</span>
                  <p className="text-[11px] text-slate-400 line-clamp-1 italic">"{tmpl.text}"</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Player Section & Saved Audiences, spans 5 columns */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Active Audio Workstation Visual Board of Frosted Glass design */}
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-5 md:p-6 shadow-2xl space-y-5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400 font-mono">
                Audio Output Deck
              </span>
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping ml-auto" />
            </div>

            {/* Siri-style / Voice assistant glow visualizer */}
            <AudioVisualizer isPlaying={isPlaying} />

            {/* Custom Interactive Player Controller Card */}
            {activeItem ? (
              <div className="space-y-4">
                <div className="p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 transition-colors duration-205">
                  <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <span className="text-[9px] font-mono uppercase bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded border border-indigo-400/20">
                        {activeItem.voice} Voice ({activeItem.tone} Style)
                      </span>
                      <h4 className="font-semibold text-xs text-slate-200 mt-2 truncate max-w-[200px]">
                        {activeItem.originalText}
                      </h4>
                      {activeItem.processedText !== activeItem.originalText && (
                        <p className="text-[10px] text-teal-300 mt-1 bg-white/5 px-2 py-0.5 rounded border border-white/5 line-clamp-1 font-mono italic">
                          Pronunciation Mode Match Active
                        </p>
                      )}
                    </div>

                    <a
                      href={activeItem.audioUrl}
                      download={`hinglish-voiceover-${activeItem.id}.wav`}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer border border-white/10"
                      title="Download audio source WAV"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>

                  {/* Scrubber slider track */}
                  <div className="mt-4 space-y-1">
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      value={currentTime}
                      onChange={handleScrubberChange}
                      className="w-full accent-indigo-400 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-slate-400 px-0.5">
                      <span>{formatSeconds(currentTime)}</span>
                      <span>{formatSeconds(duration || 0)}</span>
                    </div>
                  </div>
                </div>

                {/* Micro Actions Controls Row */}
                <div className="flex items-center justify-between bg-white/5 p-2 rounded-xl border border-white/10">
                  
                  {/* Play & Pause button */}
                  <button
                    id="btn-play-workdeck"
                    onClick={togglePlayPause}
                    className="w-12 h-12 bg-white text-slate-900 rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-[0_0_15px_rgba(255,255,255,0.3)] cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-5 h-5 fill-current translate-x-0 text-slate-950" />
                    ) : (
                      <Play className="w-5 h-5 fill-current translate-x-0.5 text-slate-950" />
                    )}
                  </button>

                  {/* Playback speed controller */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-mono text-slate-400 uppercase">Speed:</span>
                    <select
                      id="speed-select-deck"
                      value={playbackRate}
                      onChange={(e) => setPlaybackRate(parseFloat(e.target.value))}
                      className="text-[10px] bg-slate-900 border border-white/10 text-slate-300 p-1 px-1.5 rounded outline-none"
                    >
                      <option value="0.75">0.75x</option>
                      <option value="1.0">1.0x</option>
                      <option value="1.25">1.25x</option>
                      <option value="1.5">1.5x</option>
                      <option value="1.75">1.75x</option>
                      <option value="2.0">2.0x</option>
                    </select>
                  </div>

                  {/* Volume Control */}
                  <div className="flex items-center gap-2">
                    <button
                      id="btn-mute-deck"
                      onClick={() => setIsMuted(!isMuted)}
                      className="p-1 hover:bg-white/5 border border-transparent hover:border-white/10 rounded transition text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.1}
                      value={volume}
                      onChange={(e) => {
                        setVolume(parseFloat(e.target.value));
                        if(isMuted) setIsMuted(false);
                      }}
                      className="w-16 h-1 bg-white/10 accent-indigo-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-6 px-4 bg-white/5 border border-dashed border-white/10 rounded-xl text-center text-slate-400">
                <Music className="w-6 h-6 text-slate-500 mb-2 animate-bounce" />
                <span className="text-xs font-semibold text-slate-300">Voice Station Empty</span>
                <span className="text-[10px] text-slate-400 mt-1 max-w-[200px]">Fill script parameters and press Synthesize script above to render speech files here.</span>
              </div>
            )}
          </div>

          {/* Voiceover History list component */}
          <VoiceoverHistory
            items={historyItems}
            onDelete={handleDeleteHistory}
            onLoadText={handleLoadTextFromHistory}
            activePlayingId={activeItem ? activeItem.id : null}
            onPlayToggle={handlePlayToggleFromHistory}
          />
        </div>
      </div>

        {/* Dictionary Panel Section */}
        <DictionaryPanel 
          entries={currentUser ? dictionaryEntries : localDictionary}
          onAdd={handleAddDictionaryEntry}
          onDelete={handleDeleteDictionaryEntry}
          onUpdate={handleUpdateDictionaryEntry}
          isLoggedIn={!!currentUser}
          username={currentUser ? currentUser.displayName : null}
        />
      </main>

      {/* Footer Info section */}
      <footer className="border-t border-white/10 bg-slate-950 mt-12 py-6 relative z-10 text-slate-400 text-xs shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-mono text-[10px] text-slate-400">
            Powered by Vani.AI in Google AI Studio with Gemini Audio Synthesis. No local software required.
          </p>
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-slate-300 bg-white/10 border border-white/10 px-2 py-1 rounded">
              WAV 24000Hz Output
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
