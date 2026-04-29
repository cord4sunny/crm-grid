'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { apiFetch } from '@/lib/api';
import { Building2, Users, FolderKanban, ArrowRight, Loader2, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function OnboardingWizard({ onComplete }) {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [teamName, setTeamName] = useState('');
  const [projectName, setProjectName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleNext = () => {
    if (!teamName.trim()) return;
    setError('');
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!projectName.trim()) return;

    setLoading(true);
    setError('');

    try {
      const res = await apiFetch('/api/onboarding/setup', {
        method: 'POST',
        body: JSON.stringify({
          teamName: teamName.trim(),
          projectName: projectName.trim(),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Setup failed');
      }

      setStep(3);
      setTimeout(() => {
        onComplete();
      }, 1500);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && step === 1) {
      e.preventDefault();
      handleNext();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-4 shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30">
            <Building2 size={28} />
          </div>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">
            {step === 3 ? 'All Set!' : `Welcome${user?.firstName ? `, ${user.firstName}` : ''}!`}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2 font-medium">
            {step === 1 && "Let's set up your workspace in just 2 steps"}
            {step === 2 && 'Almost done! Create your first project'}
            {step === 3 && 'Your workspace is ready to go'}
          </p>
        </div>

        {/* Progress Steps */}
        {step !== 3 && (
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
              step >= 1 ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300' : 'bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500'
            }`}>
              <Users size={14} />
              Team
            </div>
            <div className="w-8 h-0.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div className={`h-full bg-indigo-500 transition-all duration-500 ${step >= 2 ? 'w-full' : 'w-0'}`} />
            </div>
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
              step >= 2 ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300' : 'bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500'
            }`}>
              <FolderKanban size={14} />
              Project
            </div>
          </div>
        )}

        {/* Card */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm p-8">
          {error && (
            <div className="mb-5 p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl text-sm text-red-600 dark:text-red-400 font-medium">
              {error}
            </div>
          )}

          <AnimatePresence mode="wait">
            {/* Step 1: Team Name */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="mb-6">
                  <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center mb-4">
                    <Users size={20} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">Create your team</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Your team is where you&apos;ll manage leads, pipelines, and collaborate with members.
                  </p>
                </div>

                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-2">
                      Team Name
                    </label>
                    <input
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      onKeyDown={handleKeyDown}
                      autoFocus
                      placeholder="e.g. Sales Team, Marketing, Growth"
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-gray-400"
                    />
                  </div>

                  <button
                    onClick={handleNext}
                    disabled={!teamName.trim()}
                    className="w-full py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    Next
                    <ArrowRight size={16} />
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 2: Project Name */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="mb-6">
                  <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center mb-4">
                    <FolderKanban size={20} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white">Create your first project</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Projects help you organize your leads and pipelines by campaign, product, or initiative.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-2">
                      Project Name
                    </label>
                    <input
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      autoFocus
                      placeholder="e.g. Q2 Outreach, Product Launch, Enterprise Deals"
                      className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-gray-400"
                    />
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => { setStep(1); setError(''); }}
                      className="px-5 py-3 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-all"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !projectName.trim()}
                      className="flex-1 py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          Setting up...
                        </>
                      ) : (
                        'Finish Setup'
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}

            {/* Step 3: Success */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
                className="text-center py-4"
              >
                <div className="w-16 h-16 bg-green-50 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 size={32} className="text-green-500" />
                </div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">You&apos;re all set!</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Taking you to your dashboard...
                </p>
                <Loader2 size={20} className="animate-spin text-indigo-600 mx-auto mt-4" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Step indicator */}
        {step !== 3 && (
          <p className="text-center text-xs text-gray-400 dark:text-gray-500 mt-4 font-medium">
            Step {step} of 2
          </p>
        )}
      </div>
    </div>
  );
}
