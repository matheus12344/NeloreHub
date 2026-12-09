export type QuizQuestionCategory =
  | "photo"
  | "father"
  | "mother"
  | "grandfather"
  | "lineage"
  | "awards"
  | "rgd";

export type QuizQuestionDifficulty = "easy" | "medium" | "hard";

export interface QuizQuestion {
  id: string;
  category: QuizQuestionCategory;
  categoryLabel: string;
  difficulty: QuizQuestionDifficulty;
  prompt: string;
  imageUrl?: string | null;
  options: string[];
  correctAnswer: string;
  explanation: string;
  animalName?: string;
}

export interface QuizCatalogAnimal {
  id: string;
  name: string;
  alternativeName?: string | null;
  rgd?: string | null;
  lineage?: string | null;
  category?: string;
  imageUrl?: string | null;
  race?: string;
  breeder?: string;
  genealogy?: {
    fatherName?: string | null;
    fatherRgd?: string | null;
    motherName?: string | null;
    motherRgd?: string | null;
    paternalGrandfatherName?: string | null;
    paternalGrandmotherName?: string | null;
    maternalGrandfatherName?: string | null;
    maternalGrandmotherName?: string | null;
  } | null;
  awards?: Array<{
    id: string;
    title?: string | null;
    description: string;
    event?: string | null;
    year?: string | null;
  }>;
}

export interface QuizLeaderboardEntry {
  rank: number;
  id: string;
  playerName: string;
  score: number;
  questionsAnswered: number;
  maxStreak: number;
  badge?: "VIP" | "PRO" | null;
  createdAt: string;
}

export interface QuizPlayerStats {
  highScore: number;
  maxStreak: number;
  totalGames: number;
  totalAnswers: number;
  lastPlayedAt?: string;
}

