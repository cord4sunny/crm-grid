'use client';

import React, { useState } from 'react';
import { Building2, Loader2, ArrowLeft, Mail, KeyRound, Shield } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.5, delay: i * 0.08, ease: [0.25, 0.46, 0.45, 0.94] },
  }),
};

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Something went wrong');
      }
      setSent(true);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel — Branding */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[50%] relative bg-gradient-to-br from-slate-700 via-slate-800 to-gray-900 overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }} />
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-violet-500/5 rounded-full blur-3xl" />

        <div className="relative flex flex-col justify-between w-full p-12 xl:p-16">
          {/* Logo */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <Link href="/" className="flex items-center gap-3">
              <div className="w-11 h-11 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center text-white border border-white/10">
                <Building2 size={22} />
              </div>
              <span className="text-xl font-extrabold text-white tracking-tight">
                CRM Grid
              </span>
            </Link>
          </motion.div>

          {/* Center content */}
          <div className="flex-1 flex flex-col justify-center py-12">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="w-20 h-20 bg-white/10 backdrop-blur-sm rounded-3xl flex items-center justify-center mb-8 border border-white/5"
            >
              <KeyRound size={36} className="text-indigo-300" />
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-3xl xl:text-4xl font-black text-white leading-tight mb-4"
            >
              Don&apos;t worry,{' '}
              <span className="text-indigo-300">it happens</span>
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="text-gray-400 text-base font-medium leading-relaxed max-w-md"
            >
              We&apos;ll send you a secure link to reset your password. You&apos;ll be back in your workspace in no time.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className="mt-10 space-y-4"
            >
              {[
                { icon: <Mail size={18} />, text: 'Check your inbox for the reset link' },
                { icon: <Shield size={18} />, text: 'Link expires in 1 hour for security' },
                { icon: <KeyRound size={18} />, text: 'Choose a strong, unique password' },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="w-9 h-9 bg-white/10 rounded-xl flex items-center justify-center text-gray-400 border border-white/5">
                    {item.icon}
                  </div>
                  <span className="text-sm font-medium text-gray-400">{item.text}</span>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Bottom */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="text-xs text-gray-600 font-medium"
          >
            Need help? Contact support@crmgrid.com
          </motion.p>
        </div>
      </div>

      {/* Right Panel — Form */}
      <div className="flex-1 flex items-center justify-center bg-white p-6 sm:p-8">
        <div className="w-full max-w-[420px]">
          {/* Mobile logo */}
          <div className="lg:hidden text-center mb-8">
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="w-11 h-11 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200/50">
                <Building2 size={22} />
              </div>
              <span className="text-xl font-extrabold text-gray-900 tracking-tight">
                CRM <span className="text-indigo-600">Grid</span>
              </span>
            </Link>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-8"
          >
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              Reset your password
            </h1>
            <p className="text-gray-500 mt-2 font-medium text-sm">
              {sent
                ? 'Check your email for a reset link'
                : "Enter your email and we'll send you a reset link"}
            </p>
          </motion.div>

          <div className="space-y-6">
            {sent ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-center">
                  <div className="w-20 h-20 bg-green-50 rounded-3xl flex items-center justify-center">
                    <Mail size={32} className="text-green-600" />
                  </div>
                </div>
                <div className="text-center space-y-2 bg-gray-50 rounded-2xl p-6 border border-gray-100">
                  <p className="text-sm text-gray-600 font-medium">
                    If an account exists for <span className="font-bold text-gray-900">{email}</span>,
                    you&apos;ll receive a password reset link shortly.
                  </p>
                  <p className="text-xs text-gray-400 font-medium">
                    The link will expire in 1 hour. Check your spam folder if you don&apos;t see it.
                  </p>
                </div>
                <button
                  onClick={() => { setSent(false); setEmail(''); }}
                  className="w-full py-3.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-bold hover:bg-gray-200 transition-all"
                >
                  Send another link
                </button>
              </motion.div>
            ) : (
              <>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3.5 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 font-medium"
                  >
                    {error}
                  </motion.div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={1}>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      className="w-full px-4 py-3.5 bg-gray-50/80 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                      placeholder="you@company.com"
                    />
                  </motion.div>

                  <motion.button
                    variants={fadeUp}
                    initial="hidden"
                    animate="visible"
                    custom={2}
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-bold hover:from-indigo-700 hover:to-violet-700 transition-all shadow-lg shadow-indigo-200/50 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Sending...
                      </>
                    ) : (
                      'Send Reset Link'
                    )}
                  </motion.button>
                </form>
              </>
            )}

            <motion.p
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={3}
              className="text-center text-sm text-gray-500 font-medium"
            >
              <Link href="/login" className="text-indigo-600 font-bold hover:text-indigo-700 inline-flex items-center gap-1.5 transition-colors">
                <ArrowLeft size={14} />
                Back to Sign In
              </Link>
            </motion.p>
          </div>
        </div>
      </div>
    </div>
  );
}
