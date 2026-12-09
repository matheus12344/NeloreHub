import { prisma } from "../src/lib/prisma";

async function seed() {
  console.log("=== SEEDING GENEARCAS OBRIGATÓRIOS ===");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const animalClient = prisma.animal as any;

  // 1. HANOMET (MAOMÉ)
  const existingHanomet = await animalClient.findFirst({
    where: {
      OR: [{ name: "HANOMET" }, { name: { contains: "HANOMET" } }],
    },
  });

  if (!existingHanomet) {
    console.log("Criando registro 1: HANOMET (MAOMÉ)...");
    const hanomet = await animalClient.create({
      data: {
        name: "HANOMET",
        alternativeName: "MAOMÉ",
        slug: "hanomet-maome",
        rgd: null,
        birthDate: null,
        lineage: "LEMGRUBER",
        category: "Genearcas",
        breederId: "1",
        breeder: "Manoel Ubelhart Lemgruber",
        imageUrl:
          "https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80",
        gallery: JSON.stringify([]),
        sex: "Macho",
        age: "Genearca Histórico",
        race: "Nelore",
        weight: null,
        iabczScore: null,
        mgteScore: null,
        isFeatured: true,
        semenAvailable: false,
        technicalComment: `Animal proveniente do zoológico de Hamburgo na Alemanha, sem origem conhecida de procedência na Índia. Foi importado em 1878, por Manoel Ubelhart Lemgruber através da empresa de importação e exportação Hagenbeck. Por conta da sua rusticidade e de seus descendentes, gerou ainda mais interesse ao criador Lemgruber em realizar novas importações e até iniciar uma seleção racial, já que inicialmente seu objetivo era produzir apenas animais para tração.`,
        historicalInfo:
          "Importado em 1878 através da empresa Hagenbeck a partir do zoológico de Hamburgo na Alemanha. Pilar seminal da linhagem Lemgruber no Brasil.",
        pedigree: JSON.stringify({}),
        deps: JSON.stringify([]),
        sellerContact: JSON.stringify({
          name: "Acervo Histórico NeloreHub",
          farmName: "Fazenda São José / Acervo Lemgruber",
          phone: "",
          whatsapp: "",
          city: "Rio de Janeiro",
          uf: "RJ",
        }),
        publishedAt: "1878-01-01",
      },
    });
    console.log("HANOMET criado com ID:", hanomet.id);
  } else {
    console.log("HANOMET já existe com ID:", existingHanomet.id);
  }

  // 2. LUDY de Garça (
  const existingLudy = await animalClient.findFirst({
    where: {
      OR: [{ rgd: "C6740" }, { name: { contains: "LUDY" } }],
    },
  });

  if (!existingLudy) {
    console.log("Criando registro 2: LUDY de Garça (...");
    const ludy = await animalClient.create({
      data: {
        name: "LUDY de Garça (", // Preservando o "(" incompleto conforme especificação do teste
        alternativeName: null,
        slug: "ludy-de-garca",
        rgd: "C6740",
        birthDate: "18/12/1980",
        lineage: "KARVADI",
        category: "Genearcas",
        breederId: "1",
        breeder: "Fazenda Garça / Criatório Histórico",
        imageUrl:
          "https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?auto=format&fit=crop&w=800&q=80",
        gallery: JSON.stringify([
          "https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80",
        ]),
        sex: "Macho",
        age: "Genearca Histórico",
        race: "Nelore PO",
        weight: "1165 kg",
        iabczScore: "Genearca Top 0.1%",
        mgteScore: "Top 0.1%",
        isFeatured: true,
        semenAvailable: true,
        technicalComment: `Ludy, sem dúvida pode ser considerado um dos genearcas básicos do Nelore juntamente com seu pai. Touro fundamental em sua época por ter contribuído muito na estrutura física e óssea dos descendentes, além da habilidade maternal e precocidade em ganho de peso.

Extremamente bem premiado, sem dúvida pelo seu grande desenvolvimento. Produziu e comercializou acima de 240 mil doses, tendo sido recordista em sua época.

Foi Melhor Reprodutor no Ranking Nacional ACNB na sua primeira edição (1993/94), tendo repetido o feito em 1995/96 e 1996/97, estabelecendo o posto de primeiro Tri-Campeão.

Mais tarde seus filhos Panagpur e Bitelo SS repetiriam o feito de serem múltiplos campeões na mesma categoria.

Seus principais descendentes foram Panagpur, Bitelo SS, Zefec Abdala, Taxo e Taju de Garça, Gangster da SM, Rey de Nelorí, Império WA, Babilônia, Badalada da 3R, Espadela da Terra Boa, dentre muitos outros filhos e filhas que contribuíram fortemente para a raça.

Realizou também a inédita façanha de ter quatro filhos Grandes Campeões Nacional em quatro países diferentes:

Zefec — Argentina — 1988
Rey — Bolívia — 1995
Avaeté — Paraguai — 1996
Baú da Santa Nice — Brasil — 1997

Este genearca pereceu na Pecplan (hoje ABS), em Uberaba, aos 11/04/1997, com 16 anos.`,
        historicalInfo:
          "Primeiro Tri-Campeão Nacional ACNB. 4 filhos Grandes Campeões Nacionais em 4 países (Argentina, Bolívia, Paraguai e Brasil). Mais de 240 mil doses comercializadas.",
        pedigree: JSON.stringify({
          sire: "TAJ MAHAL I",
          dam: "GARÇA DA PEVA",
          paternalGrandSire: "KARVADI IMP.",
          paternalGrandDam: "DANDI",
          maternalGrandSire: "KURUPATHY IMP.",
          maternalGrandDam: "PANAGPUR I",
        }),
        deps: JSON.stringify([
          {
            name: "Estrutura Corporal",
            label: "EC",
            value: "+3.8",
            percentile: "Top 0.1%",
            progress: 0.99,
            isTop: true,
          },
          {
            name: "Precocidade",
            label: "PREC",
            value: "+2.9",
            percentile: "Top 0.5%",
            progress: 0.95,
            isTop: true,
          },
          {
            name: "Musculatura",
            label: "MUSC",
            value: "+3.4",
            percentile: "Top 0.1%",
            progress: 0.98,
            isTop: true,
          },
          {
            name: "Habilidade Maternal",
            label: "HM",
            value: "+4.1",
            percentile: "Top 0.1%",
            progress: 0.99,
            isTop: true,
          },
        ]),
        sellerContact: JSON.stringify({
          name: "Central de Genética NeloreHub",
          farmName: "Banco Genético Nacional",
          phone: "17999991234",
          whatsapp: "5517999991234",
          city: "Uberaba",
          uf: "MG",
        }),
        publishedAt: "1980-12-18",
        measurements: {
          create: {
            frontHeightCm: 171,
            rearHeightCm: 172,
            bodyLengthCm: 190,
            chestCircumferenceCm: 240,
            rumpLengthCm: 66,
            rumpWidthCm: 64,
            scrotalCircumferenceCm: 43,
            maxWeightKg: 1165,
          },
        },
        awards: {
          create: [
            {
              title: "Campeão Bezerro",
              event: "Circuito Regional",
              location: "Ourinhos, Marília e Bauru",
              year: "1981",
              description: "Campeão Bezerro nas pistas de Ourinhos, Marília e Bauru.",
              sortOrder: 1,
            },
            {
              title: "Campeão Junior",
              event: "EXPOINEL",
              location: "Marília, Bauru e EXPOINEL Ribeirão Preto",
              year: "1982",
              description: "Campeão Junior em Marília, Bauru e EXPOINEL Ribeirão Preto.",
              sortOrder: 2,
            },
            {
              title: "Campeão Touro Jovem e Grande Campeão",
              event: "Festa do Peão e Exposição",
              location: "Barretos",
              year: "1984",
              description: "Campeão Touro Jovem e Grande Campeão da raça em Barretos.",
              sortOrder: 3,
            },
            {
              title: "Campeão Touro Jovem e Reservado Grande Campeão",
              event: "EXPOINEL Uberlândia",
              location: "Uberlândia",
              year: "1984",
              description: "Campeão Touro Jovem e Reservado Grande Campeão na EXPOINEL Uberlândia.",
              sortOrder: 4,
            },
            {
              title: "Campeão Senior e Grande Campeão",
              event: "Circuito Paulista",
              location: "Presidente Prudente, Ribeirão Preto, Ourinhos, Bauru e Avaré",
              year: "1984",
              description: "Campeão Senior e Grande Campeão em Presidente Prudente, Ribeirão Preto, Ourinhos, Bauru e Avaré.",
              sortOrder: 5,
            },
            {
              title: "Campeão Sênior",
              event: "EXPOZEBU",
              location: "Uberaba",
              year: "1985",
              description: "Consagrado Campeão Sênior da EXPOZEBU.",
              sortOrder: 6,
            },
          ],
        },
        genealogy: {
          create: {
            fatherName: "TAJ MAHAL I",
            fatherRgd: "C2310",
            motherName: "GARÇA DA PEVA",
            motherRgd: "G1102",
            paternalGrandfatherName: "KARVADI IMP.",
            paternalGrandfatherRgd: "IND-1962",
            paternalGrandmotherName: "DANDI",
            paternalGrandmotherRgd: "C0890",
            maternalGrandfatherName: "KURUPATHY IMP.",
            maternalGrandfatherRgd: "IND-1962-K",
            maternalGrandmotherName: "PANAGPUR I",
            maternalGrandmotherRgd: "G0450",
            source: "ABCZ - Base Genealógica Oficial",
          },
        },
        images: {
          create: [
            {
              url: "https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?auto=format&fit=crop&w=800&q=80",
              caption: "Foto oficial de perfil - Ludy de Garça",
              sortOrder: 1,
              isMain: true,
            },
            {
              url: "https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80",
              caption: "Apresentação em pista",
              sortOrder: 2,
              isMain: false,
            },
          ],
        },
      },
    });
    console.log("LUDY criado com ID:", ludy.id);
  } else {
    console.log("LUDY já existe com ID:", existingLudy.id);
  }

  console.log("=== SEEDING CONCLUÍDO COM SUCESSO ===");
}

seed()
  .catch((e) => {
    console.error("Erro no seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
