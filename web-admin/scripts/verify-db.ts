import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=== VERIFICANDO BANCO DE DADOS ===");
  const count = await prisma.animal.count();
  console.log(`Total de animais no banco: ${count}`);

  const animals = await prisma.animal.findMany({
    include: {
      measurements: true,
      awards: true,
      genealogy: true,
      images: true,
    },
  });

  for (const a of animals) {
    console.log(`\n- [${a.id}] ${a.name} (Alt: ${a.alternativeName || "null"}) | RGD: ${a.rgd || "null"} | Linhagem: ${a.lineage || "null"}`);
    if (a.measurements) {
      console.log(`  Medidas: Altura Ant: ${a.measurements.frontHeightCm}cm | Peso: ${a.measurements.maxWeightKg}kg`);
    }
    if (a.awards && a.awards.length > 0) {
      console.log(`  Premiações: ${a.awards.length} cadastradas`);
    }
    if (a.genealogy) {
      console.log(`  Genealogia: Pai=${a.genealogy.fatherName} | Mãe=${a.genealogy.motherName}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
