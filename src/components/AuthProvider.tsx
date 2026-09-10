'use client';

import { NeonAuthUIProvider } from '@neondatabase/auth-ui';
import { authClient } from '@/lib/auth/client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const handleToast = (props: {
    variant?: any;
    message?: string;
  }) => {
    const { variant = 'default', message } = props || {};
    const msgText = typeof message === 'string' ? message : '';
    if (
      msgText.toLowerCase().includes('email verification required') ||
      msgText.toLowerCase().includes('verify your email')
    ) {
      const emailInput = document.querySelector(
        'input[type="email"], input[name="email"]'
      ) as HTMLInputElement;
      const email = emailInput?.value || '';
      router.push(
        `/auth/email-verification${email ? `?email=${encodeURIComponent(email)}` : ''}`
      );
      toast.info('Please enter the verification code sent to your email.');
      return;
    }

    if (!message) return;

    if (variant === 'error') {
      toast.error(message);
    } else if (variant === 'success') {
      toast.success(message);
    } else if (variant === 'info') {
      toast.info(message);
    } else if (variant === 'warning') {
      toast.warning(message);
    } else {
      toast(message);
    }
  };

  return (
    <NeonAuthUIProvider
      authClient={authClient}
      navigate={router.push}
      replace={router.replace}
      onSessionChange={() => router.refresh()}
      social={{ providers: ['google'] }}
      account={{ basePath: '/profile' }}
      changeEmail={false}
      emailVerification={{ otp: true }}
      toast={handleToast}
      redirectTo="/dashboard"
      Link={Link}
      defaultTheme="dark"
    >
      {children}
    </NeonAuthUIProvider>
  );
}
