import { auth } from '@/lib/auth/neon';
import { NextResponse } from 'next/server';

const authProxy = auth.middleware({ loginUrl: '/auth/sign-in' });

export function proxy(request: Parameters<typeof authProxy>[0]) {
  const pathname = request.nextUrl.pathname;

  // Keep auth callbacks and uptime probes reachable without a session.
  if (pathname.startsWith('/auth/') || pathname === '/api/health') {
    return NextResponse.next();
  }

  return authProxy(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
