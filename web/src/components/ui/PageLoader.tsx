'use client';

import { motion } from 'framer-motion';

export function PageLoader({
  label = 'Opening Orynza Vault',
  fullScreen = false
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      className={`${
        fullScreen ? 'min-h-screen' : 'min-h-[65vh]'
      } w-full flex flex-col items-center justify-center px-6 py-20 oz-page`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col items-center gap-5"
      >
        <div className="relative w-14 h-14 border border-[#C6A15B]/60 bg-[#111111] flex items-center justify-center">
          <svg viewBox="0 0 36 36" className="w-7 h-7 animate-pulse" aria-hidden="true">
            <circle cx="18" cy="19" r="9" fill="none" stroke="#D4AF76" strokeWidth="1.8" />
            <path d="M18 5 L20.4 8.5 L18 10.6 L15.6 8.5 Z" fill="#C6A15B" />
          </svg>
        </div>
        <div className="w-44 h-[2px] bg-[var(--oz-border)] overflow-hidden">
          <div className="h-full w-2/3 oz-progress-bar" />
        </div>
        <p className="text-[10.5px] uppercase tracking-[0.3em] text-[#C6A15B] font-semibold">
          {label}
        </p>
      </motion.div>
    </div>
  );
}
