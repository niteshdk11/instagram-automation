'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { authClient } from '@/lib/auth/client';
import { toast } from 'sonner';

export default function EmailVerificationCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams?.get('email') || '';

  const [email, setEmail] = useState(initialEmail);
  const [isEditingEmail, setIsEditingEmail] = useState(!initialEmail);
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
      setIsEditingEmail(false);
    }
  }, [initialEmail]);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // Focus first input on mount if email is set
  useEffect(() => {
    if (email && !isEditingEmail && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [email, isEditingEmail]);

  const handleOtpChange = (index: number, value: string) => {
    // Keep only numbers
    const cleanVal = value.replace(/\D/g, '');
    if (!cleanVal) {
      const newOtp = [...otp];
      newOtp[index] = '';
      setOtp(newOtp);
      return;
    }

    // Single character input
    const newOtp = [...otp];
    newOtp[index] = cleanVal[cleanVal.length - 1];
    setOtp(newOtp);
    setErrorMessage('');

    // Advance to next slot
    if (index < 5 && cleanVal) {
      inputRefs.current[index + 1]?.focus();
    }

    // If all slots are filled, trigger auto-submit
    const completeOtp = newOtp.join('');
    if (completeOtp.length === 6) {
      submitVerification(email, completeOtp);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').trim().replace(/\D/g, '').slice(0, 6);
    if (!pastedData) return;

    const newOtp = [...otp];
    for (let i = 0; i < 6; i++) {
      newOtp[i] = pastedData[i] || '';
    }
    setOtp(newOtp);
    setErrorMessage('');

    const lastFilledIndex = Math.min(pastedData.length, 5);
    inputRefs.current[lastFilledIndex]?.focus();

    if (pastedData.length === 6) {
      submitVerification(email, pastedData);
    }
  };

  const [isOtpExpired, setIsOtpExpired] = useState(false);

  const submitVerification = async (targetEmail: string, code: string) => {
    if (!targetEmail.trim()) {
      setErrorMessage('Please enter your email address.');
      setIsEditingEmail(true);
      return;
    }
    if (code.length < 6) {
      setErrorMessage('Please enter the complete 6-digit code.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    setIsOtpExpired(false);
    setSuccessMessage('');

    try {
      const res = await (authClient as any).emailOtp.verifyEmail({
        email: targetEmail.trim(),
        otp: code,
        fetchOptions: { throw: true },
      });

      setSuccessMessage('Email verified successfully! Redirecting...');
      toast.success('Email verified successfully!');

      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 1200);
    } catch (err: any) {
      console.error('Verification error:', err);
      const rawMsg = err?.message || err?.error?.message || '';
      const isExpired =
        rawMsg.toLowerCase().includes('expired') ||
        err?.code === 'otp_expired' ||
        err?.error === 'otp_expired';

      if (isExpired) {
        setIsOtpExpired(true);
        setErrorMessage('This verification code has expired (codes expire after 10 minutes).');
        toast.error('Verification code expired. Please request a new code.');
      } else {
        setIsOtpExpired(false);
        const friendlyMsg =
          rawMsg.toLowerCase().includes('invalid') || rawMsg.toLowerCase().includes('incorrect')
            ? 'Incorrect verification code. Please check your email and try again.'
            : rawMsg || 'Verification failed. Please check your code and try again.';
        setErrorMessage(friendlyMsg);
        toast.error(friendlyMsg);
      }

      // Reset OTP inputs and focus first slot so user can enter new code immediately
      setOtp(['', '', '', '', '', '']);
      setIsSubmitting(false);
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 50);
    }
  };

  const handleResend = async () => {
    if (!email.trim() || resendCooldown > 0) return;

    try {
      setResendCooldown(45);
      setErrorMessage('');
      setIsOtpExpired(false);
      await (authClient as any).emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: 'email-verification',
        fetchOptions: { throw: true },
      });
      toast.success('A new 6-digit verification code has been sent to your email!');
      setOtp(['', '', '', '', '', '']);
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 50);
    } catch (err: any) {
      console.error('Resend error:', err);
      toast.error(err?.message || 'Failed to resend verification code.');
      setResendCooldown(0);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto p-6 sm:p-8 rounded-2xl bg-[#0e0f12] border border-[#1e2026] shadow-2xl">
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#16171b] border border-[#1e2026] text-[#00e599] mb-4 shadow-[0_0_20px_rgba(0,229,153,0.15)]">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-white tracking-tight">Verify Your Email</h2>
        <p className="text-sm text-[#8a8f98] mt-1.5">
          Enter the 6-digit verification code sent to:
        </p>

        {isEditingEmail ? (
          <div className="mt-3 flex items-center gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="flex-1 px-3 py-1.5 rounded-lg bg-[#121316] border border-[#1e2026] text-sm text-white focus:outline-none focus:border-[#00e599]"
            />
            <button
              type="button"
              onClick={() => {
                if (email.trim()) setIsEditingEmail(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#18191e] border border-[#1e2026] text-xs font-semibold text-white hover:bg-[#20222a]"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#141519] border border-[#1e2026]">
            <span className="text-xs font-medium text-white">{email || 'No email provided'}</span>
            <button
              type="button"
              onClick={() => setIsEditingEmail(true)}
              className="text-[11px] text-[#00e599] hover:underline"
            >
              Change
            </button>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-950/40 border border-red-800/60 text-red-300 text-xs text-center font-medium flex flex-col items-center gap-2.5">
          <span>{errorMessage}</span>
          {isOtpExpired && (
            <button
              type="button"
              onClick={handleResend}
              disabled={resendCooldown > 0}
              className="px-3.5 py-1.5 rounded-lg bg-[#00e599] text-black font-semibold text-xs hover:bg-[#00c584] transition-colors cursor-pointer disabled:opacity-50"
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Send Fresh Code Now'}
            </button>
          )}
        </div>
      )}

      {successMessage && (
        <div className="mb-5 p-3 rounded-lg bg-[#00e599]/10 border border-[#00e599]/40 text-[#00e599] text-xs text-center font-medium">
          {successMessage}
        </div>
      )}

      {/* 6 Digit Inputs */}
      <div className="flex justify-center gap-2.5 sm:gap-3 mb-6">
        {otp.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={1}
            value={digit}
            onChange={(e) => handleOtpChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            disabled={isSubmitting}
            className="w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-bold bg-[#121316] border border-[#1e2026] text-white rounded-xl focus:outline-none focus:border-[#00e599] focus:ring-1 focus:ring-[#00e599] transition-all disabled:opacity-50"
          />
        ))}
      </div>

      <button
        type="button"
        disabled={isSubmitting || otp.join('').length < 6}
        onClick={() => submitVerification(email, otp.join(''))}
        className="w-full py-3 px-4 rounded-xl bg-[#00e599] text-black font-semibold text-sm hover:bg-[#00c584] transition-all shadow-[0_0_20px_rgba(0,229,153,0.25)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
      >
        {isSubmitting ? (
          <>
            <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
            <span>Verifying...</span>
          </>
        ) : (
          'Verify Code'
        )}
      </button>

      <div className="mt-6 flex flex-col items-center gap-3 text-xs text-[#8a8f98]">
        <div>
          Didn&apos;t receive the code?{' '}
          <button
            type="button"
            disabled={resendCooldown > 0}
            onClick={handleResend}
            className="text-[#00e599] font-medium hover:underline disabled:opacity-40 disabled:no-underline cursor-pointer"
          >
            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
          </button>
        </div>

        <Link
          href="/auth/sign-in"
          className="text-[#8a8f98] hover:text-white transition-colors"
        >
          ← Back to Sign In
        </Link>
      </div>
    </div>
  );
}
