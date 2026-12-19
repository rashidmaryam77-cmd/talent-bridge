import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../dist/app.js';
import { prisma } from '../dist/config/prisma.js';

/**
 * Generates a minimal, valid single-page PDF 1.4 buffer containing selectable text lines.
 */
function buildSamplePdfBuffer(lines) {
  const escapePdfText = (str) =>
    str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const textOps = [
    'BT',
    '/F1 11 Tf',
    '48 760 Td',
    '15 TL',
    ...lines.map((line, i) =>
      i === 0 ? `(${escapePdfText(line)}) Tj` : `T* (${escapePdfText(line)}) Tj`
    ),
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(textOps, 'latin1')} >>\nstream\n${textOps}\nendstream\nendobj\n`,
  ];

  let body = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += obj;
  }
  const xrefStart = Buffer.byteLength(body, 'latin1');
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

function requestJson(baseUrl, path, { method = 'GET', body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const payload = body !== undefined ? JSON.stringify(body) : undefined;
    const req = http.request(
      url,
      {
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {
            parsed = raw;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: parsed,
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function extractCookies(setCookieHeaders = []) {
  const jar = {};
  for (const header of setCookieHeaders) {
    const pair = header.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) {
      jar[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
    }
  }
  return jar;
}

function cookieHeader(jar) {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

let server;
let baseUrl;
let employerJar = {};
let seekerJar = {};
const createdUserIds = [];

test.before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // Register test employer
  const csrfRes1 = await requestJson(baseUrl, '/api/auth/csrf-token');
  const csrf1 = csrfRes1.body.csrfToken;
  let jar1 = extractCookies(csrfRes1.headers['set-cookie']);

  const empEmail = `vac-pdf-emp-${suffix}@example.com`;
  const empReg = await requestJson(baseUrl, '/api/auth/register', {
    method: 'POST',
    headers: { Cookie: cookieHeader(jar1), 'X-CSRF-Token': csrf1 },
    body: {
      fullName: 'PDF Extraction Employer',
      email: empEmail,
      password: 'Password123!',
      confirmPassword: 'Password123!',
      role: 'EMPLOYER',
      employer: {
        organizationName: 'TalentBridge Tech Labs',
        organizationType: 'Technology',
        location: 'Islamabad, Pakistan',
      },
    },
  });
  assert.equal(empReg.status, 201, `Employer register failed: ${JSON.stringify(empReg.body)}`);
  jar1 = { ...jar1, ...extractCookies(empReg.headers['set-cookie']) };
  employerJar = { jar: jar1, csrf: jar1.tb_csrf_token || csrf1 };
  createdUserIds.push(empReg.body.user.userId);

  // Register test job seeker (to verify role enforcement)
  const csrfRes2 = await requestJson(baseUrl, '/api/auth/csrf-token');
  const csrf2 = csrfRes2.body.csrfToken;
  let jar2 = extractCookies(csrfRes2.headers['set-cookie']);

  const seekerEmail = `vac-pdf-seeker-${suffix}@example.com`;
  const seekerReg = await requestJson(baseUrl, '/api/auth/register', {
    method: 'POST',
    headers: { Cookie: cookieHeader(jar2), 'X-CSRF-Token': csrf2 },
    body: {
      fullName: 'PDF Extraction Seeker',
      email: seekerEmail,
      password: 'Password123!',
      confirmPassword: 'Password123!',
      role: 'JOB_SEEKER',
      jobSeeker: {
        location: 'Islamabad, Pakistan',
      },
    },
  });
  assert.equal(seekerReg.status, 201, `Seeker register failed: ${JSON.stringify(seekerReg.body)}`);
  jar2 = { ...jar2, ...extractCookies(seekerReg.headers['set-cookie']) };
  seekerJar = { jar: jar2, csrf: jar2.tb_csrf_token || csrf2 };
  createdUserIds.push(seekerReg.body.user.userId);
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  for (const userId of createdUserIds) {
    await prisma.notifications.deleteMany({ where: { user_id: userId } });
    await prisma.audit_events.deleteMany({ where: { actor_user_id: userId } });
    await prisma.organizations.deleteMany({ where: { owner_user_id: userId } });
    await prisma.job_seeker_profiles.deleteMany({ where: { user_id: userId } });
    await prisma.users.deleteMany({ where: { user_id: userId } });
  }
  await prisma.$disconnect();
});

test('POST /api/employer/vacancies/extract extracts vacancy fields and requirements from a PDF without auto-publishing', async () => {
  const pdfBuffer = buildSamplePdfBuffer([
    'Job Title: Senior Full-Stack Software Engineer',
    'Location: Lahore, Pakistan',
    'Work Arrangement: Hybrid',
    'Employment Type: Full-time',
    'Experience Level: Senior Level (5+ years)',
    'Salary Range: PKR 320,000 - 420,000 / month',
    'Department: Software Engineering',
    'About the Role:',
    'We are hiring a Senior Full-Stack Software Engineer to architect scalable TypeScript and React applications.',
    'Key Responsibilities:',
    '- Design and maintain backend REST APIs using Node.js and PostgreSQL.',
    '- Collaborate with product and QA engineers to deliver reliable software releases.',
    '- Mentor junior engineers and lead code reviews across web services.',
    'Required Skills:',
    'TypeScript, React, Node.js, PostgreSQL, Docker',
    'Preferred Skills:',
    'AWS, Kubernetes, GraphQL',
    'Education:',
    'Bachelor degree in Computer Science or Software Engineering',
    'Required Experience:',
    '5+ years of hands-on full-stack software engineering experience',
  ]);

  const countBefore = await prisma.vacancies.count();

  const res = await requestJson(baseUrl, '/api/employer/vacancies/extract', {
    method: 'POST',
    headers: {
      Cookie: cookieHeader(employerJar.jar),
      'X-CSRF-Token': employerJar.csrf,
    },
    body: {
      fileName: 'senior-fullstack-jd.pdf',
      fileSizeBytes: pdfBuffer.length,
      fileContentBase64: `data:application/pdf;base64,${pdfBuffer.toString('base64')}`,
    },
  });

  assert.equal(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.body)}`);
  assert.equal(res.body.status, 'ok');
  assert.ok(res.body.requirements, 'requirements should be returned');
  assert.ok(res.body.extractedFields, 'extractedFields should be returned');

  // Verify extracted vacancy metadata fields
  assert.match(res.body.extractedFields.title || '', /Full-Stack|Software Engineer/i);
  assert.match(res.body.extractedFields.description || '', /TypeScript|Node\.js|Full-Stack/i);
  assert.equal(res.body.extractedFields.employmentType, 'Full-time');
  assert.match(res.body.extractedFields.location || '', /Lahore/i);
  assert.match(res.body.extractedFields.experienceLevel || '', /Senior Level/i);

  // Verify extracted requirements (skills, education, experience, responsibilities)
  const skillNames = res.body.requirements.skills.map((s) => s.text.toLowerCase());
  assert.ok(
    skillNames.some((s) => s.includes('typescript')) &&
      skillNames.some((s) => s.includes('react')),
    `Expected TypeScript & React in skills, got: ${JSON.stringify(res.body.requirements.skills)}`
  );
  assert.ok(res.body.requirements.education.length >= 1, 'Expected education extracted');
  assert.ok(res.body.requirements.experience.length >= 1, 'Expected experience extracted');
  assert.ok(res.body.requirements.responsibilities.length >= 1, 'Expected responsibilities extracted');

  // Ensure extraction did NOT auto-publish any vacancy
  const countAfter = await prisma.vacancies.count();
  assert.equal(countAfter, countBefore, 'Extraction must never auto-publish a vacancy');
});

test('POST /api/employer/vacancies/extract rejects non-PDF filename', async () => {
  const res = await requestJson(baseUrl, '/api/employer/vacancies/extract', {
    method: 'POST',
    headers: {
      Cookie: cookieHeader(employerJar.jar),
      'X-CSRF-Token': employerJar.csrf,
    },
    body: {
      fileName: 'vacancy-notes.txt',
      fileSizeBytes: 120,
      fileContentBase64: Buffer.from('Plain text vacancy description').toString('base64'),
    },
  });
  assert.equal(res.status, 400);
});

test('POST /api/employer/vacancies/extract rejects fake PDF missing %PDF- header', async () => {
  const res = await requestJson(baseUrl, '/api/employer/vacancies/extract', {
    method: 'POST',
    headers: {
      Cookie: cookieHeader(employerJar.jar),
      'X-CSRF-Token': employerJar.csrf,
    },
    body: {
      fileName: 'fake-document.pdf',
      fileSizeBytes: 64,
      fileContentBase64: Buffer.from('This is not actually a PDF file!').toString('base64'),
    },
  });
  assert.equal(res.status, 400);
  assert.match(res.body.message || '', /not a valid PDF/i);
});

test('POST /api/employer/vacancies/extract rejects empty/unreadable PDF with 422', async () => {
  const emptyPdf = buildSamplePdfBuffer(['']);
  const res = await requestJson(baseUrl, '/api/employer/vacancies/extract', {
    method: 'POST',
    headers: {
      Cookie: cookieHeader(employerJar.jar),
      'X-CSRF-Token': employerJar.csrf,
    },
    body: {
      fileName: 'empty-jd.pdf',
      fileSizeBytes: emptyPdf.length,
      fileContentBase64: `data:application/pdf;base64,${emptyPdf.toString('base64')}`,
    },
  });
  assert.equal(res.status, 422, `Expected 422, got ${res.status}: ${JSON.stringify(res.body)}`);
});

test('POST /api/employer/vacancies/extract blocks Job Seekers (403) and unauthenticated callers (401)', async () => {
  const pdfBuffer = buildSamplePdfBuffer(['Job Title: QA Engineer', 'Required Skills: Playwright, TypeScript']);
  const seekerRes = await requestJson(baseUrl, '/api/employer/vacancies/extract', {
    method: 'POST',
    headers: {
      Cookie: cookieHeader(seekerJar.jar),
      'X-CSRF-Token': seekerJar.csrf,
    },
    body: {
      fileName: 'qa.pdf',
      fileSizeBytes: pdfBuffer.length,
      fileContentBase64: pdfBuffer.toString('base64'),
    },
  });
  assert.equal(seekerRes.status, 403);

  const csrfUnauth = await requestJson(baseUrl, '/api/auth/csrf-token');
  const unauthJar = extractCookies(csrfUnauth.headers['set-cookie']);
  const unauthRes = await requestJson(baseUrl, '/api/employer/vacancies/extract', {
    method: 'POST',
    headers: {
      Cookie: cookieHeader(unauthJar),
      'X-CSRF-Token': csrfUnauth.body.csrfToken,
    },
    body: {
      fileName: 'qa.pdf',
      fileSizeBytes: pdfBuffer.length,
      fileContentBase64: pdfBuffer.toString('base64'),
    },
  });
  assert.equal(unauthRes.status, 401);
});
