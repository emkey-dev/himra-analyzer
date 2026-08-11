import { PrismaClient, UserRole } from '@prisma/client';

async function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const email = args[0] ?? 'demo@himra.ai';
  const roleArg = (args[1] ?? 'ADMIN').toUpperCase();
  const role =
    roleArg === 'EDITOR'
      ? UserRole.EDITOR
      : roleArg === 'USER'
        ? UserRole.USER
        : UserRole.ADMIN;

  const prisma = new PrismaClient();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    const users = await prisma.user.findMany({
      select: { email: true, role: true },
      take: 10,
      orderBy: { createdAt: 'asc' },
    });
    console.error(`User not found: ${email}`);
    console.error(
      'Known users:',
      users.map((user) => `${user.email} (${user.role})`).join(', ') || '(none)',
    );
    process.exit(1);
  }

  const user = await prisma.user.update({
    where: { email },
    data: { role },
    select: { id: true, email: true, role: true, displayName: true },
  });
  console.log(`Updated ${user.email} → role=${user.role}`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
