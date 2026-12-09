import { QuizCatalogAnimal, QuizQuestion, QuizQuestionCategory, QuizQuestionDifficulty } from "./quizTypes";

// Utility to shuffle an array immutably
export function shuffleArray<T>(items: T[]): T[] {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// Select n distinct random items from pool excluding specific values
export function pickDistinctDistractors(
  pool: string[],
  count: number,
  exclusions: string[]
): string[] {
  const exclusionSet = new Set(exclusions.map((e) => e.trim().toLowerCase()));
  const candidates = Array.from(
    new Set(
      pool
        .map((p) => p.trim())
        .filter((p) => p.length > 0 && !exclusionSet.has(p.toLowerCase()))
    )
  );

  const shuffled = shuffleArray(candidates);
  return shuffled.slice(0, count);
}

// Extract unique pools from catalog for fast distractor generation
export interface CatalogPools {
  allAnimalNames: string[];
  allFathers: string[];
  allMothers: string[];
  allGrandfathers: string[];
  allLineages: string[];
  allRgds: string[];
  allAwards: Array<{
    id: string;
    animalName: string;
    title: string;
    event?: string | null;
    year?: string | null;
  }>;
}

export function extractCatalogPools(animals: QuizCatalogAnimal[]): CatalogPools {
  const names = new Set<string>();
  const fathers = new Set<string>();
  const mothers = new Set<string>();
  const grandfathers = new Set<string>();
  const lineages = new Set<string>();
  const rgds = new Set<string>();
  const awards: CatalogPools["allAwards"] = [];

  for (const animal of animals) {
    if (animal.name) names.add(animal.name.trim());
    if (animal.lineage) lineages.add(animal.lineage.trim());
    if (animal.rgd && animal.rgd.trim() !== "ND" && animal.rgd.trim() !== "") {
      rgds.add(animal.rgd.trim());
    }

    const gen = animal.genealogy;
    if (gen) {
      if (gen.fatherName && gen.fatherName.trim() !== "ND") fathers.add(gen.fatherName.trim());
      if (gen.motherName && gen.motherName.trim() !== "ND") mothers.add(gen.motherName.trim());
      if (gen.paternalGrandfatherName && gen.paternalGrandfatherName.trim() !== "ND") {
        grandfathers.add(gen.paternalGrandfatherName.trim());
      }
      if (gen.maternalGrandfatherName && gen.maternalGrandfatherName.trim() !== "ND") {
        grandfathers.add(gen.maternalGrandfatherName.trim());
      }
    }

    if (Array.isArray(animal.awards)) {
      for (const a of animal.awards) {
        const title = (a.title || a.description || "").trim();
        if (title.length > 5) {
          awards.push({
            id: a.id,
            animalName: animal.name,
            title,
            event: a.event,
            year: a.year,
          });
        }
      }
    }
  }

  return {
    allAnimalNames: Array.from(names),
    allFathers: Array.from(fathers),
    allMothers: Array.from(mothers),
    allGrandfathers: Array.from(grandfathers),
    allLineages: Array.from(lineages),
    allRgds: Array.from(rgds),
    allAwards: awards,
  };
}

// ---------------------------------------------------------------------------
// 1. Pergunta por Foto (Identificação Visual)
// ---------------------------------------------------------------------------
export function generatePhotoQuestion(
  animal: QuizCatalogAnimal,
  pools: CatalogPools
): QuizQuestion | null {
  if (!animal.imageUrl || !animal.imageUrl.startsWith("http")) return null;

  const correct = animal.name.trim();
  const distractors = pickDistinctDistractors(pools.allAnimalNames, 3, [correct]);
  if (distractors.length < 3) return null;

  return {
    id: `photo_${animal.id}`,
    category: "photo",
    categoryLabel: "Identificação Visual",
    difficulty: "easy",
    prompt: "Observe a fotografia acima. Qual é este exemplar consagrado da raça Nelore?",
    imageUrl: animal.imageUrl,
    options: shuffleArray([correct, ...distractors]),
    correctAnswer: correct,
    explanation: `Este é o exemplar ${animal.name}${animal.rgd ? ` (RGD: ${animal.rgd})` : ""}${animal.lineage ? `, da linhagem ${animal.lineage}` : ""}.`,
    animalName: animal.name,
  };
}

// ---------------------------------------------------------------------------
// 2. Pergunta de Linhagem
// ---------------------------------------------------------------------------
export function generateLineageQuestion(
  animal: QuizCatalogAnimal,
  pools: CatalogPools
): QuizQuestion | null {
  if (!animal.lineage || animal.lineage.trim() === "") return null;

  const correct = animal.lineage.trim();
  const distractors = pickDistinctDistractors(pools.allLineages, 3, [correct]);
  if (distractors.length < 3) return null;

  return {
    id: `lineage_${animal.id}`,
    category: "lineage",
    categoryLabel: "Linhagem Genética",
    difficulty: "easy",
    prompt: `O reprodutor ${animal.name}${animal.rgd ? ` (RGD: ${animal.rgd})` : ""} descende principalmente de qual linhagem?`,
    options: shuffleArray([correct, ...distractors]),
    correctAnswer: correct,
    explanation: `O exemplar ${animal.name} pertence à renomada linhagem ${correct}.`,
    animalName: animal.name,
  };
}

// ---------------------------------------------------------------------------
// 3. Pergunta de Pai (Genealogia Direta)
// ---------------------------------------------------------------------------
export function generateFatherQuestion(
  animal: QuizCatalogAnimal,
  pools: CatalogPools
): QuizQuestion | null {
  const father = animal.genealogy?.fatherName?.trim();
  if (!father || father === "ND" || father.length < 2) return null;

  const distractors = pickDistinctDistractors(pools.allFathers, 3, [father, animal.name]);
  if (distractors.length < 3) return null;

  return {
    id: `father_${animal.id}`,
    category: "father",
    categoryLabel: "Genealogia (Pai)",
    difficulty: "medium",
    prompt: `Qual é o touro pai do exemplar ${animal.name}${animal.rgd ? ` (RGD: ${animal.rgd})` : ""}?`,
    options: shuffleArray([father, ...distractors]),
    correctAnswer: father,
    explanation: `O pai de ${animal.name} registrado oficialmente na genealogia é ${father}.`,
    animalName: animal.name,
  };
}

// ---------------------------------------------------------------------------
// 4. Pergunta de Mãe (Genealogia Materna)
// ---------------------------------------------------------------------------
export function generateMotherQuestion(
  animal: QuizCatalogAnimal,
  pools: CatalogPools
): QuizQuestion | null {
  const mother = animal.genealogy?.motherName?.trim();
  if (!mother || mother === "ND" || mother.length < 2) return null;

  const distractors = pickDistinctDistractors(pools.allMothers, 3, [mother, animal.name]);
  if (distractors.length < 3) return null;

  return {
    id: `mother_${animal.id}`,
    category: "mother",
    categoryLabel: "Genealogia (Mãe)",
    difficulty: "medium",
    prompt: `Qual é a matriz (mãe) registrada do exemplar ${animal.name}?`,
    options: shuffleArray([mother, ...distractors]),
    correctAnswer: mother,
    explanation: `A mãe de ${animal.name} é a matriz ${mother}.`,
    animalName: animal.name,
  };
}

// ---------------------------------------------------------------------------
const CANONICAL_AWARD_FALLBACKS = [
  "Grande Campeão da Raça - ExpoZebu",
  "Reservado Grande Campeão - Expoinel",
  "Campeão Touro Sênior - Emapa Avaré",
  "Grande Campeão Nacional - Uberaba",
  "Campeão Bezerro da Raça - Barretos",
];

// 5. Pergunta de Premiações e Títulos Históricos
// ---------------------------------------------------------------------------
export function generateAwardQuestion(
  awardItem: CatalogPools["allAwards"][number],
  pools: CatalogPools
): QuizQuestion | null {
  const correct = awardItem.title.trim();
  const otherAwardTitles = pools.allAwards.map((a) => a.title);
  let distractors = pickDistinctDistractors(otherAwardTitles, 3, [correct]);
  if (distractors.length < 3) {
    const supplement = pickDistinctDistractors(CANONICAL_AWARD_FALLBACKS, 3 - distractors.length, [
      correct,
      ...distractors,
    ]);
    distractors = [...distractors, ...supplement];
  }
  if (distractors.length < 3) return null;

  return {
    id: `award_${awardItem.id}`,
    category: "awards",
    categoryLabel: "Grandes Campeonatos",
    difficulty: "medium",
    prompt: `Qual título de grande expressão o exemplar histórico ${awardItem.animalName} conquistou em pista?`,
    options: shuffleArray([correct, ...distractors]),
    correctAnswer: correct,
    explanation: `${awardItem.animalName} foi consagrado com o título: "${correct}".`,
    animalName: awardItem.animalName,
  };
}

// ---------------------------------------------------------------------------
// 6. Pergunta de Avô Paterno (Dificuldade Avançada)
// ---------------------------------------------------------------------------
export function generateGrandfatherQuestion(
  animal: QuizCatalogAnimal,
  pools: CatalogPools
): QuizQuestion | null {
  const grandfather = animal.genealogy?.paternalGrandfatherName?.trim();
  if (!grandfather || grandfather === "ND" || grandfather.length < 2) return null;

  const distractors = pickDistinctDistractors(pools.allGrandfathers, 3, [grandfather, animal.name]);
  if (distractors.length < 3) return null;

  return {
    id: `gfather_${animal.id}`,
    category: "grandfather",
    categoryLabel: "Pedigree Avançado",
    difficulty: "hard",
    prompt: `Na linhagem de 3ª geração de ${animal.name}, quem é seu avô paterno?`,
    options: shuffleArray([grandfather, ...distractors]),
    correctAnswer: grandfather,
    explanation: `O avô paterno de ${animal.name} é o genearca ${grandfather}.`,
    animalName: animal.name,
  };
}

// ---------------------------------------------------------------------------
// 7. Pergunta de Registro Geral Definitivo (RGD)
// ---------------------------------------------------------------------------
export function generateRgdQuestion(
  animal: QuizCatalogAnimal,
  pools: CatalogPools
): QuizQuestion | null {
  const rgd = animal.rgd?.trim();
  if (!rgd || rgd === "ND" || rgd.length === 0) return null;

  const distractors = pickDistinctDistractors(pools.allRgds, 3, [rgd]);
  if (distractors.length < 3) return null;

  return {
    id: `rgd_${animal.id}`,
    category: "rgd",
    categoryLabel: "Registro Genealógico (RGD)",
    difficulty: "hard",
    prompt: `Qual é o número de RGD oficial registrado do exemplar ${animal.name}?`,
    options: shuffleArray([rgd, ...distractors]),
    correctAnswer: rgd,
    explanation: `O exemplar ${animal.name} possui o RGD oficial ${rgd}.`,
    animalName: animal.name,
  };
}
