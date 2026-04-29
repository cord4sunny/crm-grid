'use client';

import React, { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Building2, Loader2, Eye, EyeOff, ArrowRight, Check, Zap, Users, BarChart3, Shield } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.5, delay: i * 0.08, ease: [0.25, 0.46, 0.45, 0.94] },
  }),
};

const perks = [
  'Free 14-day trial, no credit card',
  'Full access to all features',
  'Unlimited leads during trial',
  'Cancel anytime, no questions asked',
];

const highlights = [
  { icon: <Zap size={20} />, title: 'Instant Setup', desc: 'Go live in under 5 minutes' },
  { icon: <Users size={20} />, title: 'Team Ready', desc: 'Invite your whole team' },
  { icon: <BarChart3 size={20} />, title: 'Smart Analytics', desc: 'Insights from day one' },
  { icon: <Shield size={20} />, title: 'Secure', desc: 'Enterprise-grade encryption' },
];

export default function RegisterPage() {
  const { register, login } = useAuth();
  const router = useRouter();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    orgName: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleChange = (field) => (e) => {
    setFormData(prev => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(formData.firstName, formData.lastName, formData.email, formData.password, formData.orgName);
      await login(formData.email, formData.password);
      router.push('/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = () => {
    setGoogleLoading(true);
    setError('');
    window.location.href = '/api/auth/google';
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel — Branding */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[50%] relative bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-700 overflow-hidden">
        {/* Background pattern */}
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.08) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }} />
        <div className="absolute top-0 left-0 w-96 h-96 bg-white/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-3xl" />

        <div className="relative flex flex-col justify-between w-full p-12 xl:p-16">
          {/* Logo */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <Link href="/" className="flex items-center gap-3">
              <div className="w-11 h-11 bg-white/15 backdrop-blur-sm rounded-xl flex items-center justify-center text-white border border-white/10">
                <Building2 size={22} />
              </div>
              <span className="text-xl font-extrabold text-white tracking-tight">
                CRM Grid
              </span>
            </Link>
          </motion.div>

          {/* Center content */}
          <div className="flex-1 flex flex-col justify-center py-12">
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-3xl xl:text-4xl font-black text-white leading-tight mb-4"
            >
              Start closing more deals{' '}
              <span className="text-violet-200">today</span>
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-indigo-100/80 text-base font-medium leading-relaxed mb-10 max-w-md"
            >
              Join thousands of sales teams who use CRM Grid to streamline their workflow and boost revenue.
            </motion.p>

            {/* Highlights grid */}
            <div className="grid grid-cols-2 gap-4 mb-10">
              {highlights.map((h, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.4 + i * 0.1 }}
                  className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/5"
                >
                  <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-white mb-3">
                    {h.icon}
                  </div>
                  <p className="text-sm font-bold text-white">{h.title}</p>
                  <p className="text-xs text-indigo-200/70 font-medium mt-0.5">{h.desc}</p>
                </motion.div>
              ))}
            </div>

            {/* Perks checklist */}
            <div className="space-y-3">
              {perks.map((perk, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, delay: 0.8 + i * 0.08 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-5 h-5 rounded-full bg-green-400/20 flex items-center justify-center">
                    <Check size={12} className="text-green-300" />
                  </div>
                  <span className="text-sm font-medium text-white/80">{perk}</span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Bottom stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1 }}
            className="flex items-center gap-8"
          >
            {[
              { val: '2,500+', label: 'Teams' },
              { val: '12M+', label: 'Leads Managed' },
              { val: '98%', label: 'Satisfaction' },
            ].map((s, i) => (
              <div key={i}>
                <p className="text-2xl font-black text-white">{s.val}</p>
                <p className="text-xs text-indigo-200/60 font-semibold">{s.label}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Right Panel — Form */}
      <div className="flex-1 flex items-center justify-center bg-white p-6 sm:p-8 overflow-y-auto">
        <div className="w-full max-w-[440px] py-8">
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
              Create your account
            </h1>
            <p className="text-gray-500 mt-2 font-medium text-sm">
              Get started free — no credit card required
            </p>
          </motion.div>

          <div className="space-y-5">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3.5 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 font-medium"
              >
                {error}
              </motion.div>
            )}

            <motion.button
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0}
              type="button"
              onClick={handleGoogleSignup}
              disabled={googleLoading}
              className="w-full py-3.5 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-50 hover:border-gray-300 transition-all flex items-center justify-center gap-3 disabled:opacity-50 shadow-sm"
            >
              {googleLoading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              {googleLoading ? 'Redirecting...' : 'Sign up with Google'}
            </motion.button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-4 text-gray-400 font-bold tracking-widest">or</span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={1} className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">First Name</label>
                  <input
                    type="text"
                    value={formData.firstName}
                    onChange={handleChange('firstName')}
                    required
                    className="w-full px-4 py-3.5 bg-gray-50/80 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                    placeholder="John"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Last Name</label>
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={handleChange('lastName')}
                    required
                    className="w-full px-4 py-3.5 bg-gray-50/80 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                    placeholder="Doe"
                  />
                </div>
              </motion.div>

              <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={2}>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Organization Name</label>
                <input
                  type="text"
                  value={formData.orgName}
                  onChange={handleChange('orgName')}
                  required
                  className="w-full px-4 py-3.5 bg-gray-50/80 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                  placeholder="Acme Inc."
                />
              </motion.div>

              <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={3}>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={handleChange('email')}
                  required
                  className="w-full px-4 py-3.5 bg-gray-50/80 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all"
                  placeholder="you@company.com"
                />
              </motion.div>

              <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={4}>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={handleChange('password')}
                    required
                    minLength={8}
                    className="w-full px-4 py-3.5 bg-gray-50/80 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all pr-12"
                    placeholder="Min. 8 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </motion.div>

              <motion.button
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={5}
                type="submit"
                disabled={loading}
                className="group w-full py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl text-sm font-bold hover:from-indigo-700 hover:to-violet-700 transition-all shadow-lg shadow-indigo-200/50 disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Creating account...
                  </>
                ) : (
                  <>
                    Create Account
                    <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </motion.button>
            </form>

            <motion.p variants={fadeUp} initial="hidden" animate="visible" custom={6} className="text-center text-sm text-gray-500 font-medium">
              Already have an account?{' '}
              <Link href="/login" className="text-indigo-600 font-bold hover:text-indigo-700 transition-colors">
                Sign in
              </Link>
            </motion.p>

            <motion.p variants={fadeUp} initial="hidden" animate="visible" custom={7} className="text-center text-xs text-gray-400 font-medium">
              By creating an account, you agree to our{' '}
              <a href="#" className="text-gray-500 underline hover:text-gray-700">Terms of Service</a>
              {' '}and{' '}
              <a href="#" className="text-gray-500 underline hover:text-gray-700">Privacy Policy</a>
            </motion.p>
          </div>
        </div>
      </div>
    </div>
  );
}
