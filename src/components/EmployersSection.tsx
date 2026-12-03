import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { EMPLOYER_PIPELINE_PREVIEW } from '../data/landingData';
import { PlaceholderAction } from '../types/landing';

interface EmployersSectionProps {
  onOpenPlaceholder: (action: PlaceholderAction) => void;
}

const EMPLOYER_CAPABILITIES = [
  {
    icon: SlidersHorizontal,
    title: 'AI-Assisted Vacancy Requirement Extraction',
    description:
      'Convert job descriptions into structured skills, certifications, and experience criteria you can review and edit before publishing.',
  },
  {
    icon: UserCheck,
    title: 'Evidence-Backed Candidate Shortlists',
    description:
      'Discover suitable applicants ranked by eligibility and match scores, with clear visibility into matched and missing qualifications.',
  },
  {
    icon: ClipboardCheck,
    title: 'Manual Recruitment Pipeline Control',
    description:
      'Move candidates smoothly across review, interview, and offer stages—AI assists your team and never auto-rejects or auto-hires.',
  },
];

export const EmployersSection: React.FC<EmployersSectionProps> = ({
  onOpenPlaceholder,
}) => {
  const handlePostVacancy = () => {
    onOpenPlaceholder({
      title: 'Employer Portal & Vacancy Creation',
      subtitle: 'Employer Dashboard — Upcoming Screen',
      targetScreen: '/employer/vacancies/new',
      description:
        'Only Screen 1 (Landing Page) is implemented at this stage. Vacancy creation, AI requirement extraction review, and candidate pipeline management will be built in the Employer Portal screens.',
    });
  };

  return (
    <section
      id="for-employers"
      className="relative overflow-hidden border-t border-slate-200/80 bg-gradient-to-b from-slate-50 to-indigo-50/40 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left Explanation & CTA */}
          <div className="lg:col-span-6">
            <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
              For Employers &amp; Recruiters
            </p>
            <h2 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Hire faster with structured vacancies and human-controlled pipelines
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Publish vacancies in minutes, evaluate top-matched candidates with
              transparent qualification evidence, and manage every recruitment stage
              from one clear workspace.
            </p>

            <div className="mt-8 space-y-5">
              {EMPLOYER_CAPABILITIES.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200/90">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={handlePostVacancy}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                Post a Vacancy
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handlePostVacancy}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:border-indigo-300 hover:text-indigo-700"
              >
                Explore Candidate Discovery
              </button>
            </div>
          </div>

          {/* Right Visual Employer Shortlist Mockup */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-elevated sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-indigo-600 uppercase">
                    Employer Shortlist Preview
                  </span>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Registered Nurse — ICU (St. Jude Hospital)
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Recruiter Controlled
                </span>
              </div>

              <div className="mt-5 space-y-3.5">
                {EMPLOYER_PIPELINE_PREVIEW.map((candidate) => (
                  <div
                    key={candidate.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 transition-colors hover:border-indigo-200 hover:bg-white"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-display text-sm font-bold text-slate-900">
                            {candidate.name}
                          </h4>
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                            {candidate.matchScore}% Fit
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {candidate.credentials}
                        </p>
                      </div>

                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                        {candidate.stage}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {candidate.matchedEvidence.map((ev) => (
                        <span
                          key={ev}
                          className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200/80"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          {ev}
                        </span>
                      ))}
                      {candidate.missingFlag && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/70">
                          {candidate.missingFlag}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-4 text-center text-xs text-slate-500">
                Sample preview — final shortlisting, interviews, and offers are always
                executed manually by your hiring team.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
