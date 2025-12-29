export type InteractionType = 'QUIZ' | 'AUDIO' | 'DRAWING';

export interface Interaction {
  id: string;
  timestamp: number;
  type: InteractionType;
  question: string; // The prompt text (e.g. "Say 'Apple'!", "Draw an A")
  options?: string[]; // Only for QUIZ
  correctIndex?: number; // Only for QUIZ
}

export interface VideoProject {
  id: string;
  title: string;
  videoUrl: string;
  interactions: Interaction[];
}

export enum AppMode {
  EDITOR = 'EDITOR',
  PLAYER = 'PLAYER',
  LANDING = 'LANDING'
}

export interface VeoGenerationConfig {
  prompt: string;
}

declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    aistudio?: AIStudio;
  }
}