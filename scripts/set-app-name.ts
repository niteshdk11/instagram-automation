import { prisma } from '../src/lib/db/prisma';

async function main() {
  console.log('Updating project name in neon_auth.project_config...');
  const count = await prisma.$executeRawUnsafe(
    "UPDATE neon_auth.project_config SET name = 'InitialTrust';"
  );
  console.log(`Successfully updated ${count} row(s) to 'InitialTrust'!`);
}

main()
  .catch((e) => {
    console.error('Error updating name:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
