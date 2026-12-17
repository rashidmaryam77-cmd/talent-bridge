# TalentBridge AI User Guide

This guide covers the main tasks for **Job Seekers** and **Employers / Recruiters**. For administrator governance, category configuration, and audit log inspection, see the [Administrator user guide](admin-user-guide.md).

---

## 1. Job Seeker Guide

### Registration and Sign-In
1. Open the application and click **Get Started** (or **Register**).
2. Select **Job Seeker**, enter your full name, unique email address, password (minimum 8 characters), and optional career details (current title, professional field, location, years of experience).
3. Submit to create your account, then sign in via **Login** to open `#/dashboard/job-seeker`.

### Profile Management & CV Processing
1. Open **My Profile** (`#/seeker/profile`) to edit personal details, education, work experience, skills, certifications, and location/job-type preferences.
2. Open **My CV & AI Parsing** (`#/seeker/cv`) to upload a **PDF** or **DOCX** CV (up to 5 MB).
3. Review the extracted fields. Fields that could not be detected cleanly are marked as missing or uncertain so you can verify or fill them in before saving.
4. Click **Confirm & Save** to sync the reviewed data to your profile.
5. From the saved CV banner, you can **Download CV**, upload a replacement file, or **Delete CV**. To clear all saved profile details, open **Account Settings** (`#/seeker/settings`) and choose **Delete Profile Data**.

### Recommended Jobs, Match Explanations & Applications
1. Open **Recommended Jobs** (`#/seeker/recommended-jobs`) or **Find Jobs** (`#/seeker/jobs`).
2. Vacancies are checked against mandatory requirements first. Only eligible vacancies appear in your ranked recommendations (highest match score first). Any open vacancies where a mandatory requirement is missing or unverified appear separately with the failed criteria shown.
3. Click **View Match Explanation** on any job to inspect matched, missing, partial, and uncertain items along with supporting profile/CV evidence.
4. Click **View Details** and then **Apply for This Job** to submit an application (duplicate active applications to the same vacancy are prevented).
5. Open **My Applications** (`#/seeker/applications`) to track live application stages (`Submitted`, `Under Review`, `Shortlisted`, `Interview Scheduled`, `Offer Extended`, `Hired`, `Rejected`, `Withdrawn`), view scheduled interview times and meeting links, or click **Withdraw** on active pre-hire applications.

---

## 2. Employer / Recruiter Guide

### Organization Registration & Profile
1. Register an **Employer** account (entering your organization name, type, location, and recruiter title) and sign in to open `#/dashboard/employer`.
2. Open **Organization Profile** (`#/employer/organization`) to update your organization's name, type, location, accreditation, departments, contact email, and summary.

### Creating, Editing & Managing Vacancies
1. Open **Create Vacancy** (`#/employer/vacancies/new`) and fill in the title, active professional field, location, employment type, openings, experience level, and deadline.
2. Enter the natural-language job description and click **Extract Requirements with AI** (or choose **Enter Criteria Manually** if an extraction service is unavailable).
3. Review the extracted education, experience, skills, certifications, and responsibilities. Mark each item as **Mandatory** or **Preferred**. At least one mandatory requirement is required before publishing.
4. Save as **Draft** or **Publish**.
5. Open **Manage Vacancies** (`#/employer/vacancies`) to **Edit** an existing vacancy's details/requirements or change its status (`Active`, `Closing Soon`, `Draft`, `Closed`).

### Candidate Recommendations, Applicant Review & Pipeline
1. Open **Recommended Candidates** (`#/employer/candidates`) to view eligible candidates ranked by match score across your open vacancies, along with the matched vacancy and criteria breakdown.
2. Open **Applicants** (`#/employer/applicants`) or **Recruitment Pipeline** (`#/employer/pipeline`).
3. Click **Review CV & Match** on any applicant to inspect their full profile, education, skills, certifications, CV status, and match explanation before shortlisting.
4. Manually move an applicant through the pipeline (`Submitted` → `Under Review` → `Shortlisted` → `Interview Scheduled` → `Offer Extended` → `Hired`, or `Rejected` during review). Every decision is made by a human recruiter and logged with timestamp and actor.
5. Once a candidate is **Shortlisted**, click **Schedule Interview** to set the date/time, optional meeting link (e.g., Jitsi or Google Meet), and notes.
