import {
  QuizCatalogAnimal,
  QuizQuestion,
  QuizQuestionCategory,
  QuizQuestionDifficulty,
} from "./quizTypes";
import {
  CatalogPools,
  extractCatalogPools,
  generateAwardQuestion,
  generateFatherQuestion,
  generateGrandfatherQuestion,
  generateLineageQuestion,
  generateMotherQuestion,
  generatePhotoQuestion,
  generateRgdQuestion,
  shuffleArray,
} from "./quizGenerators";

export class QuizEngine {
  private animals: QuizCatalogAnimal[];
  private pools: CatalogPools;
  private usedQuestionIds: Set<string>;

  constructor(animals: QuizCatalogAnimal[]) {
    this.animals = animals.filter((a) => a && a.name);
    this.pools = extractCatalogPools(this.animals);
    this.usedQuestionIds = new Set<string>();
  }

  public resetSession() {
    this.usedQuestionIds.clear();
  }

  public getNextQuestion(currentStreak = 0): QuizQuestion {
    if (this.animals.length === 0) {
      throw new Error("Catálogo de animais vazio para o Quiz.");
    }

    const difficulty: QuizQuestionDifficulty =
      currentStreak < 5 ? "easy" : currentStreak < 12 ? "medium" : "hard";

    let categoryOrder: QuizQuestionCategory[];
    if (difficulty === "easy") {
      categoryOrder = shuffleArray(["photo", "photo", "lineage", "father"]);
    } else if (difficulty === "medium") {
      categoryOrder = shuffleArray(["father", "mother", "awards", "photo", "lineage"]);
    } else {
      categoryOrder = shuffleArray(["grandfather", "rgd", "awards", "father", "mother"]);
    }

    // Try finding an unused question matching category order
    for (let attempt = 0; attempt < 35; attempt++) {
      const category = categoryOrder[attempt % categoryOrder.length];
      const question = this.tryGenerateQuestion(category);

      if (question && !this.usedQuestionIds.has(question.id)) {
        this.usedQuestionIds.add(question.id);
        return question;
      }
    }

    // Fallback: pick any valid question even if seen before if pool is exhausted
    for (const cat of ["photo", "father", "lineage", "mother", "awards", "grandfather", "rgd"] as QuizQuestionCategory[]) {
      const q = this.tryGenerateQuestion(cat);
      if (q) return q;
    }

    throw new Error("Não foi possível gerar mais perguntas para o quiz.");
  }

  private tryGenerateQuestion(category: QuizQuestionCategory): QuizQuestion | null {
    const randomAnimal = this.animals[Math.floor(Math.random() * this.animals.length)];
    if (!randomAnimal) return null;

    switch (category) {
      case "photo":
        return generatePhotoQuestion(randomAnimal, this.pools);
      case "lineage":
        return generateLineageQuestion(randomAnimal, this.pools);
      case "father":
        return generateFatherQuestion(randomAnimal, this.pools);
      case "mother":
        return generateMotherQuestion(randomAnimal, this.pools);
      case "grandfather":
        return generateGrandfatherQuestion(randomAnimal, this.pools);
      case "rgd":
        return generateRgdQuestion(randomAnimal, this.pools);
      case "awards": {
        if (this.pools.allAwards.length === 0) return null;
        const randomAward = this.pools.allAwards[Math.floor(Math.random() * this.pools.allAwards.length)];
        return generateAwardQuestion(randomAward, this.pools);
      }
      default:
        return null;
    }
  }

  // Calculate score with combo multiplier and speed bonus
  public static calculateQuestionScore(
    timeRemainingSeconds: number,
    currentStreak: number
  ): {
    totalPoints: number;
    basePoints: number;
    speedBonus: number;
    multiplier: number;
  } {
    const basePoints = 100;
    // Speed bonus: up to 100 bonus points (5 pts per second left in 20s)
    const speedBonus = Math.max(0, Math.round(timeRemainingSeconds * 5));

    let multiplier = 1.0;
    if (currentStreak >= 10) {
      multiplier = 3.0;
    } else if (currentStreak >= 6) {
      multiplier = 2.0;
    } else if (currentStreak >= 3) {
      multiplier = 1.5;
    }

    const totalPoints = Math.round((basePoints + speedBonus) * multiplier);

    return {
      totalPoints,
      basePoints,
      speedBonus,
      multiplier,
    };
  }

  // Get honorable player classification title based on final score
  public static getPlayerRankTitle(score: number): {
    title: string;
    description: string;
    badgeColor: string;
  } {
    if (score >= 6000) {
      return {
        title: "Lenda Viva do Nelore",
        description: "Domínio absoluto da genealogia, história e genética da raça.",
        badgeColor: "#F59E0B",
      };
    }
    if (score >= 3500) {
      return {
        title: "Mestre dos Criatórios",
        description: "Conhecimento aprofundado em pedigrees e grandes campeonatos.",
        badgeColor: "#C9A25E",
      };
    }
    if (score >= 1800) {
      return {
        title: "Especialista em Genética",
        description: "Excelente olho clínico e percepção de linhagens.",
        badgeColor: "#38BDF8",
      };
    }
    if (score >= 700) {
      return {
        title: "Criador Nelore",
        description: "Bom conhecimento prático do rebanho e das matrizes.",
        badgeColor: "#34D399",
      };
    }
    return {
      title: "Iniciante na Raça",
      description: "Começando a desbravar a rica história do Nelore PO.",
      badgeColor: "#94A3B8",
    };
  }
}

