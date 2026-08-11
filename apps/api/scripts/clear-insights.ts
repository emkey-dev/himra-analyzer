import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
prisma.aIInsight.deleteMany()
  .then((r) => console.log('deleted', r.count))
  .finally(() => prisma.$disconnect());
