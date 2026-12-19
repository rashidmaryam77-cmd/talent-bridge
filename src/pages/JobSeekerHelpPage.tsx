import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  ClipboardList,
  FileCheck2,
  Search,
  Send,
  Settings,
  Sparkles,
  Upload,
  User,
  UserPlus,
} from 'lucide-react';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';

interface JobSeekerHelpPageProps {
  onNavigateHome: () => void;
  onNavigateHelp: () => void;
  onNavigateJobSeekerHelp: () => void;
  onNavigateEmployerHelp: () => void;
  onLogin: () => void;
  onRegister: () => void;
  onNavigatePortal: (role: 'JOB_SEEKER' | 'EMPLOYER' | 'ADMIN') => void;
}

const JOB_SEEKER_GUIDE_STEPS = [
  {
    number: 1,
    icon: UserPlus,
    title: 'Register as a Job Seeker',
    summary:
      'Click "Register as a Job Seeker" or "Get Started" from the home page, then select the Job Seeker account type.',
    details: [
      'Enter your full name, email address, and a password of at least 8 characters (or sign up with Google).',
      'Fill in your basic role details, including your professional field, current title, years of experience, and location.',
      'Review your details and submit — you will be signed in and taken directly to your Job Seeker Dashboard.',
    ],
  },
  {
    number: 2,
    icon: User,
    title: 'Complete Your Personal and Professional Profile',
    summary:
      'Open "My Profile" from the left sidebar to keep your background accurate and complete.',
    details: [
      'Click "Edit Profile" at the top of the page to update your contact details, headline, education, work experience, skills, certifications, and job preferences.',
      'Choose whether to enable Employer Discoverability if you want verified employers to find your profile for relevant roles.',
      'Click "Save Changes" when finished so your updates sync across the platform.',
    ],
  },
  {
    number: 3,
    icon: Upload,
    title: 'Upload Your CV (PDF or DOCX)',
    summary:
      'Navigate to "My CV" in the left sidebar to upload your resume.',
    details: [
      'Drag and drop a PDF (.pdf) or Word (.docx) file up to 5 MB into the upload area, or click "Browse Files" to select one from your device.',
      'Once selected, your file appears inside the upload box where you can replace or remove it before processing.',
      'Click "Upload and Process CV" to start structured extraction.',
    ],
  },
  {
    number: 4,
    icon: FileCheck2,
    title: 'Review and Confirm Extracted CV Details',
    summary:
      'After processing finishes, TalentBridge AI displays the extracted skills, education, work history, and certifications for your review.',
    details: [
      'Fields that could not be detected automatically are clearly marked as missing or uncertain rather than guessed.',
      'Edit any field, add missing information, or refine your skills list so everything reflects your real background.',
      'Confirm and save your reviewed CV data to sync it with your profile. You can replace or delete your CV anytime.',
    ],
  },
  {
    number: 5,
    icon: Search,
    title: 'Explore and Search for Jobs',
    summary:
      'Use "Find Jobs" in the sidebar to browse all published vacancies across organizations.',
    details: [
      'Search by job title, skill, organization, or location using the search bar.',
      'Narrow results using filters for professional field, location, job type, experience level, minimum match score, or saved jobs.',
      'Open any job card to view full requirements and bookmark roles you want to revisit later.',
    ],
  },
  {
    number: 6,
    icon: Sparkles,
    title: 'Get Personalized Job Recommendations',
    summary:
      'Open "Recommended Jobs" after uploading your CV to see vacancies matched specifically to your background.',
    details: [
      'Recommendations are generated only after you have uploaded a CV — if no CV is uploaded, the page prompts you to upload one first.',
      'TalentBridge AI checks mandatory requirements first and ranks eligible roles by match percentage using your skills, education, experience, and CV content.',
      'Click "View Match Explanation" on any card to see matched items, missing preferred qualifications, and supporting evidence. Replacing or deleting your CV automatically updates recommendations.',
    ],
  },
  {
    number: 7,
    icon: Send,
    title: 'Apply for Jobs',
    summary:
      'Submit applications directly from Recommended Jobs, Find Jobs, or a vacancy detail page.',
    details: [
      'Review the role description, match score, and requirement breakdown before applying.',
      'Click "Apply Now" to submit your application to the employer. Each vacancy can only be applied to once to prevent duplicate submissions.',
    ],
  },
  {
    number: 8,
    icon: ClipboardList,
    title: 'Track Applications in My Applications',
    summary:
      'Select "My Applications" in the left sidebar to monitor every role you have applied for.',
    details: [
      'View the current status of each application (Submitted, Under Review, Shortlisted, Interview Scheduled, Offer Extended, Hired, Rejected, or Withdrawn).',
      'When an employer schedules an interview, the date, time, round number, and meeting link appear directly on your application.',
      'If you are no longer interested in an active application, click "Withdraw" at any time.',
    ],
  },
  {
    number: 9,
    icon: Settings,
    title: 'Manage Account Settings and Preferences',
    summary:
      'Open "Settings" from the left sidebar to keep your account up to date and secure.',
    details: [
      'Update your personal information, registered email address, or account password under Account Management.',
      'Choose which notifications you want to receive under Notification Preferences.',
      'Manage profile discoverability, log out safely, or permanently delete your account under Privacy & Security and Session Management.',
    ],
  },
];

export const JobSeekerHelpPage: React.FC<JobSeekerHelpPageProps> = ({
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
              onClick={onNavigateEmployerHelp}
              className="text-xs font-semibold text-slate-600 underline-offset-4 transition-colors hover:text-indigo-600 hover:underline"
            >
              Looking for the Employer Guide?
            </button>
          </div>

          {/* Page Header */}
          <header className="mt-8 border-b border-slate-200 pb-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
              <Briefcase className="h-3.5 w-3.5" />
              Job Seeker Guide
            </div>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              How to Set Up Your Job Seeker Account
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
              Follow these steps to create your account, upload your CV, explore
              matched opportunities, and track your job applications on
              TalentBridge AI.
            </p>
          </header>

          {/* Numbered Steps */}
          <ol className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200/90 bg-white shadow-soft">
            {JOB_SEEKER_GUIDE_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li key={step.number} className="p-6 sm:p-8">
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 font-mono text-sm font-bold text-indigo-700 ring-1 ring-indigo-200/70">
                      {step.number}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-indigo-600" />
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
                Ready to get started?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Create your Job Seeker account or sign in to access your
                dashboard.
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
                Register as a Job Seeker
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
