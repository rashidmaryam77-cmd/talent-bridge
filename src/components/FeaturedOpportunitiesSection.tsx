import React, { useState } from 'react';
import {
  MapPin,
  Clock,
  Sparkles,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import { FEATURED_OPPORTUNITIES } from '../data/landingData';
import { Opportunity, OpportunityCategory, PlaceholderAction } from '../types/landing';

interface FeaturedOpportunitiesSectionProps {
  onOpenPlaceholder: (action: PlaceholderAction) => void;
}

const CATEGORIES: OpportunityCategory[] = [
  'All',
  'Healthcare',
  'Engineering',
  'Data & AI',
  'Product & Finance',
];

export const FeaturedOpportunitiesSection: React.FC<
  FeaturedOpportunitiesSectionProps
> = ({ onOpenPlaceholder }) => {
  const [selectedCategory, setSelectedCategory] =
    useState<OpportunityCategory>('All');

  const filteredOpportunities =
    selectedCategory === 'All'
      ? FEATURED_OPPORTUNITIES
      : FEATURED_OPPORTUNITIES.filter((job) => job.category === selectedCategory);

  const handleInspectOpportunity = (job: Opportunity) => {
    onOpenPlaceholder({
      title: job.title,
      subtitle: `${job.organization} • Job Details & Application (Upcoming)`,
      targetScreen: `/jobs/${job.id}`,
      description:
        'Only Screen 1 (Landing Page) is implemented at this stage. Job detail pages, full match explanations, and one-click application submission will be available in upcoming Job Seeker screens.',
    });
  };

  return (
    <section id="featured-opportunities" className="bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
              Featured Opportunities
            </p>
            <h2 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Sample AI-matched roles across industries
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Preview how vacancies appear with match scores, eligibility indicators,
              and key matched criteria.
            </p>
          </div>

          {/* Interactive category filter */}
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Filter featured opportunities by field"
          >
            {CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Job Cards Grid */}
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredOpportunities.map((job) => (
            <article
              key={job.id}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-elevated"
            >
              <div>
                {/* Header row: org badge + match score */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${job.accentColor} font-display text-sm font-bold text-white shadow-sm`}
                    >
                      {job.organizationCode}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-500">
                        {job.organization}
                      </p>
                      <span className="text-[11px] text-slate-400">
                        Posted {job.postedAgo}
                      </span>
                    </div>
                  </div>

                  <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                    <Sparkles className="h-3 w-3" />
                    <span className="font-mono">{job.matchScore}%</span> Match
                  </div>
                </div>

                {/* Title */}
                <h3 className="mt-4 font-display text-lg font-bold leading-snug text-slate-900 group-hover:text-indigo-700 transition-colors">
                  {job.title}
                </h3>

                {/* Meta tags */}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {job.location} • {job.workModel}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {job.jobType}
                  </span>
                </div>

                {/* Match Score Progress Bar */}
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-500">
                      Sample Candidate Eligibility: {job.eligibilityStatus}
                    </span>
                    <span className="font-mono font-semibold text-indigo-700">
                      {job.salaryRange}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-blue-500"
                      style={{ width: `${job.matchScore}%` }}
                    />
                  </div>
                </div>

                {/* Matched Skills Chips */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {job.matchedCriteria.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700"
                    >
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Footer Action */}
              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-[11px] font-medium text-slate-500">
                  {job.missingNote ? `Note: ${job.missingNote}` : 'All core criteria met'}
                </span>
                <button
                  type="button"
                  onClick={() => handleInspectOpportunity(job)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
                >
                  View Match Details
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
