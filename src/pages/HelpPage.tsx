import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  HelpCircle,
} from 'lucide-react';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';

interface HelpPageProps {
  onNavigateHome: () => void;
  onNavigateHelp: () => void;
  onNavigateJobSeekerHelp: () => void;
  onNavigateEmployerHelp: () => void;
  onLogin: () => void;
  onRegister: () => void;
  onNavigatePortal: (role: 'JOB_SEEKER' | 'EMPLOYER' | 'ADMIN') => void;
}

export const HelpPage: React.FC<HelpPageProps> = ({
  onNavigateHome,
  onNavigateHelp,
  onNavigateJobSeekerHelp,
  onNavigateEmployerHelp,
  onLogin,
  onRegister,
  onNavigatePortal,
}) => {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar
        activePage="help"
        onNavigateHome={onNavigateHome}
        onNavigateHelp={onNavigateHelp}
        onLogin={onLogin}
        onGetStarted={onRegister}
      />

      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </button>

          <div className="mt-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
              <HelpCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Help &amp; Setup Guides
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-slate-600">
              Choose your account type below to view step-by-step instructions
              for getting started on TalentBridge AI.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {/* Job Seeker Guide Option */}
            <button
              type="button"
              onClick={onNavigateJobSeekerHelp}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-7 text-left shadow-soft transition-all hover:border-indigo-300 hover:shadow-elevated focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
                  <Briefcase className="h-6 w-6" />
                </div>
                <h2 className="mt-5 font-display text-xl font-bold text-slate-900">
                  Job Seeker Guide
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Learn how to register, build your profile, upload your CV,
                  receive personalized job recommendations, apply, and track
                  your applications.
                </p>
              </div>

              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition-colors group-hover:text-indigo-800">
                Open Job Seeker Guide
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            {/* Employer Guide Option */}
            <button
              type="button"
              onClick={onNavigateEmployerHelp}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-7 text-left shadow-soft transition-all hover:border-blue-300 hover:shadow-elevated focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              <div>
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-200/70 transition-colors group-hover:bg-blue-600 group-hover:text-white">
                  <Building2 className="h-6 w-6" />
                </div>
                <h2 className="mt-5 font-display text-xl font-bold text-slate-900">
                  Employer Guide
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Learn how to create an employer account, set up your company
                  profile, publish job postings, review applicant CVs, and
                  manage your hiring pipeline.
                </p>
              </div>

              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition-colors group-hover:text-blue-800">
                Open Employer Guide
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          </div>
        </div>
      </main>

      <Footer
        onNavigateHome={onNavigateHome}
        onNavigateHelp={onNavigateHelp}
        onNavigateJobSeekerHelp={onNavigateJobSeekerHelp}
        onNavigateEmployerHelp={onNavigateEmployerHelp}
        onNavigatePortal={onNavigatePortal}
      />
    </div>
  );
};
