export type EmailJobPayload =
  | {
      type: 'verify_email';
      to: string;
      name: string;
      url: string;
      idempotencyKey: string;
    }
  | {
      type: 'password_reset';
      to: string;
      name: string;
      url: string;
      idempotencyKey: string;
    };

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function renderEmailTemplate(payload: EmailJobPayload): RenderedEmail {
  if (!isSafeHttpUrl(payload.url)) {
    throw new Error('Email action URL must use http or https');
  }

  const safeName = escapeHtml(payload.name || 'Student');
  const safeUrl = escapeHtml(payload.url);

  if (payload.type === 'verify_email') {
    return {
      subject: 'Verify your BookLoop email address',
      text: `Hi ${payload.name || 'Student'},\n\nVerify your college email address for BookLoop by opening this link:\n${payload.url}\n\nIf you did not create a BookLoop account, you can ignore this email.`,
      html: `
        <div style="font-family:Nunito,Arial,sans-serif;background:#F4F1EA;color:#0E2A5C;padding:24px;border:1px solid #333333;border-radius:8px;max-width:560px">
          <h1 style="font-size:24px;margin:0 0 12px;color:#0E2A5C">Verify your BookLoop email</h1>
          <p style="margin:0 0 16px;color:#333333;line-height:1.5">Hi ${safeName}, confirm your college email address to finish setting up your BookLoop account.</p>
          <p style="margin:0 0 20px">
            <a href="${safeUrl}" style="display:inline-block;background:#D12828;color:#F4F1EA;text-decoration:none;padding:10px 18px;border-radius:8px;border:1px solid #0E2A5C">Verify email</a>
          </p>
          <p style="margin:0;color:#333333;font-size:13px">If you did not sign up for BookLoop, you can safely ignore this message.</p>
        </div>
      `.trim(),
    };
  }

  return {
    subject: 'Reset your BookLoop password',
    text: `Hi ${payload.name || 'Student'},\n\nReset your BookLoop password by opening this link:\n${payload.url}\n\nIf you did not request a password reset, you can ignore this email.`,
    html: `
      <div style="font-family:Nunito,Arial,sans-serif;background:#F4F1EA;color:#0E2A5C;padding:24px;border:1px solid #333333;border-radius:8px;max-width:560px">
        <h1 style="font-size:24px;margin:0 0 12px;color:#0E2A5C">Reset your BookLoop password</h1>
        <p style="margin:0 0 16px;color:#333333;line-height:1.5">Hi ${safeName}, use the link below to choose a new password for your BookLoop account.</p>
        <p style="margin:0 0 20px">
          <a href="${safeUrl}" style="display:inline-block;background:#D12828;color:#F4F1EA;text-decoration:none;padding:10px 18px;border-radius:8px;border:1px solid #0E2A5C">Reset password</a>
        </p>
        <p style="margin:0;color:#333333;font-size:13px">If you did not request this, no changes were made to your account.</p>
      </div>
    `.trim(),
  };
}
