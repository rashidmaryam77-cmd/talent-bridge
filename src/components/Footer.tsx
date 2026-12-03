import React from 'react';
import { Mail, MapPin, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PlaceholderAction } from '../types/landing';

interface FooterProps {
  onOpenPlaceholder: (action: PlaceholderAction) => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenPlaceholder }) => {
  const handleUpcomingLink = (label: string, route: string) => {
    onOpenPlaceholder({
      title: label,
      subtitle: 'Upcoming Platform Page',
      targetScreen: route,
      description:
        'Only Screen 1 (Landing Page) is active in this stage of the prototype. Additional portals and informational routes will be implemented next.',
    });
  };

  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Mission */}
          <div className="lg:col-span-4">
            <BrandLogo variant="light" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              An Autonomous AI Talent &amp; Opportunity Matching Platform combining
              intelligent CV analysis, requirement extraction, and explainable match
              scores under strict human decision control.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-800/60 px-3 py-1.5 text-xs text-slate-300">
              <ShieldCheck className="h-4 w-4 text-indigo-400" />
              <span>Human-in-the-Loop Recruitment Standard</span>
            </div>
          </div>

          {/* Navigation */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-bold tracking-wider text-white uppercase">
              Navigation
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a href="#home" className="text-slate-400 transition-colors hover:text-white">
                  Home
                </a>
              </li>
              <li>
                <a
                  href="#featured-opportunities"
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  Find Jobs
                </a>
              </li>
              <li>
                <a
                  href="#for-employers"
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  Find Talent
                </a>
              </li>
              <li>
                <a
                  href="#how-it-works"
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  How It Works
                </a>
              </li>
            </ul>
          </div>

          {/* About */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold tracking-wider text-white uppercase">
              About
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a
                  href="#benefits"
                  className="text-slate-400 transition-colors hover:text-white"
                >
                  Explainable AI Matching
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleUpcomingLink('Job Seeker Portal', '/seeker')}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Job Seeker Workspace
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleUpcomingLink('Employer Portal', '/employer')}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Employer &amp; Recruiter Suite
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleUpcomingLink('Governance & Audit', '/admin')}
                  className="text-left text-slate-400 transition-colors hover:text-white"
                >
                  Human Governance &amp; Audit
                </button>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold tracking-wider text-white uppercase">
              Contact
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-indigo-400" />
                <a
                  href="mailto:contact@talentbridge.ai"
                  className="transition-colors hover:text-white"
                >
                  contact@talentbridge.ai
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                <span>Enterprise Talent Intelligence Suite</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-8 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} TalentBridge AI. All rights reserved.</p>
          <p>Autonomous AI Talent &amp; Opportunity Matching Platform • Screen 1 Prototype</p>
        </div>
      </div>
    </footer>
  );
};
