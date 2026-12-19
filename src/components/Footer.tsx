import React from 'react';
import { Mail } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onNavigateHome: () => void;
  onNavigateHelp: () => void;
  onNavigateJobSeekerHelp: () => void;
  onNavigateEmployerHelp: () => void;
  onNavigatePortal: (role: 'JOB_SEEKER' | 'EMPLOYER' | 'ADMIN') => void;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigateHome,
  onNavigateHelp,
  onNavigateJobSeekerHelp,
  onNavigateEmployerHelp,
  onNavigatePortal,
}) => {
  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-5">
            <BrandLogo variant="light" />
            <p className="mt-3.5 max-w-sm text-sm leading-relaxed text-slate-400">
              AI-assisted talent and opportunity matching for Job Seekers and
              Employers, with transparent qualification insights and human-led
              hiring decisions.
            </p>
          </div>

          {/* Platform */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-bold tracking-wider text-white uppercase">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={onNavigateHome}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePortal('JOB_SEEKER')}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Job Seeker Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePortal('EMPLOYER')}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Employer Portal
                </button>
              </li>
            </ul>
          </div>

          {/* Help & Guides */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold tracking-wider text-white uppercase">
              Help &amp; Guides
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={onNavigateHelp}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Help Center
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateJobSeekerHelp}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Job Seeker Setup Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateEmployerHelp}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Employer Setup Guide
                </button>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-bold tracking-wider text-white uppercase">
              Contact
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-indigo-400" />
                <a
                  href="mailto:contact@talentbridge.ai"
                  className="transition-colors hover:text-white"
                >
                  contact@talentbridge.ai
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} TalentBridge AI. All rights reserved.</p>
          <p>Human-controlled recruitment powered by explainable matching</p>
        </div>
      </div>
    </footer>
  );
};
