'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, XCircle, AlertCircle, Building2, Loader2 } from 'lucide-react';

const statusConfig = {
  success: {
    icon: CheckCircle2,
    iconColor: 'text-green-500',
    iconBg: 'bg-green-50',
    title: 'Email Verified Successfully!',
    message: 'Your email has been verified. You can now sign in to your CRM Grid account.',
    showLogin: true,
  },
  expired: {
    icon: AlertCircle,
    iconColor: 'text-amber-500',
    iconBg: 'bg-amber-50',
    title: 'Link Expired',
    message: 'This verification link has expired or has already been used. Please request a new one.',
    showLogin: true,
  },
  invalid: {
    icon: XCircle,
    iconColor: 'text-red-500',
    iconBg: 'bg-red-50',
    title: 'Invalid Link',
    message: 'This verification link is invalid. Please check your email and try again.',
    showLogin: true,
  },
  error: {
    icon: XCircle,
    iconColor: 'text-red-500',
    iconBg: 'bg-red-50',
    title: 'Something Went Wrong',
    message: 'We couldn\'t verify your email. Please try again later or contact support.',
    showLogin: true,
  },
};

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const status = searchParams.get('status') || 'invalid';
  const config = statusConfig[status] || statusConfig.invalid;
  const Icon = config.icon;

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 text-center">
      <div className={`w-16 h-16 ${config.iconBg} rounded-full flex items-center justify-center mx-auto mb-6`}>
        <Icon size={32} className={config.iconColor} />
      </div>

      <h1 className="text-2xl font-black text-gray-900 tracking-tight mb-3">
        {config.title}
      </h1>

      <p className="text-gray-500 font-medium mb-8">
        {config.message}
      </p>

      {config.showLogin && (
        <Link
          href="/login"
          className="inline-block w-full py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"
        >
          {status === 'success' ? 'Sign In to Your Account' : 'Back to Sign In'}
        </Link>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-4 shadow-lg shadow-indigo-200">
            <Building2 size={28} />
          </div>
        </div>

        <Suspense
          fallback={
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 text-center">
              <Loader2 size={32} className="animate-spin text-indigo-600 mx-auto" />
            </div>
          }
        >
          <VerifyEmailContent />
        </Suspense>
      </div>
    </div>
  );
}
