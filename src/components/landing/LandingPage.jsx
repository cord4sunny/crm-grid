'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform, useInView, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Users, GitBranch, BarChart3, Phone, Mail,
  ChevronRight, ArrowRight, Star, Check, Menu, X, Zap, Shield,
  Globe, Clock, TrendingUp, Layers, MessageSquare, Target,
  Sparkles, Play, ArrowUpRight, Building2, MousePointer2,
} from 'lucide-react';

// ─── Animation Variants ───────────────────────────────────────
const fadeUp = {
  hidden: { opacity: 0, y: 40 },
  visible: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.7, delay: i * 0.1, ease: [0.25, 0.46, 0.45, 0.94] },
  }),
};

const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.6 } },
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: (i = 0) => ({
    opacity: 1, scale: 1,
    transition: { duration: 0.5, delay: i * 0.08, ease: 'easeOut' },
  }),
};

const stagger = {
  visible: { transition: { staggerChildren: 0.1 } },
};

// ─── Section Wrapper ──────────────────────────────────────────
function Section({ children, className = '', id }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  return (
    <motion.section
      ref={ref}
      id={id}
      initial="hidden"
      animate={inView ? 'visible' : 'hidden'}
      variants={stagger}
      className={className}
    >
      {children}
    </motion.section>
  );
}

// ─── Animated Counter ─────────────────────────────────────────
function Counter({ value, suffix = '', prefix = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const end = parseInt(value);
    const duration = 2000;
    const increment = end / (duration / 16);
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) { setCount(end); clearInterval(timer); }
      else setCount(Math.floor(start));
    }, 16);
    return () => clearInterval(timer);
  }, [inView, value]);

  return <span ref={ref}>{prefix}{count.toLocaleString()}{suffix}</span>;
}

// ─── Navbar ───────────────────────────────────────────────────
function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const links = [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'Testimonials', href: '#testimonials' },
  ];

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-white/80 backdrop-blur-xl shadow-[0_1px_3px_rgba(0,0,0,0.05)] border-b border-gray-100'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 h-[72px] flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200/50 group-hover:shadow-indigo-300/50 transition-shadow">
            <Building2 size={20} />
          </div>
          <span className="text-xl font-extrabold text-gray-900 tracking-tight">
            CRM <span className="text-indigo-600">Grid</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-1">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-50 transition-all"
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/login"
            className="px-5 py-2.5 text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/register"
            className="px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 rounded-xl hover:from-indigo-700 hover:to-violet-700 transition-all shadow-lg shadow-indigo-200/50 hover:shadow-indigo-300/70 hover:-translate-y-0.5 active:translate-y-0"
          >
            Start Free Trial
          </Link>
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 text-gray-600 hover:text-gray-900"
        >
          {mobileOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white/95 backdrop-blur-xl border-t border-gray-100 overflow-hidden"
          >
            <div className="px-6 py-4 space-y-1">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block px-4 py-3 text-sm font-semibold text-gray-700 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-3 flex flex-col gap-2">
                <Link href="/login" className="px-4 py-3 text-sm font-semibold text-gray-700 text-center rounded-xl border border-gray-200">
                  Sign In
                </Link>
                <Link href="/register" className="px-4 py-3 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 text-center rounded-xl">
                  Start Free Trial
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}

// ─── Hero Section ─────────────────────────────────────────────
function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-[72px]">
      {/* Background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50 via-white to-violet-50/30" />
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(99,102,241,0.07) 1px, transparent 0)',
          backgroundSize: '32px 32px',
        }} />
        <motion.div
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/4 -left-32 w-96 h-96 bg-indigo-200/30 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ scale: [1.2, 1, 1.2], opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-1/4 -right-32 w-96 h-96 bg-violet-200/30 rounded-full blur-3xl"
        />
      </div>

      <div className="relative max-w-7xl mx-auto px-6 py-20 md:py-32">
        <div className="text-center max-w-4xl mx-auto">
          <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={0}>
            <span className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-100 rounded-full text-sm font-semibold text-indigo-700 mb-8">
              <Sparkles size={14} className="text-indigo-500" />
              Trusted by 2,500+ sales teams worldwide
            </span>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={1}
            className="text-5xl sm:text-6xl md:text-7xl font-black text-gray-900 tracking-tight leading-[1.1] mb-6"
          >
            Close more deals{' '}
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 bg-clip-text text-transparent">
              with less effort
            </span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={2}
            className="text-lg md:text-xl text-gray-500 max-w-2xl mx-auto mb-10 leading-relaxed font-medium"
          >
            The all-in-one CRM platform that helps modern sales teams manage leads,
            automate pipelines, and grow revenue — without the complexity.
          </motion.p>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={3}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link
              href="/register"
              className="group px-8 py-4 text-base font-bold text-white bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl hover:from-indigo-700 hover:to-violet-700 transition-all shadow-xl shadow-indigo-200/50 hover:shadow-indigo-300/70 hover:-translate-y-1 active:translate-y-0 flex items-center gap-2"
            >
              Get Started Free
              <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </Link>
            <a
              href="#demo"
              className="group px-8 py-4 text-base font-semibold text-gray-700 bg-white border border-gray-200 rounded-2xl hover:border-gray-300 hover:shadow-lg transition-all flex items-center gap-2"
            >
              <Play size={18} className="text-indigo-600" />
              Watch Demo
            </a>
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={4}
            className="mt-8 flex items-center justify-center gap-6 text-sm text-gray-400 font-medium"
          >
            <span className="flex items-center gap-1.5"><Check size={14} className="text-green-500" /> Free 14-day trial</span>
            <span className="flex items-center gap-1.5"><Check size={14} className="text-green-500" /> No credit card</span>
            <span className="flex items-center gap-1.5"><Check size={14} className="text-green-500" /> Cancel anytime</span>
          </motion.div>
        </div>

        {/* Dashboard Preview */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={5}
          className="mt-16 md:mt-24 relative"
        >
          <div className="relative mx-auto max-w-5xl">
            <div className="absolute -inset-4 bg-gradient-to-r from-indigo-500/20 via-violet-500/20 to-purple-500/20 rounded-3xl blur-2xl" />
            <div className="relative bg-white rounded-2xl border border-gray-200 shadow-2xl shadow-gray-200/50 overflow-hidden">
              {/* Window Chrome */}
              <div className="flex items-center gap-2 px-5 py-3.5 bg-gray-50 border-b border-gray-100">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-400" />
                  <div className="w-3 h-3 rounded-full bg-amber-400" />
                  <div className="w-3 h-3 rounded-full bg-green-400" />
                </div>
                <div className="flex-1 flex justify-center">
                  <div className="px-4 py-1 bg-white rounded-lg border border-gray-200 text-xs text-gray-400 font-medium">
                    app.crmgrid.com/dashboard
                  </div>
                </div>
              </div>
              {/* Mock Dashboard */}
              <div className="p-6 bg-gray-50/50">
                <div className="grid grid-cols-4 gap-4 mb-6">
                  {[
                    { label: 'Total Leads', value: '2,847', change: '+12.5%', color: 'indigo' },
                    { label: 'Qualified', value: '1,234', change: '+8.2%', color: 'violet' },
                    { label: 'Deals Won', value: '342', change: '+24.1%', color: 'green' },
                    { label: 'Revenue', value: '$1.2M', change: '+18.7%', color: 'amber' },
                  ].map((stat, i) => (
                    <div key={i} className="bg-white rounded-xl p-4 border border-gray-100">
                      <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">{stat.label}</p>
                      <p className="text-2xl font-black text-gray-900 mt-1">{stat.value}</p>
                      <p className="text-xs font-bold text-green-600 mt-1">{stat.change}</p>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2 bg-white rounded-xl p-4 border border-gray-100 h-48">
                    <p className="text-sm font-bold text-gray-900 mb-3">Revenue Overview</p>
                    <div className="flex items-end gap-2 h-32">
                      {[40, 65, 45, 80, 55, 90, 70, 95, 60, 85, 75, 100].map((h, i) => (
                        <motion.div
                          key={i}
                          initial={{ height: 0 }}
                          animate={{ height: `${h}%` }}
                          transition={{ duration: 0.8, delay: 1 + i * 0.05, ease: 'easeOut' }}
                          className="flex-1 bg-gradient-to-t from-indigo-600 to-violet-400 rounded-t-md"
                        />
                      ))}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-4 border border-gray-100 h-48">
                    <p className="text-sm font-bold text-gray-900 mb-3">Lead Sources</p>
                    <div className="space-y-3 mt-4">
                      {[
                        { label: 'Organic', pct: 42, color: 'bg-indigo-500' },
                        { label: 'Referral', pct: 28, color: 'bg-violet-500' },
                        { label: 'Direct', pct: 18, color: 'bg-amber-500' },
                        { label: 'Social', pct: 12, color: 'bg-green-500' },
                      ].map((s, i) => (
                        <div key={i}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-semibold text-gray-600">{s.label}</span>
                            <span className="font-bold text-gray-900">{s.pct}%</span>
                          </div>
                          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${s.pct}%` }}
                              transition={{ duration: 1, delay: 1.2 + i * 0.1 }}
                              className={`h-full rounded-full ${s.color}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ─── Logo Cloud ───────────────────────────────────────────────
function LogoCloud() {
  const logos = ['Stripe', 'Shopify', 'Notion', 'Slack', 'Vercel', 'Linear'];
  return (
    <Section className="py-16 border-y border-gray-100 bg-gray-50/50">
      <motion.p variants={fadeUp} className="text-center text-sm font-bold text-gray-400 uppercase tracking-[0.2em] mb-10">
        Trusted by industry leaders
      </motion.p>
      <div className="max-w-5xl mx-auto px-6 flex flex-wrap items-center justify-center gap-x-16 gap-y-8">
        {logos.map((name, i) => (
          <motion.div
            key={name}
            variants={fadeUp}
            custom={i}
            className="text-2xl font-black text-gray-300 hover:text-gray-400 transition-colors cursor-default select-none"
          >
            {name}
          </motion.div>
        ))}
      </div>
    </Section>
  );
}

// ─── Features Section ─────────────────────────────────────────
function FeaturesSection() {
  const features = [
    {
      icon: <Users size={24} />,
      title: 'Lead Management',
      description: 'Capture, organize, and track leads from every source. Smart scoring prioritizes your best opportunities automatically.',
      gradient: 'from-blue-500 to-indigo-600',
      shadow: 'shadow-blue-200/50',
    },
    {
      icon: <GitBranch size={24} />,
      title: 'Visual Pipeline',
      description: 'Drag-and-drop Kanban boards give your team instant visibility into every deal stage and bottleneck.',
      gradient: 'from-violet-500 to-purple-600',
      shadow: 'shadow-violet-200/50',
    },
    {
      icon: <BarChart3 size={24} />,
      title: 'Real-Time Analytics',
      description: 'Live dashboards and custom reports that turn raw data into actionable insights for your team.',
      gradient: 'from-emerald-500 to-green-600',
      shadow: 'shadow-emerald-200/50',
    },
    {
      icon: <Phone size={24} />,
      title: 'Built-In Calling',
      description: 'Make and receive calls directly from CRM Grid. Auto-log conversations and never miss follow-ups.',
      gradient: 'from-amber-500 to-orange-600',
      shadow: 'shadow-amber-200/50',
    },
    {
      icon: <Mail size={24} />,
      title: 'Email Integration',
      description: 'Two-way email sync keeps every conversation in context. Templates and sequences save hours daily.',
      gradient: 'from-rose-500 to-pink-600',
      shadow: 'shadow-rose-200/50',
    },
    {
      icon: <Layers size={24} />,
      title: 'Team Workspaces',
      description: 'Multi-team support with role-based access. Each team gets its own pipeline, leads, and settings.',
      gradient: 'from-cyan-500 to-blue-600',
      shadow: 'shadow-cyan-200/50',
    },
  ];

  return (
    <Section id="features" className="py-24 md:py-32 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.span variants={fadeUp} className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 rounded-full text-sm font-semibold text-indigo-700 mb-6">
            <Zap size={14} /> Powerful Features
          </motion.span>
          <motion.h2 variants={fadeUp} custom={1} className="text-4xl md:text-5xl font-black text-gray-900 tracking-tight mb-4">
            Everything you need to{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              sell smarter
            </span>
          </motion.h2>
          <motion.p variants={fadeUp} custom={2} className="text-lg text-gray-500 font-medium">
            From first contact to closed deal, CRM Grid streamlines your entire sales workflow.
          </motion.p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, i) => (
            <motion.div
              key={i}
              variants={scaleIn}
              custom={i}
              className="group relative bg-white rounded-2xl border border-gray-100 p-8 hover:border-gray-200 hover:shadow-xl transition-all duration-300 cursor-default"
            >
              <div className={`w-12 h-12 bg-gradient-to-br ${feature.gradient} rounded-2xl flex items-center justify-center text-white mb-5 shadow-lg ${feature.shadow} group-hover:scale-110 transition-transform`}>
                {feature.icon}
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">{feature.title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed font-medium">{feature.description}</p>
              <div className="mt-4 flex items-center gap-1 text-sm font-semibold text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity">
                Learn more <ArrowUpRight size={14} />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ─── Stats Section ────────────────────────────────────────────
function StatsSection() {
  const stats = [
    { value: '2500', suffix: '+', label: 'Sales Teams', icon: <Users size={20} /> },
    { value: '12', suffix: 'M+', label: 'Leads Managed', icon: <Target size={20} /> },
    { value: '98', suffix: '%', label: 'Customer Satisfaction', icon: <Star size={20} /> },
    { value: '3', suffix: 'x', label: 'Faster Close Rate', icon: <TrendingUp size={20} /> },
  ];

  return (
    <Section className="py-24 bg-gradient-to-b from-gray-50 to-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 rounded-3xl p-12 md:p-16 relative overflow-hidden">
          {/* Soft glows */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-violet-400/20 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-400/15 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-40 bg-indigo-400/10 rounded-full blur-3xl" />

          <div className="relative grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12">
            {stats.map((stat, i) => (
              <motion.div key={i} variants={fadeUp} custom={i} className="text-center group">
                <div className="w-12 h-12 bg-white/15 backdrop-blur-sm rounded-2xl flex items-center justify-center text-indigo-200 mx-auto mb-4 border border-white/10 group-hover:bg-white/20 transition-colors">
                  {stat.icon}
                </div>
                <div className="text-4xl md:text-5xl font-black text-white mb-2">
                  <Counter value={stat.value} suffix={stat.suffix} />
                </div>
                <p className="text-sm font-semibold text-indigo-200/70">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

// ─── How It Works ─────────────────────────────────────────────
function HowItWorksSection() {
  const steps = [
    {
      step: '01',
      title: 'Import & Organize',
      description: 'Import leads from CSV, forms, or APIs. CRM Grid auto-deduplicates and enriches every contact.',
      icon: <MousePointer2 size={28} />,
      color: 'indigo',
    },
    {
      step: '02',
      title: 'Engage & Track',
      description: 'Call, email, and follow up from one place. Every touchpoint is logged and visible to your team.',
      icon: <MessageSquare size={28} />,
      color: 'violet',
    },
    {
      step: '03',
      title: 'Close & Grow',
      description: 'Move deals through your pipeline visually. Analytics reveal what works so you can scale winning strategies.',
      icon: <TrendingUp size={28} />,
      color: 'green',
    },
  ];

  return (
    <Section id="how-it-works" className="py-24 md:py-32 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <motion.span variants={fadeUp} className="inline-flex items-center gap-2 px-4 py-2 bg-violet-50 rounded-full text-sm font-semibold text-violet-700 mb-6">
            <Globe size={14} /> Simple Workflow
          </motion.span>
          <motion.h2 variants={fadeUp} custom={1} className="text-4xl md:text-5xl font-black text-gray-900 tracking-tight mb-4">
            Up and running in{' '}
            <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">minutes</span>
          </motion.h2>
          <motion.p variants={fadeUp} custom={2} className="text-lg text-gray-500 font-medium">
            No complex setup. No lengthy onboarding. Start closing deals from day one.
          </motion.p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 relative">
          {/* Connector line */}
          <div className="hidden md:block absolute top-24 left-[20%] right-[20%] h-0.5 bg-gradient-to-r from-indigo-200 via-violet-200 to-green-200" />

          {steps.map((step, i) => (
            <motion.div key={i} variants={fadeUp} custom={i} className="relative text-center">
              <div className={`w-20 h-20 mx-auto mb-6 rounded-3xl flex items-center justify-center relative z-10 ${
                step.color === 'indigo' ? 'bg-indigo-50 text-indigo-600' :
                step.color === 'violet' ? 'bg-violet-50 text-violet-600' :
                'bg-green-50 text-green-600'
              }`}>
                {step.icon}
                <div className={`absolute -top-2 -right-2 w-8 h-8 rounded-full flex items-center justify-center text-xs font-black text-white ${
                  step.color === 'indigo' ? 'bg-indigo-600' :
                  step.color === 'violet' ? 'bg-violet-600' :
                  'bg-green-600'
                }`}>
                  {step.step}
                </div>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">{step.title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed font-medium max-w-xs mx-auto">{step.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ─── Testimonials ─────────────────────────────────────────────
function TestimonialsSection() {
  const testimonials = [
    {
      quote: "CRM Grid transformed how our sales team operates. We closed 40% more deals in the first quarter after switching.",
      author: 'Sarah Chen',
      role: 'VP of Sales, TechFlow',
      rating: 5,
      avatar: 'SC',
    },
    {
      quote: "The pipeline view alone is worth it. Our team finally has real visibility into where every deal stands. Game changer.",
      author: 'Marcus Rodriguez',
      role: 'Sales Director, GrowthLab',
      rating: 5,
      avatar: 'MR',
    },
    {
      quote: "We evaluated 8 CRMs before choosing CRM Grid. The built-in calling and email sync sealed the deal for us.",
      author: 'Priya Sharma',
      role: 'CEO, InnovateCo',
      rating: 5,
      avatar: 'PS',
    },
  ];

  return (
    <Section id="testimonials" className="py-24 md:py-32 bg-gradient-to-b from-gray-50 to-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <motion.span variants={fadeUp} className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 rounded-full text-sm font-semibold text-amber-700 mb-6">
            <Star size={14} /> Customer Stories
          </motion.span>
          <motion.h2 variants={fadeUp} custom={1} className="text-4xl md:text-5xl font-black text-gray-900 tracking-tight mb-4">
            Loved by sales teams{' '}
            <span className="bg-gradient-to-r from-amber-500 to-orange-600 bg-clip-text text-transparent">everywhere</span>
          </motion.h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {testimonials.map((t, i) => (
            <motion.div
              key={i}
              variants={scaleIn}
              custom={i}
              className="bg-white rounded-2xl border border-gray-100 p-8 hover:shadow-xl hover:border-gray-200 transition-all duration-300"
            >
              <div className="flex gap-1 mb-4">
                {Array.from({ length: t.rating }).map((_, j) => (
                  <Star key={j} size={16} className="fill-amber-400 text-amber-400" />
                ))}
              </div>
              <p className="text-gray-600 text-sm leading-relaxed mb-6 font-medium">&ldquo;{t.quote}&rdquo;</p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white text-xs font-bold">
                  {t.avatar}
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900">{t.author}</p>
                  <p className="text-xs text-gray-400 font-medium">{t.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ─── Pricing Section ──────────────────────────────────────────
function PricingSection() {
  const [annual, setAnnual] = useState(true);

  const plans = [
    {
      name: 'Starter',
      description: 'For small teams getting started',
      price: annual ? 19 : 24,
      features: [
        'Up to 5 team members',
        '1,000 leads',
        'Email integration',
        'Basic pipeline view',
        'Standard reports',
        'Email support',
      ],
      cta: 'Start Free Trial',
      popular: false,
    },
    {
      name: 'Professional',
      description: 'For growing sales teams',
      price: annual ? 49 : 59,
      features: [
        'Up to 25 team members',
        'Unlimited leads',
        'Built-in calling (Twilio)',
        'Advanced pipeline + Kanban',
        'Custom reports & analytics',
        'Priority support',
        'API access',
        'Bulk import/export',
      ],
      cta: 'Start Free Trial',
      popular: true,
    },
    {
      name: 'Enterprise',
      description: 'For large organizations',
      price: annual ? 99 : 119,
      features: [
        'Unlimited team members',
        'Unlimited everything',
        'SSO & advanced security',
        'Dedicated account manager',
        'Custom integrations',
        'SLA guarantee',
        'Onboarding assistance',
        'Multi-org support',
      ],
      cta: 'Contact Sales',
      popular: false,
    },
  ];

  return (
    <Section id="pricing" className="py-24 md:py-32 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <motion.span variants={fadeUp} className="inline-flex items-center gap-2 px-4 py-2 bg-green-50 rounded-full text-sm font-semibold text-green-700 mb-6">
            <Shield size={14} /> Simple Pricing
          </motion.span>
          <motion.h2 variants={fadeUp} custom={1} className="text-4xl md:text-5xl font-black text-gray-900 tracking-tight mb-4">
            Plans that{' '}
            <span className="bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">scale with you</span>
          </motion.h2>
          <motion.p variants={fadeUp} custom={2} className="text-lg text-gray-500 font-medium mb-8">
            Start free, upgrade when you&apos;re ready. No hidden fees, ever.
          </motion.p>

          <motion.div variants={fadeUp} custom={3} className="inline-flex items-center bg-gray-100 rounded-xl p-1">
            <button
              onClick={() => setAnnual(false)}
              className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                !annual ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-all flex items-center gap-2 ${
                annual ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
              }`}
            >
              Annual <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">-20%</span>
            </button>
          </motion.div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.name}
              variants={scaleIn}
              custom={i}
              className={`relative rounded-2xl p-8 transition-all duration-300 ${
                plan.popular
                  ? 'bg-gradient-to-b from-indigo-600 to-violet-700 text-white ring-4 ring-indigo-200 scale-[1.02]'
                  : 'bg-white border border-gray-200 hover:border-gray-300 hover:shadow-lg'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-gradient-to-r from-amber-400 to-orange-400 text-white text-xs font-black rounded-full shadow-lg uppercase tracking-wider">
                  Most Popular
                </div>
              )}
              <h3 className={`text-lg font-bold ${plan.popular ? 'text-white' : 'text-gray-900'}`}>{plan.name}</h3>
              <p className={`text-sm mt-1 ${plan.popular ? 'text-indigo-200' : 'text-gray-400'} font-medium`}>{plan.description}</p>
              <div className="mt-6 mb-8">
                <span className={`text-5xl font-black ${plan.popular ? 'text-white' : 'text-gray-900'}`}>
                  ${plan.price}
                </span>
                <span className={`text-sm ${plan.popular ? 'text-indigo-200' : 'text-gray-400'} font-medium`}> /user/mo</span>
              </div>
              <ul className="space-y-3 mb-8">
                {plan.features.map((feature, j) => (
                  <li key={j} className={`flex items-start gap-3 text-sm font-medium ${plan.popular ? 'text-indigo-100' : 'text-gray-600'}`}>
                    <Check size={16} className={`mt-0.5 shrink-0 ${plan.popular ? 'text-indigo-300' : 'text-green-500'}`} />
                    {feature}
                  </li>
                ))}
              </ul>
              <Link
                href="/register"
                className={`block w-full py-3.5 text-center rounded-xl text-sm font-bold transition-all ${
                  plan.popular
                    ? 'bg-white text-indigo-700 hover:bg-indigo-50 shadow-lg'
                    : 'bg-gray-900 text-white hover:bg-gray-800 shadow-lg shadow-gray-200/50'
                }`}
              >
                {plan.cta}
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ─── FAQ Section ──────────────────────────────────────────────
function FAQSection() {
  const [openIndex, setOpenIndex] = useState(null);

  const faqs = [
    {
      q: 'How long is the free trial?',
      a: 'Every plan comes with a free 14-day trial. No credit card required. You get full access to all features during the trial period.',
    },
    {
      q: 'Can I import my existing leads?',
      a: 'Absolutely. CRM Grid supports bulk CSV import with smart field mapping. We also auto-deduplicate contacts so you start with a clean database.',
    },
    {
      q: 'Is my data secure?',
      a: 'Yes. We use enterprise-grade encryption (AES-256), role-based access controls, and regular security audits. Your data is always yours.',
    },
    {
      q: 'Do you offer integrations?',
      a: 'CRM Grid integrates with Gmail, Outlook, Twilio, and more. Our API allows you to build custom integrations for any tool your team uses.',
    },
    {
      q: 'Can I cancel anytime?',
      a: 'Yes, no contracts. You can upgrade, downgrade, or cancel your plan at any time directly from your account settings.',
    },
  ];

  return (
    <Section className="py-24 bg-gray-50">
      <div className="max-w-3xl mx-auto px-6">
        <div className="text-center mb-16">
          <motion.h2 variants={fadeUp} className="text-4xl font-black text-gray-900 tracking-tight mb-4">
            Frequently asked questions
          </motion.h2>
          <motion.p variants={fadeUp} custom={1} className="text-lg text-gray-500 font-medium">
            Everything you need to know about CRM Grid.
          </motion.p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              custom={i}
              className="bg-white rounded-2xl border border-gray-100 overflow-hidden"
            >
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className="w-full px-6 py-5 flex items-center justify-between text-left"
              >
                <span className="text-sm font-bold text-gray-900">{faq.q}</span>
                <ChevronRight
                  size={18}
                  className={`text-gray-400 transition-transform duration-200 shrink-0 ml-4 ${
                    openIndex === i ? 'rotate-90' : ''
                  }`}
                />
              </button>
              <AnimatePresence>
                {openIndex === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <p className="px-6 pb-5 text-sm text-gray-500 leading-relaxed font-medium">
                      {faq.a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </div>
    </Section>
  );
}

// ─── CTA Section ──────────────────────────────────────────────
function CTASection() {
  return (
    <Section className="py-24 md:py-32 bg-white">
      <div className="max-w-7xl mx-auto px-6">
        <div className="relative bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 rounded-3xl p-12 md:p-20 text-center overflow-hidden">
          <div className="absolute inset-0" style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.08) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }} />
          <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-white/5 rounded-full blur-3xl" />

          <div className="relative">
            <motion.h2 variants={fadeUp} className="text-4xl md:text-5xl font-black text-white tracking-tight mb-4">
              Ready to supercharge your sales?
            </motion.h2>
            <motion.p variants={fadeUp} custom={1} className="text-lg text-indigo-100 max-w-xl mx-auto mb-10 font-medium">
              Join thousands of teams already using CRM Grid to close more deals, faster.
              Start your free trial today — no credit card required.
            </motion.p>
            <motion.div variants={fadeUp} custom={2} className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register"
                className="group px-8 py-4 text-base font-bold text-indigo-700 bg-white rounded-2xl hover:bg-indigo-50 transition-all shadow-xl hover:-translate-y-1 active:translate-y-0 flex items-center gap-2"
              >
                Get Started Free
                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                href="/login"
                className="px-8 py-4 text-base font-semibold text-white/90 border border-white/20 rounded-2xl hover:bg-white/10 transition-all"
              >
                Sign In
              </Link>
            </motion.div>
          </div>
        </div>
      </div>
    </Section>
  );
}

// ─── Footer ───────────────────────────────────────────────────
function Footer() {
  const footerLinks = {
    Product: [
      { label: 'Features', href: '#features' },
      { label: 'Pricing', href: '#pricing' },
      { label: 'Integrations', href: '#' },
      { label: 'Changelog', href: '#' },
      { label: 'Roadmap', href: '#' },
    ],
    Company: [
      { label: 'About Us', href: '#' },
      { label: 'Careers', href: '#' },
      { label: 'Blog', href: '#' },
      { label: 'Press Kit', href: '#' },
      { label: 'Contact', href: '#' },
    ],
    Resources: [
      { label: 'Documentation', href: '#' },
      { label: 'Help Center', href: '#' },
      { label: 'API Reference', href: '#' },
      { label: 'Community', href: '#' },
      { label: 'Status', href: '#' },
    ],
    Legal: [
      { label: 'Privacy Policy', href: '#' },
      { label: 'Terms of Service', href: '#' },
      { label: 'Cookie Policy', href: '#' },
      { label: 'GDPR', href: '#' },
    ],
  };

  return (
    <footer className="relative bg-gradient-to-b from-gray-900 to-gray-950 overflow-hidden">
      {/* Top gradient border */}
      <div className="h-px bg-gradient-to-r from-transparent via-indigo-500/40 to-transparent" />

      {/* Subtle background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-64 bg-indigo-500/5 rounded-full blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-6">
        {/* Newsletter / CTA strip */}
        <div className="py-12 border-b border-white/[0.06]">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="text-lg font-bold text-white mb-1">Stay in the loop</h3>
              <p className="text-sm text-gray-400 font-medium">Get product updates, tips, and sales insights — no spam.</p>
            </div>
            <div className="flex w-full md:w-auto gap-3">
              <input
                type="email"
                placeholder="Enter your email"
                className="flex-1 md:w-72 px-4 py-3 bg-white/[0.06] border border-white/[0.08] rounded-xl text-sm text-white placeholder-gray-500 font-medium focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.08] transition-all"
              />
              <button className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-xl transition-colors shrink-0 shadow-lg shadow-indigo-500/20">
                Subscribe
              </button>
            </div>
          </div>
        </div>

        {/* Main footer grid */}
        <div className="py-16 grid grid-cols-2 md:grid-cols-6 gap-10">
          {/* Brand column — spans 2 cols */}
          <div className="col-span-2">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
                <Building2 size={20} />
              </div>
              <span className="text-lg font-extrabold text-white tracking-tight">
                CRM Grid
              </span>
            </div>
            <p className="text-sm leading-relaxed font-medium text-gray-400 mb-6 max-w-xs">
              The modern CRM platform built for teams that want to sell smarter, not harder.
            </p>
            {/* Social icons */}
            <div className="flex items-center gap-3">
              {[
                { label: 'Twitter', icon: <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg> },
                { label: 'LinkedIn', icon: <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" /></svg> },
                { label: 'GitHub', icon: <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg> },
              ].map((s) => (
                <a
                  key={s.label}
                  href="#"
                  aria-label={s.label}
                  className="w-9 h-9 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.06] rounded-lg flex items-center justify-center text-gray-400 hover:text-white transition-all"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h4 className="text-xs font-bold text-white uppercase tracking-widest mb-5">{category}</h4>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className="text-sm font-medium text-gray-400 hover:text-white transition-colors">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="border-t border-white/[0.06] py-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm font-medium text-gray-500">
            &copy; 2026 CRM Grid. All rights reserved.
          </p>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              All systems operational
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ─── Main Landing Page ────────────────────────────────────────
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white font-sans text-gray-900 overflow-x-hidden">
      <Navbar />
      <HeroSection />
      <LogoCloud />
      <FeaturesSection />
      <StatsSection />
      <HowItWorksSection />
      <TestimonialsSection />
      {/* <PricingSection /> */}
      <FAQSection />
      <CTASection />
      <Footer />
    </div>
  );
}
