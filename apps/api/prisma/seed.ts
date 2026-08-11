import { NouchiDetectionKind, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/** Starter Nouchi lexicon — educational seed, not exhaustive. */
const ENTRIES: Array<{
  term: string;
  aliases?: string[];
  glossFr: string;
  glossEn: string;
  category: string;
  kind?: NouchiDetectionKind;
  notes?: string;
}> = [
  {
    term: 'go',
    aliases: ['gos'],
    glossFr: 'fille / petite amie',
    glossEn: 'girl / girlfriend',
    category: 'people',
  },
  {
    term: 'môgô',
    aliases: ['mogo', 'mogos', 'môgôs'],
    glossFr: 'pote / gars',
    glossEn: 'buddy / guy',
    category: 'people',
  },
  {
    term: 'bra',
    aliases: ['bras'],
    glossFr: 'frère / pote (adresse)',
    glossEn: 'bro / mate',
    category: 'people',
    kind: NouchiDetectionKind.POTENTIAL,
    notes: 'Ambiguous with French “bras”; marked POTENTIAL.',
  },
  {
    term: 'yako',
    glossFr: 'courage / condoléances légères',
    glossEn: 'hang in there / sorry',
    category: 'interjection',
  },
  {
    term: 'drap',
    aliases: ["c'est drap", 'cest drap'],
    glossFr: 'problème / galère',
    glossEn: 'trouble / mess',
    category: 'situation',
  },
  {
    term: 'enjailler',
    aliases: ['enjayé', 'enjaye', 'enjaillé', 'enjaille'],
    glossFr: "s'amuser / kiffer",
    glossEn: 'to enjoy / have fun',
    category: 'verb',
  },
  {
    term: 'farot',
    aliases: ['faroter', 'farote'],
    glossFr: 'frimeur / se la jouer',
    glossEn: 'show-off',
    category: 'attitude',
  },
  {
    term: 'gbalié',
    aliases: ['gbalie', 'gbali'],
    glossFr: 'menteur / raconter des histoires',
    glossEn: 'liar / tall tales',
    category: 'attitude',
  },
  {
    term: 'gbonhi',
    aliases: ['gboni'],
    glossFr: 'bande / crew',
    glossEn: 'crew / gang (colloquial)',
    category: 'people',
  },
  {
    term: 'kpata',
    glossFr: 'classe / stylé',
    glossEn: 'stylish / sharp',
    category: 'quality',
  },
  {
    term: 'wôrô-wôrô',
    aliases: ['woro-woro', 'woroworo', 'wôrô wôrô'],
    glossFr: 'taxi collectif abidjanais',
    glossEn: 'Abidjan shared taxi',
    category: 'place',
  },
  {
    term: 'djassa',
    glossFr: 'marché / lieu populaire à Abidjan',
    glossEn: 'market / popular Abidjan spot',
    category: 'place',
  },
  {
    term: 'choco',
    glossFr: 'cool / agréable (familier)',
    glossEn: 'cool / nice',
    category: 'quality',
    kind: NouchiDetectionKind.POTENTIAL,
  },
  {
    term: 'on dit quoi',
    aliases: ['onditquoi'],
    glossFr: 'salut / ça va ?',
    glossEn: "what's up?",
    category: 'greeting',
  },
  {
    term: 'sôrô',
    aliases: ['soro'],
    glossFr: 'argent',
    glossEn: 'money',
    category: 'everyday',
  },
  {
    term: 'bôrô',
    aliases: ['boro'],
    glossFr: 'sac / poche',
    glossEn: 'bag',
    category: 'everyday',
  },
  {
    term: 'kpakpato',
    glossFr: 'rumeur / ragot',
    glossEn: 'gossip',
    category: 'speech',
  },
  {
    term: 'gninin',
    aliases: ['gniin'],
    glossFr: 'dormir / sieste',
    glossEn: 'to sleep / nap',
    category: 'verb',
  },
  {
    term: 'gaou',
    glossFr: 'naïf / se faire avoir',
    glossEn: 'naive / get played',
    category: 'attitude',
  },
  {
    term: 'boucantier',
    aliases: ['boucan', 'boucane'],
    glossFr: 'ambianceur / faire le buzz',
    glossEn: 'hype person / make noise',
    category: 'attitude',
  },
];

function normalizeTerm(value: string): string {
  return value
    .normalize('NFC')
    .toLowerCase()
    .replace(/['’`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

async function main() {
  for (const entry of ENTRIES) {
    const normalized = normalizeTerm(entry.term);
    const aliases = (entry.aliases ?? [])
      .map(normalizeTerm)
      .filter((alias) => alias && alias !== normalized);

    await prisma.nouchiLexicon.upsert({
      where: { normalized },
      create: {
        term: entry.term,
        normalized,
        aliases,
        glossFr: entry.glossFr,
        glossEn: entry.glossEn,
        category: entry.category,
        kind: entry.kind ?? NouchiDetectionKind.DETECTED,
        notes: entry.notes,
        active: true,
      },
      update: {
        term: entry.term,
        aliases,
        glossFr: entry.glossFr,
        glossEn: entry.glossEn,
        category: entry.category,
        kind: entry.kind ?? NouchiDetectionKind.DETECTED,
        notes: entry.notes,
        active: true,
      },
    });
  }

  const count = await prisma.nouchiLexicon.count({ where: { active: true } });
  console.log(`Nouchi lexicon seeded (${count} active entries)`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
