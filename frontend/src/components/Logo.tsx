'use client';

import Link from 'next/link';
import { ScanSearch } from 'lucide-react';

interface LogoProps {
  href?: string;
  size?: 'sm' | 'md';
}

export function Logo({ href = '/', size = 'md' }: LogoProps) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <div
        className={`${iconSize} flex items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 transition-transform group-hover:scale-105`}
      >
        <ScanSearch className="h-5 w-5" />
      </div>
      <div className="flex flex-col leading-none">
        <span className={`${textSize} font-bold tracking-tight text-slate-900`}>
          Viral<span className="text-indigo-600">Lens</span>
        </span>
      </div>
    </Link>
  );
}

