export type OpportunityCategory =
  | 'All'
  | 'Healthcare'
  | 'Engineering'
  | 'Data & AI'
  | 'Product & Finance';

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  organizationCode: string;
  location: string;
  workModel: 'On-site' | 'Hybrid' | 'Remote';
  jobType: 'Full-time' | 'Contract' | 'Part-time';
  category: Exclude<OpportunityCategory, 'All'>;
  salaryRange: string;
  matchScore: number;
  eligibilityStatus: 'Eligible' | 'Strong Fit';
  matchedCriteria: string[];
  missingNote?: string;
  postedAgo: string;
  accentColor: string;
}

export interface WorkflowStep {
  stepNumber: string;
  title: string;
  description: string;
  badge: string;
}

export interface CandidatePipelineItem {
  id: string;
  name: string;
  credentials: string;
  roleApplied: string;
  matchScore: number;
  stage: 'Shortlisted' | 'Under Review' | 'Interview';
  matchedEvidence: string[];
  missingFlag?: string;
}

export interface PlaceholderAction {
  title: string;
  subtitle: string;
  targetScreen: string;
  description: string;
  closeLabel?: string;
}
