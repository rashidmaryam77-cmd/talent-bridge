import React from 'react';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ variant = 'dark' }) => {
  const textColor = variant === 'light' ? 'text-white' : 'text-slate-900';
  const subTextColor = variant === 'light' ? 'text-indigo-300' : 'text-indigo-600';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 shadow-sm ring-1 ring-indigo-500/20">
        <svg
          className="h-5 w-5 text-white"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="7" cy="7" r="2.5" />
          <circle cx="17" cy="17" r="2.5" />
          <path d="M9.5 7h4a3.5 3.5 0 0 1 3.5 3.5V14.5" />
          <path d="M14.5 17h-4A3.5 3.5 0 0 1 7 13.5V9.5" />
          <circle cx="17" cy="7" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={`font-display text-lg font-bold tracking-tight ${textColor}`}>
          TalentBridge <span className={subTextColor}>AI</span>
        </span>
        <span
          className={`text-[10px] font-medium tracking-wider uppercase ${
            variant === 'light' ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          Explainable Matching
        </span>
      </div>
    </div>
  );
};
