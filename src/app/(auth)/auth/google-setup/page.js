'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Building2, Loader2 } from 'lucide-react';
import { setAccessToken } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

function GoogleSetupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hydrateSession } = useAuth();
  const [orgName, setOrgName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [userName, setUserName] = useState('');

  const token = searchParams.get('token');

  useEffect(() => {
    if (!token) {
      router.push('/login');
      return;
    }
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (payload.purpose !== 'google_setup') {
        router.push('/login');
        return;
      }
      setUserName(payload.firstName || '');
    } catch {
      router.push('/login');
    }
  }, [token, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!orgName.trim()) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/google/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, orgName: orgName.trim() }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to create account');
      }

      const data = await res.json();
      setAccessToken(data.accessToken);

      const success = await hydrateSession();
      if (success) {
        router.push('/dashboard');
      } else {
        router.push('/login');
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  if (!token) return null;

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-4 shadow-lg shadow-indigo-200">
            <Building2 size={28} />
          </div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">
            Welcome{userName ? `, ${userName}` : ''}!
          </h1>
          <p className="text-gray-500 mt-2 font-medium">
            One last step — name your organization
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-2">
                Organization Name
              </label>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                required
                autoFocus
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                placeholder="e.g. Acme Inc."
              />
              <p className="text-xs text-gray-400 mt-2">
                This is the name of your company or team workspace.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || !orgName.trim()}
              className="w-full py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              {loading ? 'Setting up...' : 'Continue'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function GoogleSetupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <Loader2 size={32} className="animate-spin text-indigo-600" />
        </div>
      }
    >
      <GoogleSetupForm />
    </Suspense>
  );
}
