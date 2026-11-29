import type {BroadcastNoticePayload, BroadcastSeverity} from '../types';

export const DEFAULT_BRAND_WEBSITE_URL = 'https://munaftopup.onrender.com';
export const DEFAULT_CTA_TEXT = 'ওয়েবসাইট ভিজিট করুন →';

export interface BroadcastEmailTemplateInput {
  customerName?: string;
  subject: string;
  severity: BroadcastSeverity;
  subHeading: string;
  banglaMessage: string;
  englishMessage: string;
  currentStatus: string;
  resumeTime: string;
  ctaText?: string;
  websiteUrl?: string;
}

export interface BroadcastPreset {
  id: 'bkash_nagad_issue' | 'site_maintenance' | 'support_closure' | 'custom_notice';
  label: string;
  banglaLabel: string;
  fields: Omit<BroadcastNoticePayload, 'broadcastId' | 'sendEmail' | 'publishToWebsite'>;
}

export function escapeBroadcastHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeBroadcastUrl(rawUrl: string | undefined, fallback = DEFAULT_BRAND_WEBSITE_URL): string {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // fallback below
  }
  return fallback;
}

export function getSeverityTheme(severity: BroadcastSeverity): {
  accentHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
  softBgHex: string;
  softBorderHex: string;
  labelBn: string;
  labelEn: string;
} {
  switch (severity) {
    case 'Critical':
      return {
        accentHex: '#dc2626',
        badgeBgHex: '#dc2626',
        badgeTextHex: '#ffffff',
        softBgHex: '#fef2f2',
        softBorderHex: '#fecaca',
        labelBn: 'জরুরি সতর্কতা',
        labelEn: 'Critical',
      };
    case 'Warning':
      return {
        accentHex: '#d97706',
        badgeBgHex: '#d97706',
        badgeTextHex: '#ffffff',
        softBgHex: '#fffbeb',
        softBorderHex: '#fde68a',
        labelBn: 'সতর্কীকরণ',
        labelEn: 'Warning',
      };
    case 'Informational':
    default:
      return {
        accentHex: '#2563eb',
        badgeBgHex: '#2563eb',
        badgeTextHex: '#ffffff',
        softBgHex: '#eff6ff',
        softBorderHex: '#bfdbfe',
        labelBn: 'তথ্যমূলক নোটিশ',
        labelEn: 'Informational',
      };
  }
}

function formatEscapedMultilineHtml(rawText: string): string {
  return escapeBroadcastHtml(rawText.trim()).replace(/\r?\n/g, '<br />');
}

export function generateBroadcastEmailHtml(input: BroadcastEmailTemplateInput): string {
  const severity = input.severity || 'Informational';
  const theme = getSeverityTheme(severity);
  const safeCustomerName = escapeBroadcastHtml((input.customerName || 'গ্রাহক').trim() || 'গ্রাহক');
  const safeSubHeading = escapeBroadcastHtml(input.subHeading.trim());
  const safeBanglaHtml = formatEscapedMultilineHtml(input.banglaMessage);
  const safeEnglishHtml = formatEscapedMultilineHtml(input.englishMessage);
  const safeStatus = escapeBroadcastHtml(input.currentStatus.trim() || 'সার্ভিস চালু আছে');
  const safeResumeTime = escapeBroadcastHtml(input.resumeTime.trim() || 'শীঘ্রই আপডেট করা হবে');
  const safeCtaText = escapeBroadcastHtml((input.ctaText || DEFAULT_CTA_TEXT).trim() || DEFAULT_CTA_TEXT);
  const safeWebsiteUrl = escapeBroadcastHtml(sanitizeBroadcastUrl(input.websiteUrl, DEFAULT_BRAND_WEBSITE_URL));
  const brandHref = DEFAULT_BRAND_WEBSITE_URL;

  return `<!DOCTYPE html>
<html lang="bn" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${escapeBroadcastHtml(input.subject || 'Munaftopup Important Notice')}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Bengali',Arial,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;color:#0f172a;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f1f5f9;width:100%;border-collapse:collapse;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;border-collapse:separate;">
          <!-- Branded Clickable Header -->
          <tr>
            <td style="background-color:#0f172a;background-image:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:24px 26px;text-align:left;">
              <a href="${brandHref}" target="_blank" style="text-decoration:none;color:#ffffff;display:block;">
                <span style="display:block;font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;line-height:1.2;">Munaftopup</span>
                <span style="display:block;font-size:12px;font-weight:500;color:#cbd5e1;margin-top:4px;line-height:1.4;">Instant Digital &amp; Game Top-Up Platform</span>
              </a>
            </td>
          </tr>

          <!-- Notice Alert Badge & Subheading -->
          <tr>
            <td style="padding:24px 26px 12px 26px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                <tr>
                  <td>
                    <span style="display:inline-block;background-color:${theme.badgeBgHex};color:${theme.badgeTextHex};font-size:12px;font-weight:700;padding:6px 12px;border-radius:6px;letter-spacing:0.01em;">
                      &#9888; গুরুত্বপূর্ণ নোটিশ • Important Notice
                    </span>
                    <span style="display:inline-block;margin-left:8px;background-color:${theme.softBgHex};border:1px solid ${theme.softBorderHex};color:${theme.accentHex};font-size:11px;font-weight:700;padding:5px 10px;border-radius:6px;">
                      ${escapeBroadcastHtml(theme.labelEn)}
                    </span>
                  </td>
                </tr>
                ${
                  safeSubHeading
                    ? `<tr>
                  <td style="padding-top:14px;">
                    <h1 style="margin:0;font-size:19px;line-height:1.4;font-weight:800;color:#0f172a;border-left:4px solid ${theme.accentHex};padding-left:12px;">
                      ${safeSubHeading}
                    </h1>
                  </td>
                </tr>`
                    : ''
                }
              </table>
            </td>
          </tr>

          <!-- Personalized Greeting & Bangla Announcement -->
          <tr>
            <td style="padding:8px 26px 16px 26px;font-size:15px;line-height:1.7;color:#1e293b;">
              <p style="margin:0 0 6px 0;font-weight:700;color:#0f172a;">সম্মানিত ${safeCustomerName},</p>
              <p style="margin:0 0 14px 0;font-weight:600;color:#334155;">আসসালামু আলাইকুম।</p>
              <p style="margin:0;color:#1e293b;line-height:1.7;">${safeBanglaHtml}</p>
            </td>
          </tr>

          <!-- Structured Status Summary Box -->
          <tr>
            <td style="padding:4px 26px 20px 26px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #2563eb;border-radius:8px;border-collapse:separate;">
                <tr>
                  <td style="padding:16px 18px;font-size:14px;line-height:1.65;color:#1e293b;">
                    <p style="margin:0 0 8px 0;">
                      &#128204; <strong style="color:#0f172a;">বর্তমান অবস্থা:</strong> ${safeStatus}
                    </p>
                    <p style="margin:0 0 8px 0;">
                      &#9200; <strong style="color:#0f172a;">পুনরায় চালু হবে:</strong> ${safeResumeTime}
                    </p>
                    <p style="margin:0;">
                      &#128172; <strong style="color:#0f172a;">যোগাযোগের মাধ্যম:</strong> যেকোনো জরুরি প্রয়োজনে ওয়েবসাইটে ভিজিট করুন অথবা সাপোর্ট টিকেট / লাইভ চ্যাটে যোগাযোগ করুন।
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Primary CTA Button (Table-based) -->
          <tr>
            <td align="center" style="padding:4px 26px 24px 26px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
                <tr>
                  <td align="center" bgcolor="#2563eb" style="background-color:#2563eb;border-radius:8px;">
                    <a href="${safeWebsiteUrl}" target="_blank" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">
                      ${safeCtaText}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Subtle Divider + English Translation Section -->
          ${
            safeEnglishHtml
              ? `<tr>
            <td style="padding:0 26px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
                <tr>
                  <td style="border-top:1px solid #e2e8f0;font-size:1px;line-height:1px;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 26px 20px 26px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;border-collapse:separate;">
                <tr>
                  <td style="padding:16px 18px;font-size:13.5px;line-height:1.65;color:#334155;">
                    <p style="margin:0 0 8px 0;font-size:13px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.03em;">English Notice:</p>
                    <p style="margin:0;color:#334155;">${safeEnglishHtml}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
              : ''
          }

          <!-- Sign-Off -->
          <tr>
            <td style="padding:6px 26px 24px 26px;font-size:14px;line-height:1.7;color:#334155;">
              <p style="margin:0 0 6px 0;">আপনাদের ধৈর্য ও সহযোগিতার জন্য ধন্যবাদ।</p>
              <p style="margin:0;font-weight:700;">
                <a href="${brandHref}" target="_blank" style="color:#2563eb;text-decoration:none;">Munaftopup টিম</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 26px;text-align:center;">
              <p style="margin:0 0 8px 0;font-size:12.5px;font-weight:600;color:#475569;">
                <a href="${brandHref}" target="_blank" style="color:#2563eb;text-decoration:none;">Website</a>
                <span style="color:#94a3b8;padding:0 6px;">|</span>
                <a href="${brandHref}" target="_blank" style="color:#2563eb;text-decoration:none;">My Orders</a>
                <span style="color:#94a3b8;padding:0 6px;">|</span>
                <a href="${brandHref}" target="_blank" style="color:#2563eb;text-decoration:none;">Support</a>
              </p>
              <p style="margin:0;font-size:11.5px;color:#64748b;">
                &copy; 2026 Munaftopup. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function generateBroadcastEmailText(input: BroadcastEmailTemplateInput): string {
  const customerName = (input.customerName || 'গ্রাহক').trim() || 'গ্রাহক';
  const websiteUrl = sanitizeBroadcastUrl(input.websiteUrl, DEFAULT_BRAND_WEBSITE_URL);
  return [
    'Munaftopup — Instant Digital & Game Top-Up Platform',
    `⚠ গুরুত্বপূর্ণ নোটিশ • Important Notice (${input.severity})`,
    input.subHeading ? input.subHeading.trim() : '',
    '',
    `সম্মানিত ${customerName},`,
    'আসসালামু আলাইকুম।',
    '',
    input.banglaMessage.trim(),
    '',
    `📌 বর্তমান অবস্থা: ${input.currentStatus.trim()}`,
    `⏰ পুনরায় চালু হবে: ${input.resumeTime.trim()}`,
    '💬 যোগাযোগের মাধ্যম: যেকোনো জরুরি প্রয়োজনে ওয়েবসাইটে ভিজিট করুন অথবা সাপোর্ট টিকেট / লাইভ চ্যাটে যোগাযোগ করুন।',
    '',
    `${(input.ctaText || DEFAULT_CTA_TEXT).trim()}: ${websiteUrl}`,
    ...(input.englishMessage.trim()
      ? ['', '---', 'English Notice:', input.englishMessage.trim()]
      : []),
    '',
    'আপনাদের ধৈর্য ও সহযোগিতার জন্য ধন্যবাদ।',
    `Munaftopup টিম (${DEFAULT_BRAND_WEBSITE_URL})`,
    '© 2026 Munaftopup. All rights reserved.',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export const BROADCAST_PRESETS: BroadcastPreset[] = [
  {
    id: 'bkash_nagad_issue',
    label: 'bKash/Nagad Payment Issue',
    banglaLabel: 'বিকাশ/নগদ পেমেন্ট সমস্যা',
    fields: {
      subject: '⚠️ বিকাশ ও নগদ অটো-পেমেন্ট ভেরিফিকেশনে সাময়িক বিলম্ব সংক্রান্ত নোটিশ',
      severity: 'Warning',
      subHeading: 'বিকাশ / নগদ পেমেন্ট ভেরিফিকেশন সাময়িকভাবে ধীরগতিতে কাজ করছে',
      banglaMessage:
        'সাময়িক মোবাইল ব্যাংকিং নেটওয়ার্ক/এসএমএস গেটওয়ে সমস্যার কারণে bKash এবং Nagad Send Money পেমেন্ট অটো-ভেরিফাই হতে স্বাভাবিকের চেয়ে কিছুটা বেশি সময় লাগতে পারে।\n\nঅনুগ্রহ করে পেমেন্ট করার পর সঠিক TrxID দিয়ে অর্ডার সাবমিট করুন অথবা দ্রুত অর্ডারের জন্য ওয়ালেট ব্যালেন্স ব্যবহার করুন। আমাদের টিম ম্যানুয়ালি সব পেন্ডিং পেমেন্ট যাচাই করছে।',
      englishMessage:
        'Due to temporary mobile banking SMS gateway delays, automated bKash and Nagad payment verification may take slightly longer than usual. Please submit your exact TrxID after payment or use your Wallet Balance for instant order completion. Our team is actively reviewing all pending transactions.',
      currentStatus: 'bKash / Nagad অটো-ভেরিফিকেশন বিলম্বিত (ম্যানুয়াল রিভিউ চালু আছে)',
      resumeTime: 'আজ রাত ১১:৩০ টা (সম্ভাব্য)',
      ctaText: DEFAULT_CTA_TEXT,
      websiteUrl: DEFAULT_BRAND_WEBSITE_URL,
    },
  },
  {
    id: 'site_maintenance',
    label: 'Site Maintenance',
    banglaLabel: 'সাইট মেইনটেন্যান্স / কারিগরি কাজ',
    fields: {
      subject: '🔧 সার্ভার আপগ্রেড ও জরুরি মেইনটেন্যান্স নোটিশ — Munaftopup',
      severity: 'Warning',
      subHeading: 'ওয়েবসাইট সার্ভার আপগ্রেড ও কারিগরি রক্ষণাবেক্ষণ কাজ চলছে',
      banglaMessage:
        'আরও দ্রুত ডায়মন্ড ডেলিভারি এবং উন্নত নিরাপত্তার জন্য আমাদের সার্ভার ও অটোমেশন সিস্টেমে জরুরি আপগ্রেড কাজ চলছে। এই সময়ে অর্ডার প্রসেসিং ও পেমেন্ট ভেরিফিকেশন সাময়িকভাবে ধীর হতে পারে।\n\nআপনার ইতোমধ্যে সাবমিট করা সব অর্ডার সম্পূর্ণ নিরাপদ রয়েছে এবং মেইনটেন্যান্স শেষ হওয়া মাত্রই ডেলিভারি সম্পন্ন করা হবে।',
      englishMessage:
        'We are currently performing scheduled server and automation upgrades to deliver faster top-ups and stronger reliability. Order processing and payment verification may be temporarily paused or slower during this window. All existing orders are safe and will be fulfilled immediately once maintenance completes.',
      currentStatus: 'সার্ভার মেইনটেন্যান্স / কারিগরি আপগ্রেড চলমান',
      resumeTime: 'আগামী ২ ঘণ্টার মধ্যে স্বাভাবিক হবে',
      ctaText: DEFAULT_CTA_TEXT,
      websiteUrl: DEFAULT_BRAND_WEBSITE_URL,
    },
  },
  {
    id: 'support_closure',
    label: 'Support Closure',
    banglaLabel: 'কাস্টমার সাপোর্ট সাময়িক বন্ধ',
    fields: {
      subject: '📢 কাস্টমার সাপোর্ট সার্ভিস সাময়িক বন্ধ সংক্রান্ত বিজ্ঞপ্তি',
      severity: 'Informational',
      subHeading: 'লাইভ কাস্টমার সাপোর্ট সাময়িকভাবে বন্ধ রয়েছে',
      banglaMessage:
        'সংশ্লিষ্ট সকল গ্রাহকদের জানানো যাচ্ছে যে, বিশেষ কারণে আমাদের লাইভ কাস্টমার সাপোর্ট (WhatsApp / Telegram এজেন্ট সাপোর্ট) সাময়িকভাবে বন্ধ রয়েছে। তবে আমাদের ওয়েবসাইটে ওয়ালেট এবং অটো-পেমেন্টের মাধ্যমে অর্ডার সেবা চালু রয়েছে।\n\nযেকোনো অর্ডার বা পেমেন্ট সংক্রান্ত সমস্যার জন্য অনুগ্রহ করে ওয়েবসাইটে সাপোর্ট টিকেট সাবমিট করে রাখুন। সাপোর্ট টিম ফিরলেই অগ্রাধিকার ভিত্তিতে সমাধান দেওয়া হবে।',
      englishMessage:
        'Please be informed that our live customer support desk (WhatsApp & Telegram agents) is temporarily unavailable. Automated website orders and wallet top-ups remain operational. For any order or payment assistance, please open a Support Ticket on the website and our team will respond as soon as support resumes.',
      currentStatus: 'লাইভ সাপোর্ট সাময়িক বন্ধ (ওয়েবসাইট ও টিকেট সিস্টেম চালু)',
      resumeTime: 'আগামীকাল সকাল ১০:০০ টা',
      ctaText: DEFAULT_CTA_TEXT,
      websiteUrl: DEFAULT_BRAND_WEBSITE_URL,
    },
  },
  {
    id: 'custom_notice',
    label: 'Custom Notice',
    banglaLabel: 'কাস্টম নোটিশ',
    fields: {
      subject: '',
      severity: 'Informational',
      subHeading: '',
      banglaMessage: '',
      englishMessage: '',
      currentStatus: '',
      resumeTime: '',
      ctaText: DEFAULT_CTA_TEXT,
      websiteUrl: DEFAULT_BRAND_WEBSITE_URL,
    },
  },
];
