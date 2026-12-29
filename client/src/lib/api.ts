import type { ApiError, ApiSuccess } from '@bookloop/shared';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 15_000, headers, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(path, {
      ...rest,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
    });

    const json = (await response.json()) as ApiSuccess<T> | ApiError;
    if (!response.ok || !json.ok) {
      const errBody = !json.ok ? json.error : { code: 'REQUEST_FAILED', message: 'Request failed' };
      throw new ApiClientError(response.status, errBody.code, errBody.message);
    }

    return json.data;
  } finally {
    clearTimeout(timer);
  }
}
