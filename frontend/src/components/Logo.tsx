'use client';

import Link from 'next/link';
import { Sparkles } from 'lucide-react';

interface LogoProps {
  href?: string;
  size?: 'sm' | 'md';
  inverted?: boolean;
}

export function Logo({ href = '/', size = 'md', inverted = false }: LogoProps) {
  const boxSize = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-4.5 w-4.5';
  const textSize = size === 'sm' ? 'text-[17px]' : 'text-xl';

  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <div
        className={`${boxSize} flex items-center justify-center bg-indigo-600 text-white shadow-xs shadow-indigo-600/25 transition-transform group-hover:scale-[1.03]`}
      >
        <Sparkles className={iconSize} />
      </div>
      <span
        className={`${textSize} font-semibold tracking-tight ${
          inverted ? 'text-white' : 'text-slate-900 dark:text-zinc-100'
        }`}
      >
        Viral<span className={inverted ? 'text-indigo-300' : 'text-indigo-600 dark:text-indigo-400'}>Lens</span>
      </span>
    </Link>
  );
}
