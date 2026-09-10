'use client';

import React, { useState, useEffect, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import EmailVerificationCard from '@/components/EmailVerificationCard';

const AuthView = dynamic(
  () => import('@neondatabase/auth-ui').then((mod) => mod.AuthView),
  { ssr: false }
);

function AuthContent() {
  const params = useParams();

  const path = Array.isArray(params?.path)
    ? params.path[0]
    : typeof params?.path === 'string'
      ? params.path
      : 'sign-in';

  if (path === 'email-verification') {
    return <EmailVerificationCard />;
  }

  return (
    <div className="w-full flex flex-col items-center">
      <AuthView path={path} />

      {path === 'sign-in' && (
        <div className="mt-4 text-center">
          <Link
            href="/auth/email-verification"
            className="text-xs text-[#8a8f98] hover:text-[#00e599] transition-colors inline-flex items-center gap-1"
          >
            <span>Have a verification code?</span>
            <span className="text-[#00e599] font-medium hover:underline">Verify email here →</span>
          </Link>
        </div>
      )}
    </div>
  );
}

export default function AuthPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-4 bg-[#08080a] text-[#f4f4f6]">
      <div className="w-full max-w-md flex flex-col items-center">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-2.5 h-2.5 rounded-full bg-[#00e599] shadow-[0_0_12px_#00e599]"></div>
          <span className="text-xl font-bold text-white tracking-tight">InitialTrust</span>
        </div>

        {!mounted ? (
          <div className="w-full min-h-[400px] flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-[#00e599] border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : (
          <Suspense fallback={
            <div className="w-full min-h-[400px] flex items-center justify-center">
              <div className="w-6 h-6 border-2 border-[#00e599] border-t-transparent rounded-full animate-spin"></div>
            </div>
          }>
            <AuthContent />
          </Suspense>
        )}
      </div>
    </main>
  );
}
