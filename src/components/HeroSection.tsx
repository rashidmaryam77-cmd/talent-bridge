import React from 'react';
import { ArrowRight, Briefcase, Building2 } from 'lucide-react';

interface HeroSectionProps {
  onRegisterJobSeeker: () => void;
  onRegisterEmployer: () => void;
  onLogin: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onRegisterJobSeeker,
  onRegisterEmployer,
  onLogin,
}) => {
  return (
    <section
      id="home"
      className="bg-hero-mesh relative overflow-hidden border-b border-slate-200/70"
    >
      <div className="bg-subtle-grid pointer-events-none absolute inset-0 opacity-45" />

      <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28 lg:px-8">
        <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
          AI-Assisted Recruitment Platform
        </p>

        <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
          Connect the right talent with the right{' '}
          <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 bg-clip-text text-transparent">
            opportunities
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          TalentBridge AI helps job seekers discover roles matched to their CV
          and helps employers publish vacancies, review qualified applicants,
          and make every hiring decision with clarity.
        </p>

        {/* Primary Registration Actions */}
        <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
          <button
            type="button"
            onClick={onRegisterJobSeeker}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:w-auto"
          >
            <Briefcase className="h-4 w-4" />
            Register as a Job Seeker
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onRegisterEmployer}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition-all hover:border-indigo-300 hover:bg-indigo-50/40 hover:text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:w-auto"
          >
            <Building2 className="h-4 w-4 text-indigo-600" />
            Register as an Employer
          </button>
        </div>

        <p className="mt-6 text-sm text-slate-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onLogin}
            className="font-semibold text-indigo-600 underline-offset-4 transition-colors hover:text-indigo-800 hover:underline"
          >
            Login here
          </button>
        </p>
      </div>
    </section>
  );
};
