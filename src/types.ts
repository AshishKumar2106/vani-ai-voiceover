export interface VoiceoverItem {
  id: string;
  originalText: string;
  processedText: string;
  audioUrl: string;
  voice: string;
  tone: string;
  mode: 'direct' | 'perfect-hinglish' | 'translation-hindi' | 'translation-english';
  timestamp: string;
  speed?: number;
  pitch?: string;
  isFallback?: boolean;
}

export type VoiceName = 'Zephyr' | 'Kore' | 'Puck' | 'Charon' | 'Fenrir';

export interface VoiceOption {
  value: VoiceName;
  label: string;
  gender: 'Female' | 'Male';
  age: 'Young' | 'Young Adult' | 'Mid-aged' | 'Mature';
  style: 'Storytelling & Tutorials' | 'Explanations & Guides' | 'Lively & Cheerful' | 'Deep & Dramatic' | 'Conversational & Clean';
  description: string;
}

export type ToneType = 'Default' | 'Cheerful' | 'Professional' | 'Dramatic' | 'Soft' | 'Excited' | 'Relieved';

export interface ToneOption {
  value: ToneType;
  label: string;
  description: string;
  icon: string;
}

export type TranslationMode = 'direct' | 'perfect-hinglish' | 'translation-hindi' | 'translation-english';

export interface ModeOption {
  value: TranslationMode;
  label: string;
  description: string;
  badge: string;
}
