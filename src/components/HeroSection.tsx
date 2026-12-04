import React from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Sparkles,
  Users,
} from 'lucide-react';
import { HeroMatchPreview } from './HeroMatchPreview';

export const HeroSection: React.FC = () => {
  return (
    <section
      id="home"
      className="bg-hero-mesh relative overflow-hidden border-b border-slate-200/70"
    >
      <div className="bg-subtle-grid pointer-events-none absolute inset-0 opacity-60" />

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Copy & CTAs */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              <span>Autonomous AI Talent &amp; Opportunity Matching</span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
              Connect the right talent to the right opportunities —{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 bg-clip-text text-transparent">
                with explainable AI.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              TalentBridge AI parses CVs and job requirements automatically, calculates
              evidence-based match scores, and explains every qualification match—while
              keeping final hiring decisions strictly under human control.
            </p>

            {/* Primary CTA Buttons */}
            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <a
                href="#featured-opportunities"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                <Briefcase className="h-4 w-4" />
                Find a Job
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#for-employers"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition-all hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                <Users className="h-4 w-4 text-indigo-600" />
                Find Talent
              </a>
            </div>

            {/* Key Platform Assurances */}
            <div className="mt-9 grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-6 sm:grid-cols-3">
              {[
                'PDF & DOCX CV Parsing',
                'Evidence-Backed Scores',
                'Zero Auto-Rejections',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Interactive Preview */}
          <div className="lg:col-span-6">
            <HeroMatchPreview />
          </div>
        </div>
      </div>
    </section>
  );
};
