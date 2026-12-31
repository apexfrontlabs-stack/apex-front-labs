import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { escapeHtml, sanitizeHeaderText } from '../utils/html.js';

let transporter = null;

function getTransporter() {
  if (!env.EMAIL_CONFIGURED) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

async function deliverMail({ to, subject, html, text, devMeta }) {
  const safeSubject = sanitizeHeaderText(subject);
  const safeTo = sanitizeHeaderText(to);

  if (!env.EMAIL_CONFIGURED) {
    if (env.isDevelopment) {
      console.log(`[Email:DevLog] to=${safeTo} subject="${safeSubject}"`, devMeta ?? '');
    }
    return { sent: false, mode: 'dev-log' };
  }

  try {
    const mailer = getTransporter();
    await mailer.sendMail({
      from: env.EMAIL_FROM,
      to: safeTo,
      subject: safeSubject,
      html,
      text,
    });
    return { sent: true, mode: 'smtp' };
  } catch (err) {
    // Email failures must never fail payments or lead submissions
    console.error('[Email:Error]', err?.code || err?.name || 'SMTP_FAILURE');
    return { sent: false, mode: 'error' };
  }
}

export async function sendVerificationEmail({ to, name, verifyUrl }) {
  const safeName = escapeHtml(name || 'there');
  const safeUrl = escapeHtml(verifyUrl);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 560px; margin: 0 auto;">
      <h2>Verify your ApexFrontLabs email</h2>
      <p>Hi ${safeName},</p>
      <p>Please verify your email address to activate your account and link any licenses assigned to this email.</p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="background: #111827; color: #ffffff; padding: 12px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">
          Verify Email Address
        </a>
      </p>
      <p style="color: #6b7280; font-size: 13px;">If you did not create an account, you can safely ignore this email.</p>
    </div>
  `;

  const text = `Hi ${name || 'there'},\n\nVerify your ApexFrontLabs email address:\n${verifyUrl}\n\nIf you did not create an account, you can ignore this message.`;

  return deliverMail({
    to,
    subject: 'Verify Your ApexFrontLabs Email Address',
    html,
    text,
    devMeta: { verifyUrl },
  });
}

export async function sendPurchaseEmail({ to, productName, licenses }) {
  const downloadsUrl = `${env.FRONTEND_URL}/account/downloads`;
  const safeProduct = escapeHtml(productName);
  const safeDownloadsUrl = escapeHtml(downloadsUrl);

  const itemsHtml = licenses
    .map(
      (lic) => `
        <li style="margin-bottom: 10px;">
          <strong>${escapeHtml(lic.templateTitle)}</strong> (${escapeHtml(lic.licenseType)})<br />
          <code style="background: #f3f4f6; padding: 3px 6px; border-radius: 4px;">${escapeHtml(lic.licenseKey)}</code>
        </li>
      `
    )
    .join('');

  const itemsText = licenses
    .map((lic) => `- ${lic.templateTitle} (${lic.licenseType}): ${lic.licenseKey}`)
    .join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 560px; margin: 0 auto;">
      <h2>Thank You for Your Purchase</h2>
      <p>Your order for <strong>${safeProduct}</strong> is ready.</p>
      <p>Here are your license key(s):</p>
      <ul style="padding-left: 18px;">${itemsHtml}</ul>
      <p style="margin: 24px 0;">
        <a href="${safeDownloadsUrl}" style="background: #111827; color: #ffffff; padding: 12px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">
          Go to Downloads
        </a>
      </p>
      <p style="color: #6b7280; font-size: 13px;">Sign in with this email address to download your files anytime.</p>
    </div>
  `;

  const text = `Thank You for Your Purchase!\n\nOrder: ${productName}\n\nLicense key(s):\n${itemsText}\n\nDownloads: ${downloadsUrl}`;

  return deliverMail({
    to,
    subject: 'Thank You for Your Purchase',
    html,
    text,
    devMeta: { licenseCount: licenses.length, productName },
  });
}

export async function sendLeadEmails({ lead }) {
  const safeName = escapeHtml(lead.name);
  const safeEmail = escapeHtml(lead.email);
  const safeCompany = escapeHtml(lead.company || 'N/A');
  const safeTier = escapeHtml(lead.serviceTier);
  const safeTemplate = escapeHtml(lead.templateTitle || lead.templateSlug || 'N/A');
  const safeBudget = escapeHtml(lead.budget);
  const safeMessage = escapeHtml(lead.message).replaceAll('\n', '<br />');

  const clientHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 560px; margin: 0 auto;">
      <h2>Thank You for Contacting ApexFrontLabs</h2>
      <p>Hi ${safeName},</p>
      <p>We received your inquiry for <strong>${safeTier}</strong> and our team will respond shortly.</p>
      <p style="color: #4b5563;"><strong>Budget:</strong> ${safeBudget}</p>
      <p style="color: #6b7280; font-size: 13px;">Best regards,<br />ApexFrontLabs Team</p>
    </div>
  `;

  const clientText = `Hi ${lead.name},\n\nThank you for contacting ApexFrontLabs regarding ${lead.serviceTier}. We received your message and will respond shortly.\n\nBest regards,\nApexFrontLabs Team`;

  await deliverMail({
    to: lead.email,
    subject: 'Thank You for Contacting ApexFrontLabs',
    html: clientHtml,
    text: clientText,
    devMeta: { leadId: lead.id, kind: 'lead-client' },
  });

  if (env.ADMIN_EMAIL) {
    const adminHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; max-width: 560px; margin: 0 auto;">
        <h2>New Service Lead</h2>
        <p><strong>Name:</strong> ${safeName}</p>
        <p><strong>Email:</strong> ${safeEmail}</p>
        <p><strong>Company:</strong> ${safeCompany}</p>
        <p><strong>Service Tier:</strong> ${safeTier}</p>
        <p><strong>Template:</strong> ${safeTemplate}</p>
        <p><strong>Budget:</strong> ${safeBudget}</p>
        <p><strong>Message:</strong><br />${safeMessage}</p>
      </div>
    `;

    const adminText = [
      'New Service Lead',
      `Name: ${lead.name}`,
      `Email: ${lead.email}`,
      `Company: ${lead.company || 'N/A'}`,
      `Service Tier: ${lead.serviceTier}`,
      `Template: ${lead.templateTitle || lead.templateSlug || 'N/A'}`,
      `Budget: ${lead.budget}`,
      `Message:\n${lead.message}`,
    ].join('\n');

    await deliverMail({
      to: env.ADMIN_EMAIL,
      subject: `New Service Lead: ${lead.serviceTier}`,
      html: adminHtml,
      text: adminText,
      devMeta: { leadId: lead.id, kind: 'lead-admin' },
    });
  }
}
