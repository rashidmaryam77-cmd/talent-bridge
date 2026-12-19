import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ClipboardList,
  FilePlus2,
  FileText,
  FolderKanban,
  GitBranch,
  Inbox,
  Mail,
  Settings,
  UserPlus,
} from 'lucide-react';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';

interface EmployerHelpPageProps {
  onNavigateHome: () => void;
  onNavigateHelp: () => void;
  onNavigateJobSeekerHelp: () => void;
  onNavigateEmployerHelp: () => void;
  onLogin: () => void;
  onRegister: () => void;
  onNavigatePortal: (role: 'JOB_SEEKER' | 'EMPLOYER' | 'ADMIN') => void;
}

const EMPLOYER_GUIDE_STEPS = [
  {
    number: 1,
    icon: UserPlus,
    title: 'Register as an Employer',
    summary:
      'Click "Register as an Employer" or "Get Started" from the home page, then select the Employer account type.',
    details: [
      'Enter your full name, work email address, and a password of at least 8 characters (or sign up with Google).',
      'Provide your organization name, organization type (such as company, hospital, school, or firm), location, and your recruiter title.',
      'Complete registration to sign in automatically and open your Employer Dashboard.',
    ],
  },
  {
    number: 2,
    icon: Building2,
    title: 'Complete Your Company Profile',
    summary:
      'Open "Organization Profile" from the Employer Dashboard to establish your company identity across all job postings.',
    details: [
      'Verify your organization name, organization type, and primary location.',
      'Write a clear company summary describing what your organization does so job seekers understand your workplace.',
    ],
  },
  {
    number: 3,
    icon: Mail,
    title: 'Add Company Information and Contact Details',
    summary:
      'Keep your recruiting contact details and departments up to date inside Organization Profile.',
    details: [
      'Add your primary recruiter name, official contact email address, departments, and any relevant accreditation or licensing details.',
      'Save your changes so every published vacancy displays accurate organization information.',
    ],
  },
  {
    number: 4,
    icon: FilePlus2,
    title: 'Create and Publish Job Postings',
    summary:
      'Select "Create Vacancy" to post a new role with clear mandatory and preferred requirements.',
    details: [
      'Enter the job title, professional field, location, employment type, experience level, and job description.',
      'Use requirement extraction to structure qualifications from your description, then review, edit, and mark each requirement as Mandatory or Preferred.',
      'Confirm all required fields (including at least one mandatory requirement) and click Publish — or save as a Draft to finish later.',
    ],
  },
  {
    number: 5,
    icon: FolderKanban,
    title: 'Manage Existing Job Listings',
    summary:
      'Use "Manage Vacancies" to keep track of all published, draft, and closed roles.',
    details: [
      'Edit vacancy details or requirements whenever hiring needs change.',
      'Close a vacancy when you stop accepting applications, or reopen it later if the role becomes available again.',
    ],
  },
  {
    number: 6,
    icon: Inbox,
    title: 'View Received Applications',
    summary:
      'Open "Applicants" to see all candidates who have applied to your published vacancies.',
    details: [
      'Review incoming applications along with each candidate’s match score, eligibility status, and submission date.',
      'Filter or select an application to inspect full details before making any recruitment decision.',
    ],
  },
  {
    number: 7,
    icon: FileText,
    title: 'Review Applicant Profiles and CVs',
    summary:
      'Inspect each applicant’s structured profile, qualifications, and transparent match explanation.',
    details: [
      'View verified skills, education, work history, certifications, and supporting CV evidence side by side with your vacancy criteria.',
      'Check which requirements are matched, missing, or unverified — every review and shortlisting decision remains fully under your control.',
    ],
  },
  {
    number: 8,
    icon: GitBranch,
    title: 'Manage Applicants and Application Statuses',
    summary:
      'Use "Applicants" or "Recruitment Pipeline" to move candidates manually across hiring stages.',
    details: [
      'Update statuses through Under Review, Shortlisted, Interview Scheduled, Offer Extended, Hired, or Rejected — TalentBridge AI never auto-shortlists, auto-rejects, or auto-hires.',
      'For shortlisted candidates, schedule an interview with a date, time, and meeting link directly from the pipeline.',
      'Status updates are logged with timestamps and synced immediately to the candidate’s My Applications view.',
    ],
  },
  {
    number: 9,
    icon: Settings,
    title: 'Manage Employer Account Settings',
    summary:
      'Open "Settings" in your Employer portal to maintain your recruiter account security.',
    details: [
      'Update your account password securely whenever needed.',
      'Log out cleanly when finishing a session on a shared device to protect candidate data.',
    ],
  },
];

export const EmployerHelpPage: React.FC<EmployerHelpPageProps> = ({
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
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          {/* Breadcrumb / Back navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onNavigateHelp}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Help
              </button>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={onNavigateHome}
                className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
              >
                Back to Home
              </button>
            </div>

            <button
              type="button"
              onClick={onNavigateJobSeekerHelp}
              className="text-xs font-semibold text-slate-600 underline-offset-4 transition-colors hover:text-indigo-600 hover:underline"
            >
              Looking for the Job Seeker Guide?
            </button>
          </div>

          {/* Page Header */}
          <header className="mt-8 border-b border-slate-200 pb-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/70">
              <ClipboardList className="h-3.5 w-3.5" />
              Employer Guide
            </div>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              How to Set Up Your Employer Account
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
              Follow these steps to register your organization, publish
              vacancies, evaluate applicants transparently, and manage your
              recruitment pipeline on TalentBridge AI.
            </p>
          </header>

          {/* Numbered Steps */}
          <ol className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200/90 bg-white shadow-soft">
            {EMPLOYER_GUIDE_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li key={step.number} className="p-6 sm:p-8">
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-mono text-sm font-bold text-blue-700 ring-1 ring-blue-200/70">
                      {step.number}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-blue-600" />
                        <h2 className="font-display text-lg font-bold text-slate-900">
                          {step.title}
                        </h2>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-slate-700">
                        {step.summary}
                      </p>
                      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600">
                        {step.details.map((detail) => (
                          <li key={detail}>{detail}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Bottom Get Started CTA */}
          <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 sm:flex-row sm:p-7">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Ready to start hiring?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Register your organization or sign in to manage your vacancies
                and applicants.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLogin}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Login
              </button>
              <button
                type="button"
                onClick={onRegister}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
              >
                Register as an Employer
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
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
