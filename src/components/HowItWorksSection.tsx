import React from 'react';
import { Briefcase, UserCheck } from 'lucide-react';
import { EMPLOYER_STEPS, JOB_SEEKER_STEPS } from '../data/landingData';
import { WorkflowStep } from '../types/landing';

interface WorkflowColumnProps {
  title: string;
  subtitle: string;
  accent: 'indigo' | 'blue';
  icon: React.ComponentType<{ className?: string }>;
  steps: WorkflowStep[];
}

const WorkflowColumn: React.FC<WorkflowColumnProps> = ({
  title,
  subtitle,
  accent,
  icon: Icon,
  steps,
}) => {
  const isIndigo = accent === 'indigo';

  return (
    <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-8">
      <div className="flex items-center gap-3.5 border-b border-slate-100 pb-6">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
            isIndigo
              ? 'bg-indigo-600 text-white'
              : 'bg-gradient-to-br from-blue-600 to-violet-600 text-white'
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-display text-xl font-bold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
      </div>

      <ol className="mt-7 space-y-7">
        {steps.map((step, index) => (
          <li key={step.stepNumber} className="relative flex gap-4">
            {/* Connector line */}
            {index < steps.length - 1 && (
              <span
                className="absolute left-5 top-11 bottom-[-24px] w-px bg-slate-200"
                aria-hidden="true"
              />
            )}

            <div
              className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-semibold ${
                isIndigo
                  ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                  : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
              }`}
            >
              {step.stepNumber}
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-display text-base font-bold text-slate-900">
                  {step.title}
                </h4>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isIndigo
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  {step.badge}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {step.description}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};

export const HowItWorksSection: React.FC = () => {
  return (
    <section
      id="how-it-works"
      className="border-y border-slate-200/80 bg-slate-50/90 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
            How It Works
          </p>
          <h2 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Three structured steps for both sides of hiring
          </h2>
          <p className="mt-4 text-base text-slate-600 sm:text-lg">
            Whether you are looking for your next role or evaluating qualified
            candidates, every step is transparent and effortless.
          </p>
        </div>

        <div className="mt-14 grid gap-8 lg:grid-cols-2">
          <WorkflowColumn
            title="For Job Seekers"
            subtitle="From CV upload to explainable job matches"
            accent="indigo"
            icon={UserCheck}
            steps={JOB_SEEKER_STEPS}
          />
          <WorkflowColumn
            title="For Employers & Recruiters"
            subtitle="From AI requirement extraction to human-led hiring"
            accent="blue"
            icon={Briefcase}
            steps={EMPLOYER_STEPS}
          />
        </div>
      </div>
    </section>
  );
};
