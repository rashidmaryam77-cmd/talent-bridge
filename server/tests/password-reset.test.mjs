import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const serverDir = path.resolve(import.meta.dirname, '..');
const sourceDb = path.resolve(
  serverDir,
  '..',
  'database',
  'backend',
  'database',
  'talent_bridge_ai.db'
);

/** Minimal RFC-5321 loopback SMTP server to verify real nodemailer SMTP delivery without external accounts. */
function startLocalSmtpCaptureServer() {
  const receivedEmails = [];
  const server = net.createServer((socket) => {
    let buffer = '';
    let inData = false;
    let mailFrom = '';
    const rcptTo = [];
    let dataLines = [];

    socket.write('220 talentbridge-test-smtp ESMTP\r\n');

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (buffer.includes('\r\n')) {
        const idx = buffer.indexOf('\r\n');
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);

        if (inData) {
          if (line === '.') {
            inData = false;
            const raw = dataLines.join('\r\n');
            receivedEmails.push({
              from: mailFrom,
              to: [...rcptTo],
              raw,
            });
            dataLines = [];
            socket.write('250 2.0.0 Ok: queued\r\n');
          } else {
            dataLines.push(line.startsWith('..') ? line.slice(1) : line);
          }
          continue;
        }

        const upper = line.toUpperCase();
        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          socket.write('250-talentbridge-test-smtp\r\n250 SIZE 10485760\r\n');
        } else if (upper.startsWith('MAIL FROM:')) {
          mailFrom = line.slice(10).trim();
          socket.write('250 2.1.0 Ok\r\n');
        } else if (upper.startsWith('RCPT TO:')) {
          rcptTo.push(line.slice(8).trim());
          socket.write('250 2.1.5 Ok\r\n');
        } else if (upper === 'DATA') {
          inData = true;
          socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        } else if (upper === 'RSET') {
          mailFrom = '';
          rcptTo.length = 0;
          socket.write('250 2.0.0 Ok\r\n');
        } else if (upper === 'QUIT') {
          socket.write('221 2.0.0 Bye\r\n');
          socket.end();
        } else {
          socket.write('250 Ok\r\n');
        }
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        port: addr.port,
        receivedEmails,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

function decodeQuotedPrintable(input) {
  return input
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-Fa-f]{2})/g, (_m, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}

function extractResetLinkFromRawEmail(raw) {
  const decoded = decodeQuotedPrintable(raw);
  const match = decoded.match(/https?:\/\/[^\s"'<>]+\/reset-password\?token=([a-f0-9]+)/i);
  return match ? { url: match[0], token: match[1] } : null;
}

async function spawnTestApi(port, testDb, extraEnv) {
  const proc = spawn('node', ['dist/server.js'], {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(port),
      DATABASE_URL: `file:${testDb.replace(/\\/g, '/')}`,
      JWT_SECRET: 'password-reset-test-secret-2026-secure',
      CORS_ORIGIN: 'https://talentbridge.example.org',
      RATE_LIMIT_MAX: '1000',
      AUTH_LOGIN_RATE_LIMIT_MAX: '100',
      AUTH_FORGOT_PASSWORD_RATE_LIMIT_MAX: '20',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let logs = '';
  proc.stdout.on('data', (d) => { logs += d.toString(); });
  proc.stderr.on('data', (d) => { logs += d.toString(); });

  const baseUrl = `http://127.0.0.1:${port}/api`;
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) {
        return {
          baseUrl,
          getLogs: () => logs,
          stop: async () => {
            proc.kill();
            await new Promise((r) => setTimeout(r, 250));
          },
        };
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  proc.kill();
  throw new Error(`Test API failed to start:\n${logs}`);
}

test('Password Recovery & Reset Verification end-to-end suite', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tb-pw-reset-'));
  const testDb = path.join(tmpDir, 'test.db');
  fs.copyFileSync(sourceDb, testDb);

  // 0. Verify unconfigured SMTP returns clear 503 error instead of pretending an email was sent
  const noSmtpApi = await spawnTestApi(5221, testDb, {
    SMTP_HOST: '',
    SMTP_USER: '',
    SMTP_PASS: '',
    SMTP_FROM: '',
    FRONTEND_BASE_URL: '',
  });
  try {
    const res = await fetch(`${noSmtpApi.baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'anyone@example.com' }),
    });
    assert.equal(res.status, 503, 'Must return 503 when SMTP is not configured');
    const body = await res.json();
    assert.match(body.message, /not configured/i);
  } finally {
    await noSmtpApi.stop();
  }

  // Start local SMTP capture server and configured API
  const smtp = await startLocalSmtpCaptureServer();
  const api = await spawnTestApi(5222, testDb, {
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(smtp.port),
    SMTP_SECURE: 'false',
    SMTP_USER: '',
    SMTP_PASS: '',
    SMTP_FROM: 'Talent Bridge <no-reply@talentbridge.example.org>',
    FRONTEND_BASE_URL: 'https://talentbridge.example.org',
    AUTH_FORGOT_PASSWORD_RATE_LIMIT_MAX: '8',
  });

  try {
    // 1. Register Job Seeker & Employer accounts
    const seekerEmail = `seeker.reset.${Date.now()}@synthetic.invalid`;
    const employerEmail = `employer.reset.${Date.now()}@synthetic.invalid`;

    const regSeeker = await fetch(`${api.baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'JOB_SEEKER',
        fullName: 'Ayesha Reset',
        email: seekerEmail,
        password: 'OldPassword123!',
        confirmPassword: 'OldPassword123!',
      }),
    });
    assert.equal(regSeeker.status, 201);

    const regEmployer = await fetch(`${api.baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'EMPLOYER',
        fullName: 'Bilal Employer',
        email: employerEmail,
        password: 'EmpPassword123!',
        confirmPassword: 'EmpPassword123!',
        employer: { organizationName: 'Reset Test Corp' },
      }),
    });
    assert.equal(regEmployer.status, 201);

    // Seed a Google-only account directly in SQLite (simulating Google Sign-In user with !google-oauth: hash)
    const googleEmail = `google.only.${Date.now()}@synthetic.invalid`;
    {
      const db = new DatabaseSync(testDb);
      db.prepare(
        `INSERT INTO users (name, email, password_hash, role, status) VALUES (?, ?, ?, 'JOB_SEEKER', 'ACTIVE')`
      ).run('Google Only User', googleEmail, `!google-oauth:${crypto.randomBytes(16).toString('hex')}`);
      db.close();
    }

    // 2. Unknown email -> generic 200 response & zero emails sent
    const unknownRes = await fetch(`${api.baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'does.not.exist@synthetic.invalid' }),
    });
    assert.equal(unknownRes.status, 200);
    const unknownJson = await unknownRes.json();
    assert.match(unknownJson.message, /if an account exists/i);
    assert.equal(smtp.receivedEmails.length, 0, 'No email should be sent for unknown addresses');

    // 3. Job Seeker forgot-password -> sends real email, stores ONLY hash in DB, never logs raw token
    const seekerReq1 = await fetch(`${api.baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: seekerEmail }),
    });
    assert.equal(seekerReq1.status, 200);
    const seekerReq1Json = await seekerReq1.json();
    assert.equal(seekerReq1Json.message, unknownJson.message, 'Must return identical generic message to prevent email enumeration');
    assert.equal(smtp.receivedEmails.length, 1);

    const firstEmail = smtp.receivedEmails[0];
    const firstDecoded = decodeQuotedPrintable(firstEmail.raw);
    assert.match(firstDecoded, /Subject: Reset Your Talent Bridge Password/);
    assert.match(firstDecoded, /Ayesha Reset/);
    assert.match(firstDecoded, /30 minutes/);
    const firstLink = extractResetLinkFromRawEmail(firstEmail.raw);
    assert.ok(firstLink, 'Reset email must contain a valid reset link');
    assert.ok(
      firstLink.url.startsWith('https://talentbridge.example.org/reset-password?token='),
      `Reset link must use FRONTEND_BASE_URL, got: ${firstLink.url}`
    );
    assert.ok(!api.getLogs().includes(firstLink.token), 'Raw token must NEVER appear in server logs');

    // Verify DB stores SHA-256 hash, NOT raw token
    {
      const db = new DatabaseSync(testDb);
      const expectedHash = crypto.createHash('sha256').update(firstLink.token).digest('hex');
      const row = db
        .prepare('SELECT token_hash, used_at FROM password_reset_tokens WHERE token_hash = ?')
        .get(expectedHash);
      assert.ok(row, 'SHA-256 hash of token must exist in password_reset_tokens');
      assert.equal(row.used_at, null);
      const rawMatch = db
        .prepare('SELECT token_id FROM password_reset_tokens WHERE token_hash = ?')
        .get(firstLink.token);
      assert.equal(rawMatch, undefined, 'Raw token must NEVER be stored in database');
      db.close();
    }

    // 4. Requesting a 2nd reset invalidates the 1st outstanding token
    const seekerReq2 = await fetch(`${api.baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: seekerEmail }),
    });
    assert.equal(seekerReq2.status, 200);
    assert.equal(smtp.receivedEmails.length, 2);
    const secondLink = extractResetLinkFromRawEmail(smtp.receivedEmails[1].raw);
    assert.ok(secondLink && secondLink.token !== firstLink.token);

    // 1st token is now invalidated
    const verifyFirst = await fetch(
      `${api.baseUrl}/auth/reset-password/verify?token=${encodeURIComponent(firstLink.token)}`
    );
    assert.equal(verifyFirst.status, 400, 'Previous token must be invalidated when new reset is requested');

    // 2nd token verifies cleanly
    const verifySecond = await fetch(
      `${api.baseUrl}/auth/reset-password/verify?token=${encodeURIComponent(secondLink.token)}`
    );
    assert.equal(verifySecond.status, 200);

    // 5. Mismatched passwords rejected with 400 (token remains valid)
    const mismatchRes = await fetch(`${api.baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: secondLink.token,
        newPassword: 'NewSeekerPass789!',
        confirmNewPassword: 'DifferentPass789!',
      }),
    });
    assert.equal(mismatchRes.status, 400);

    // 6. Valid password reset for Job Seeker -> succeeds, old password fails, new password logs in
    const resetSeekerRes = await fetch(`${api.baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: secondLink.token,
        newPassword: 'NewSeekerPass789!',
        confirmNewPassword: 'NewSeekerPass789!',
      }),
    });
    assert.equal(resetSeekerRes.status, 200);

    // Token reuse rejected immediately
    const reuseRes = await fetch(`${api.baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: secondLink.token,
        newPassword: 'AnotherPass999!',
        confirmNewPassword: 'AnotherPass999!',
      }),
    });
    assert.equal(reuseRes.status, 400, 'Reusing a single-use token must fail');

    // Old password rejected, new password succeeds
    const oldLogin = await fetch(`${api.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: seekerEmail, password: 'OldPassword123!' }),
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await fetch(`${api.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: seekerEmail, password: 'NewSeekerPass789!' }),
    });
    assert.equal(newLogin.status, 200);

    // 7. Employer password reset flow -> email received, password updated, login succeeds
    const empReq = await fetch(`${api.baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: employerEmail }),
    });
    assert.equal(empReq.status, 200);
    assert.equal(smtp.receivedEmails.length, 3);
    const empLink = extractResetLinkFromRawEmail(smtp.receivedEmails[2].raw);
    assert.ok(empLink);

    const empReset = await fetch(`${api.baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: empLink.token,
        newPassword: 'NewEmpPassword789!',
        confirmNewPassword: 'NewEmpPassword789!',
      }),
    });
    assert.equal(empReset.status, 200);

    const empLogin = await fetch(`${api.baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: employerEmail, password: 'NewEmpPassword789!' }),
    });
    assert.equal(empLogin.status, 200);

    // 8. Invalid token rejected
    const invalidVerify = await fetch(
      `${api.baseUrl}/auth/reset-password/verify?token=${'a'.repeat(64)}`
    );
    assert.equal(invalidVerify.status, 400);

    // 9. Expired token rejected
    const expReq = await fetch(`${api.baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: employerEmail }),
    });
    assert.equal(expReq.status, 200);
    const expLink = extractResetLinkFromRawEmail(smtp.receivedEmails[3].raw);
    assert.ok(expLink);
    {
      const db = new DatabaseSync(testDb);
      const expHash = crypto.createHash('sha256').update(expLink.token).digest('hex');
      db.prepare('UPDATE password_reset_tokens SET expires_at = ? WHERE token_hash = ?').run(
        new Date(Date.now() - 60_000).toISOString(),
        expHash
      );
      db.close();
    }
    const expiredVerify = await fetch(
      `${api.baseUrl}/auth/reset-password/verify?token=${encodeURIComponent(expLink.token)}`
    );
    assert.equal(expiredVerify.status, 400);
    const expiredBody = await expiredVerify.json();
    assert.match(expiredBody.message, /expired/i);

    // 10. Google-only account -> sends Google Sign-In notice, creates 0 reset tokens, never sets password
    const googleReq = await fetch(`${api.baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: googleEmail }),
    });
    assert.equal(googleReq.status, 200);
    assert.equal(smtp.receivedEmails.length, 5);
    assert.match(decodeQuotedPrintable(smtp.receivedEmails[4].raw), /Google Sign-In/i);
    assert.equal(extractResetLinkFromRawEmail(smtp.receivedEmails[4].raw), null, 'Google-only account must NOT receive a password reset link');
    {
      const db = new DatabaseSync(testDb);
      const gUser = db.prepare('SELECT user_id, password_hash FROM users WHERE email = ?').get(googleEmail);
      assert.ok(gUser.password_hash.startsWith('!google-oauth:'), 'Google-only account password hash must remain unchanged');
      const gTokens = db.prepare('SELECT token_id FROM password_reset_tokens WHERE user_id = ?').all(gUser.user_id);
      assert.equal(gTokens.length, 0, 'Google-only account must have 0 reset tokens');
      db.close();
    }

    // 11. Rate limiting triggers 429 after repeated requests
    let hit429 = false;
    for (let i = 0; i < 6; i += 1) {
      const r = await fetch(`${api.baseUrl}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'rate.limit.check@synthetic.invalid' }),
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'Forgot-password endpoint must enforce rate limiting (HTTP 429)');
  } finally {
    await api.stop();
    await smtp.close();
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore temp lock
    }
  }
});
