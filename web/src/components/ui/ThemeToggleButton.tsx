'use client';

import { Sun, Moon } from 'lucide-react';
import { useAuth } from '@/components/providers/AppProviders';

export function ThemeToggleButton({
  className = ''
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { theme, toggleTheme } = useAuth();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-sm border border-[var(--oz-border)] bg-[var(--oz-surface)] text-[var(--oz-text)] hover:border-[#C6A15B] hover:text-[#C6A15B] transition-colors ${className}`}
    >
      {isDark ? <Sun className="w-4 h-4 text-[#D4AF76]" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}
