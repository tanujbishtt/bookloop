import type { Logger } from 'pino';
import { CircuitBreaker } from '../../lib/circuit-breaker.js';
import { renderEmailTemplate, type EmailJobPayload } from './templates.js';

export interface EmailProvider {
  send(payload: EmailJobPayload): Promise<{ messageId: string }>;
}

interface SenderParts {
  name: string;
  email: string;
}

export function parseSender(raw: string): SenderParts {
  const match = raw.match(/^(.*?)<([^>]+)>$/);
  if (match && match[2]) {
    return {
      name: (match[1] ?? '').trim() || 'BookLoop',
      email: match[2].trim(),
    };
  }
  return { name: 'BookLoop', email: raw.trim() };
}

export class BrevoEmailProvider implements EmailProvider {
  private readonly apiKey: string;
  private readonly sender: SenderParts;
  private readonly logger: Logger;
  private readonly breaker: CircuitBreaker;
  private readonly isProduction: boolean;

  constructor(options: {
    apiKey: string;
    from: string;
    timeoutMs: number;
    logger: Logger;
    isProduction: boolean;
  }) {
    this.apiKey = options.apiKey;
    this.sender = parseSender(options.from);
    this.logger = options.logger;
    this.isProduction = options.isProduction;
    this.breaker = new CircuitBreaker({
      name: 'brevo-email',
      failureThreshold: 5,
      resetTimeoutMs: 30_000,
      timeoutMs: options.timeoutMs,
    });
  }

  public async send(payload: EmailJobPayload): Promise<{ messageId: string }> {
    const rendered = renderEmailTemplate(payload);

    // In non-production without a Brevo API key, log safe metadata only (no email address or tokens!)
    if (!this.apiKey) {
      if (this.isProduction) {
        throw new Error('BREVO_API_KEY is missing in production');
      }
      this.logger.info(
        { emailType: payload.type, idempotencyKey: payload.idempotencyKey },
        'BREVO_API_KEY unset in dev — email send skipped',
      );
      return { messageId: `dev-noop:${payload.idempotencyKey}` };
    }

    return this.breaker.execute(async (signal) => {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        signal,
        headers: {
          'api-key': this.apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: this.sender,
          to: [{ email: payload.to, name: payload.name || undefined }],
          subject: rendered.subject,
          htmlContent: rendered.html,
          textContent: rendered.text,
        }),
      });

      if (!response.ok) {
        throw new Error(`Brevo API error: HTTP ${response.status}`);
      }

      const data = (await response.json()) as { messageId?: string };
      return { messageId: data.messageId ?? 'accepted' };
    });
  }
}
