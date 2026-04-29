'use client';

import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

export const StatCard = ({
  label,
  value,
  change,
  trend,
  subtitle,
  icon: Icon,
  iconBg,
  iconColor
}) => {
  return (
    <motion.div
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="bg-white dark:bg-gray-900 p-8 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-xl hover:shadow-gray-100 dark:hover:shadow-gray-900 transition-all duration-300"
    >
      <div className="flex flex-col gap-6">
        <p className="text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-[0.15em] leading-none">{label}</p>

        <div className="flex items-center gap-5">
          <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner", iconBg)}>
            <Icon className={cn("w-7 h-7", iconColor)} />
          </div>
          <p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{value}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className={cn(
            "flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold",
            trend === 'up' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
          )}>
            {trend === 'up' ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {change}
          </div>
          <p className="text-xs text-gray-400 dark:text-gray-500 font-bold tracking-tight">{subtitle}</p>
        </div>
      </div>
    </motion.div>
  );
};
