import React from 'react';
import {
  BrainCircuit,
  FileScan,
  BarChart3,
  Zap,
} from 'lucide-react';

interface BenefitCardData {
  title: string;
  description: string;
  metric: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
}

const BENEFITS: BenefitCardData[] = [
  {
    title: 'AI-Powered Talent Matching',
    description:
      'Goes beyond rigid keyword filters by evaluating semantic skills, domain credentials, and eligibility across job requirements and candidate profiles.',
    metric: 'Semantic & Criteria-Aware',
    icon: BrainCircuit,
    iconBg: 'bg-indigo-50',
    iconColor: 'text-indigo-600',
  },
  {
    title: 'Smart CV Analysis',
    description:
      'Automatically extracts qualifications, work history, education, and licenses from PDF and DOCX resumes so candidates can verify and refine details.',
    metric: 'PDF & DOCX Extraction',
    icon: FileScan,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    title: 'Explainable Match Scores',
    description:
      'Every match percentage includes a clear breakdown of matched qualifications, missing requirements, and direct CV evidence—never an opaque score.',
    metric: 'Evidence-Backed Breakdown',
    icon: BarChart3,
    iconBg: 'bg-violet-50',
    iconColor: 'text-violet-600',
  },
  {
    title: 'Faster Recruitment',
    description:
      'Accelerates screening and requirement structuring for hiring teams while ensuring humans—not algorithms—make every shortlist and hiring decision.',
    metric: 'Human-Led Hiring Control',
    icon: Zap,
    iconBg: 'bg-sky-50',
    iconColor: 'text-sky-600',
  },
];

export const BenefitsSection: React.FC = () => {
  return (
    <section id="benefits" className="bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
            Platform Advantages
          </p>
          <h2 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Built for accurate, transparent hiring
          </h2>
          <p className="mt-4 text-base text-slate-600 sm:text-lg">
            Designed to save time for candidates and hiring teams without sacrificing
            fairness, clarity, or human oversight.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <article
                key={benefit.title}
                className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-elevated"
              >
                <div>
                  <div
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${benefit.iconBg} ${benefit.iconColor} ring-1 ring-inset ring-slate-900/5 transition-transform duration-200 group-hover:scale-105`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-slate-900">
                    {benefit.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {benefit.description}
                  </p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4">
                  <span className="text-xs font-semibold text-indigo-600">
                    {benefit.metric}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
