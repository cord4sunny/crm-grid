import nodemailer from 'nodemailer';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function sendEmail({ to, subject, html }) {
  const from = process.env.EMAIL_FROM || 'noreply@crmgrid.com';

  // Try SMTP first
  const transporter = getTransporter();
  if (transporter) {
    await transporter.sendMail({ from, to, subject, html });
    return;
  }

  // Fallback to Resend API
  if (process.env.RESEND_API_KEY) {
    const { Resend } = await import('resend');
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({ from, to, subject, html });
    return;
  }

  console.log('[DEV] No email provider configured. Email not sent to:', to);
}

export async function sendPasswordResetEmail(email, rawToken) {
  const resetUrl = `${APP_URL}/reset-password?token=${rawToken}`;

  try {
    await sendEmail({
      to: email,
      subject: 'Reset Your Password - CRM Grid',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb; padding: 40px 20px;">
          <div style="max-width: 480px; margin: 0 auto; background: white; border-radius: 16px; padding: 40px; border: 1px solid #e5e7eb;">
            <div style="text-align: center; margin-bottom: 32px;">
              <div style="width: 56px; height: 56px; background-color: #4f46e5; border-radius: 16px; display: inline-flex; align-items: center; justify-content: center; color: white; font-size: 24px; font-weight: bold;">
                CG
              </div>
            </div>
            <h1 style="font-size: 24px; font-weight: 800; color: #111827; text-align: center; margin: 0 0 8px;">Reset Your Password</h1>
            <p style="color: #6b7280; text-align: center; margin: 0 0 32px; font-size: 15px;">
              Click the button below to reset your password. If you didn't request this, you can safely ignore this email.
            </p>
            <div style="text-align: center; margin-bottom: 32px;">
              <a href="${resetUrl}" style="display: inline-block; background-color: #4f46e5; color: white; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-weight: 700; font-size: 14px;">
                Reset Password
              </a>
            </div>
            <p style="color: #9ca3af; font-size: 13px; text-align: center; margin: 0;">
              This link expires in 1 hour. If the button doesn't work, copy and paste this URL into your browser:
            </p>
            <p style="color: #9ca3af; font-size: 12px; text-align: center; margin: 8px 0 0; word-break: break-all;">
              ${resetUrl}
            </p>
          </div>
        </body>
        </html>
      `,
    });
  } catch (err) {
    console.error('Failed to send reset email:', err.message);
  }
}

export async function sendVerificationEmail(email, rawToken) {
  const verifyUrl = `${APP_URL}/api/auth/verify-email?token=${rawToken}&email=${encodeURIComponent(email)}`;

  try {
    await sendEmail({
      to: email,
      subject: 'Verify Your Email - CRM Grid',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb; padding: 40px 20px;">
          <div style="max-width: 480px; margin: 0 auto; background: white; border-radius: 16px; padding: 40px; border: 1px solid #e5e7eb;">
            <div style="text-align: center; margin-bottom: 32px;">
              <div style="width: 56px; height: 56px; background-color: #4f46e5; border-radius: 16px; display: inline-flex; align-items: center; justify-content: center; color: white; font-size: 24px; font-weight: bold;">
                CG
              </div>
            </div>
            <h1 style="font-size: 24px; font-weight: 800; color: #111827; text-align: center; margin: 0 0 8px;">Verify Your Email</h1>
            <p style="color: #6b7280; text-align: center; margin: 0 0 32px; font-size: 15px;">
              Click the button below to verify your email address and activate your CRM Grid account.
            </p>
            <div style="text-align: center; margin-bottom: 32px;">
              <a href="${verifyUrl}" style="display: inline-block; background-color: #4f46e5; color: white; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-weight: 700; font-size: 14px;">
                Verify Email Address
              </a>
            </div>
            <p style="color: #9ca3af; font-size: 13px; text-align: center; margin: 0;">
              This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.
            </p>
          </div>
        </body>
        </html>
      `,
    });
  } catch (err) {
    console.error('Failed to send verification email:', err.message);
  }
}
