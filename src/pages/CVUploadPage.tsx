import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  FileCheck2,
  FileText,
  GraduationCap,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { FlexibleDateInput } from '../components/FlexibleDateInput';
import { JobSeekerShell } from '../components/JobSeekerShell';
import {
  formatYearMonth,
  SUGGESTED_SKILLS,
} from '../data/jobSeekerProfileData';
import { ApiError } from '../services/api';
import {
  fetchCvStatus,
  getCvDownloadUrl,
  readFileAsBase64,
  uploadAndExtractCv,
} from '../services/cvService';
import { AuthenticatedUser } from '../types/auth';
import {
  CertificationEntry,
  EducationEntry,
  JobSeekerProfile,
  SeekerDestinationRoute,
  SeekerNavigationContext,
  UploadedCvSummary,
  WorkExperienceEntry,
} from '../types/jobSeeker';

interface CVUploadPageProps {
  user: AuthenticatedUser;
  profile: JobSeekerProfile;
  savedCv: UploadedCvSummary | null;
  recommendedJobsCount?: number;
  applicationsCount?: number;
  onConfirmCvData: (
    updatedProfile: JobSeekerProfile,
    cvSummary: UploadedCvSummary
  ) => Promise<void> | void;
  onDeleteCv?: () => Promise<void> | void;
  onNavigate: (
    route: SeekerDestinationRoute,
    context?: SeekerNavigationContext
  ) => void;
  onNavigateToLanding: () => void;
  onLogout: () => void;
}

type WorkflowStage = 'upload' | 'processing' | 'review' | 'confirm' | 'success';

interface SelectedCvFile {
  name: string;
  sizeBytes: number;
  format: 'PDF' | 'DOCX';
  rawFile: File;
}

interface ExtractedSkillItem {
  name: string;
  origin: 'extracted' | 'manual';
}

interface ExtractedCvReviewData {
  personal: {
    fullName: string;
    professionalTitle: string;
    email: string;
    phone: string;
    location: string;
    yearsOfExperience: string;
  };
  education: EducationEntry[];
  experience: WorkExperienceEntry[];
  skills: ExtractedSkillItem[];
  certifications: CertificationEntry[];
}

type ValidationErrors = Record<string, string>;

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const YEAR_REGEX = /^(19\d{2}|20\d{2})$/;

const STEPPER_ITEMS = [
  { id: 1, key: 'upload', label: 'Upload CV' },
  { id: 2, key: 'processing', label: 'AI Processing' },
  { id: 3, key: 'review', label: 'Review & Edit' },
  { id: 4, key: 'confirm', label: 'Confirm & Save' },
] as const;

const PROCESSING_STEPS = [
  { label: 'Reading CV', detail: 'Parsing document layout and text blocks...' },
  {
    label: 'Extracting personal information',
    detail: 'Detecting candidate name, title, and contact signals...',
  },
  {
    label: 'Identifying education',
    detail: 'Matching academic degrees, institutions, and dates...',
  },
  {
    label: 'Identifying experience',
    detail: 'Structuring clinical roles, organizations, and responsibilities...',
  },
  {
    label: 'Extracting skills',
    detail: 'Mapping clinical competencies and certifications...',
  },
  {
    label: 'Preparing extracted information',
    detail: 'Flagging missing or low-confidence values for your review...',
  },
];

const EMPTY_EXTRACTED_CV_DATA: ExtractedCvReviewData = {
  personal: {
    fullName: '',
    professionalTitle: '',
    email: '',
    phone: '',
    location: '',
    yearsOfExperience: '',
  },
  education: [],
  experience: [],
  skills: [],
  certifications: [],
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const detectAcceptedFormat = (file: File): 'PDF' | 'DOCX' | null => {
  const lowerName = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  if (lowerName.endsWith('.pdf') || mime === 'application/pdf') {
    return 'PDF';
  }
  if (
    lowerName.endsWith('.docx') ||
    mime ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'DOCX';
  }
  return null;
};

const createId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const CVUploadPage: React.FC<CVUploadPageProps> = ({
  user,
  profile,
  savedCv,
  recommendedJobsCount,
  applicationsCount,
  onConfirmCvData,
  onDeleteCv,
  onNavigate,
  onNavigateToLanding,
  onLogout,
}) => {
  const [stage, setStage] = useState<WorkflowStage>('upload');
  const [selectedFile, setSelectedFile] = useState<SelectedCvFile | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [extractionMode, setExtractionMode] = useState<'local' | 'gemini'>('local');
  const [geminiConsent, setGeminiConsent] = useState(false);

  // Step 2: Backend CV extraction state
  const [processingStepIndex, setProcessingStepIndex] = useState(0);
  const [processingProgress, setProcessingProgress] = useState(0);

  // Step 3 & 4: Extracted Data Review & Edit state
  const [reviewData, setReviewData] = useState<ExtractedCvReviewData>(() =>
    EMPTY_EXTRACTED_CV_DATA
  );
  const [extractionSource, setExtractionSource] = useState<'gemini' | 'heuristic' | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [editedFields, setEditedFields] = useState<Record<string, boolean>>({});
  const [uncertainFields, setUncertainFields] = useState<
    Record<string, string>
  >({});
  const [skillInput, setSkillInput] = useState('');
  const [skillInputError, setSkillInputError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>(
    {}
  );

  // Step 5: Confirmation saving state
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmedSummary, setConfirmedSummary] =
    useState<UploadedCvSummary | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const processingTimersRef = useRef<number[]>([]);

  const clearProcessingTimers = () => {
    processingTimersRef.current.forEach((id) => window.clearTimeout(id));
    processingTimersRef.current = [];
  };

  useEffect(() => {
    let active = true;
    fetchCvStatus()
      .then((res) => {
        if (active) setGeminiAvailable(res.geminiAvailable);
      })
      .catch(() => {
        if (active) setGeminiAvailable(false);
      });
    return () => {
      active = false;
      clearProcessingTimers();
    };
  }, []);

  const currentStepNumber = useMemo(() => {
    switch (stage) {
      case 'upload':
        return 1;
      case 'processing':
        return 2;
      case 'review':
        return 3;
      case 'confirm':
      case 'success':
        return 4;
    }
  }, [stage]);

  const validateAndSelectFile = (file: File) => {
    setFileError(null);
    const detectedFormat = detectAcceptedFormat(file);
    if (!detectedFormat) {
      setFileError(
        `Unsupported file format ("${file.name}"). Please upload a PDF (.pdf) or Word (.docx) document.`
      );
      return;
    }
    if (file.size === 0) {
      setFileError('The selected file appears to be empty. Please choose a valid CV document.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(
        `File size (${formatFileSize(file.size)}) exceeds the 5 MB maximum limit. Please upload a smaller PDF or DOCX file.`
      );
      return;
    }

    setSelectedFile({
      name: file.name,
      sizeBytes: file.size,
      format: detectedFormat,
      rawFile: file,
    });
  };

  const handleFileInputChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
    // Reset input value so selecting the same file again triggers onChange
    event.target.value = '';
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragActive) setIsDragActive(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFileError(null);
  };

  const handleStartProcessing = async () => {
    if (!selectedFile) {
      setFileError('Please select a PDF or DOCX CV file before processing.');
      return;
    }
    if (extractionMode === 'gemini' && !geminiConsent) {
      setFileError(
        'Please check the consent box before using Gemini AI extraction, or choose Local Extraction instead.'
      );
      return;
    }

    clearProcessingTimers();
    setFileError(null);
    setConfirmError(null);
    setExtractionSource(null);
    setFallbackNotice(null);
    setEditedFields({});
    setValidationErrors({});
    setSkillInput('');
    setSkillInputError(null);

    setProcessingStepIndex(0);
    setProcessingProgress(15);
    setStage('processing');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const stepDurations = [320, 680, 1040, 1400, 1760];
    const progressValues = [28, 45, 64, 80, 92];

    stepDurations.forEach((delay, idx) => {
      const timerId = window.setTimeout(() => {
        setProcessingStepIndex(idx);
        setProcessingProgress(progressValues[idx]);
      }, delay);
      processingTimersRef.current.push(timerId);
    });

    try {
      const fileContentBase64 = await readFileAsBase64(selectedFile.rawFile);

      const response = await uploadAndExtractCv({
        fileName: selectedFile.name,
        fileFormat: selectedFile.format,
        fileSizeBytes: selectedFile.sizeBytes,
        fileContentBase64,
        extractionMode,
        geminiConsent: extractionMode === 'gemini' ? geminiConsent : false,
      });

      clearProcessingTimers();
      setReviewData(response.extractedData);
      setExtractionSource(response.extractionSource);
      setFallbackNotice(response.fallbackNotice ?? null);
      setUncertainFields(response.uncertainFields || {});
      setProcessingStepIndex(PROCESSING_STEPS.length - 1);
      setProcessingProgress(100);

      const completeTimer = window.setTimeout(() => {
        setStage('review');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 350);
      processingTimersRef.current.push(completeTimer);
    } catch (error) {
      clearProcessingTimers();
      const message =
        error instanceof ApiError
          ? error.message
          : 'Failed to upload and extract CV data. Please try again.';
      setFileError(message);
      setStage('upload');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Field tracking helpers for Review & Edit
  const markFieldEdited = (fieldKey: string) => {
    setEditedFields((prev) => ({ ...prev, [fieldKey]: true }));
    setUncertainFields((prev) => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
    setValidationErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
  };

  const handleVerifyUncertainField = (fieldKey: string) => {
    setUncertainFields((prev) => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
    setEditedFields((prev) => ({ ...prev, [fieldKey]: true }));
  };

  const getFieldBadge = (fieldKey: string, value: string) => {
    if (!value.trim()) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200">
          <AlertCircle className="h-3 w-3" />
          Missing Info
        </span>
      );
    }
    if (uncertainFields[fieldKey]) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
          <AlertTriangle className="h-3 w-3" />
          Uncertain — Verify
        </span>
      );
    }
    if (editedFields[fieldKey]) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 ring-1 ring-blue-200">
          <Edit3 className="h-3 w-3" />
          Manually Edited
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
        <Sparkles className="h-3 w-3" />
        {extractionSource === 'gemini' ? 'Gemini Extracted' : 'Local / Profile Data'}
      </span>
    );
  };

  // Compute live Review quality metrics
  const reviewMetrics = useMemo(() => {
    let missingCount = 0;
    const checkRequired = (val: string) => {
      if (!val.trim()) missingCount += 1;
    };

    checkRequired(reviewData.personal.fullName);
    checkRequired(reviewData.personal.professionalTitle);
    checkRequired(reviewData.personal.email);
    checkRequired(reviewData.personal.phone);
    checkRequired(reviewData.personal.location);
    checkRequired(reviewData.personal.yearsOfExperience);

    reviewData.education.forEach((edu) => {
      checkRequired(edu.degree);
      checkRequired(edu.institution);
      checkRequired(edu.fieldOfStudy);
      checkRequired(edu.graduationYear);
    });

    reviewData.experience.forEach((exp) => {
      checkRequired(exp.jobTitle);
      checkRequired(exp.organization);
      checkRequired(exp.startDate);
      if (!exp.isCurrent) checkRequired(exp.endDate);
      checkRequired(exp.responsibilities);
    });

    reviewData.certifications.forEach((cert) => {
      checkRequired(cert.name);
      checkRequired(cert.issuingOrganization);
      checkRequired(cert.issueDate);
    });

    const uncertainCount = Object.keys(uncertainFields).length;
    const manualSkillsCount = reviewData.skills.filter(
      (s) => s.origin === 'manual'
    ).length;
    const editedCount = Object.keys(editedFields).length + manualSkillsCount;

    return {
      missingCount,
      uncertainCount,
      editedCount,
    };
  }, [reviewData, uncertainFields, editedFields]);

  // Review & Edit section mutators
  const updatePersonalField = (
    field: keyof ExtractedCvReviewData['personal'],
    value: string
  ) => {
    setReviewData((prev) => ({
      ...prev,
      personal: { ...prev.personal, [field]: value },
    }));
    markFieldEdited(`personal.${field}`);
  };

  const addEducation = () => {
    const newIndex = reviewData.education.length;
    setReviewData((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        {
          id: createId('cv-edu'),
          degree: '',
          institution: '',
          fieldOfStudy: '',
          graduationYear: '',
        },
      ],
    }));
    markFieldEdited(`education.${newIndex}.added`);
  };

  const updateEducation = (
    index: number,
    field: keyof EducationEntry,
    value: string
  ) => {
    setReviewData((prev) => ({
      ...prev,
      education: prev.education.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
    markFieldEdited(`education.${index}.${field}`);
  };

  const removeEducation = (id: string) => {
    setReviewData((prev) => ({
      ...prev,
      education: prev.education.filter((item) => item.id !== id),
    }));
    setValidationErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith('education.')) delete next[k];
      });
      return next;
    });
  };

  const addExperience = () => {
    const newIndex = reviewData.experience.length;
    setReviewData((prev) => ({
      ...prev,
      experience: [
        ...prev.experience,
        {
          id: createId('cv-exp'),
          jobTitle: '',
          organization: '',
          startDate: '',
          endDate: '',
          isCurrent: false,
          responsibilities: '',
        },
      ],
    }));
    markFieldEdited(`experience.${newIndex}.added`);
  };

  const updateExperience = <K extends keyof WorkExperienceEntry>(
    index: number,
    field: K,
    value: WorkExperienceEntry[K]
  ) => {
    setReviewData((prev) => ({
      ...prev,
      experience: prev.experience.map((item, idx) => {
        if (idx !== index) return item;
        const next = { ...item, [field]: value };
        if (field === 'isCurrent' && value === true) {
          next.endDate = '';
        }
        return next;
      }),
    }));
    markFieldEdited(`experience.${index}.${String(field)}`);
  };

  const removeExperience = (id: string) => {
    setReviewData((prev) => ({
      ...prev,
      experience: prev.experience.filter((item) => item.id !== id),
    }));
    setValidationErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith('experience.')) delete next[k];
      });
      return next;
    });
  };

  const addSkill = (raw?: string) => {
    const value = (raw ?? skillInput).trim();
    if (!value) {
      setSkillInputError('Enter a skill name before adding.');
      return;
    }
    const exists = reviewData.skills.some(
      (s) => s.name.toLowerCase() === value.toLowerCase()
    );
    if (exists) {
      setSkillInputError(`"${value}" is already included.`);
      return;
    }
    setReviewData((prev) => ({
      ...prev,
      skills: [...prev.skills, { name: value, origin: 'manual' }],
    }));
    if (!raw) setSkillInput('');
    setSkillInputError(null);
    setValidationErrors((prev) => {
      if (!prev.skills) return prev;
      const next = { ...prev };
      delete next.skills;
      return next;
    });
  };

  const removeSkill = (skillName: string) => {
    setReviewData((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s.name !== skillName),
    }));
    markFieldEdited('skills.modified');
  };

  const addCertification = () => {
    const newIndex = reviewData.certifications.length;
    setReviewData((prev) => ({
      ...prev,
      certifications: [
        ...prev.certifications,
        {
          id: createId('cv-cert'),
          name: '',
          issuingOrganization: '',
          issueDate: '',
        },
      ],
    }));
    markFieldEdited(`certifications.${newIndex}.added`);
  };

  const updateCertification = (
    index: number,
    field: keyof CertificationEntry,
    value: string
  ) => {
    setReviewData((prev) => ({
      ...prev,
      certifications: prev.certifications.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
    markFieldEdited(`certifications.${index}.${field}`);
  };

  const removeCertification = (id: string) => {
    setReviewData((prev) => ({
      ...prev,
      certifications: prev.certifications.filter((item) => item.id !== id),
    }));
    setValidationErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        if (k.startsWith('certifications.')) delete next[k];
      });
      return next;
    });
  };

  const validateReviewData = (): ValidationErrors => {
    const next: ValidationErrors = {};

    if (!reviewData.personal.fullName.trim()) {
      next['personal.fullName'] = 'Full name is required.';
    }
    if (!reviewData.personal.professionalTitle.trim()) {
      next['personal.professionalTitle'] = 'Professional title is required.';
    }
    if (!reviewData.personal.email.trim()) {
      next['personal.email'] = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(reviewData.personal.email.trim())) {
      next['personal.email'] = 'Please enter a valid email address.';
    }
    if (!reviewData.personal.phone.trim()) {
      next['personal.phone'] =
        'Phone number was missing in the CV — please enter your phone number.';
    }
    if (!reviewData.personal.location.trim()) {
      next['personal.location'] = 'Location is required.';
    }
    if (!reviewData.personal.yearsOfExperience.trim()) {
      next['personal.yearsOfExperience'] = 'Years of experience is required.';
    }

    reviewData.education.forEach((edu, index) => {
      if (!edu.degree.trim()) {
        next[`education.${index}.degree`] = 'Degree is required.';
      }
      if (!edu.institution.trim()) {
        next[`education.${index}.institution`] = 'Institution is required.';
      }
      if (!edu.fieldOfStudy.trim()) {
        next[`education.${index}.fieldOfStudy`] = 'Field of study is required.';
      }
      if (!edu.graduationYear.trim()) {
        next[`education.${index}.graduationYear`] =
          'Graduation year is required.';
      } else if (!YEAR_REGEX.test(edu.graduationYear.trim())) {
        next[`education.${index}.graduationYear`] =
          'Enter a valid 4-digit graduation year.';
      }
    });

    reviewData.experience.forEach((exp, index) => {
      if (!exp.jobTitle.trim()) {
        next[`experience.${index}.jobTitle`] = 'Job title is required.';
      }
      if (!exp.organization.trim()) {
        next[`experience.${index}.organization`] = 'Organization is required.';
      }
      if (!exp.startDate.trim()) {
        next[`experience.${index}.startDate`] = 'Start date is required.';
      }
      if (!exp.isCurrent && !exp.endDate.trim()) {
        next[`experience.${index}.endDate`] =
          'End date is required unless currently working here.';
      }
      if (!exp.responsibilities.trim()) {
        next[`experience.${index}.responsibilities`] =
          'Responsibilities description is required.';
      }
    });

    if (reviewData.skills.length === 0) {
      next.skills = 'Please keep or add at least one skill.';
    }

    reviewData.certifications.forEach((cert, index) => {
      if (!cert.name.trim()) {
        next[`certifications.${index}.name`] = 'Certification name is required.';
      }
      if (!cert.issuingOrganization.trim()) {
        next[`certifications.${index}.issuingOrganization`] =
          'Issuing organization was missing — please enter it.';
      }
      if (!cert.issueDate.trim()) {
        next[`certifications.${index}.issueDate`] = 'Issue date is required.';
      }
    });

    return next;
  };

  const handleProceedToConfirmation = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validateReviewData();
    if (Object.keys(nextErrors).length > 0) {
      setValidationErrors(nextErrors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setValidationErrors({});
    setStage('confirm');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmAndSave = async () => {
    if (isConfirming) return;
    setIsConfirming(true);
    setConfirmError(null);

    const mergedProfile: JobSeekerProfile = {
      isDiscoverable: profile.isDiscoverable === true,
      personal: {
        ...profile.personal,
        fullName: reviewData.personal.fullName.trim(),
        email: reviewData.personal.email.trim(),
        phone: reviewData.personal.phone.trim(),
        location: reviewData.personal.location.trim(),
        headline: `${reviewData.personal.professionalTitle.trim()} specializing in ${reviewData.skills
          .slice(0, 3)
          .map((s) => s.name)
          .join(', ')}`,
      },
      professional: {
        ...profile.professional,
        currentJobTitle: reviewData.personal.professionalTitle.trim(),
        yearsOfExperience: reviewData.personal.yearsOfExperience.trim(),
      },
      education: reviewData.education.map((edu) => ({
        ...edu,
        degree: edu.degree.trim(),
        institution: edu.institution.trim(),
        fieldOfStudy: edu.fieldOfStudy.trim(),
        graduationYear: edu.graduationYear.trim(),
      })),
      experience: reviewData.experience.map((exp) => ({
        ...exp,
        jobTitle: exp.jobTitle.trim(),
        organization: exp.organization.trim(),
        endDate: exp.isCurrent ? '' : exp.endDate.trim(),
        responsibilities: exp.responsibilities.trim(),
      })),
      skills: reviewData.skills.map((s) => s.name.trim()).filter(Boolean),
      certifications: reviewData.certifications.map((cert) => ({
        ...cert,
        name: cert.name.trim(),
        issuingOrganization: cert.issuingOrganization.trim(),
      })),
      preferences: {
        ...profile.preferences,
        preferredLocation:
          profile.preferences.preferredLocation ||
          reviewData.personal.location.trim(),
      },
    };

    const summary: UploadedCvSummary = {
      fileName: selectedFile?.name || 'Sarah_Ahmed_Registered_Nurse_CV.pdf',
      fileSizeBytes: selectedFile?.sizeBytes || 284672,
      fileFormat: selectedFile?.format || 'PDF',
      confirmedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      extractedSkillsCount: mergedProfile.skills.length,
      certificationsCount: mergedProfile.certifications.length,
      manuallyEditedCount: reviewMetrics.editedCount,
    };

    try {
      await onConfirmCvData(mergedProfile, summary);
      setConfirmedSummary(summary);
      setStage('success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to save confirmed CV data. Please try again.';
      setConfirmError(message);
    } finally {
      setIsConfirming(false);
    }
  };

  const handleStartNewUpload = () => {
    setSelectedFile(null);
    setFileError(null);
    setValidationErrors({});
    setStage('upload');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fieldInputClass = (
    fieldKey: string,
    value: string,
    hasValidationError: boolean
  ) => {
    const base =
      'w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';
    if (hasValidationError || !value.trim()) {
      return `${base} border-rose-300 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-100`;
    }
    if (uncertainFields[fieldKey]) {
      return `${base} border-amber-300 bg-amber-50/25 focus:border-amber-500 focus:ring-amber-100`;
    }
    if (editedFields[fieldKey]) {
      return `${base} border-blue-300 focus:border-indigo-500 focus:ring-indigo-100`;
    }
    return `${base} border-slate-300 focus:border-indigo-500 focus:ring-indigo-100`;
  };

  const availableSuggestedSkills = useMemo(
    () =>
      SUGGESTED_SKILLS.filter(
        (suggested) =>
          !reviewData.skills.some(
            (existing) =>
              existing.name.toLowerCase() === suggested.toLowerCase()
          )
      ),
    [reviewData.skills]
  );

  const errorCount = Object.keys(validationErrors).length;

  return (
    <JobSeekerShell
      activeRoute="cv"
      user={user}
      profile={profile}
      headerTitle="My CV & Extraction"
      headerSubtitle="Upload a CV, review extracted qualifications, and sync them to your profile"
      recommendedJobsCount={recommendedJobsCount}
      applicationsCount={applicationsCount}
      onNavigate={onNavigate}
      onNavigateToLanding={onNavigateToLanding}
      onLogout={onLogout}
    >
      {/* Existing Saved CV Session Banner (on Upload stage if user previously confirmed a CV) */}
      {savedCv && stage === 'upload' && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200/90 bg-emerald-50/70 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm ring-1 ring-emerald-200">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
                Active Confirmed CV on File
              </p>
              <p className="mt-0.5 font-display text-sm font-bold text-slate-900">
                {savedCv.fileName}{' '}
                <span className="font-mono text-xs font-medium text-slate-500">
                  ({savedCv.fileFormat} • {formatFileSize(savedCv.fileSizeBytes)})
                </span>
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Confirmed {savedCv.confirmedAt} • {savedCv.extractedSkillsCount}{' '}
                skills &amp; {savedCv.certificationsCount} certifications synced
                to profile. Upload a new file below to replace it.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            <a
              href={getCvDownloadUrl()}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-100/50"
            >
              Download CV
            </a>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-100/50"
            >
              View Synced Profile
            </button>
            {onDeleteCv && (
              <button
                type="button"
                onClick={async () => {
                  setFileError(null);
                  try {
                    await onDeleteCv();
                  } catch (err) {
                    setFileError(
                      err instanceof Error
                        ? err.message
                        : 'Unable to delete CV right now.'
                    );
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 shadow-sm transition-colors hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete CV
              </button>
            )}
          </div>
        </div>
      )}

      {/* WORKFLOW PROGRESS STEPPER */}
      <nav
        aria-label="CV upload and extraction progress"
        className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft sm:p-5"
      >
        <ol className="grid grid-cols-4 gap-2 sm:gap-4">
          {STEPPER_ITEMS.map((step) => {
            const isCompleted =
              currentStepNumber > step.id || stage === 'success';
            const isActive =
              currentStepNumber === step.id && stage !== 'success';
            return (
              <li
                key={step.id}
                className="relative flex flex-col items-center text-center"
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
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold transition-all ${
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
                      step.id === 4
                        ? 'bg-transparent'
                        : isCompleted
                          ? 'bg-emerald-500'
                          : 'bg-slate-200'
                    }`}
                  />
                </div>
                <span
                  className={`mt-2 text-[11px] font-semibold sm:text-xs ${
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

      {/* ===================================================================== */}
      {/* STEP 1 — CV UPLOAD                                                    */}
      {/* ===================================================================== */}
      {stage === 'upload' && (
        <section
          aria-labelledby="cv-upload-heading"
          className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8"
        >
          <div className="max-w-2xl">
            <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
              Step 1 of 4 — Document Upload
            </span>
            <h2
              id="cv-upload-heading"
              className="mt-1 font-display text-2xl font-extrabold tracking-tight text-slate-900"
            >
              Upload your CV for extraction
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Upload your resume in PDF or DOCX format. Extracted details are
              presented for your review and confirmation before saving.
            </p>
          </div>

          {/* File Validation Error Alert */}
          {fileError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed text-red-800 sm:text-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{fileError}</span>
            </div>
          )}

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFileInputChange}
            className="hidden"
            aria-label="Choose CV file (PDF or DOCX)"
          />

          {/* Drag-and-Drop Upload Area */}
          <div
            onDragOver={handleDragOver}
            onDragEnter={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`mt-6 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all sm:py-12 ${
              isDragActive
                ? 'border-indigo-500 bg-indigo-50/70'
                : 'border-slate-300 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/25'
            }`}
          >
            {selectedFile ? (
              <div className="flex w-full max-w-lg flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 shadow-sm ring-1 ring-indigo-200/70">
                  <FileText className="h-5 w-5" />
                  <span className="mt-0.5 font-mono text-[10px] font-extrabold leading-none tracking-wide text-indigo-700">
                    {selectedFile.format}
                  </span>
                </div>

                <h3
                  className="mt-4 max-w-full break-all font-display text-base font-bold text-slate-900 sm:truncate sm:text-lg"
                  title={selectedFile.name}
                >
                  {selectedFile.name}
                </h3>

                <p className="mt-1 font-mono text-xs text-slate-600 sm:text-sm">
                  {formatFileSize(selectedFile.sizeBytes)}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:text-sm"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Replace CV
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 shadow-sm transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:text-sm"
                    aria-label="Remove selected CV"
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
                    ? 'Drop your CV file here'
                    : 'Drag and drop your CV here'}
                </h3>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  or browse your device to choose a file
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                  >
                    <FileText className="h-4 w-4" />
                    Browse Files
                  </button>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Accepted formats: PDF, DOCX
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

          {/* Extraction Method & Consent */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
            <p className="text-xs font-bold tracking-wider text-slate-700 uppercase">
              Extraction Method
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setExtractionMode('local');
                  setFileError(null);
                }}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                  extractionMode === 'local'
                    ? 'border-indigo-500 bg-white ring-2 ring-indigo-100'
                    : 'border-slate-200 bg-white/80 hover:border-slate-300'
                }`}
              >
                <span className="text-sm font-bold text-slate-900">
                  Local Extraction
                </span>
                <span className="mt-1 text-xs text-slate-600">
                  Parses your CV directly on Talent Bridge without sending text to an external AI service.
                </span>
              </button>

              <button
                type="button"
                disabled={!geminiAvailable}
                onClick={() => {
                  setExtractionMode('gemini');
                  setFileError(null);
                }}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                  extractionMode === 'gemini'
                    ? 'border-indigo-500 bg-white ring-2 ring-indigo-100'
                    : 'border-slate-200 bg-white/80 hover:border-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                  Gemini AI Extraction
                </span>
                <span className="mt-1 text-xs text-slate-600">
                  {geminiAvailable
                    ? 'Uses Google Gemini on the backend for complex layouts, with automatic local fallback.'
                    : 'Currently unavailable on the server. Local extraction remains available.'}
                </span>
              </button>
            </div>

            {extractionMode === 'gemini' && (
              <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3 text-xs leading-relaxed text-slate-700">
                <input
                  type="checkbox"
                  checked={geminiConsent}
                  onChange={(e) => {
                    setGeminiConsent(e.target.checked);
                    setFileError(null);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  I consent to sending extracted text from my CV to Google Gemini via the Talent Bridge backend for structured profile extraction. I will review and confirm all fields before saving.
                </span>
              </label>
            )}
          </div>

          {/* Primary Action */}
          <div className="mt-6 flex justify-end border-t border-slate-100 pt-6">
            <button
              type="button"
              onClick={handleStartProcessing}
              disabled={!selectedFile || (extractionMode === 'gemini' && !geminiConsent)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              Upload and Process CV
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* STEP 2 — BACKEND CV PROCESSING                                      */}
      {/* ===================================================================== */}
      {stage === 'processing' && (
        <section
          aria-live="polite"
          aria-labelledby="cv-processing-heading"
          className="mx-auto max-w-2xl rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-10"
        >
          <div className="text-center">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Processing uploaded document
            </div>

            <h2
              id="cv-processing-heading"
              className="mt-3 font-display text-2xl font-extrabold text-slate-900"
            >
              Analyzing {selectedFile?.name}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Extracting document text and preparing structured details for
              review.
            </p>
          </div>

          {/* Progress Bar */}
          <div className="mt-7">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-indigo-700">
                {PROCESSING_STEPS[processingStepIndex]?.label}...
              </span>
              <span className="font-mono text-slate-700">
                {processingProgress}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={processingProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="CV processing progress"
              className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 transition-all duration-300"
                style={{ width: `${processingProgress}%` }}
              />
            </div>
          </div>

          {/* Status Steps List */}
          <ol className="mt-6 space-y-2.5">
            {PROCESSING_STEPS.map((step, index) => {
              const isDone = index < processingStepIndex;
              const isCurrent = index === processingStepIndex;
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
      {/* STEP 3 & 4 — EXTRACTED INFORMATION REVIEW & EDIT                      */}
      {/* ===================================================================== */}
      {stage === 'review' && (
        <form
          onSubmit={handleProceedToConfirmation}
          noValidate
          className="space-y-6"
        >
          {/* Extraction Summary & Origin Legend Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                    Step 3 of 4 — Review &amp; Edit Extracted CV
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    {selectedFile?.name}
                  </span>
                </div>
                <h2 className="mt-1 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                  Verify and edit your extracted information
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  Results from the selected extraction source are shown below. Complete any{' '}
                  <strong className="text-rose-700">Missing Info</strong>,
                  verify <strong className="text-amber-700">Uncertain</strong>{' '}
                  values, and refine any field before confirming.
                </p>
                <p className="mt-2 text-xs font-semibold text-slate-700">
                  Extraction source: {extractionSource === 'gemini' ? 'Gemini' : 'Local heuristic'}
                </p>
                {fallbackNotice && (
                  <div
                    role="status"
                    className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{fallbackNotice}</span>
                  </div>
                )}
              </div>

              {/* Live Quality Counters */}
              <div className="grid grid-cols-3 gap-2.5 shrink-0">
                <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-center">
                  <p className="font-mono text-lg font-extrabold text-rose-700">
                    {reviewMetrics.missingCount}
                  </p>
                  <p className="text-[10px] font-semibold text-rose-800 uppercase">
                    Missing
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-center">
                  <p className="font-mono text-lg font-extrabold text-amber-700">
                    {reviewMetrics.uncertainCount}
                  </p>
                  <p className="text-[10px] font-semibold text-amber-800 uppercase">
                    Uncertain
                  </p>
                </div>
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 px-3 py-2 text-center">
                  <p className="font-mono text-lg font-extrabold text-blue-700">
                    {reviewMetrics.editedCount}
                  </p>
                  <p className="text-[10px] font-semibold text-blue-800 uppercase">
                    Edited
                  </p>
                </div>
              </div>
            </div>

            {/* Label Legend */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 text-[11px] text-slate-500">
              <span className="font-semibold text-slate-700">
                Source Labels:
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
                <Sparkles className="h-3 w-3" />
                {extractionSource === 'gemini' ? 'Gemini Extracted' : 'Local / Profile Data'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 ring-1 ring-blue-200">
                <Edit3 className="h-3 w-3" />
                Manually Edited
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 ring-1 ring-amber-200">
                <AlertTriangle className="h-3 w-3" />
                Uncertain — Verify
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-200">
                <AlertCircle className="h-3 w-3" />
                Missing Info
              </span>
            </div>
          </section>

          {/* Validation Summary Alert */}
          {errorCount > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-xs leading-relaxed text-red-900 shadow-sm sm:text-sm"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <p className="font-bold">
                  Please complete {errorCount} required{' '}
                  {errorCount === 1 ? 'field' : 'fields'} highlighted below
                  before proceeding to confirmation.
                </p>
              </div>
            </div>
          )}

          {/* CARD 1 — PERSONAL & CORE SUMMARY */}
          <section
            aria-labelledby="review-personal-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h3
                  id="review-personal-heading"
                  className="font-display text-base font-bold text-slate-900"
                >
                  Personal Information
                </h3>
                <p className="text-xs text-slate-500">
                  Review extracted identity, title, contact info, and experience
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Full Name */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="cv-full-name"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  {getFieldBadge(
                    'personal.fullName',
                    reviewData.personal.fullName
                  )}
                </div>
                <input placeholder="e.g., Sarah Ahmed"
                  id="cv-full-name"
                  type="text"
                  value={reviewData.personal.fullName}
                  onChange={(e) =>
                    updatePersonalField('fullName', e.target.value)
                  }
                  className={fieldInputClass(
                    'personal.fullName',
                    reviewData.personal.fullName,
                    Boolean(validationErrors['personal.fullName'])
                  )}
                />
                {validationErrors['personal.fullName'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {validationErrors['personal.fullName']}
                  </p>
                )}
              </div>

              {/* Professional Title */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="cv-prof-title"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Professional Title <span className="text-red-500">*</span>
                  </label>
                  {getFieldBadge(
                    'personal.professionalTitle',
                    reviewData.personal.professionalTitle
                  )}
                </div>
                <input placeholder="e.g., Registered Nurse"
                  id="cv-prof-title"
                  type="text"
                  value={reviewData.personal.professionalTitle}
                  onChange={(e) =>
                    updatePersonalField('professionalTitle', e.target.value)
                  }
                  className={fieldInputClass(
                    'personal.professionalTitle',
                    reviewData.personal.professionalTitle,
                    Boolean(validationErrors['personal.professionalTitle'])
                  )}
                />
                {validationErrors['personal.professionalTitle'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {validationErrors['personal.professionalTitle']}
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="cv-email"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  {getFieldBadge('personal.email', reviewData.personal.email)}
                </div>
                <input placeholder="e.g., name@example.com"
                  id="cv-email"
                  type="email"
                  value={reviewData.personal.email}
                  onChange={(e) => updatePersonalField('email', e.target.value)}
                  className={fieldInputClass(
                    'personal.email',
                    reviewData.personal.email,
                    Boolean(validationErrors['personal.email'])
                  )}
                />
                {validationErrors['personal.email'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {validationErrors['personal.email']}
                  </p>
                )}
              </div>

              {/* Phone Number (Initially Missing!) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="cv-phone"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  {getFieldBadge('personal.phone', reviewData.personal.phone)}
                </div>
                <input
                  id="cv-phone"
                  type="tel"
                  placeholder="Missing in CV — e.g., +92 300 5128490"
                  value={reviewData.personal.phone}
                  onChange={(e) => updatePersonalField('phone', e.target.value)}
                  className={fieldInputClass(
                    'personal.phone',
                    reviewData.personal.phone,
                    Boolean(validationErrors['personal.phone'])
                  )}
                />
                {validationErrors['personal.phone'] ? (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {validationErrors['personal.phone']}
                  </p>
                ) : !reviewData.personal.phone.trim() ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    Not detected in CV — please enter your phone number.
                  </p>
                ) : null}
              </div>

              {/* Location (Initially Uncertain!) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="cv-location"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Location <span className="text-red-500">*</span>
                  </label>
                  {getFieldBadge(
                    'personal.location',
                    reviewData.personal.location
                  )}
                </div>
                <input placeholder="e.g., Karachi, Pakistan"
                  id="cv-location"
                  type="text"
                  value={reviewData.personal.location}
                  onChange={(e) =>
                    updatePersonalField('location', e.target.value)
                  }
                  className={fieldInputClass(
                    'personal.location',
                    reviewData.personal.location,
                    Boolean(validationErrors['personal.location'])
                  )}
                />
                {uncertainFields['personal.location'] && (
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-amber-800">
                    <span>{uncertainFields['personal.location']}</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleVerifyUncertainField('personal.location')
                      }
                      className="shrink-0 font-semibold text-indigo-700 underline hover:text-indigo-900"
                    >
                      Mark verified
                    </button>
                  </div>
                )}
                {validationErrors['personal.location'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {validationErrors['personal.location']}
                  </p>
                )}
              </div>

              {/* Years of Experience */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="cv-years-exp"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Years of Experience <span className="text-red-500">*</span>
                  </label>
                  {getFieldBadge(
                    'personal.yearsOfExperience',
                    reviewData.personal.yearsOfExperience
                  )}
                </div>
                <input placeholder="e.g., 4"
                  id="cv-years-exp"
                  type="number"
                  min={0}
                  max={60}
                  value={reviewData.personal.yearsOfExperience}
                  onChange={(e) =>
                    updatePersonalField('yearsOfExperience', e.target.value)
                  }
                  className={fieldInputClass(
                    'personal.yearsOfExperience',
                    reviewData.personal.yearsOfExperience,
                    Boolean(validationErrors['personal.yearsOfExperience'])
                  )}
                />
                {validationErrors['personal.yearsOfExperience'] && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {validationErrors['personal.yearsOfExperience']}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* CARD 2 — EDUCATION */}
          <section
            aria-labelledby="review-education-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <div>
                  <h3
                    id="review-education-heading"
                    className="font-display text-base font-bold text-slate-900"
                  >
                    Education
                  </h3>
                  <p className="text-xs text-slate-500">
                    Verify extracted degrees, institutions, and graduation years
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addEducation}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Education
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {reviewData.education.map((edu, index) => (
                <div
                  key={edu.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Education #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeEducation(edu.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                      aria-label={`Remove education ${index + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-edu-degree-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Degree <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `education.${index}.degree`,
                          edu.degree
                        )}
                      </div>
                      <input placeholder="e.g., BSc Nursing"
                        id={`cv-edu-degree-${index}`}
                        type="text"
                        value={edu.degree}
                        onChange={(e) =>
                          updateEducation(index, 'degree', e.target.value)
                        }
                        className={fieldInputClass(
                          `education.${index}.degree`,
                          edu.degree,
                          Boolean(validationErrors[`education.${index}.degree`])
                        )}
                      />
                      {validationErrors[`education.${index}.degree`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {validationErrors[`education.${index}.degree`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-edu-inst-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Institution <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `education.${index}.institution`,
                          edu.institution
                        )}
                      </div>
                      <input placeholder="e.g., Aga Khan University"
                        id={`cv-edu-inst-${index}`}
                        type="text"
                        value={edu.institution}
                        onChange={(e) =>
                          updateEducation(index, 'institution', e.target.value)
                        }
                        className={fieldInputClass(
                          `education.${index}.institution`,
                          edu.institution,
                          Boolean(
                            validationErrors[`education.${index}.institution`]
                          )
                        )}
                      />
                      {validationErrors[`education.${index}.institution`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {validationErrors[`education.${index}.institution`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-edu-field-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Field of Study <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `education.${index}.fieldOfStudy`,
                          edu.fieldOfStudy
                        )}
                      </div>
                      <input placeholder="e.g., Nursing"
                        id={`cv-edu-field-${index}`}
                        type="text"
                        value={edu.fieldOfStudy}
                        onChange={(e) =>
                          updateEducation(index, 'fieldOfStudy', e.target.value)
                        }
                        className={fieldInputClass(
                          `education.${index}.fieldOfStudy`,
                          edu.fieldOfStudy,
                          Boolean(
                            validationErrors[`education.${index}.fieldOfStudy`]
                          )
                        )}
                      />
                      {validationErrors[`education.${index}.fieldOfStudy`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {validationErrors[`education.${index}.fieldOfStudy`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-edu-year-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Graduation Year <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `education.${index}.graduationYear`,
                          edu.graduationYear
                        )}
                      </div>
                      <input placeholder="e.g., 2021"
                        id={`cv-edu-year-${index}`}
                        type="text"
                        maxLength={4}
                        value={edu.graduationYear}
                        onChange={(e) =>
                          updateEducation(
                            index,
                            'graduationYear',
                            e.target.value
                          )
                        }
                        className={fieldInputClass(
                          `education.${index}.graduationYear`,
                          edu.graduationYear,
                          Boolean(
                            validationErrors[
                              `education.${index}.graduationYear`
                            ]
                          )
                        )}
                      />
                      {uncertainFields[`education.${index}.graduationYear`] && (
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-amber-800">
                          <span>
                            {
                              uncertainFields[
                                `education.${index}.graduationYear`
                              ]
                            }
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleVerifyUncertainField(
                                `education.${index}.graduationYear`
                              )
                            }
                            className="shrink-0 font-semibold text-indigo-700 underline hover:text-indigo-900"
                          >
                            Mark verified
                          </button>
                        </div>
                      )}
                      {validationErrors[
                        `education.${index}.graduationYear`
                      ] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {
                            validationErrors[
                              `education.${index}.graduationYear`
                            ]
                          }
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* CARD 3 — WORK EXPERIENCE */}
          <section
            aria-labelledby="review-experience-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h3
                    id="review-experience-heading"
                    className="font-display text-base font-bold text-slate-900"
                  >
                    Work Experience
                  </h3>
                  <p className="text-xs text-slate-500">
                    Review extracted roles, organizations, dates, and duties
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addExperience}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Experience
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {reviewData.experience.map((exp, index) => (
                <div
                  key={exp.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Experience #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeExperience(exp.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                      aria-label={`Remove experience ${index + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-exp-title-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Job Title <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `experience.${index}.jobTitle`,
                          exp.jobTitle
                        )}
                      </div>
                      <input placeholder="e.g., Staff Nurse"
                        id={`cv-exp-title-${index}`}
                        type="text"
                        value={exp.jobTitle}
                        onChange={(e) =>
                          updateExperience(index, 'jobTitle', e.target.value)
                        }
                        className={fieldInputClass(
                          `experience.${index}.jobTitle`,
                          exp.jobTitle,
                          Boolean(
                            validationErrors[`experience.${index}.jobTitle`]
                          )
                        )}
                      />
                      {validationErrors[`experience.${index}.jobTitle`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {validationErrors[`experience.${index}.jobTitle`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-exp-org-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Organization <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `experience.${index}.organization`,
                          exp.organization
                        )}
                      </div>
                      <input placeholder="e.g., City Care Hospital"
                        id={`cv-exp-org-${index}`}
                        type="text"
                        value={exp.organization}
                        onChange={(e) =>
                          updateExperience(
                            index,
                            'organization',
                            e.target.value
                          )
                        }
                        className={fieldInputClass(
                          `experience.${index}.organization`,
                          exp.organization,
                          Boolean(
                            validationErrors[`experience.${index}.organization`]
                          )
                        )}
                      />
                      {validationErrors[`experience.${index}.organization`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {validationErrors[`experience.${index}.organization`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-exp-start-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Start Date <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `experience.${index}.startDate`,
                          exp.startDate
                        )}
                      </div>
                      <FlexibleDateInput
                        id={`cv-exp-start-${index}`}
                        value={exp.startDate}
                        defaultMode="month"
                        placeholder="e.g., 2022-01 or 2022"
                        onChange={(val) =>
                          updateExperience(index, 'startDate', val)
                        }
                        className={fieldInputClass(
                          `experience.${index}.startDate`,
                          exp.startDate,
                          Boolean(
                            validationErrors[`experience.${index}.startDate`]
                          )
                        )}
                      />
                      {validationErrors[`experience.${index}.startDate`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {validationErrors[`experience.${index}.startDate`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-exp-end-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          End Date{' '}
                          {!exp.isCurrent && (
                            <span className="text-red-500">*</span>
                          )}
                        </label>
                        {exp.isCurrent ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            Present
                          </span>
                        ) : (
                          getFieldBadge(
                            `experience.${index}.endDate`,
                            exp.endDate
                          )
                        )}
                      </div>
                      <FlexibleDateInput
                        id={`cv-exp-end-${index}`}
                        value={exp.endDate}
                        disabled={exp.isCurrent}
                        disabledDisplayValue="Present"
                        defaultMode="month"
                        placeholder="e.g., 2023-02 or 2023"
                        onChange={(val) =>
                          updateExperience(index, 'endDate', val)
                        }
                        className={fieldInputClass(
                          `experience.${index}.endDate`,
                          exp.isCurrent ? 'present' : exp.endDate,
                          Boolean(
                            validationErrors[`experience.${index}.endDate`]
                          )
                        )}
                      />
                      <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={exp.isCurrent}
                          onChange={(e) =>
                            updateExperience(
                              index,
                              'isCurrent',
                              e.target.checked
                            )
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Currently working here</span>
                      </label>
                      {validationErrors[`experience.${index}.endDate`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {validationErrors[`experience.${index}.endDate`]}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-exp-desc-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Responsibilities <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `experience.${index}.responsibilities`,
                          exp.responsibilities
                        )}
                      </div>
                      <textarea placeholder="Describe your key duties and achievements..."
                        id={`cv-exp-desc-${index}`}
                        rows={3}
                        value={exp.responsibilities}
                        onChange={(e) =>
                          updateExperience(
                            index,
                            'responsibilities',
                            e.target.value
                          )
                        }
                        className={fieldInputClass(
                          `experience.${index}.responsibilities`,
                          exp.responsibilities,
                          Boolean(
                            validationErrors[
                              `experience.${index}.responsibilities`
                            ]
                          )
                        )}
                      />
                      {validationErrors[
                        `experience.${index}.responsibilities`
                      ] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {
                            validationErrors[
                              `experience.${index}.responsibilities`
                            ]
                          }
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* CARD 4 — SKILLS */}
          <section
            aria-labelledby="review-skills-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Tag className="h-4 w-4" />
              </div>
              <div>
                <h3
                  id="review-skills-heading"
                  className="font-display text-base font-bold text-slate-900"
                >
                  Extracted Skills
                </h3>
                <p className="text-xs text-slate-500">
                  Add or remove skills — badges distinguish Gemini/local heuristic vs.
                  manually added skills
                </p>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex flex-wrap gap-2">
                {reviewData.skills.map((skill) => (
                  <span
                    key={skill.name}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                      skill.origin === 'manual'
                        ? 'border-blue-200 bg-blue-50 text-blue-800'
                        : 'border-indigo-200/80 bg-indigo-50/80 text-indigo-800'
                    }`}
                  >
                    <span>{skill.name}</span>
                    <span className="rounded bg-white/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide opacity-80">
                      {skill.origin === 'manual'
                        ? 'Manual'
                        : extractionSource === 'gemini'
                          ? 'Gemini'
                          : 'Local'}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSkill(skill.name)}
                      aria-label={`Remove skill ${skill.name}`}
                      className="rounded-full p-0.5 transition-colors hover:bg-white/70"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>

              {validationErrors.skills && (
                <p className="mt-2 text-xs font-medium text-red-600">
                  {validationErrors.skills}
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  id="cv-skill-input"
                  type="text"
                  value={skillInput}
                  onChange={(e) => {
                    setSkillInput(e.target.value);
                    setSkillInputError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="Add an additional skill (e.g., IV Therapy)"
                  aria-label="Add skill to extracted CV"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={() => addSkill()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  Add Skill
                </button>
              </div>
              {skillInputError && (
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  {skillInputError}
                </p>
              )}

              {availableSuggestedSkills.length > 0 && (
                <div className="mt-3">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Suggested nursing skills:
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {availableSuggestedSkills.slice(0, 5).map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => addSkill(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <Plus className="h-3 w-3" />
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* CARD 5 — CERTIFICATIONS */}
          <section
            aria-labelledby="review-certs-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Award className="h-4 w-4" />
                </div>
                <div>
                  <h3
                    id="review-certs-heading"
                    className="font-display text-base font-bold text-slate-900"
                  >
                    Certifications
                  </h3>
                  <p className="text-xs text-slate-500">
                    Verify extracted clinical certifications and fill any
                    missing issuer details
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addCertification}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Certification
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {reviewData.certifications.map((cert, index) => (
                <div
                  key={cert.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Certification #{index + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCertification(cert.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                      aria-label={`Remove certification ${index + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-cert-name-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Certification <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `certifications.${index}.name`,
                          cert.name
                        )}
                      </div>
                      <input placeholder="e.g., Basic Life Support (BLS)"
                        id={`cv-cert-name-${index}`}
                        type="text"
                        value={cert.name}
                        onChange={(e) =>
                          updateCertification(index, 'name', e.target.value)
                        }
                        className={fieldInputClass(
                          `certifications.${index}.name`,
                          cert.name,
                          Boolean(
                            validationErrors[`certifications.${index}.name`]
                          )
                        )}
                      />
                      {validationErrors[`certifications.${index}.name`] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {validationErrors[`certifications.${index}.name`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-cert-org-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Issuing Organization{' '}
                          <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `certifications.${index}.issuingOrganization`,
                          cert.issuingOrganization
                        )}
                      </div>
                      <input
                        id={`cv-cert-org-${index}`}
                        type="text"
                        placeholder="Missing in CV — e.g., American Heart Association"
                        value={cert.issuingOrganization}
                        onChange={(e) =>
                          updateCertification(
                            index,
                            'issuingOrganization',
                            e.target.value
                          )
                        }
                        className={fieldInputClass(
                          `certifications.${index}.issuingOrganization`,
                          cert.issuingOrganization,
                          Boolean(
                            validationErrors[
                              `certifications.${index}.issuingOrganization`
                            ]
                          )
                        )}
                      />
                      {validationErrors[
                        `certifications.${index}.issuingOrganization`
                      ] ? (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {
                            validationErrors[
                              `certifications.${index}.issuingOrganization`
                            ]
                          }
                        </p>
                      ) : !cert.issuingOrganization.trim() ? (
                        <p className="mt-1 text-[11px] font-medium text-rose-600">
                          Missing in CV — enter the issuing organization.
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor={`cv-cert-date-${index}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Issue Date <span className="text-red-500">*</span>
                        </label>
                        {getFieldBadge(
                          `certifications.${index}.issueDate`,
                          cert.issueDate
                        )}
                      </div>
                      <FlexibleDateInput
                        id={`cv-cert-date-${index}`}
                        value={cert.issueDate}
                        defaultMode="text"
                        placeholder="e.g., 2023 or 2023-05"
                        onChange={(val) =>
                          updateCertification(index, 'issueDate', val)
                        }
                        className={fieldInputClass(
                          `certifications.${index}.issueDate`,
                          cert.issueDate,
                          Boolean(
                            validationErrors[
                              `certifications.${index}.issueDate`
                            ]
                          )
                        )}
                      />
                      {uncertainFields[`certifications.${index}.issueDate`] && (
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-amber-800">
                          <span>
                            {
                              uncertainFields[
                                `certifications.${index}.issueDate`
                              ]
                            }
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleVerifyUncertainField(
                                `certifications.${index}.issueDate`
                              )
                            }
                            className="shrink-0 font-semibold text-indigo-700 underline hover:text-indigo-900"
                          >
                            Verify
                          </button>
                        </div>
                      )}
                      {validationErrors[
                        `certifications.${index}.issueDate`
                      ] && (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {
                            validationErrors[
                              `certifications.${index}.issueDate`
                            ]
                          }
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Bottom Review Action Footer */}
          <div className="flex flex-col-reverse items-stretch justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:px-6">
            <button
              type="button"
              onClick={handleStartNewUpload}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Upload
            </button>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Continue to Confirmation
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* ===================================================================== */}
      {/* STEP 5 — CONFIRMATION                                                 */}
      {/* ===================================================================== */}
      {stage === 'confirm' && (
        <section
          aria-labelledby="cv-confirm-heading"
          className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-elevated sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
              <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                Step 4 of 4 — Final Confirmation
              </span>
              <h2
                id="cv-confirm-heading"
                className="mt-1 font-display text-2xl font-extrabold text-slate-900"
              >
                Confirm and save extracted CV information
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Review your final qualifications below. Confirming will update
                your Job Seeker Profile and make these credentials available for
                AI opportunity matching.
              </p>
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2 text-xs">
              <p className="font-mono font-bold text-indigo-800">
                {selectedFile?.name}
              </p>
              <p className="text-indigo-700">
                {reviewMetrics.editedCount} manual{' '}
                {reviewMetrics.editedCount === 1 ? 'edit' : 'edits'} applied
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {/* Personal Summary */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
              <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Personal &amp; Core Profile
              </h3>
              <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-500">Full Name</dt>
                  <dd className="font-semibold text-slate-900">
                    {reviewData.personal.fullName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Professional Title</dt>
                  <dd className="font-semibold text-slate-900">
                    {reviewData.personal.professionalTitle}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Experience</dt>
                  <dd className="font-semibold text-slate-900">
                    {reviewData.personal.yearsOfExperience} years
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Email</dt>
                  <dd className="font-semibold text-slate-900">
                    {reviewData.personal.email}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="font-semibold text-slate-900">
                    {reviewData.personal.phone}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Location</dt>
                  <dd className="font-semibold text-slate-900">
                    {reviewData.personal.location}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Education & Experience */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Education ({reviewData.education.length})
                </h3>
                <ul className="mt-3 space-y-2.5 text-xs">
                  {reviewData.education.map((edu) => (
                    <li key={edu.id} className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                      <p className="font-bold text-slate-900">{edu.degree}</p>
                      <p className="text-slate-600">
                        {edu.institution} • Class of {edu.graduationYear}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Work Experience ({reviewData.experience.length})
                </h3>
                <ul className="mt-3 space-y-2.5 text-xs">
                  {reviewData.experience.map((exp) => (
                    <li key={exp.id} className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                      <p className="font-bold text-slate-900">{exp.jobTitle}</p>
                      <p className="text-slate-600">
                        {exp.organization} • {formatYearMonth(exp.startDate)} –{' '}
                        {exp.isCurrent ? 'Present' : formatYearMonth(exp.endDate)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Skills & Certifications */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Skills ({reviewData.skills.length})
                </h3>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {reviewData.skills.map((skill) => (
                    <span
                      key={skill.name}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ${
                        skill.origin === 'manual'
                          ? 'bg-blue-50 text-blue-800 ring-blue-200'
                          : 'bg-indigo-50 text-indigo-800 ring-indigo-200'
                      }`}
                    >
                      {skill.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Certifications ({reviewData.certifications.length})
                </h3>
                <ul className="mt-3 space-y-2 text-xs">
                  {reviewData.certifications.map((cert) => (
                    <li
                      key={cert.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/70"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{cert.name}</p>
                        <p className="text-slate-600">
                          {cert.issuingOrganization}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                        <Calendar className="h-3 w-3" />
                        {formatYearMonth(cert.issueDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {confirmError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-900 sm:text-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{confirmError}</span>
            </div>
          )}

          <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                setStage('review');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={isConfirming}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Edit
            </button>

            <button
              type="button"
              onClick={handleConfirmAndSave}
              disabled={isConfirming}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-70"
            >
              {isConfirming ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving to Profile...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm and Save
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* CONFIRMED SUCCESS VIEW                                                */}
      {/* ===================================================================== */}
      {stage === 'success' && (
        <section
          aria-live="polite"
          className="mx-auto max-w-2xl rounded-3xl border border-slate-200/90 bg-white p-7 text-center shadow-elevated sm:p-10"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            CV Confirmed &amp; Synced to Profile
          </div>

          <h2 className="mt-3 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Your CV information has been saved!
          </h2>

          <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-slate-600">
            <span className="font-semibold text-slate-900">
              {confirmedSummary?.fileName}
            </span>{' '}
            has been confirmed. Your reviewed qualifications,{' '}
            <strong>{confirmedSummary?.extractedSkillsCount} skills</strong>,
            and{' '}
            <strong>
              {confirmedSummary?.certificationsCount} certifications
            </strong>{' '}
            are now active in your Job Seeker Profile and matching workspace.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-blue-700 hover:shadow-md"
            >
              <Briefcase className="h-4 w-4" />
              Go to Job Seeker Dashboard
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
            >
              <User className="h-4 w-4" />
              View Updated Profile
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('recommended-jobs')}
              className="font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
            >
              View Recommended Jobs →
            </button>
            <span className="text-slate-300" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={handleStartNewUpload}
              className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
            >
              Upload a replacement CV
            </button>
          </div>
        </section>
      )}
    </JobSeekerShell>
  );
};
