import type { PrismaService } from '../src/prisma/prisma.service.js';

// Wipes job_postings and job_scores between tests. It checks which database it's actually
// connected to first, so a bad env can never wipe dev data.
export async function clearPostings(prisma: PrismaService): Promise<void> {
  const [{ name }] = await prisma.$queryRaw<{ name: string }[]>`
    SELECT current_database() AS name`;
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to clear "${name}": not a test database`);
  }
  await prisma.$executeRaw`TRUNCATE job_postings, job_scores RESTART IDENTITY`;
}
