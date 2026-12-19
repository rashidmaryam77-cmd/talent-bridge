import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Banknote,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  FileCheck2,
  FileText,
  GraduationCap,
  ListChecks,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { EmployerShell } from '../components/EmployerShell';
import {
  EXPERIENCE_LEVEL_OPTIONS,
  JOB_TYPE_FILTER_OPTIONS,
} from '../data/jobListingsData';
import {
  extractVacancyRequirementsApi,
  readVacancyPdfAsBase64,
} from '../services/employerService';
import { useProfessionalFields } from '../services/professionalFieldsService';
import { AuthenticatedUser } from '../types/auth';
import {
  EmployerDestinationRoute,
  EmployerNavigationContext,
  EmployerVacancyItem,
  ExtractedVacancyRequirements,
  RequirementPriority,
} from '../types/employer';

interface CreateVacancyPageProps {
  user: AuthenticatedUser;
  organizationName?: string;
  vacanciesCount: number;
  applicantsCount?: number;
  recommendedCandidatesCount?: number;
  editingVacancy?: EmployerVacancyItem | null;
  onSaveVacancy: (
    vacancy: EmployerVacancyItem,
    mode: 'draft' | 'publish'
  ) => Promise<EmployerVacancyItem | void> | EmployerVacancyItem | void;
  onNavigate: (
    route: EmployerDestinationRoute,
    context?: EmployerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

type VacancyWorkflowStage =
  | 'info'
  | 'description'
  | 'ai-upload'
  | 'extracting'
  | 'review'
  | 'preview'
  | 'published';

type RequirementEntryMode = 'manual' | 'ai';

interface SelectedVacancyPdf {
  name: string;
  sizeBytes: number;
  rawFile: File;
}

const MAX_VACANCY_PDF_BYTES = 5 * 1024 * 1024;

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const isAcceptedPdfFile = (file: File): boolean => {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.pdf')) return false;
  if (!file.type) return true;
  return file.type === 'application/pdf' || file.type === 'application/x-pdf';
};

interface VacancyBasicInfo {
  title: string;
  professionalField: string;
  organization: string;
  location: string;
  employmentType: string;
  openings: string;
  salaryRange: string;
  experienceLevel: string;
  applicationDeadline: string;
}

type ValidationErrors = Record<string, string>;

const STEPPER_ITEMS = [
  { id: 1, label: 'Vacancy Info' },
  { id: 2, label: 'Job Description' },
  { id: 3, label: 'AI Extraction' },
  { id: 4, label: 'Review Criteria' },
  { id: 5, label: 'Preview & Publish' },
] as const;

const EXTRACTION_STEPS = [
  {
    label: 'Reading uploaded PDF document',
    detail: 'Parsing vacancy text and document layout securely on the backend...',
  },
  {
    label: 'Identifying vacancy details & role metadata',
    detail: 'Detecting job title, location, work arrangement, and employment type...',
  },
  {
    label: 'Identifying required education & experience',
    detail: 'Detecting degree credentials and minimum experience requirements...',
  },
  {
    label: 'Extracting required and preferred skills',
    detail: 'Separating mandatory skills from nice-to-have qualifications...',
  },
  {
    label: 'Detecting certifications & responsibilities',
    detail: 'Capturing licenses, certifications, and core daily duties...',
  },
  {
    label: 'Preparing editable vacancy form',
    detail: 'Ready for your review and edits before publishing...',
  },
];

const createId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const CreateVacancyPage: React.FC<CreateVacancyPageProps> = ({
  user,
  organizationName: organizationNameProp,
  vacanciesCount,
  applicantsCount,
  recommendedCandidatesCount,
  editingVacancy,
  onSaveVacancy,
  onNavigate,
  onNavigateToLanding,
  onLogout,
}) => {
  const fieldCatalog = useProfessionalFields();
  const defaultOrg =
    organizationNameProp ||
    user.organizationOrField?.split('•')[0]?.trim() ||
    '';
  const recruiterRole =
    user.organizationOrField?.split('•')[1]?.trim() ||
    'Talent Acquisition Lead';

  const [entryMode, setEntryMode] = useState<RequirementEntryMode>('manual');
  const [stage, setStage] = useState<VacancyWorkflowStage>('info');

  // AI PDF extraction upload state
  const [selectedPdf, setSelectedPdf] = useState<SelectedVacancyPdf | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [extractedFromPdf, setExtractedFromPdf] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  // Step 1 state
  const [info, setInfo] = useState<VacancyBasicInfo>(() => ({
    title: editingVacancy?.title || '',
    professionalField: editingVacancy?.professionalField || '',
    organization: editingVacancy?.organization || defaultOrg,
    location: editingVacancy?.location || '',
    employmentType: editingVacancy?.employmentType || '',
    openings: editingVacancy ? String(editingVacancy.openings) : '1',
    salaryRange: editingVacancy?.salaryRange || '',
    experienceLevel: editingVacancy?.experienceLevel || '',
    applicationDeadline: editingVacancy?.applicationDeadline || '',
  }));

  // Step 2 state
  const [description, setDescription] = useState<string>(
    editingVacancy?.description || ''
  );

  // Step 3 backend extraction state
  const [extractStepIdx, setExtractStepIdx] = useState(0);
  const [extractProgress, setExtractProgress] = useState(0);

  // Step 4 reviewed requirements state
  const [requirements, setRequirements] =
    useState<ExtractedVacancyRequirements | null>(
      editingVacancy?.requirements ?? null
    );

  // Add-item inputs in Step 4
  const [newSkillText, setNewSkillText] = useState('');
  const [newSkillPriority, setNewSkillPriority] =
    useState<RequirementPriority>('mandatory');
  const [newEducationText, setNewEducationText] = useState('');
  const [newExperienceText, setNewExperienceText] = useState('');
  const [newCertText, setNewCertText] = useState('');
  const [newCertPriority, setNewCertPriority] =
    useState<RequirementPriority>('mandatory');
  const [newResponsibilityText, setNewResponsibilityText] = useState('');
  const [newOtherText, setNewOtherText] = useState('');
  const [newOtherPriority, setNewOtherPriority] =
    useState<RequirementPriority>('preferred');

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedResult, setSavedResult] = useState<{
    mode: 'draft' | 'publish';
    vacancy: EmployerVacancyItem;
  } | null>(null);

  const timersRef = useRef<number[]>([]);
  const submitTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
    };
  }, []);

  const currentStepNum = useMemo(() => {
    switch (stage) {
      case 'info':
        return 1;
      case 'description':
      case 'ai-upload':
        return 2;
      case 'extracting':
        return 3;
      case 'review':
        return 4;
      case 'preview':
      case 'published':
        return 5;
    }
  }, [stage]);

  const handleSelectEntryMode = (mode: RequirementEntryMode) => {
    setEntryMode(mode);
    setErrors({});
    setPdfError(null);
    if (mode === 'ai') {
      setStage('ai-upload');
    } else {
      setStage(stage === 'ai-upload' ? 'info' : stage);
    }
  };

  const validateAndSelectPdf = (file: File) => {
    setPdfError(null);
    if (!isAcceptedPdfFile(file)) {
      setPdfError(
        `Unsupported file format ("${file.name}"). Please upload a PDF (.pdf) document containing the job description or vacancy requirements.`
      );
      return;
    }
    if (file.size === 0) {
      setPdfError(
        'The selected PDF file appears to be empty. Please choose a valid PDF document.'
      );
      return;
    }
    if (file.size > MAX_VACANCY_PDF_BYTES) {
      setPdfError(
        `File size (${formatFileSize(file.size)}) exceeds the 5 MB maximum limit. Please upload a smaller PDF file.`
      );
      return;
    }
    setSelectedPdf({
      name: file.name,
      sizeBytes: file.size,
      rawFile: file,
    });
  };

  const handlePdfInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      validateAndSelectPdf(file);
    }
    event.target.value = '';
  };

  const handlePdfDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragActive) setIsDragActive(true);
  };

  const handlePdfDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
  };

  const handlePdfDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      validateAndSelectPdf(file);
    }
  };

  const handleRemovePdf = () => {
    setSelectedPdf(null);
    setPdfError(null);
    if (pdfInputRef.current) {
      pdfInputRef.current.value = '';
    }
  };

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validateStep1 = (): ValidationErrors => {
    const next: ValidationErrors = {};
    if (!info.title.trim()) {
      next.title = 'Job title is required.';
    }
    if (!info.professionalField.trim()) {
      next.professionalField = 'Please select a professional field.';
    }
    if (!info.organization.trim()) {
      next.organization = 'Organization name is required.';
    }
    if (!info.location.trim()) {
      next.location = 'Location is required.';
    }
    if (!info.employmentType.trim()) {
      next.employmentType = 'Please select an employment type.';
    }
    const openingsNum = Number(info.openings);
    if (!info.openings.trim() || Number.isNaN(openingsNum) || openingsNum < 1) {
      next.openings = 'Number of vacancies must be at least 1.';
    }
    if (!info.experienceLevel.trim()) {
      next.experienceLevel = 'Please select an experience level.';
    }
    if (!info.applicationDeadline.trim()) {
      next.applicationDeadline = 'Application deadline is required.';
    }
    return next;
  };

  const handleStep1Next = (event: React.FormEvent) => {
    event.preventDefault();
    const stepErrors = validateStep1();
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    setStage('description');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleManualDescriptionContinue = (event: React.FormEvent) => {
    event.preventDefault();
    if (description.trim().length < 20) {
      setErrors({
        description:
          'Please enter a job description of at least 20 characters before continuing.',
      });
      return;
    }

    setErrors({});
    setExtractedFromPdf(false);
    setRequirements((prev) =>
      prev ?? {
        education: [],
        experience: [],
        skills: [],
        certifications: [],
        responsibilities: description
          .split(/\n/)
          .map((line) => line.replace(/^[-•*\s]+/, '').trim())
          .filter((line) => line.length >= 10)
          .slice(0, 6),
        otherQualifications: [],
      }
    );
    setStage('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProceedPdfExtraction = async () => {
    if (!selectedPdf) {
      setPdfError(
        'Please select a vacancy or job description PDF file before clicking Proceed.'
      );
      return;
    }

    setPdfError(null);
    setErrors({});
    clearTimers();
    setExtractStepIdx(0);
    setExtractProgress(14);
    setStage('extracting');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const delays = [280, 580, 900, 1220, 1550, 1880];
    const progressMarks = [24, 42, 60, 76, 90, 96];

    delays.forEach((delay, idx) => {
      const id = window.setTimeout(() => {
        setExtractStepIdx(idx);
        setExtractProgress(progressMarks[idx]);
      }, delay);
      timersRef.current.push(id);
    });

    try {
      const fileContentBase64 = await readVacancyPdfAsBase64(
        selectedPdf.rawFile
      );
      const result = await extractVacancyRequirementsApi({
        fileName: selectedPdf.name,
        fileSizeBytes: selectedPdf.sizeBytes,
        fileContentBase64,
        title: info.title.trim() || undefined,
        professionalField: info.professionalField || undefined,
        experienceLevel: info.experienceLevel || undefined,
      });

      clearTimers();
      setExtractStepIdx(EXTRACTION_STEPS.length - 1);
      setExtractProgress(100);

      const fields = result.extractedFields || {};
      const matchedField =
        fields.professionalField &&
        fieldCatalog.names.includes(fields.professionalField)
          ? fields.professionalField
          : '';
      const matchedEmploymentType =
        fields.employmentType &&
        JOB_TYPE_FILTER_OPTIONS.includes(
          fields.employmentType as (typeof JOB_TYPE_FILTER_OPTIONS)[number]
        )
          ? fields.employmentType
          : '';
      const matchedExperienceLevel =
        fields.experienceLevel &&
        EXPERIENCE_LEVEL_OPTIONS.includes(
          fields.experienceLevel as (typeof EXPERIENCE_LEVEL_OPTIONS)[number]
        )
          ? fields.experienceLevel
          : '';

      setInfo((prev) => ({
        title: fields.title || prev.title,
        professionalField: matchedField || prev.professionalField,
        organization: prev.organization || defaultOrg,
        location: fields.location || prev.location,
        employmentType: matchedEmploymentType || prev.employmentType,
        openings: prev.openings || '1',
        salaryRange: fields.salaryRange || prev.salaryRange,
        experienceLevel: matchedExperienceLevel || prev.experienceLevel,
        applicationDeadline: prev.applicationDeadline,
      }));

      if (fields.description) {
        setDescription(fields.description);
      }

      setRequirements(result.requirements);
      setExtractedFromPdf(true);
      setStage('review');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      clearTimers();
      setPdfError(
        err instanceof Error
          ? err.message
          : 'Unable to extract requirements from this PDF right now. Please replace the file and try again.'
      );
      setStage('ai-upload');
    }
  };

  // Requirement list helpers for Step 4
  const togglePriority = (
    category: 'education' | 'experience' | 'skills' | 'certifications' | 'otherQualifications',
    id: string
  ) => {
    setRequirements((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [category]: prev[category].map((item) =>
          item.id === id
            ? {
                ...item,
                priority:
                  item.priority === 'mandatory' ? 'preferred' : 'mandatory',
              }
            : item
        ),
      };
    });
  };

  const updateRequirementText = (
    category: 'education' | 'experience' | 'skills' | 'certifications' | 'otherQualifications',
    id: string,
    text: string
  ) => {
    setRequirements((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [category]: prev[category].map((item) =>
          item.id === id ? { ...item, text } : item
        ),
      };
    });
  };

  const removeRequirementItem = (
    category: 'education' | 'experience' | 'skills' | 'certifications' | 'otherQualifications',
    id: string
  ) => {
    setRequirements((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [category]: prev[category].filter((item) => item.id !== id),
      };
    });
  };

  const addRequirementItem = (
    category: 'education' | 'experience' | 'skills' | 'certifications' | 'otherQualifications',
    rawText: string,
    priority: RequirementPriority,
    resetInput: () => void
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    setRequirements((prev) => {
      if (!prev) return prev;
      const duplicate = prev[category].some(
        (item) => item.text.toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) return prev;
      return {
        ...prev,
        [category]: [
          ...prev[category],
          { id: createId(category), text: trimmed, priority },
        ],
      };
    });
    resetInput();
    clearError('review');
  };

  const updateResponsibility = (index: number, value: string) => {
    setRequirements((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        responsibilities: prev.responsibilities.map((r, i) =>
          i === index ? value : r
        ),
      };
    });
  };

  const removeResponsibility = (index: number) => {
    setRequirements((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        responsibilities: prev.responsibilities.filter((_, i) => i !== index),
      };
    });
  };

  const addResponsibility = () => {
    const trimmed = newResponsibilityText.trim();
    if (!trimmed) return;
    setRequirements((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        responsibilities: [...prev.responsibilities, trimmed],
      };
    });
    setNewResponsibilityText('');
    clearError('review');
  };

  const requirementCounts = useMemo(() => {
    if (!requirements) return { mandatory: 0, preferred: 0 };
    const allItems = [
      ...requirements.education,
      ...requirements.experience,
      ...requirements.skills,
      ...requirements.certifications,
      ...requirements.otherQualifications,
    ];
    return {
      mandatory: allItems.filter((i) => i.priority === 'mandatory').length,
      preferred: allItems.filter((i) => i.priority === 'preferred').length,
    };
  }, [requirements]);

  const handleProceedToPreview = () => {
    if (!requirements) return;
    const stepErrors = validateStep1();
    if (description.trim().length < 10) {
      stepErrors.description =
        'Please provide a job description of at least 10 characters.';
    }
    const nonEmptySkills = requirements.skills.filter((s) => s.text.trim());
    const nonEmptyResponsibilities = requirements.responsibilities.filter((r) =>
      r.trim()
    );
    if (nonEmptySkills.length === 0) {
      stepErrors.review =
        'Please include at least one required or preferred skill before previewing.';
    } else if (nonEmptyResponsibilities.length === 0) {
      stepErrors.review =
        'Please include at least one job responsibility before previewing.';
    }
    if (Object.keys(stepErrors).length > 0) {
      if (!stepErrors.review) {
        stepErrors.review =
          'Please complete the highlighted vacancy information fields above before previewing.';
      }
      setErrors(stepErrors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setErrors({});
    setStage('preview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinalizeVacancy = async (mode: 'draft' | 'publish') => {
    if (isSubmitting || !requirements) return;
    clearError('submit');

    if (mode === 'publish' && requirementCounts.mandatory === 0) {
      setErrors((prev) => ({
        ...prev,
        submit:
          'At least one mandatory requirement must be marked before publishing this vacancy (FR-17).',
      }));
      return;
    }

    setIsSubmitting(true);

    const cleanedRequirements: ExtractedVacancyRequirements = {
      education: requirements.education.filter((i) => i.text.trim()),
      experience: requirements.experience.filter((i) => i.text.trim()),
      skills: requirements.skills.filter((i) => i.text.trim()),
      certifications: requirements.certifications.filter((i) => i.text.trim()),
      responsibilities: requirements.responsibilities.filter((r) => r.trim()),
      otherQualifications: requirements.otherQualifications.filter((i) =>
        i.text.trim()
      ),
    };

    const newVacancy: EmployerVacancyItem = {
      id: editingVacancy?.id || `vac-${Date.now().toString(36)}`,
      vacancyId: editingVacancy?.vacancyId,
      title: info.title.trim(),
      department: info.professionalField,
      organization: info.organization.trim(),
      professionalField: info.professionalField,
      location: info.location.trim(),
      employmentType: info.employmentType,
      openings: Math.max(1, Number(info.openings) || 1),
      salaryRange: info.salaryRange.trim() || undefined,
      experienceLevel: info.experienceLevel,
      applicationDeadline: info.applicationDeadline,
      description: description.trim(),
      requirements: cleanedRequirements,
      applicantsCount: editingVacancy?.applicantsCount ?? 0,
      status: mode === 'publish' ? 'Active' : 'Draft',
      postedAgo: editingVacancy?.postedAgo ?? 'Just now',
    };

    try {
      const persisted = await onSaveVacancy(newVacancy, mode);
      const finalVacancy = persisted || newVacancy;
      setSavedResult({ mode, vacancy: finalVacancy });
      setStage('published');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submit:
          err instanceof Error
            ? err.message
            : 'Unable to save vacancy right now. Please try again.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetWorkflow = () => {
    setInfo({
      title: '',
      professionalField: '',
      organization: defaultOrg,
      location: '',
      employmentType: '',
      openings: '1',
      salaryRange: '',
      experienceLevel: '',
      applicationDeadline: '',
    });
    setDescription('');
    setRequirements(null);
    setSelectedPdf(null);
    setPdfError(null);
    setExtractedFromPdf(false);
    setEntryMode('manual');
    setErrors({});
    setSavedResult(null);
    setStage('info');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const inputClass = (hasError: boolean) =>
    `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
    }`;

  const wordCount = useMemo(
    () => description.trim().split(/\s+/).filter(Boolean).length,
    [description]
  );

  return (
    <EmployerShell
      activeRoute="create-vacancy"
      user={user}
      organizationName={defaultOrg}
      recruiterRole={recruiterRole}
      headerTitle="Create Vacancy"
      vacanciesCount={vacanciesCount}
      applicantsCount={applicantsCount}
      recommendedCandidatesCount={recommendedCandidatesCount}
      onNavigate={onNavigate}
      onNavigateToLanding={onNavigateToLanding}
      onLogout={onLogout}
    >
      {/* 5-STEP WORKFLOW PROGRESS STEPPER */}
      <nav
        aria-label="Vacancy creation progress"
        className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft sm:p-5"
      >
        <ol className="grid grid-cols-5 gap-1.5 sm:gap-3">
          {STEPPER_ITEMS.map((step) => {
            const isCompleted =
              currentStepNum > step.id || stage === 'published';
            const isActive =
              currentStepNum === step.id && stage !== 'published';
            return (
              <li
                key={step.id}
                className="flex flex-col items-center text-center"
              >
                <div className="flex w-full items-center">
                  <div
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      step.id === 1
                        ? 'bg-transparent'
                        : isCompleted || isActive
                          ? 'bg-indigo-600'
                          : 'bg-slate-200'
                    }`}
                  />
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold transition-all sm:h-9 sm:w-9 ${
                      isCompleted
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : isActive
                          ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                          : 'border border-slate-300 bg-white text-slate-500'
                    }`}
                    aria-current={isActive ? 'step' : undefined}
                  >
                    {isCompleted ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      `0${step.id}`
                    )}
                  </div>
                  <div
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      step.id === 5
                        ? 'bg-transparent'
                        : isCompleted
                          ? 'bg-emerald-500'
                          : 'bg-slate-200'
                    }`}
                  />
                </div>
                <span
                  className={`mt-2 text-[10px] font-semibold sm:text-xs ${
                    isActive
                      ? 'text-indigo-700'
                      : isCompleted
                        ? 'text-emerald-700'
                        : 'text-slate-500'
                  }`}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* SEPARATE ENTRY METHOD SELECTOR: MANUAL ENTRY VS AI PDF EXTRACTION */}
      {(stage === 'info' || stage === 'description' || stage === 'ai-upload') && (
        <section
          aria-label="Choose vacancy requirement entry method"
          className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft sm:p-5"
        >
          <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
            Requirement Entry Method
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleSelectEntryMode('manual')}
              aria-pressed={entryMode === 'manual'}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                entryMode === 'manual'
                  ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/40'
                  : 'border-slate-200 bg-slate-50/50 hover:border-indigo-300 hover:bg-indigo-50/25'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  entryMode === 'manual'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                <Edit3 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900">
                  Manual Requirement Entry
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Fill in vacancy details, write the job description, and enter
                  criteria manually without uploading a file.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelectEntryMode('ai')}
              aria-pressed={entryMode === 'ai'}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                entryMode === 'ai'
                  ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/40'
                  : 'border-slate-200 bg-slate-50/50 hover:border-indigo-300 hover:bg-indigo-50/25'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  entryMode === 'ai'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-indigo-600 ring-1 ring-indigo-200/80'
                }`}
              >
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-slate-900">
                  AI Requirement Extraction
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Upload a job description PDF to automatically extract vacancy
                  fields and structured requirements for review.
                </p>
              </div>
            </button>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* STEP 1 — VACANCY INFORMATION (MANUAL ENTRY)                           */}
      {/* ===================================================================== */}
      {stage === 'info' && (
        <form
          onSubmit={handleStep1Next}
          noValidate
          className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                Step 1 of 5 — Vacancy Information
              </span>
              <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                Define core vacancy details
              </h2>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                Provide structured job metadata before entering the job
                description and vacancy criteria manually.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Job Title */}
            <div className="sm:col-span-2">
              <label
                htmlFor="vac-title"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Job Title <span className="text-red-500">*</span>
              </label>
              <input
                id="vac-title"
                type="text"
                value={info.title}
                onChange={(e) => {
                  setInfo((prev) => ({ ...prev, title: e.target.value }));
                  clearError('title');
                }}
                placeholder="e.g., Registered Nurse or Software Engineer"
                className={inputClass(Boolean(errors.title))}
              />
              {errors.title && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.title}
                </p>
              )}
            </div>

            {/* Professional Field */}
            <div>
              <label
                htmlFor="vac-field"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Professional Field <span className="text-red-500">*</span>
              </label>
              <select
                id="vac-field"
                value={info.professionalField}
                onChange={(e) => {
                  setInfo((prev) => ({
                    ...prev,
                    professionalField: e.target.value,
                  }));
                  clearError('professionalField');
                }}
                className={inputClass(Boolean(errors.professionalField))}
              >
                <option value="">{fieldCatalog.placeholder}</option>
                {fieldCatalog.names.map((field) => (
                  <option key={field} value={field}>
                    {field}
                  </option>
                ))}
              </select>
              {fieldCatalog.error && <p role="alert" className="mt-1 text-xs text-red-600">{fieldCatalog.error}</p>}
              {errors.professionalField && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.professionalField}
                </p>
              )}
            </div>

            {/* Organization */}
            <div>
              <label
                htmlFor="vac-org"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Organization <span className="text-red-500">*</span>
              </label>
              <input
                id="vac-org"
                type="text"
                value={info.organization}
                onChange={(e) => {
                  setInfo((prev) => ({
                    ...prev,
                    organization: e.target.value,
                  }));
                  clearError('organization');
                }}
                placeholder="Organization name"
                className={inputClass(Boolean(errors.organization))}
              />
              {errors.organization && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.organization}
                </p>
              )}
            </div>

            {/* Location */}
            <div>
              <label
                htmlFor="vac-location"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Location <span className="text-red-500">*</span>
              </label>
              <input
                id="vac-location"
                type="text"
                value={info.location}
                onChange={(e) => {
                  setInfo((prev) => ({ ...prev, location: e.target.value }));
                  clearError('location');
                }}
                placeholder="e.g., Islamabad, Pakistan"
                className={inputClass(Boolean(errors.location))}
              />
              {errors.location && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.location}
                </p>
              )}
            </div>

            {/* Employment Type */}
            <div>
              <label
                htmlFor="vac-emp-type"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Employment Type <span className="text-red-500">*</span>
              </label>
              <select
                id="vac-emp-type"
                value={info.employmentType}
                onChange={(e) => {
                  setInfo((prev) => ({
                    ...prev,
                    employmentType: e.target.value,
                  }));
                  clearError('employmentType');
                }}
                className={inputClass(Boolean(errors.employmentType))}
              >
                <option value="">Select employment type</option>
                {JOB_TYPE_FILTER_OPTIONS.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              {errors.employmentType && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.employmentType}
                </p>
              )}
            </div>

            {/* Number of Vacancies */}
            <div>
              <label
                htmlFor="vac-openings"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Number of Vacancies <span className="text-red-500">*</span>
              </label>
              <input placeholder="e.g., 2"
                id="vac-openings"
                type="number"
                min={1}
                max={100}
                value={info.openings}
                onChange={(e) => {
                  setInfo((prev) => ({ ...prev, openings: e.target.value }));
                  clearError('openings');
                }}
                className={inputClass(Boolean(errors.openings))}
              />
              {errors.openings && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.openings}
                </p>
              )}
            </div>

            {/* Salary Range (Optional) */}
            <div>
              <label
                htmlFor="vac-salary"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Salary Range{' '}
                <span className="font-normal text-slate-400">(Optional)</span>
              </label>
              <input
                id="vac-salary"
                type="text"
                value={info.salaryRange}
                onChange={(e) =>
                  setInfo((prev) => ({ ...prev, salaryRange: e.target.value }))
                }
                placeholder="e.g., PKR 120,000 – 155,000 / mo"
                className={inputClass(false)}
              />
            </div>

            {/* Experience Level */}
            <div>
              <label
                htmlFor="vac-exp-level"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Experience Level <span className="text-red-500">*</span>
              </label>
              <select
                id="vac-exp-level"
                value={info.experienceLevel}
                onChange={(e) => {
                  setInfo((prev) => ({
                    ...prev,
                    experienceLevel: e.target.value,
                  }));
                  clearError('experienceLevel');
                }}
                className={inputClass(Boolean(errors.experienceLevel))}
              >
                <option value="">Select experience level</option>
                {EXPERIENCE_LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              {errors.experienceLevel && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.experienceLevel}
                </p>
              )}
            </div>

            {/* Application Deadline */}
            <div>
              <label
                htmlFor="vac-deadline"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Application Deadline <span className="text-red-500">*</span>
              </label>
              <input
                id="vac-deadline"
                type="date"
                value={info.applicationDeadline}
                onChange={(e) => {
                  setInfo((prev) => ({
                    ...prev,
                    applicationDeadline: e.target.value,
                  }));
                  clearError('applicationDeadline');
                }}
                className={inputClass(Boolean(errors.applicationDeadline))}
              />
              {errors.applicationDeadline && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors.applicationDeadline}
                </p>
              )}
            </div>
          </div>

          <div className="mt-7 flex items-center justify-between border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Continue to Job Description
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* ===================================================================== */}
      {/* STEP 2A — MANUAL REQUIREMENT ENTRY (JOB DESCRIPTION)                  */}
      {/* ===================================================================== */}
      {stage === 'description' && (
        <form
          onSubmit={handleManualDescriptionContinue}
          noValidate
          className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                Step 2 of 5 — Manual Requirement Entry
              </span>
              <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                Describe the {info.title || 'vacancy'} role
              </h2>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                Enter or edit the full job description below, then continue to
                define required and preferred qualifications manually.
              </p>
            </div>
          </div>

          {errors.description && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errors.description}</span>
            </div>
          )}

          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="vac-description"
                className="text-xs font-semibold text-slate-700"
              >
                Job Description Editor <span className="text-red-500">*</span>
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                {wordCount} words • {description.length} chars
              </span>
            </div>

            <textarea
              id="vac-description"
              rows={13}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                clearError('description');
              }}
              placeholder="Describe the role overview, required education, relevant experience, skills, certifications, and key responsibilities..."
              className={`${inputClass(Boolean(errors.description))} leading-relaxed`}
            />
          </div>

          <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                setStage('info');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Vacancy Info
            </button>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              {editingVacancy
                ? 'Review Existing Criteria'
                : 'Continue to Enter Criteria Manually'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* ===================================================================== */}
      {/* STEP 2B — AI REQUIREMENT EXTRACTION (PDF UPLOAD)                      */}
      {/* ===================================================================== */}
      {stage === 'ai-upload' && (
        <section
          aria-labelledby="vacancy-pdf-upload-heading"
          className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8"
        >
          <div className="max-w-2xl">
            <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
              AI Requirement Extraction — PDF Document Upload
            </span>
            <h2
              id="vacancy-pdf-upload-heading"
              className="mt-1 font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl"
            >
              Upload a vacancy or job description PDF
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Upload your job description document in PDF format. Talent Bridge
              will extract the job title, description, skills, qualifications,
              experience, employment type, and location for your review before
              publishing.
            </p>
          </div>

          {pdfError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed text-red-800 sm:text-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{pdfError}</span>
            </div>
          )}

          {/* Hidden PDF File Input */}
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handlePdfInputChange}
            className="hidden"
            aria-label="Choose vacancy job description PDF file"
          />

          {/* Drag-and-Drop Upload Area (matching CVUploadPage UI pattern) */}
          <div
            onDragOver={handlePdfDragOver}
            onDragEnter={handlePdfDragOver}
            onDragLeave={handlePdfDragLeave}
            onDrop={handlePdfDrop}
            className={`mt-6 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all sm:py-12 ${
              isDragActive
                ? 'border-indigo-500 bg-indigo-50/70'
                : 'border-slate-300 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/25'
            }`}
          >
            {selectedPdf ? (
              <div className="flex w-full max-w-lg flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 shadow-sm ring-1 ring-indigo-200/70">
                  <FileText className="h-5 w-5" />
                  <span className="mt-0.5 font-mono text-[10px] font-extrabold leading-none tracking-wide text-indigo-700">
                    PDF
                  </span>
                </div>

                <h3
                  className="mt-4 max-w-full break-all font-display text-base font-bold text-slate-900 sm:truncate sm:text-lg"
                  title={selectedPdf.name}
                >
                  {selectedPdf.name}
                </h3>

                <p className="mt-1 font-mono text-xs text-slate-600 sm:text-sm">
                  {formatFileSize(selectedPdf.sizeBytes)}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:text-sm"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Replace File
                  </button>
                  <button
                    type="button"
                    onClick={handleRemovePdf}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 shadow-sm transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:text-sm"
                    aria-label="Remove selected PDF"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-colors ${
                    isDragActive
                      ? 'bg-indigo-600 text-white'
                      : 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70'
                  }`}
                >
                  <Upload className="h-6 w-6" />
                </div>

                <h3 className="mt-4 font-display text-base font-bold text-slate-900 sm:text-lg">
                  {isDragActive
                    ? 'Drop your vacancy PDF here'
                    : 'Drag and drop your vacancy PDF here'}
                </h3>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  or browse your device to choose a PDF document
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                  >
                    <FileText className="h-4 w-4" />
                    Browse File
                  </button>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Accepted format: PDF (.pdf)
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline">
                    •
                  </span>
                  <span className="font-medium text-slate-600">
                    Maximum file size: 5 MB
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => onNavigate('manage-vacancies')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleProceedPdfExtraction}
              disabled={!selectedPdf}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              Proceed
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* STEP 3 — BACKEND REQUIREMENT EXTRACTION                               */}
      {/* ===================================================================== */}
      {stage === 'extracting' && (
        <section
          aria-live="polite"
          className="mx-auto max-w-2xl rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-10"
        >
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Extracting from uploaded PDF
            </div>

            <h2 className="mt-3 font-display text-2xl font-extrabold text-slate-900">
              Extracting requirements from {selectedPdf?.name || info.title || 'PDF'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Parsing your PDF and identifying vacancy fields and requirements
              for your review. Nothing will be published automatically.
            </p>
          </div>

          <div className="mt-7">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-indigo-700">
                {EXTRACTION_STEPS[extractStepIdx]?.label}...
              </span>
              <span className="font-mono text-slate-700">
                {extractProgress}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={extractProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 transition-all duration-300"
                style={{ width: `${extractProgress}%` }}
              />
            </div>
          </div>

          <ol className="mt-6 space-y-2.5">
            {EXTRACTION_STEPS.map((step, index) => {
              const isDone = index < extractStepIdx;
              const isCurrent = index === extractStepIdx;
              return (
                <li
                  key={step.label}
                  className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-xs transition-all ${
                    isCurrent
                      ? 'border-indigo-200 bg-indigo-50/70 text-indigo-950'
                      : isDone
                        ? 'border-emerald-200/70 bg-emerald-50/40 text-slate-700'
                        : 'border-slate-100 bg-slate-50/50 text-slate-400'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : isCurrent ? (
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                    ) : (
                      <span className="block h-4 w-4 rounded-full border-2 border-slate-300" />
                    )}
                  </div>
                  <div>
                    <p className="font-semibold">{step.label}</p>
                    {(isCurrent || isDone) && (
                      <p className="mt-0.5 text-[11px] opacity-80">
                        {step.detail}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* ===================================================================== */}
      {/* STEP 4 — REVIEW REQUIREMENTS                                          */}
      {/* ===================================================================== */}
      {stage === 'review' && requirements && (
        <div className="space-y-6">
          {/* Review Header & Mandatory vs Preferred Legend */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                  Step 4 of 5 — Review Extracted Requirements
                </span>
                <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                  Review, edit, and prioritize vacancy criteria
                </h2>
                <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                  Edit any inaccurate values, add missing qualifications, and
                  mark items as{' '}
                  <strong className="text-indigo-700">Mandatory</strong> (core
                  eligibility) or{' '}
                  <strong className="text-amber-700">Preferred</strong>{' '}
                  (nice-to-have fit).
                </p>
                <p className="mt-2 text-xs font-semibold text-slate-700">
                  Extraction source:{' '}
                  {requirements.extractionSource === 'gemini'
                    ? 'Gemini'
                    : requirements.extractionSource === 'heuristic'
                      ? 'Local heuristic'
                      : 'Existing or manually entered criteria'}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-center">
                  <p className="font-mono text-lg font-extrabold text-indigo-700">
                    {requirementCounts.mandatory}
                  </p>
                  <p className="text-[10px] font-bold text-indigo-800 uppercase">
                    Mandatory
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-center">
                  <p className="font-mono text-lg font-extrabold text-amber-700">
                    {requirementCounts.preferred}
                  </p>
                  <p className="text-[10px] font-bold text-amber-800 uppercase">
                    Preferred
                  </p>
                </div>
              </div>
            </div>
          </section>

          {errors.review && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errors.review}</span>
            </div>
          )}

          {/* EXTRACTED VACANCY INFORMATION & DESCRIPTION (EDITABLE BEFORE PUBLISHING) */}
          {extractedFromPdf && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Extracted Vacancy Details
                    </h3>
                    <p className="text-xs text-slate-500">
                      Review and edit extracted vacancy information before
                      previewing or publishing.
                    </p>
                  </div>
                </div>
                {selectedPdf && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80">
                    <FileText className="h-3.5 w-3.5" />
                    {selectedPdf.name}
                  </span>
                )}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="review-vac-title"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Job Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="review-vac-title"
                    type="text"
                    value={info.title}
                    onChange={(e) => {
                      setInfo((prev) => ({ ...prev, title: e.target.value }));
                      clearError('title');
                    }}
                    placeholder="e.g., Senior Full-Stack Engineer"
                    className={inputClass(Boolean(errors.title))}
                  />
                  {errors.title && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.title}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="review-vac-field"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Professional Field <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="review-vac-field"
                    value={info.professionalField}
                    onChange={(e) => {
                      setInfo((prev) => ({
                        ...prev,
                        professionalField: e.target.value,
                      }));
                      clearError('professionalField');
                    }}
                    className={inputClass(Boolean(errors.professionalField))}
                  >
                    <option value="">{fieldCatalog.placeholder}</option>
                    {fieldCatalog.names.map((field) => (
                      <option key={field} value={field}>
                        {field}
                      </option>
                    ))}
                  </select>
                  {errors.professionalField && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.professionalField}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="review-vac-org"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Organization <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="review-vac-org"
                    type="text"
                    value={info.organization}
                    onChange={(e) => {
                      setInfo((prev) => ({
                        ...prev,
                        organization: e.target.value,
                      }));
                      clearError('organization');
                    }}
                    placeholder="Organization name"
                    className={inputClass(Boolean(errors.organization))}
                  />
                  {errors.organization && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.organization}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="review-vac-location"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Location / Work Arrangement{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="review-vac-location"
                    type="text"
                    value={info.location}
                    onChange={(e) => {
                      setInfo((prev) => ({ ...prev, location: e.target.value }));
                      clearError('location');
                    }}
                    placeholder="e.g., Islamabad, Pakistan (Hybrid)"
                    className={inputClass(Boolean(errors.location))}
                  />
                  {errors.location && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.location}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="review-vac-emp-type"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Employment Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="review-vac-emp-type"
                    value={info.employmentType}
                    onChange={(e) => {
                      setInfo((prev) => ({
                        ...prev,
                        employmentType: e.target.value,
                      }));
                      clearError('employmentType');
                    }}
                    className={inputClass(Boolean(errors.employmentType))}
                  >
                    <option value="">Select employment type</option>
                    {JOB_TYPE_FILTER_OPTIONS.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                  {errors.employmentType && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.employmentType}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="review-vac-exp-level"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Experience Level <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="review-vac-exp-level"
                    value={info.experienceLevel}
                    onChange={(e) => {
                      setInfo((prev) => ({
                        ...prev,
                        experienceLevel: e.target.value,
                      }));
                      clearError('experienceLevel');
                    }}
                    className={inputClass(Boolean(errors.experienceLevel))}
                  >
                    <option value="">Select experience level</option>
                    {EXPERIENCE_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                  {errors.experienceLevel && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.experienceLevel}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="review-vac-openings"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Number of Vacancies <span className="text-red-500">*</span>
                  </label>
                  <input placeholder="e.g., 2"
                    id="review-vac-openings"
                    type="number"
                    min={1}
                    max={100}
                    value={info.openings}
                    onChange={(e) => {
                      setInfo((prev) => ({ ...prev, openings: e.target.value }));
                      clearError('openings');
                    }}
                    className={inputClass(Boolean(errors.openings))}
                  />
                  {errors.openings && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.openings}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="review-vac-salary"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Salary Range{' '}
                    <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="review-vac-salary"
                    type="text"
                    value={info.salaryRange}
                    onChange={(e) =>
                      setInfo((prev) => ({ ...prev, salaryRange: e.target.value }))
                    }
                    placeholder="e.g., PKR 180,000 – 240,000 / mo"
                    className={inputClass(false)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="review-vac-deadline"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Application Deadline <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="review-vac-deadline"
                    type="date"
                    value={info.applicationDeadline}
                    onChange={(e) => {
                      setInfo((prev) => ({
                        ...prev,
                        applicationDeadline: e.target.value,
                      }));
                      clearError('applicationDeadline');
                    }}
                    className={inputClass(Boolean(errors.applicationDeadline))}
                  />
                  {errors.applicationDeadline && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.applicationDeadline}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="review-vac-description"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Job Description <span className="text-red-500">*</span>
                    </label>
                    <span className="font-mono text-[11px] text-slate-500">
                      {wordCount} words • {description.length} chars
                    </span>
                  </div>
                  <textarea placeholder="Describe the role overview, responsibilities, and requirements..."
                    id="review-vac-description"
                    rows={6}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      clearError('description');
                    }}
                    className={`${inputClass(Boolean(errors.description))} leading-relaxed`}
                  />
                  {errors.description && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errors.description}
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* SKILLS: DISTINCT MANDATORY VS PREFERRED PANELS */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Tag className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Skills — Mandatory vs. Preferred
                </h3>
                <p className="text-xs text-slate-500">
                  Click any skill&apos;s priority badge to switch between
                  Mandatory and Preferred
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Mandatory Skills Column */}
              <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/35 p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-indigo-800 uppercase">
                    <ShieldCheck className="h-4 w-4 text-indigo-600" />
                    Mandatory Skills
                  </span>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                    {
                      requirements.skills.filter(
                        (s) => s.priority === 'mandatory'
                      ).length
                    }
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {requirements.skills
                    .filter((s) => s.priority === 'mandatory')
                    .map((skill) => (
                      <span
                        key={skill.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-900 shadow-sm"
                      >
                        <span>{skill.text}</span>
                        <button
                          type="button"
                          onClick={() => togglePriority('skills', skill.id)}
                          title="Switch to Preferred"
                          className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 hover:bg-amber-100 hover:text-amber-800"
                        >
                          Mandatory
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            removeRequirementItem('skills', skill.id)
                          }
                          aria-label={`Remove skill ${skill.text}`}
                          className="rounded-full p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  {requirements.skills.filter((s) => s.priority === 'mandatory')
                    .length === 0 && (
                    <p className="text-xs text-slate-500">
                      No mandatory skills listed yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Preferred Skills Column */}
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/35 p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-900 uppercase">
                    <Sparkles className="h-4 w-4 text-amber-600" />
                    Preferred Skills
                  </span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                    {
                      requirements.skills.filter(
                        (s) => s.priority === 'preferred'
                      ).length
                    }
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {requirements.skills
                    .filter((s) => s.priority === 'preferred')
                    .map((skill) => (
                      <span
                        key={skill.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-sm"
                      >
                        <span>{skill.text}</span>
                        <button
                          type="button"
                          onClick={() => togglePriority('skills', skill.id)}
                          title="Switch to Mandatory"
                          className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 hover:bg-indigo-100 hover:text-indigo-800"
                        >
                          Preferred
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            removeRequirementItem('skills', skill.id)
                          }
                          aria-label={`Remove skill ${skill.text}`}
                          className="rounded-full p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  {requirements.skills.filter((s) => s.priority === 'preferred')
                    .length === 0 && (
                    <p className="text-xs text-slate-500">
                      No preferred skills listed yet.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Add Skill Bar */}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                id="vac-new-skill"
                type="text"
                value={newSkillText}
                onChange={(e) => setNewSkillText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addRequirementItem(
                      'skills',
                      newSkillText,
                      newSkillPriority,
                      () => setNewSkillText('')
                    );
                  }
                }}
                placeholder="Add a skill (e.g., Patient Care, Python, Financial Modeling)..."
                aria-label="Add vacancy skill"
                className={inputClass(false)}
              />
              <select
                aria-label="New skill priority"
                value={newSkillPriority}
                onChange={(e) =>
                  setNewSkillPriority(e.target.value as RequirementPriority)
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-sm focus:border-indigo-500 focus:outline-none sm:w-36"
              >
                <option value="mandatory">Mandatory</option>
                <option value="preferred">Preferred</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  addRequirementItem(
                    'skills',
                    newSkillText,
                    newSkillPriority,
                    () => setNewSkillText('')
                  )
                }
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Add Skill
              </button>
            </div>
          </section>

          {/* EDUCATION & EXPERIENCE CARDS */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Required Education */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Required Education
                </h3>
              </div>

              <div className="mt-4 space-y-2.5">
                {requirements.education.map((edu) => (
                  <div
                    key={edu.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2"
                  >
                    <input placeholder="e.g., Bachelor’s degree in Computer Science"
                      type="text"
                      value={edu.text}
                      onChange={(e) =>
                        updateRequirementText('education', edu.id, e.target.value)
                      }
                      aria-label="Education requirement"
                      className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-800 focus:border-indigo-300 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => togglePriority('education', edu.id)}
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold uppercase ${
                        edu.priority === 'mandatory'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {edu.priority}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRequirementItem('education', edu.id)}
                      aria-label="Remove education requirement"
                      className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newEducationText}
                  onChange={(e) => setNewEducationText(e.target.value)}
                  placeholder="Add education requirement..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    addRequirementItem(
                      'education',
                      newEducationText,
                      'mandatory',
                      () => setNewEducationText('')
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </section>

            {/* Required Experience */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Briefcase className="h-4 w-4" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Required Experience
                </h3>
              </div>

              <div className="mt-4 space-y-2.5">
                {requirements.experience.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2"
                  >
                    <input placeholder="e.g., 3+ years of relevant experience"
                      type="text"
                      value={exp.text}
                      onChange={(e) =>
                        updateRequirementText(
                          'experience',
                          exp.id,
                          e.target.value
                        )
                      }
                      aria-label="Experience requirement"
                      className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-800 focus:border-indigo-300 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => togglePriority('experience', exp.id)}
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold uppercase ${
                        exp.priority === 'mandatory'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {exp.priority}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        removeRequirementItem('experience', exp.id)
                      }
                      aria-label="Remove experience requirement"
                      className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newExperienceText}
                  onChange={(e) => setNewExperienceText(e.target.value)}
                  placeholder="Add experience requirement..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    addRequirementItem(
                      'experience',
                      newExperienceText,
                      'mandatory',
                      () => setNewExperienceText('')
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </section>
          </div>

          {/* CERTIFICATIONS & OTHER QUALIFICATIONS */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Certifications */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Award className="h-4 w-4" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Certifications &amp; Licenses
                </h3>
              </div>

              <div className="mt-4 space-y-2.5">
                {requirements.certifications.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2"
                  >
                    <input placeholder="e.g., AWS Certified Developer"
                      type="text"
                      value={cert.text}
                      onChange={(e) =>
                        updateRequirementText(
                          'certifications',
                          cert.id,
                          e.target.value
                        )
                      }
                      aria-label="Certification requirement"
                      className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-800 focus:border-indigo-300 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => togglePriority('certifications', cert.id)}
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold uppercase ${
                        cert.priority === 'mandatory'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {cert.priority}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        removeRequirementItem('certifications', cert.id)
                      }
                      aria-label="Remove certification"
                      className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 sm:flex-nowrap">
                <input
                  type="text"
                  value={newCertText}
                  onChange={(e) => setNewCertText(e.target.value)}
                  placeholder="Add certification..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <select
                  aria-label="New certification priority"
                  value={newCertPriority}
                  onChange={(e) =>
                    setNewCertPriority(e.target.value as RequirementPriority)
                  }
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="mandatory">Mandatory</option>
                  <option value="preferred">Preferred</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    addRequirementItem(
                      'certifications',
                      newCertText,
                      newCertPriority,
                      () => setNewCertText('')
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </section>

            {/* Other Qualifications */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ListChecks className="h-4 w-4" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Other Qualifications
                </h3>
              </div>

              <div className="mt-4 space-y-2.5">
                {requirements.otherQualifications.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2"
                  >
                    <input placeholder="e.g., Excellent communication skills"
                      type="text"
                      value={item.text}
                      onChange={(e) =>
                        updateRequirementText(
                          'otherQualifications',
                          item.id,
                          e.target.value
                        )
                      }
                      aria-label="Other qualification"
                      className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-800 focus:border-indigo-300 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        togglePriority('otherQualifications', item.id)
                      }
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold uppercase ${
                        item.priority === 'mandatory'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.priority}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        removeRequirementItem('otherQualifications', item.id)
                      }
                      aria-label="Remove qualification"
                      className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 sm:flex-nowrap">
                <input
                  type="text"
                  value={newOtherText}
                  onChange={(e) => setNewOtherText(e.target.value)}
                  placeholder="Add other qualification..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <select
                  aria-label="New other qualification priority"
                  value={newOtherPriority}
                  onChange={(e) =>
                    setNewOtherPriority(e.target.value as RequirementPriority)
                  }
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="mandatory">Mandatory</option>
                  <option value="preferred">Preferred</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    addRequirementItem(
                      'otherQualifications',
                      newOtherText,
                      newOtherPriority,
                      () => setNewOtherText('')
                    )
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </section>
          </div>

          {/* RESPONSIBILITIES */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Edit3 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Key Responsibilities
                </h3>
                <p className="text-xs text-slate-500">
                  Edit, add, or remove extracted daily duties
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {requirements.responsibilities.map((resp, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white font-mono text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                    {idx + 1}
                  </span>
                  <input placeholder="Describe a key responsibility"
                    type="text"
                    value={resp}
                    onChange={(e) => updateResponsibility(idx, e.target.value)}
                    aria-label={`Responsibility ${idx + 1}`}
                    className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-xs font-medium text-slate-800 focus:border-indigo-300 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeResponsibility(idx)}
                    aria-label={`Remove responsibility ${idx + 1}`}
                    className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={newResponsibilityText}
                onChange={(e) => setNewResponsibilityText(e.target.value)}
                placeholder="Add another responsibility..."
                className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={addResponsibility}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Duty
              </button>
            </div>
          </section>

          {/* Review Footer Bar */}
          <div className="flex flex-col-reverse items-stretch justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:px-6">
            <button
              type="button"
              onClick={() => {
                setStage(entryMode === 'ai' ? 'ai-upload' : 'description');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              {entryMode === 'ai' ? 'Back to Upload PDF' : 'Back to Description'}
            </button>

            <button
              type="button"
              onClick={handleProceedToPreview}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
            >
              Preview Vacancy
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 5 — PREVIEW AND PUBLISH                                          */}
      {/* ===================================================================== */}
      {stage === 'preview' && requirements && (
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                Step 5 of 5 — Preview &amp; Publish
              </span>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900">
                {info.title}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                  <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                  {info.organization}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {info.location}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                  {info.employmentType}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  {info.openings}{' '}
                  {Number(info.openings) === 1 ? 'opening' : 'openings'}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 ring-1 ring-indigo-200">
                {info.professionalField}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                {info.experienceLevel}
              </span>
            </div>
          </div>

          {/* Salary & Deadline Row */}
          <div className="mt-5 flex flex-wrap gap-3 text-xs">
            {info.salaryRange && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
                <Banknote className="h-4 w-4 text-emerald-600" />
                {info.salaryRange}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 ring-1 ring-slate-200">
              <Calendar className="h-4 w-4 text-slate-400" />
              Application Deadline: {info.applicationDeadline}
            </span>
          </div>

          {/* Side-by-Side Mandatory vs Preferred Summary */}
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/35 p-5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-indigo-950">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                Mandatory Requirements ({requirementCounts.mandatory})
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-700">
                {[
                  ...requirements.education,
                  ...requirements.experience,
                  ...requirements.skills,
                  ...requirements.certifications,
                  ...requirements.otherQualifications,
                ]
                  .filter((i) => i.priority === 'mandatory')
                  .map((item) => (
                    <li key={item.id} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      <span>{item.text}</span>
                    </li>
                  ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/35 p-5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-amber-950">
                <Sparkles className="h-4 w-4 text-amber-600" />
                Preferred Qualifications ({requirementCounts.preferred})
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-700">
                {[
                  ...requirements.education,
                  ...requirements.experience,
                  ...requirements.skills,
                  ...requirements.certifications,
                  ...requirements.otherQualifications,
                ]
                  .filter((i) => i.priority === 'preferred')
                  .map((item) => (
                    <li key={item.id} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{item.text}</span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>

          {/* Responsibilities Preview */}
          <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Key Responsibilities
            </h3>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700">
              {requirements.responsibilities.map((resp, idx) => (
                <li key={idx}>{resp}</li>
              ))}
            </ul>
          </div>

          {/* Sync Guarantee Notice */}
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs text-indigo-900">
            <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              Publishing saves this vacancy to your organization&apos;s database,
              adds it to <strong>Manage Vacancies</strong>, and makes it visible
              in <strong>Job Seeker Recommendations</strong>.
            </span>
          </div>

          {errors.submit && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs font-medium text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errors.submit}</span>
            </div>
          )}

          {/* Preview Actions */}
          <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                setStage('review');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Edit
            </button>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => handleFinalizeVacancy('draft')}
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-5 py-2.5 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                Save as Draft
              </button>

              <button
                type="button"
                onClick={() => handleFinalizeVacancy('publish')}
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-70"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Publish Vacancy
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* PUBLISHED / DRAFT SAVED SUCCESS VIEW                                  */}
      {/* ===================================================================== */}
      {stage === 'published' && savedResult && (
        <section
          aria-live="polite"
          className="mx-auto max-w-2xl rounded-3xl border border-slate-200/90 bg-white p-7 text-center shadow-elevated sm:p-10"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            {savedResult.mode === 'publish'
              ? 'Vacancy Published & Synced'
              : 'Draft Saved to Manage Vacancies'}
          </div>

          <h2 className="mt-3 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {savedResult.mode === 'publish'
              ? `"${savedResult.vacancy.title}" is now live!`
              : `"${savedResult.vacancy.title}" saved as Draft`}
          </h2>

          <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-slate-600">
            {savedResult.mode === 'publish'
              ? `Your vacancy at ${savedResult.vacancy.organization} has been added to Manage Vacancies and published to Job Seeker recommendations.`
              : `Your draft vacancy at ${savedResult.vacancy.organization} is saved in Manage Vacancies and will remain hidden from Job Seekers until published.`}
          </p>

          {savedResult.mode === 'publish' && (
            <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs">
              {[
                'Visible in Manage Vacancies',
                'Added to Job Seeker Recommendations',
                'Enabled for Candidate Matching',
              ].map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 ring-1 ring-emerald-200"
                >
                  <Check className="h-3.5 w-3.5" />
                  {badge}
                </span>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() =>
                onNavigate('manage-vacancies', {
                  selectedVacancy: savedResult.vacancy,
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
            >
              <Briefcase className="h-4 w-4" />
              Go to Manage Vacancies
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              Back to Employer Dashboard
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetWorkflow}
            className="mt-5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
          >
            + Create another vacancy
          </button>
        </section>
      )}
    </EmployerShell>
  );
};
