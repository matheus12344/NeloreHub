import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const animals = await prisma.animal.findMany({
    include: {
      images: {
        orderBy: { sortOrder: 'asc' }
      }
    }
  });

  console.log(`Checking ${animals.length} animals...`);
  let updatedCount = 0;

  for (const animal of animals) {
    const urlsFromImages = animal.images.map(img => img.url).filter(Boolean);
    let urlsFromGallery: string[] = [];
    try {
      urlsFromGallery = JSON.parse(animal.gallery || '[]');
    } catch {
      urlsFromGallery = [];
    }

    const allUrls = Array.from(new Set([
      ...(animal.imageUrl ? [animal.imageUrl] : []),
      ...urlsFromImages,
      ...urlsFromGallery
    ].filter(Boolean)));

    if (allUrls.length > 0) {
      await prisma.animal.update({
        where: { id: animal.id },
        data: {
          gallery: JSON.stringify(allUrls)
        }
      });
      console.log(`✓ Animal "${animal.name}" updated with ${allUrls.length} photos in gallery.`);
      updatedCount++;
    }
  }

  console.log(`Sync complete! ${updatedCount} animals updated.`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
