import { PrismaService } from './src/config/database/prisma.service';

async function main() {
  const prisma = new PrismaService();

  try {
    await prisma.$connect();

    const dictionaries = await prisma.dictionaries.findMany({
      select: {
        id: true,
        title: true,
      },
    });

    const partsOfSpeech = await prisma.parts_of_speech.findMany({
      select: {
        id: true,
        title: true,
        language_id: true,
      },
      orderBy: {
        id: 'asc',
      },
    });

    console.log('\n=== DICTIONARIES ===');
    console.log(JSON.stringify(dictionaries, null, 2));

    console.log('\n=== PARTS OF SPEECH ===');
    console.log(JSON.stringify(partsOfSpeech, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
