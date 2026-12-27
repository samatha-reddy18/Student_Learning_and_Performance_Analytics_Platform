import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { env } from '../config/env';

function buildEmailHtml(toName: string, resetLink: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
    <body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
        <tr><td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;border:1px solid #e2e8f0;overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:32px 40px;text-align:center;">
                <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:800;">🎓 EduPulse Analytics</h1>
                <p style="margin:6px 0 0;color:#c7d2fe;font-size:13px;">Student Learning &amp; Performance Platform</p>
              </td>
            </tr>
            <tr>
              <td style="padding:36px 40px;">
                <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px;font-weight:700;">Reset your password</h2>
                <p style="margin:0 0 24px;color:#475569;font-size:14px;line-height:1.6;">
                  Hi <strong>${toName}</strong>, we received a request to reset your EduPulse password.
                  Click the button below — this link expires in <strong>1 hour</strong>.
                </p>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr><td align="center" style="padding:8px 0 28px;">
                    <a href="${resetLink}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:14px 32px;border-radius:12px;">
                      Reset Password →
                    </a>
                  </td></tr>
                </table>
                <p style="margin:0 0 8px;color:#64748b;font-size:12px;">If the button doesn't work, copy this link:</p>
                <p style="margin:0 0 28px;word-break:break-all;">
                  <a href="${resetLink}" style="color:#4f46e5;font-size:12px;">${resetLink}</a>
                </p>
                <div style="background:#fef9ec;border:1px solid #fde68a;border-radius:10px;padding:14px 16px;">
                  <p style="margin:0;color:#92400e;font-size:12px;line-height:1.5;">
                    ⚠️ If you didn't request this, you can safely ignore this email.
                  </p>
                </div>
              </td>
            </tr>
            <tr>
              <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 40px;text-align:center;">
                <p style="margin:0;color:#94a3b8;font-size:11px;">© 2026 EduPulse Analytics · Do not reply to this email.</p>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </body>
    </html>
  `;
}

// --- Strategy 1: Resend (preferred — works reliably on cloud servers) ---
async function sendViaResend(toEmail: string, toName: string, resetLink: string): Promise<boolean> {
  if (!env.resendApiKey) return false;
  try {
    const resend = new Resend(env.resendApiKey);
    const { error } = await resend.emails.send({
      from: 'EduPulse Analytics <onboarding@resend.dev>',
      to: toEmail,
      subject: 'Reset your EduPulse password',
      html: buildEmailHtml(toName, resetLink),
      text: `Hi ${toName},\n\nReset your password here (expires in 1 hour):\n${resetLink}\n\nIgnore if you didn't request this.\n\n— EduPulse Analytics`,
    });
    if (error) {
      console.error('[Email] Resend error:', error);
      return false;
    }
    console.log(`[Email] Sent via Resend to ${toEmail}`);
    return true;
  } catch (err) {
    console.error('[Email] Resend exception:', err);
    return false;
  }
}

// --- Strategy 2: Gmail SMTP (fallback) ---
async function sendViaGmail(toEmail: string, toName: string, resetLink: string): Promise<boolean> {
  if (!env.smtpUser || !env.smtpPass) return false;
  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: env.smtpUser, pass: env.smtpPass },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 15000,
    });
    await transporter.sendMail({
      from: `"EduPulse Analytics" <${env.smtpUser}>`,
      to: toEmail,
      subject: 'Reset your EduPulse password',
      html: buildEmailHtml(toName, resetLink),
      text: `Hi ${toName},\n\nReset your password here (expires in 1 hour):\n${resetLink}\n\nIgnore if you didn't request this.\n\n— EduPulse Analytics`,
    });
    console.log(`[Email] Sent via Gmail to ${toEmail}`);
    return true;
  } catch (err: any) {
    console.error('[Email] Gmail SMTP error:', err?.message || err);
    console.error('[Email] Gmail error code:', err?.code);
    console.error('[Email] Gmail response:', err?.response);
    return false;
  }
}

// Main export — tries Gmail first (sends to any email), Resend as fallback
export async function sendPasswordResetEmail(
  toEmail: string,
  toName: string,
  resetToken: string
): Promise<boolean> {
  const resetLink = `${env.appUrl}/reset-password?token=${resetToken}`;

  if (await sendViaGmail(toEmail, toName, resetLink)) return true;
  if (await sendViaResend(toEmail, toName, resetLink)) return true;

  console.warn('[Email] No email provider available — falling back to demo mode');
  return false;
}

// --- Email Verification (sent on student registration) ---
export async function sendVerificationEmail(
  toEmail: string,
  toName: string,
  verificationToken: string
): Promise<boolean> {
  const verifyLink = `${env.appUrl}/verify-email?token=${verificationToken}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
    <body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 16px;">
        <tr><td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;border:1px solid #e2e8f0;overflow:hidden;">
            <tr>
              <td style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:32px 40px;text-align:center;">
                <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:800;">🎓 EduPulse Analytics</h1>
                <p style="margin:6px 0 0;color:#c7d2fe;font-size:13px;">Student Learning &amp; Performance Platform</p>
              </td>
            </tr>
            <tr>
              <td style="padding:36px 40px;">
                <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px;font-weight:700;">Verify your email address</h2>
                <p style="margin:0 0 24px;color:#475569;font-size:14px;line-height:1.6;">
                  Hi <strong>${toName}</strong>, welcome to EduPulse! Click the button below to verify your email and activate your account.
                  This link expires in <strong>24 hours</strong>.
                </p>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr><td align="center" style="padding:8px 0 28px;">
                    <a href="${verifyLink}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:14px 32px;border-radius:12px;">
                      Verify Email Address →
                    </a>
                  </td></tr>
                </table>
                <p style="margin:0 0 8px;color:#64748b;font-size:12px;">If the button doesn't work, copy this link:</p>
                <p style="margin:0 0 28px;word-break:break-all;">
                  <a href="${verifyLink}" style="color:#4f46e5;font-size:12px;">${verifyLink}</a>
                </p>
                <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 16px;">
                  <p style="margin:0;color:#166534;font-size:12px;line-height:1.5;">
                    ✅ Once verified, you can log in and request enrollment in courses.
                  </p>
                </div>
              </td>
            </tr>
            <tr>
              <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 40px;text-align:center;">
                <p style="margin:0;color:#94a3b8;font-size:11px;">© 2026 EduPulse Analytics · Do not reply to this email.</p>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </body>
    </html>
  `;

  const text = `Hi ${toName},\n\nVerify your EduPulse account by visiting:\n${verifyLink}\n\nThis link expires in 24 hours.\n\n— EduPulse Analytics`;

  // Try Gmail SMTP first (sends to any email address)
  if (env.smtpUser && env.smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: { user: env.smtpUser, pass: env.smtpPass },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 15000,
      });
      await transporter.sendMail({
        from: `"EduPulse Analytics" <${env.smtpUser}>`,
        to: toEmail,
        subject: 'Verify your EduPulse email address',
        html,
        text,
      });
      console.log(`[Email] Verification email sent via Gmail to ${toEmail}`);
      return true;
    } catch (err: any) {
      console.error('[Email] Gmail verification error:', err?.message || err);
      console.error('[Email] Gmail verification code:', err?.code);
      console.error('[Email] Gmail verification response:', err?.response);
    }
  }

  // Fallback: Resend (only works for verified emails on free plan)
  if (env.resendApiKey) {
    try {
      const resend = new Resend(env.resendApiKey);
      const { error } = await resend.emails.send({
        from: 'EduPulse Analytics <onboarding@resend.dev>',
        to: toEmail,
        subject: 'Verify your EduPulse email address',
        html,
        text,
      });
      if (!error) {
        console.log(`[Email] Verification email sent via Resend to ${toEmail}`);
        return true;
      }
      console.error('[Email] Resend verification error:', error);
    } catch (err) {
      console.error('[Email] Resend verification exception:', err);
    }
  }

  console.warn('[Email] No provider available for verification email');
  return false;
}
