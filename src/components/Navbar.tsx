import React, { useState } from 'react';
import { ArrowRight, HelpCircle, Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  activePage?: 'landing' | 'help';
  onNavigateHome: () => void;
  onNavigateHelp: () => void;
  onLogin: () => void;
  onGetStarted: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage = 'landing',
  onNavigateHome,
  onNavigateHelp,
  onLogin,
  onGetStarted,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleHomeClick = () => {
    setMobileOpen(false);
    onNavigateHome();
  };

  const handleHelpClick = () => {
    setMobileOpen(false);
    onNavigateHelp();
  };

  const handleSectionLink = (sectionId: string) => {
    setMobileOpen(false);
    if (activePage !== 'landing') {
      onNavigateHome();
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLoginClick = () => {
    setMobileOpen(false);
    onLogin();
  };

  const handleGetStartedClick = () => {
    setMobileOpen(false);
    onGetStarted();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={handleHomeClick}
          aria-label="TalentBridge AI Home"
          className="text-left focus:outline-none"
        >
          <BrandLogo />
        </button>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          <button
            type="button"
            onClick={handleHomeClick}
            className={`text-sm font-medium transition-colors ${
              activePage === 'landing'
                ? 'text-indigo-600'
                : 'text-slate-600 hover:text-indigo-600'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('who-its-for')}
            className="text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600"
          >
            Who It&apos;s For
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('how-it-works')}
            className="text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={handleHelpClick}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold transition-colors ${
              activePage === 'help'
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-700 hover:bg-slate-100 hover:text-indigo-600'
            }`}
          >
            <HelpCircle className="h-4 w-4 text-indigo-600" />
            Help
          </button>
        </nav>

        {/* Desktop actions */}
        <div className="hidden items-center gap-3 md:flex">
          <button
            type="button"
            onClick={handleLoginClick}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            Login
          </button>
          <button
            type="button"
            onClick={handleGetStartedClick}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            Get Started
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1.5" aria-label="Mobile navigation">
            <button
              type="button"
              onClick={handleHomeClick}
              className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('who-its-for')}
              className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600"
            >
              Who It&apos;s For
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('how-it-works')}
              className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={handleHelpClick}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              <HelpCircle className="h-4 w-4" />
              Help
            </button>
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleLoginClick}
              className="w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Login
            </button>
            <button
              type="button"
              onClick={handleGetStartedClick}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
