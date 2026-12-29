import * as fs from 'fs';
import { PrismaService } from './src/config/database/prisma.service';

async function main() {
  const prisma = new PrismaService();

  try {
    await prisma.$connect();

    const words = await prisma.words.findMany({
      select: {
        id: true,
        value: true,
        normalized_value: true,
        dictionary: {
          select: {
            title: true,
          },
        },
      },
      orderBy: {
        value: 'asc',
      },
    });

    const escapeCsv = (value: unknown) =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const rows = [
      ['id', 'word', 'normalized_word', 'dictionary'],
      ...words.map((word) => [
        word.id,
        word.value,
        word.normalized_value,
        word.dictionary?.title ?? '',
      ]),
    ];

    const csv = rows.map((row) => row.map(escapeCsv).join(',')).join('\n');

    fs.writeFileSync(
      'dictionary-words.csv',
      '\uFEFF' + csv,
      'utf8',
    );

    console.log(`Jami eksport qilingan so'zlar: ${words.length}`);
    console.log('Fayl: dictionary-words.csv');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Eksport xatosi:', error);
  process.exitCode = 1;
});
