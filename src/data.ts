import { VoiceOption, ToneOption, ModeOption } from "./types";

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    value: "Zephyr",
    label: "Zephyr",
    gender: "Male",
    age: "Mid-aged",
    style: "Storytelling & Tutorials",
    description: "Warm, smooth, and natural. Best for storytelling, documentation, and technical tutorials.",
  },
  {
    value: "Kore",
    label: "Kore",
    gender: "Female",
    age: "Young Adult",
    style: "Explanations & Guides",
    description: "Bright, direct, and highly energetic. Great for explanations, promos, and guidance.",
  },
  {
    value: "Puck",
    label: "Puck",
    gender: "Female",
    age: "Young",
    style: "Lively & Cheerful",
    description: "Cheerful, friendly, and lively. Perfect for casual talk, commercials, and gaming.",
  },
  {
    value: "Charon",
    label: "Charon",
    gender: "Male",
    age: "Mature",
    style: "Deep & Dramatic",
    description: "Deep, resonant, and highly authoritative. Ideal for storytelling, news, or deep dramas.",
  },
  {
    value: "Fenrir",
    label: "Fenrir",
    gender: "Male",
    age: "Young Adult",
    style: "Conversational & Clean",
    description: "Clear, conversational, and friendly. Best for general-purpose reading and audiobooks.",
  }
];

export const TONE_OPTIONS: ToneOption[] = [
  {
    value: "Default",
    label: "Neutral / Conversational",
    description: "Standard natural speaking rhythm.",
    icon: "Megaphone"
  },
  {
    value: "Cheerful",
    label: "Cheerful & Warm",
    description: "Bright, smiling style full of positive energy.",
    icon: "Sun"
  },
  {
    value: "Professional",
    label: "Formal & Professional",
    description: "Articulated, steady, and highly articulate delivery.",
    icon: "Briefcase"
  },
  {
    value: "Dramatic",
    label: "Expressive & Dramatic",
    description: "Adds suspense, deep pauses, and strong emotional weight.",
    icon: "Flame"
  },
  {
    value: "Soft",
    label: "Gentle & Soft",
    description: "Lower volume, delicate, and highly soothing style.",
    icon: "Heart"
  },
  {
    value: "Excited",
    label: "Excited & Energetic",
    description: "Fast-paced, vibrant, and highly encouraging.",
    icon: "Sparkles"
  },
  {
    value: "Relieved",
    label: "Relieved & Comforting",
    description: "Warmly exhaled speech style conveying completion and comfort.",
    icon: "Smile"
  }
];

export const MODE_OPTIONS: ModeOption[] = [
  {
    value: "direct",
    label: "Direct Voiceover",
    description: "Speak the exact text as typed, with no modification.",
    badge: "Literal"
  },
  {
    value: "perfect-hinglish",
    label: "Perfect Hinglish Guide",
    description: "Optimize mixed Roman Hindi-English so the AI pronounces Hindi words naturally.",
    badge: "Phonetic AI"
  },
  {
    value: "translation-hindi",
    label: "Hindi Translation (Devanagari)",
    description: "Translate English or Hinglish text into written Hindi script and speak it.",
    badge: "Translation"
  },
  {
    value: "translation-english",
    label: "English Translation",
    description: "Translate Hinglish or Hindi input into natural spoken English and read it.",
    badge: "Translation"
  }
];

export const PRESET_TEMPLATES = [
  {
    label: "Casual Hinglish Intro",
    text: "Hey guys, aaj main aapko dikhaunga ek amazing software jo hamare Hinglish text ko voiceover me convert kar sakta hai. Isko use karna bohot simple hai!",
    category: "Hinglish"
  },
  {
    label: "Hindi Announcement",
    text: "कृपया ध्यान दें, सभी यात्रियों से अनुरोध है कि वे अपनी सीटों पर बैठ जाएं। ध्वनि प्रणाली की जाँच की जा रही है। धन्यवाद।",
    category: "Hindi"
  },
  {
    label: "Bilingual Welcome Message",
    text: "Welcome to our studio. Aapka swagat hai hamare app me. We hope you create some stunning voiceovers today!",
    category: "Hinglish"
  },
  {
    label: "Tech Tutorial Promo",
    text: "Do you want to build high-quality audio narrations in seconds? Chinta mat kijiye, hum lekar aaye hain ek flawless text to speech solutions.",
    category: "Mixed"
  }
];
