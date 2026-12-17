// Run from server/ after `npm run build`. Uses an isolated temporary SQLite database.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { copyFileSync, mkdtempSync, readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = resolve('..');
const working = realpathSync(join(root, 'database/backend/database/talent_bridge_ai.db'));
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const workingShaBefore = sha(working);

const tempDir = mkdtempSync(join(tmpdir(), 'talentbridge-eligibility-test-'));
const testDbFile = join(tempDir, 'eligibility-test.db');

// Copy working database into an isolated temp database and clear rows so all exact constraints/autoindexes remain intact
copyFileSync(working, testDbFile);
{
  const dest = new DatabaseSync(testDbFile);
  dest.exec('PRAGMA foreign_keys=OFF');
  const tableRows = dest
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT IN ('sqlite_sequence', '_prisma_migrations')"
    )
    .all();
  for (const { name } of tableRows) {
    dest.exec(`DELETE FROM "${name.replaceAll('"', '""')}"`);
  }
  dest.exec("DELETE FROM sqlite_sequence");
  dest.exec('PRAGMA foreign_keys=ON');
  dest.close();
}

const password = randomBytes(24).toString('base64url');
const adminEmail = 'eligibility-test-admin@example.invalid';
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.AUTH_COOKIE_NAME = 'tb_auth_token';
process.env.CSRF_COOKIE_NAME = 'tb_csrf_token';
process.env.ADMIN_EMAIL = adminEmail;
process.env.ADMIN_NAME = 'Eligibility Test Admin';
process.env.ADMIN_PASSWORD = password;
process.env.RATE_LIMIT_MAX = '500';
process.env.AUTH_LOGIN_RATE_LIMIT_MAX = '100';
process.env.GEMINI_ALLOW_MATCH_EXPLANATIONS = 'false';
process.env.DATABASE_URL = 'file:' + realpathSync(testDbFile).replaceAll('\\', '/');

const seedResult = spawnSync(process.execPath, ['dist/scripts/seedAdmin.js'], {
  env: process.env,
  encoding: 'utf8',
  windowsHide: true,
});
assert.equal(seedResult.status, 0, `seedAdmin failed: ${seedResult.stderr}`);

const { prisma } = await import('../dist/config/prisma.js');
const { createApp } = await import('../dist/app.js');

const app = createApp();
const server = createServer(app).listen(0, '127.0.0.1');
await once(server, 'listening');

async function request(method, route, body, session, expectedStatus) {
  const port = server.address().port;
  const response = await fetch(`http://127.0.0.1:${port}/api${route}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Cookie: session.cookie, 'X-CSRF-Token': session.csrf } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (expectedStatus !== undefined) {
    assert.equal(
      response.status,
      expectedStatus,
      `${method} ${route} expected ${expectedStatus} got ${response.status}: ${data.message ?? JSON.stringify(data)}`
    );
  }
  return { status: response.status, data, cookies: response.headers.getSetCookie() };
}

async function signIn(email) {
  const { cookies } = await request('POST', '/auth/login', { email, password }, undefined, 200);
  const pairs = cookies.map((c) => c.split(';')[0]);
  const csrf = pairs.find((p) => p.startsWith('tb_csrf_token='));
  assert.ok(csrf && pairs.some((p) => p.startsWith('tb_auth_token=')));
  return { cookie: pairs.join('; '), csrf: csrf.split('=')[1] };
}

async function registerAndSignIn(role, email, fullName, extra = {}) {
  await request(
    'POST',
    '/auth/register',
    {
      fullName,
      email,
      role,
      password,
      confirmPassword: password,
      ...extra,
    },
    undefined,
    201
  );
  return signIn(email);
}

try {
  // Confirm Prisma is connected to our isolated temp database, never the working DB
  const mainDb = (await prisma.$queryRawUnsafe('PRAGMA database_list')).find(
    (r) => r.name === 'main'
  );
  assert.equal(realpathSync(mainDb.file), realpathSync(testDbFile));
  assert.notEqual(realpathSync(mainDb.file), working);

  const admin = await signIn(adminEmail);
  await request('POST', '/admin/fields', { name: 'Technology' }, admin, 201);

  const employer = await registerAndSignIn(
    'EMPLOYER',
    'employer@example.invalid',
    'Hiring Manager',
    { employer: { organizationName: 'TalentBridge Tech', organizationLocation: 'Lahore' } }
  );

  // Create main published vacancy with mandatory skills, education, experience, and preferred skill
  const createVacRes = await request(
    'POST',
    '/employer/vacancies',
    {
      title: 'Senior Backend Engineer',
      department: 'Engineering',
      location: 'Lahore',
      employmentType: 'Full-time',
      professionalField: 'Technology',
      openings: 2,
      experienceLevel: 'Mid Level (2–4 yrs)',
      mode: 'publish',
      description: 'Build reliable backend APIs for TalentBridge AI.',
      requirements: {
        skills: [
          { text: 'Node.js', priority: 'mandatory' },
          { text: 'TypeScript', priority: 'mandatory' },
          { text: 'Docker', priority: 'preferred' },
        ],
        education: [{ text: 'Bachelor of Science in Computer Science', priority: 'mandatory' }],
        experience: [{ text: '3+ years backend experience', priority: 'mandatory' }],
        certifications: [],
        otherQualifications: [],
      },
    },
    employer,
    201
  );
  const openVacancyId = createVacRes.data.vacancy.id;

  // Create and close a second vacancy for Test 6
  const closedVacRes = await request(
    'POST',
    '/employer/vacancies',
    {
      title: 'Closed QA Role',
      department: 'Quality',
      location: 'Lahore',
      employmentType: 'Full-time',
      professionalField: 'Technology',
      openings: 1,
      experienceLevel: 'Entry Level (0–1 yrs)',
      mode: 'publish',
      description: 'QA vacancy that will be closed.',
      requirements: {
        skills: [{ text: 'Testing', priority: 'mandatory' }],
        education: [],
        experience: [],
        certifications: [],
        otherQualifications: [],
      },
    },
    employer,
    201
  );
  const closedVacancyId = closedVacRes.data.vacancy.id;
  await request(
    'PATCH',
    `/employer/vacancies/${closedVacancyId}/status`,
    { status: 'Closed' },
    employer,
    200
  );

  // Create an inactive organization vacancy for preservation check
  const inactiveEmployer = await registerAndSignIn(
    'EMPLOYER',
    'inactive-emp@example.invalid',
    'Inactive Org Owner',
    { employer: { organizationName: 'Inactive Corp', organizationLocation: 'Islamabad' } }
  );
  const inactiveVacRes = await request(
    'POST',
    '/employer/vacancies',
    {
      title: 'Inactive Org Role',
      department: 'Engineering',
      location: 'Islamabad',
      employmentType: 'Full-time',
      professionalField: 'Technology',
      openings: 1,
      experienceLevel: 'Entry Level (0–1 yrs)',
      mode: 'publish',
      description: 'Vacancy whose organization will be deactivated.',
      requirements: {
        skills: [{ text: 'Node.js', priority: 'mandatory' }],
        education: [],
        experience: [],
        certifications: [],
        otherQualifications: [],
      },
    },
    inactiveEmployer,
    201
  );
  const inactiveVacancyId = inactiveVacRes.data.vacancy.id;
  const adminOverview = await request('GET', '/admin/overview', undefined, admin, 200);
  const inactiveOrg = adminOverview.data.organizations.find(
    (o) => o.ownerEmail === 'inactive-emp@example.invalid'
  );
  await request(
    'PATCH',
    `/admin/organizations/${inactiveOrg.id}/status`,
    { status: 'INACTIVE' },
    admin,
    200
  );

  const buildProfilePayload = (base, overrides) => ({
    ...base,
    personal: { ...base.personal, ...(overrides.personal ?? {}) },
    professional: { ...base.professional, ...(overrides.professional ?? {}) },
    preferences: { ...base.preferences, ...(overrides.preferences ?? {}) },
    skills: overrides.skills ?? base.skills,
    education: overrides.education ?? base.education,
    experience: overrides.experience ?? base.experience,
    certifications: overrides.certifications ?? base.certifications,
  });

  // ============================================================
  // Test 1: Fully Eligible Candidate
  // ============================================================
  const seeker1 = await registerAndSignIn(
    'JOB_SEEKER',
    'seeker1@example.invalid',
    'Ayesha Eligible',
    { jobSeeker: { professionalField: 'Technology', location: 'Lahore' } }
  );
  const base1 = (await request('GET', '/profile', undefined, seeker1, 200)).data.profile;
  await request(
    'PUT',
    '/profile',
    buildProfilePayload(base1, {
      professional: {
        currentJobTitle: 'Backend Engineer',
        professionalField: 'Technology',
        yearsOfExperience: '4',
        preferredJobType: 'Full-time',
      },
      preferences: {
        preferredField: 'Technology',
        preferredLocation: 'Lahore',
        preferredEmploymentType: 'Full-time',
      },
      skills: ['Node.js', 'TypeScript'],
      education: [
        {
          id: 'edu-1',
          degree: 'Bachelor of Science',
          institution: 'NUST',
          fieldOfStudy: 'Computer Science',
          graduationYear: '2020',
        },
      ],
      experience: [
        {
          id: 'exp-1',
          jobTitle: 'Backend Engineer',
          organization: 'Acme',
          startDate: '2021-01',
          endDate: '2025-01',
          isCurrent: false,
          responsibilities: 'Built Node.js microservices.',
        },
      ],
    }),
    seeker1,
    200
  );

  // Verify GET /api/jobs and GET /api/jobs/:id for seeker1 (eligible)
  const jobs1 = await request('GET', '/jobs', undefined, seeker1, 200);
  assert.ok(jobs1.data.jobs.some((j) => j.id === openVacancyId && j.matchExplanation.isEligible === true));
  const job1Detail = await request('GET', `/jobs/${openVacancyId}`, undefined, seeker1, 200);
  assert.equal(job1Detail.data.job.matchExplanation.isEligible, true);

  const apply1 = await request(
    'POST',
    '/applications',
    { vacancyId: openVacancyId },
    seeker1,
    201
  );
  assert.equal(apply1.data.alreadyApplied, false);
  assert.equal(apply1.data.application.isEligible, true);
  assert.notEqual(apply1.data.application.eligibilityStatus, 'Not Eligible');
  assert.deepEqual(apply1.data.application.failedMandatoryRequirements, []);
  assert.ok(apply1.data.application.matchScore >= 35);
  assert.ok(apply1.data.application.matchExplanation.criteriaBreakdown.length >= 4);
  console.log('PASS Test 1: Fully Eligible Candidate submitted & marked Eligible');

  // ============================================================
  // Test 2: Partially Eligible Candidate (misses 1 mandatory requirement)
  // ============================================================
  const seeker2 = await registerAndSignIn(
    'JOB_SEEKER',
    'seeker2@example.invalid',
    'Bilal Partial',
    { jobSeeker: { professionalField: 'Technology', location: 'Lahore' } }
  );
  const base2 = (await request('GET', '/profile', undefined, seeker2, 200)).data.profile;
  await request(
    'PUT',
    '/profile',
    buildProfilePayload(base2, {
      professional: {
        currentJobTitle: 'Backend Developer',
        professionalField: 'Technology',
        yearsOfExperience: '4',
      },
      preferences: { preferredField: 'Technology' },
      skills: ['Node.js'], // missing TypeScript
      education: [
        {
          id: 'edu-2',
          degree: 'Bachelor of Science',
          institution: 'FAST',
          fieldOfStudy: 'Computer Science',
          graduationYear: '2020',
        },
      ],
      experience: [
        {
          id: 'exp-2',
          jobTitle: 'Backend Developer',
          organization: 'Beta',
          startDate: '2021-01',
          endDate: '2025-01',
          isCurrent: false,
          responsibilities: 'APIs',
        },
      ],
    }),
    seeker2,
    200
  );

  // Verify GET /api/jobs & GET /api/jobs/:id for seeker2 (ineligible)
  const jobs2 = await request('GET', '/jobs', undefined, seeker2, 200);
  assert.ok(jobs2.data.ineligibleJobs.some((j) => j.id === openVacancyId && j.matchExplanation.isEligible === false));
  const job2Detail = await request('GET', `/jobs/${openVacancyId}`, undefined, seeker2, 200);
  assert.equal(job2Detail.data.job.matchExplanation.isEligible, false);
  assert.deepEqual(job2Detail.data.job.matchExplanation.failedMandatoryRequirements, ['TypeScript']);

  const apply2 = await request(
    'POST',
    '/applications',
    { vacancyId: openVacancyId },
    seeker2,
    201
  );
  assert.equal(apply2.data.alreadyApplied, false);
  assert.equal(apply2.data.application.isEligible, false);
  assert.equal(apply2.data.application.eligibilityStatus, 'Not Eligible');
  assert.equal(apply2.data.application.matchScore, 0);
  assert.deepEqual(apply2.data.application.failedMandatoryRequirements, ['TypeScript']);
  assert.ok(
    apply2.data.application.matchExplanation.criteriaBreakdown.some(
      (c) => c.label === 'TypeScript' && c.status === 'missing' && c.mandatory === true
    )
  );
  const seeker2Apps = await request('GET', '/applications', undefined, seeker2, 200);
  assert.equal(seeker2Apps.data.applications[0].isEligible, false);
  assert.deepEqual(seeker2Apps.data.applications[0].failedMandatoryRequirements, ['TypeScript']);
  console.log('PASS Test 2: Partially Eligible Candidate submitted & identified missing TypeScript');

  // ============================================================
  // Test 3: Ineligible Candidate (misses multiple mandatory requirements)
  // ============================================================
  const seeker3 = await registerAndSignIn(
    'JOB_SEEKER',
    'seeker3@example.invalid',
    'Zara Ineligible',
    { jobSeeker: { professionalField: 'Technology', location: 'Lahore' } }
  );
  const base3 = (await request('GET', '/profile', undefined, seeker3, 200)).data.profile;
  await request(
    'PUT',
    '/profile',
    buildProfilePayload(base3, {
      professional: {
        currentJobTitle: 'Support Intern',
        professionalField: 'Technology',
        yearsOfExperience: '1',
      },
      preferences: { preferredField: 'Technology' },
      skills: ['Python'],
      education: [
        {
          id: 'edu-3',
          degree: 'Diploma',
          institution: 'Polytechnic',
          fieldOfStudy: 'General Arts',
          graduationYear: '2023',
        },
      ],
      experience: [
        {
          id: 'exp-3',
          jobTitle: 'Support Intern',
          organization: 'Gamma',
          startDate: '2024-01',
          endDate: '2024-06',
          isCurrent: false,
          responsibilities: 'Helpdesk',
        },
      ],
    }),
    seeker3,
    200
  );

  const apply3 = await request(
    'POST',
    '/applications',
    { vacancyId: openVacancyId },
    seeker3,
    201
  );
  assert.equal(apply3.data.application.isEligible, false);
  assert.equal(apply3.data.application.eligibilityStatus, 'Not Eligible');
  for (const reqLabel of [
    'Node.js',
    'TypeScript',
    'Bachelor of Science in Computer Science',
    '3+ years backend experience',
  ]) {
    assert.ok(
      apply3.data.application.failedMandatoryRequirements.includes(reqLabel),
      `Expected failed mandatory requirement "${reqLabel}" in ${JSON.stringify(apply3.data.application.failedMandatoryRequirements)}`
    );
  }
  console.log('PASS Test 3: Ineligible Candidate submitted & all failed mandatory requirements exposed');

  // ============================================================
  // Test 4: Uncertain Requirements
  // ============================================================
  const seeker4 = await registerAndSignIn(
    'JOB_SEEKER',
    'seeker4@example.invalid',
    'Omar Uncertain',
    { jobSeeker: { professionalField: 'Technology', location: 'Lahore' } }
  );
  const base4 = (await request('GET', '/profile', undefined, seeker4, 200)).data.profile;
  await request(
    'PUT',
    '/profile',
    buildProfilePayload(base4, {
      professional: {
        currentJobTitle: '',
        professionalField: 'Technology',
        yearsOfExperience: '',
      },
      preferences: { preferredField: 'Technology' },
      skills: ['Node.js', 'TypeScript'],
      education: [],
      experience: [],
    }),
    seeker4,
    200
  );

  const apply4 = await request(
    'POST',
    '/applications',
    { vacancyId: openVacancyId },
    seeker4,
    201
  );
  assert.equal(apply4.data.application.isEligible, false);
  assert.equal(apply4.data.application.eligibilityStatus, 'Not Eligible');
  const breakdown4 = apply4.data.application.matchExplanation.criteriaBreakdown;
  assert.ok(
    breakdown4.some(
      (c) =>
        c.label === 'Bachelor of Science in Computer Science' &&
        c.status === 'uncertain' &&
        c.mandatory === true
    )
  );
  assert.ok(
    breakdown4.some(
      (c) =>
        c.label === '3+ years backend experience' &&
        c.status === 'uncertain' &&
        c.mandatory === true
    )
  );
  assert.ok(
    apply4.data.application.failedMandatoryRequirements.includes(
      'Bachelor of Science in Computer Science'
    )
  );
  assert.ok(
    apply4.data.application.failedMandatoryRequirements.includes(
      '3+ years backend experience'
    )
  );
  console.log('PASS Test 4: Uncertain Requirements allowed & identified as uncertain/unverified');

  // ============================================================
  // Employer Overview & Complete Application Review Verification
  // ============================================================
  const empOverview = await request('GET', '/employer/overview', undefined, employer, 200);
  assert.equal(empOverview.data.applications.length, 4);
  const empApp2 = empOverview.data.applications.find((a) => a.candidateName === 'Bilal Partial');
  assert.equal(empApp2.isEligible, false);
  assert.equal(empApp2.eligibilityStatus, 'Not Eligible');
  assert.deepEqual(empApp2.failedMandatoryRequirements, ['TypeScript']);
  assert.ok(empApp2.matchExplanation.summary.length > 0);

  const empDetails2 = await request(
    'GET',
    `/employer/applications/${empApp2.id}`,
    undefined,
    employer,
    200
  );
  assert.equal(empDetails2.data.application.isEligible, false);
  assert.deepEqual(empDetails2.data.application.failedMandatoryRequirements, ['TypeScript']);

  const empApp4 = empOverview.data.applications.find((a) => a.candidateName === 'Omar Uncertain');
  const empDetails4 = await request(
    'GET',
    `/employer/applications/${empApp4.id}`,
    undefined,
    employer,
    200
  );
  assert.ok(
    empDetails4.data.application.matchExplanation.criteriaBreakdown.some(
      (c) => c.label === 'Bachelor of Science in Computer Science' && c.status === 'uncertain'
    )
  );

  // Employer can still review & advance an ineligible candidate
  const statusUpdate = await request(
    'PATCH',
    `/employer/applications/${empApp2.id}/status`,
    { status: 'Under Review' },
    employer,
    200
  );
  assert.equal(statusUpdate.data.application.status, 'Under Review');
  assert.equal(statusUpdate.data.application.isEligible, false);
  console.log('PASS Employer overview, full review details, and manual decision control verified');

  // ============================================================
  // Test 5: Duplicate Application
  // ============================================================
  const dupRes = await request(
    'POST',
    '/applications',
    { vacancyId: openVacancyId },
    seeker1,
    200
  );
  assert.equal(dupRes.data.alreadyApplied, true);
  assert.equal(dupRes.data.message, 'You have already applied for this vacancy.');
  const seeker1Apps = await request('GET', '/applications', undefined, seeker1, 200);
  assert.equal(seeker1Apps.data.applications.length, 1);
  console.log('PASS Test 5: Duplicate Application prevented');

  // ============================================================
  // Test 6: Closed Vacancy & Existing Guardrails
  // ============================================================
  await request('POST', '/applications', { vacancyId: closedVacancyId }, seeker1, 400);
  await request('POST', '/applications', { vacancyId: inactiveVacancyId }, seeker1, 409);
  const unauthRes = await request('POST', '/applications', { vacancyId: openVacancyId }, undefined);
  assert.ok(unauthRes.status === 401 || unauthRes.status === 403, `Expected 401/403 got ${unauthRes.status}`);
  console.log('PASS Test 6: Closed Vacancy (400), Inactive Org (409), and Unauthenticated (401/403) rejected');
} finally {
  server.close();
  await prisma.$disconnect();
  assert.equal(sha(working), workingShaBefore, 'Working database was unexpectedly modified');
}
