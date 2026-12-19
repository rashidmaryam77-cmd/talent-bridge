import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isLocalSmtpHost(host: string): boolean {
  const lower = host.trim().toLowerCase();
  return lower === '127.0.0.1' || lower === 'localhost' || lower === '::1';
}

export function getFrontendBaseUrl(): string {
  const configured = env.FRONTEND_BASE_URL || env.CORS_ORIGINS[0] || '';
  const cleaned = configured.trim().replace(/\/+$/, '');
  if (!cleaned) {
    throw new AppError(
      'FRONTEND_BASE_URL is not configured on the server. Set FRONTEND_BASE_URL in server/.env to generate password reset links.',
      503
    );
  }
  return cleaned;
}

export function isSmtpConfigured(): boolean {
  if (!env.SMTP_HOST || !env.SMTP_FROM) {
    return false;
  }
  if (!isLocalSmtpHost(env.SMTP_HOST) && (!env.SMTP_USER || !env.SMTP_PASS)) {
    return false;
  }
  return true;
}

export function assertSmtpConfigured(): void {
  if (!isSmtpConfigured()) {
    throw new AppError(
      'Password reset email delivery is not configured on this server. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM, and FRONTEND_BASE_URL in server/.env.',
      503
    );
  }
  getFrontendBaseUrl();
}

function createSmtpTransporter() {
  assertSmtpConfigured();
  const hasAuth = Boolean(env.SMTP_USER && env.SMTP_PASS);
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE || env.SMTP_PORT === 465,
    ...(hasAuth
      ? {
          auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          },
        }
      : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

export async function sendPasswordResetEmail(params: {
  toEmail: string;
  recipientName: string;
  rawToken: string;
  expiresInMinutes: number;
}): Promise<void> {
  const transporter = createSmtpTransporter();
  const baseUrl = getFrontendBaseUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(params.rawToken)}`;
  const safeName = escapeHtml(params.recipientName.trim() || 'there');
  const safeUrl = escapeHtml(resetUrl);
  const mins = params.expiresInMinutes;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Your Talent Bridge Password</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#0f172a 0%,#312e81 100%);padding:24px 32px;">
              <p style="margin:0;font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">TalentBridge AI</p>
              <p style="margin:4px 0 0;font-size:12px;color:#c7d2fe;">Password Recovery &amp; Account Security</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px;font-size:22px;font-weight:800;color:#0f172a;">Reset Your Password</h1>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#334155;">
                We received a request to reset the password for your Talent Bridge account. Click the button below to choose a new password:
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                <tr>
                  <td style="border-radius:10px;background:linear-gradient(90deg,#4f46e5 0%,#2563eb 100%);">
                    <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>
              <div style="margin:0 0 20px;padding:12px 16px;background-color:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:12px;line-height:1.5;color:#92400e;">
                <strong>Security notice:</strong> This link expires in <strong>${mins} minutes</strong> and can only be used once. If you did not request a password reset, you can safely ignore this email—your current password will remain unchanged.
              </div>
              <p style="margin:0 0 8px;font-size:12px;color:#64748b;">If the button does not work, copy and paste this link into your browser:</p>
              <p style="margin:0;font-size:12px;line-height:1.5;word-break:break-all;color:#4f46e5;">${safeUrl}</p>
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid #f1f5f9;background-color:#f8fafc;padding:16px 32px;font-size:11px;color:#64748b;">
              Sent by TalentBridge AI • Do not share this link with anyone.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Hi ${params.recipientName.trim() || 'there'},`,
    '',
    'We received a request to reset the password for your Talent Bridge account.',
    'Open the link below to set a new password:',
    '',
    resetUrl,
    '',
    `This link will expire in ${mins} minutes and can only be used once.`,
    'If you did not request a password reset, please ignore this email.',
  ].join('\n');

  try {
    await transporter.sendMail({
      from: env.SMTP_FROM,
      to: params.toEmail,
      subject: 'Reset Your Talent Bridge Password',
      text,
      html,
    });
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code)
        : 'SMTP_ERROR';
    console.error(
      JSON.stringify({
        event: 'password_reset_email_failed',
        code,
      })
    );
    throw new AppError(
      'Unable to deliver the password reset email right now. Please verify your SMTP configuration or try again shortly.',
      502
    );
  }
}

export async function sendGoogleOnlyAccountNoticeEmail(params: {
  toEmail: string;
  recipientName: string;
}): Promise<void> {
  const transporter = createSmtpTransporter();
  const baseUrl = getFrontendBaseUrl();
  const loginUrl = `${baseUrl}/#/login`;
  const safeName = escapeHtml(params.recipientName.trim() || 'there');
  const safeLoginUrl = escapeHtml(loginUrl);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign In to Your Talent Bridge Account</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#0f172a 0%,#312e81 100%);padding:24px 32px;">
              <p style="margin:0;font-size:18px;font-weight:800;color:#ffffff;">TalentBridge AI</p>
              <p style="margin:4px 0 0;font-size:12px;color:#c7d2fe;">Account Sign-In Information</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#0f172a;">Continue with Google Sign-In</h1>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">
                Someone requested a password reset for your Talent Bridge account. Your account is authenticated exclusively through <strong>Google Sign-In</strong>, so it does not use a separate Talent Bridge password.
              </p>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#334155;">
                Please return to Talent Bridge and use the <strong>Continue with Google</strong> button to access your account.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="border-radius:10px;background:linear-gradient(90deg,#4f46e5 0%,#2563eb 100%);">
                    <a href="${safeLoginUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">
                      Go to Sign In
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Hi ${params.recipientName.trim() || 'there'},`,
    '',
    'Someone requested a password reset for your Talent Bridge account.',
    'Your account is authenticated exclusively through Google Sign-In, so it does not use a separate Talent Bridge password.',
    `Please continue signing in with Google at: ${loginUrl}`,
  ].join('\n');

  try {
    await transporter.sendMail({
      from: env.SMTP_FROM,
      to: params.toEmail,
      subject: 'Sign In to Your Talent Bridge Account',
      text,
      html,
    });
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code)
        : 'SMTP_ERROR';
    console.error(
      JSON.stringify({
        event: 'google_signin_notice_email_failed',
        code,
      })
    );
    throw new AppError(
      'Unable to deliver the account notice email right now. Please verify your SMTP configuration or try again shortly.',
      502
    );
  }
}
