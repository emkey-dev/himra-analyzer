import { PrismaClient } from '@prisma/client';
import { matchNouchiInSegments } from '../src/nouchi/nouchi-matcher';

async function main() {
  const prisma = new PrismaClient();
  const lexicon = await prisma.nouchiLexicon.findMany({ where: { active: true } });
  const matches = matchNouchiInSegments(
    [
      {
        id: 's1',
        start: 0,
        end: 5,
        text: "On dit quoi bra, c'est drap avec la go au djassa",
      },
    ],
    lexicon.map((entry) => ({
      id: entry.id,
      term: entry.term,
      normalized: entry.normalized,
      aliases: entry.aliases,
      kind: entry.kind,
    })),
  );
  console.log(
    'smoke_matches',
    matches.map((match) => `${match.normalizedForm}:${match.kind}`).join(', '),
  );
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
