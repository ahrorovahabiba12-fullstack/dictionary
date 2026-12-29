const fs = require('fs');
const { PrismaClient } = require('./generated/prisma');

const prisma = new PrismaClient();

async function main() {
  const words = await prisma.words.findMany({
    select: {
      value: true,
      dictionary: {
        select: { title: true }
      }
    },
    orderBy: { value: 'asc' }
  });

  const csv = [
    'word,dictionary',
    ...words.map(w =>
      `"${String(w.value).replace(/"/g, '""')}","${String(w.dictionary?.title || '').replace(/"/g, '""')}"`
    )
  ].join('\n');

  fs.writeFileSync('dictionary-words.csv', '\uFEFF' + csv, 'utf8');
  console.log(`Exported ${words.length} words.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
