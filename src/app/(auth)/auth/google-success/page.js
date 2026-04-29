'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { setAccessToken } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Loader2 } from 'lucide-react';

function GoogleSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hydrateSession } = useAuth();
  const [error, setError] = useState('');
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const token = searchParams.get('token');

    if (!token) {
      setError('Authentication failed. No token received.');
      setTimeout(() => router.push('/login'), 2000);
      return;
    }

    setAccessToken(token);

    hydrateSession().then((success) => {
      if (success) {
        router.push('/dashboard');
      } else {
        setError('Failed to load session. Please try logging in again.');
        setTimeout(() => router.push('/login'), 2000);
      }
    });
  }, [searchParams, router, hydrateSession]);

  if (error) {
    return (
      <div className="p-4 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 font-medium">
        {error}
      </div>
    );
  }

  return (
    <>
      <Loader2 size={32} className="animate-spin text-indigo-600 mx-auto mb-4" />
      <p className="text-gray-600 font-medium">Signing you in with Google...</p>
    </>
  );
}

export default function GoogleSuccessPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="text-center">
        <Suspense
          fallback={
            <>
              <Loader2 size={32} className="animate-spin text-indigo-600 mx-auto mb-4" />
              <p className="text-gray-600 font-medium">Signing you in with Google...</p>
            </>
          }
        >
          <GoogleSuccessContent />
        </Suspense>
      </div>
    </div>
  );
}
