const RAW_TOKEN_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;

/**
 * Extracts an invitation token from a full invite URL, a relative `/invite/<token>` path,
 * or a raw token string. Returns `null` if the input cannot be parsed as a valid token.
 */
export function extractInviteToken(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  // Try parsing as a full URL or relative path
  if (trimmed.includes("/")) {
    try {
      const url = trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? new URL(trimmed)
        : new URL(trimmed, "http://localhost");
      const segments = url.pathname.split("/").filter(Boolean);
      const inviteIdx = segments.lastIndexOf("invite");
      const candidate =
        inviteIdx >= 0 && inviteIdx + 1 < segments.length
          ? segments[inviteIdx + 1]
          : segments[segments.length - 1];

      if (candidate && RAW_TOKEN_REGEX.test(candidate)) {
        return candidate;
      }
      return null;
    } catch {
      return null;
    }
  }

  return RAW_TOKEN_REGEX.test(trimmed) ? trimmed : null;
}
