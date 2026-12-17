import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  FileText,
  Sparkles,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { HERO_MATCH_SCENARIOS } from '../data/landingData';

export const HeroMatchPreview: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const scenario = HERO_MATCH_SCENARIOS[activeIndex];

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (scenario.matchScore / 100) * circumference;

  return (
    <div className="relative mx-auto w-full max-w-xl">
      {/* Subtle decorative glow */}
      <div
        className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-indigo-500/15 via-blue-500/10 to-violet-500/15 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-elevated">
        {/* Top bar with interactive sample switch */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
              Illustrative Match Explanation Preview
            </span>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {HERO_MATCH_SCENARIOS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeIndex === idx
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {idx === 0 ? 'Healthcare' : 'Engineering'}
              </button>
            ))}
          </div>
        </div>

        {/* Vacancy + Score Header */}
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                {scenario.eligibilityLabel}
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
                {scenario.roleTitle}
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  {scenario.organization}
                </span>
                <span>{scenario.location}</span>
              </div>
            </div>

            {/* Radial Match Score */}
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="6"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="url(#matchGradient)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500 ease-out"
                />
                <defs>
                  <linearGradient id="matchGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#4F46E5" />
                    <stop offset="100%" stopColor="#2563EB" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-lg font-semibold text-slate-900">
                  {scenario.matchScore}%
                </span>
                <span className="text-[10px] font-medium text-slate-500">Match</span>
              </div>
            </div>
          </div>

          {/* Candidate CV extraction bar */}
          <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  {scenario.candidateName}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  {scenario.candidateSource}
                </p>
              </div>
            </div>
            <span className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">
              Verified CV
            </span>
          </div>

          {/* Matched Qualifications */}
          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Matched Qualifications & Evidence
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {scenario.matchedQualifications.map((item) => (
                <div
                  key={item.label}
                  className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-2.5"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {item.label}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {item.evidence}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Missing / Advisory Note */}
          <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2">
            <div className="flex items-center gap-2 text-xs text-amber-900">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong className="font-semibold">Gap Note:</strong>{' '}
                {scenario.missingQualifications[0]}
              </span>
            </div>
          </div>
        </div>

        {/* Footer guardrail */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/90 px-5 py-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            Human-Controlled Decision
          </span>
          <span className="text-[11px] text-slate-500">
            AI ranks fit — employers shortlist & hire
          </span>
        </div>
      </div>
    </div>
  );
};
