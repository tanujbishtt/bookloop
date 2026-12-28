/**
 * Parses a comma-separated list of allowed email domains into normalized lowercase hostnames.
 * Leading "@" characters are stripped if accidentally supplied.
 */
export function parseAllowedDomains(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(',')) {
    const cleaned = part.trim().toLowerCase().replace(/^@+/, '');
    if (cleaned.length > 0) {
      seen.add(cleaned);
    }
  }
  return [...seen];
}

/**
 * Checks whether an email address matches the configured domain allowlist.
 * Exact domain match only (subdomains must be explicitly listed).
 *
 * When `allowedDomains` is empty, returns `true` ONLY when `allowAnyWhenEmpty` is true
 * (used strictly in non-production environments).
 */
export function isEmailDomainAllowed(
  email: string,
  allowedDomains: readonly string[],
  allowAnyWhenEmpty = false,
): boolean {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return false;

  const domain = trimmed.slice(atIndex + 1);
  if (domain.includes(' ') || !domain.includes('.')) return false;

  if (allowedDomains.length === 0) {
    return allowAnyWhenEmpty;
  }

  return allowedDomains.includes(domain);
}
