import { auth } from '@/lib/auth/neon';
import { NextResponse } from 'next/server';

const authProxy = auth.middleware({ loginUrl: '/auth/sign-in' });

export function proxy(request: Parameters<typeof authProxy>[0]) {
  const pathname = request.nextUrl.pathname;

  // Never redirect auth routes (like /auth/email-verification, /auth/reset-password) to sign-in
  if (pathname.startsWith('/auth/')) {
    return NextResponse.next();
  }

  return authProxy(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
