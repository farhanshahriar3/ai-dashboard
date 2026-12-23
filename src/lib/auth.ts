export const MIN_PASSWORD_LENGTH = 8;

/** Only allow redirects to a path on this site. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || /^\/[\\/]/.test(value) || /[\x00-\x1f]/.test(value)) {
    return "/";
  }
  return value;
}

export function passwordProblem(password: string, confirmation?: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`;
  }
  if (confirmation !== undefined && password !== confirmation) {
    return "The two passwords do not match.";
  }
  return null;
}
