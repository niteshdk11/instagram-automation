import { auth } from './neon';
import { prisma } from '@/lib/db/prisma';

/**
 * Server-side auth guard. Call inside API route handlers.
 * Returns { userId } on success, throws 'Unauthorized' on failure.
 *
 * Ensures the user record in public."User" exists with the same ID as Neon Auth.
 */
export async function requireAuth(): Promise<{ userId: string }> {
  const { data: session } = await auth.getSession();

  if (!session?.user?.id) {
    throw new Error('Unauthorized');
  }

  const userId = session.user.id;

  // Ensure user is synced to public."User" so foreign keys and Prisma relations always succeed
  try {
    await prisma.user.upsert({
      where: { id: userId },
      update: {
        name: session.user.name || undefined,
        email: session.user.email || undefined,
        image: session.user.image || undefined,
      },
      create: {
        id: userId,
        name: session.user.name || null,
        email: session.user.email || '',
        image: session.user.image || null,
      },
    });
  } catch (err) {
    console.warn('User sync check error (non-fatal):', err);
  }

  return { userId };
}
