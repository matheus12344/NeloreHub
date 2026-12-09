import { describe, expect, it } from "vitest";
import {
  extractCatalogPools,
  generateAwardQuestion,
  generateFatherQuestion,
  generateGrandfatherQuestion,
  generateLineageQuestion,
  generateMotherQuestion,
  generatePhotoQuestion,
  generateRgdQuestion,
  pickDistinctDistractors,
  shuffleArray,
} from "../../app/services/quiz/quizGenerators";
import { QuizEngine } from "../../app/services/quiz/quizEngine";
import { QuizCatalogAnimal } from "../../app/services/quiz/quizTypes";

const mockAnimals: QuizCatalogAnimal[] = [
  {
    id: "a1",
    name: "CHUÍ",
    rgd: "116",
    lineage: "Sheik",
    category: "Touros",
    imageUrl: "https://supabase.co/storage/v1/object/public/animals/chui.png",
    genealogy: {
      fatherName: "BALUARTE DA INDIANA",
      fatherRgd: "9",
      motherName: "ONÇA",
      paternalGrandfatherName: "SHEIK",
      maternalGrandfatherName: "INDIANO",
    },
    awards: [
      {
        id: "aw1",
        title: "Grande Campeão da Raça - Uberaba 1935",
        description: "Grande Campeão da Raça - Uberaba 1935",
      },
    ],
  },
  {
    id: "a2",
    name: "GUARUJÁ",
    rgd: "6",
    lineage: "Lemgruber",
    category: "Touros",
    imageUrl: "https://supabase.co/storage/v1/object/public/animals/guaruja.png",
    genealogy: {
      fatherName: "GOLIAS",
      motherName: "YEDA",
      paternalGrandfatherName: "LUDY DE GARÇA",
      maternalGrandfatherName: "FAJARDO",
    },
    awards: [
      {
        id: "aw2",
        title: "Reservado Grande Campeão Nacional 1936",
        description: "Reservado Grande Campeão Nacional 1936",
      },
    ],
  },
  {
    id: "a3",
    name: "KARVADI",
    rgd: "1",
    lineage: "Karvadi",
    category: "Touros",
    imageUrl: "https://supabase.co/storage/v1/object/public/animals/karvadi.png",
    genealogy: {
      fatherName: "GODHAVARI",
      motherName: "INDRA",
      paternalGrandfatherName: "KRISHNA",
      maternalGrandfatherName: "MAHARAJA",
    },
    awards: [],
  },
  {
    id: "a4",
    name: "TAJ MAHAL",
    rgd: "88",
    lineage: "Nova Opção",
    category: "Touros",
    imageUrl: "https://supabase.co/storage/v1/object/public/animals/tajmahal.png",
    genealogy: {
      fatherName: "RASTÃ",
      motherName: "DELHI",
      paternalGrandfatherName: "PADMA",
      maternalGrandfatherName: "VISHNU",
    },
    awards: [
      {
        id: "aw4",
        title: "Campeão Touro Sênior - ExpoZebu 1940",
        description: "Campeão Touro Sênior - ExpoZebu 1940",
      },
    ],
  },
  {
    id: "a5",
    name: "CACIQUE",
    rgd: "99",
    lineage: "Cacique",
    category: "Touros",
    imageUrl: "https://supabase.co/storage/v1/object/public/animals/cacique.png",
    genealogy: {
      fatherName: "TAMOIO",
      motherName: "IARA",
      paternalGrandfatherName: "UBIRAJARA",
      maternalGrandfatherName: "TUPÃ",
    },
    awards: [],
  },
];

describe("Motor de Quiz Procedural (QuizEngine & Generators)", () => {
  it("extrai pools de catálogo com diversidade de ancestrais e premiações", () => {
    const pools = extractCatalogPools(mockAnimals);
    expect(pools.allAnimalNames).toContain("CHUÍ");
    expect(pools.allAnimalNames).toContain("GUARUJÁ");
    expect(pools.allFathers).toContain("BALUARTE DA INDIANA");
    expect(pools.allFathers).toContain("GOLIAS");
    expect(pools.allMothers).toContain("ONÇA");
    expect(pools.allLineages).toContain("Sheik");
    expect(pools.allLineages).toContain("Lemgruber");
    expect(pools.allAwards.length).toBe(3);
  });

  it("garante distratores distintos e que a resposta correta não seja duplicada", () => {
    const pool = ["Item A", "Item B", "Item C", "Item D", "Item E"];
    const distractors = pickDistinctDistractors(pool, 3, ["Item A"]);
    expect(distractors.length).toBe(3);
    expect(distractors).not.toContain("Item A");
    const uniqueCheck = new Set(distractors);
    expect(uniqueCheck.size).toBe(3);
  });

  it("embaralha opções de forma não-vazia", () => {
    const arr = [1, 2, 3, 4];
    const shuffled = shuffleArray(arr);
    expect(shuffled.length).toBe(4);
    expect(shuffled).toContain(1);
    expect(shuffled).toContain(4);
  });

  it("G1: gera pergunta por foto com 4 alternativas e resposta correta válida", () => {
    const pools = extractCatalogPools(mockAnimals);
    const q = generatePhotoQuestion(mockAnimals[0], pools);
    expect(q).not.toBeNull();
    expect(q?.category).toBe("photo");
    expect(q?.options.length).toBe(4);
    expect(q?.options).toContain("CHUÍ");
    expect(q?.correctAnswer).toBe("CHUÍ");
    expect(q?.imageUrl).toContain("chui.png");
  });

  it("G2: gera pergunta de linhagem com alternativas verossímeis", () => {
    const pools = extractCatalogPools(mockAnimals);
    const q = generateLineageQuestion(mockAnimals[0], pools);
    expect(q).not.toBeNull();
    expect(q?.category).toBe("lineage");
    expect(q?.options.length).toBe(4);
    expect(q?.options).toContain("Sheik");
    expect(q?.correctAnswer).toBe("Sheik");
  });

  it("G3: gera pergunta de pai com genealogia oficial", () => {
    const pools = extractCatalogPools(mockAnimals);
    const q = generateFatherQuestion(mockAnimals[0], pools);
    expect(q).not.toBeNull();
    expect(q?.category).toBe("father");
    expect(q?.options.length).toBe(4);
    expect(q?.options).toContain("BALUARTE DA INDIANA");
    expect(q?.correctAnswer).toBe("BALUARTE DA INDIANA");
  });

  it("G4: gera pergunta de mãe com matriz oficial", () => {
    const pools = extractCatalogPools(mockAnimals);
    const q = generateMotherQuestion(mockAnimals[0], pools);
    expect(q).not.toBeNull();
    expect(q?.category).toBe("mother");
    expect(q?.options.length).toBe(4);
    expect(q?.options).toContain("ONÇA");
    expect(q?.correctAnswer).toBe("ONÇA");
  });

  it("G5: gera pergunta de grandes campeonatos históricos", () => {
    const pools = extractCatalogPools(mockAnimals);
    const q = generateAwardQuestion(pools.allAwards[0], pools);
    expect(q).not.toBeNull();
    expect(q?.category).toBe("awards");
    expect(q?.options.length).toBe(4);
    expect(q?.options).toContain(pools.allAwards[0].title);
    expect(q?.correctAnswer).toBe(pools.allAwards[0].title);
  });

  it("G6: gera pergunta de avô paterno", () => {
    const pools = extractCatalogPools(mockAnimals);
    const q = generateGrandfatherQuestion(mockAnimals[0], pools);
    expect(q).not.toBeNull();
    expect(q?.category).toBe("grandfather");
    expect(q?.options.length).toBe(4);
    expect(q?.options).toContain("SHEIK");
    expect(q?.correctAnswer).toBe("SHEIK");
  });

  it("G7: gera pergunta de RGD oficial", () => {
    const pools = extractCatalogPools(mockAnimals);
    const q = generateRgdQuestion(mockAnimals[0], pools);
    expect(q).not.toBeNull();
    expect(q?.category).toBe("rgd");
    expect(q?.options.length).toBe(4);
    expect(q?.options).toContain("116");
    expect(q?.correctAnswer).toBe("116");
  });

  it("QuizEngine: sessão de sobrevivência gera fluxo de perguntas sem repetição imediata", () => {
    const engine = new QuizEngine(mockAnimals);
    const seenIds = new Set<string>();

    for (let i = 0; i < 5; i++) {
      const q = engine.getNextQuestion(i);
      expect(q).toBeDefined();
      expect(q.options.length).toBe(4);
      expect(q.options).toContain(q.correctAnswer);
      seenIds.add(q.id);
    }

    // Todas as 5 perguntas da sequência devem ser únicas
    expect(seenIds.size).toBe(5);
  });

  it("QuizEngine: pontuação premia velocidade e multiplicador de combo", () => {
    // Resposta lenta sem streak (2s restantes, streak 1)
    const slow = QuizEngine.calculateQuestionScore(2, 1);
    expect(slow.multiplier).toBe(1.0);
    expect(slow.speedBonus).toBe(10);
    expect(slow.totalPoints).toBe(110);

    // Resposta ultra rápida com combo 10x (18s restantes, streak 10)
    const fastCombo = QuizEngine.calculateQuestionScore(18, 10);
    expect(fastCombo.multiplier).toBe(3.0);
    expect(fastCombo.speedBonus).toBe(90);
    expect(fastCombo.totalPoints).toBe((100 + 90) * 3); // 570 pontos!
  });

  it("QuizEngine: títulos de classificação de acordo com a pontuação", () => {
    expect(QuizEngine.getPlayerRankTitle(200).title).toBe("Iniciante da Pecuária");
    expect(QuizEngine.getPlayerRankTitle(1000).title).toBe("Criador Nelore");
    expect(QuizEngine.getPlayerRankTitle(2500).title).toBe("Especialista em Genética");
    expect(QuizEngine.getPlayerRankTitle(5000).title).toBe("Mestre dos Criatórios");
    expect(QuizEngine.getPlayerRankTitle(10000).title).toBe("Lenda Viva do Nelore");
  });
});

