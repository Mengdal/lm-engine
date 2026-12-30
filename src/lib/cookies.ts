function configuredOrigins(): string[] {
  return [process.env.MANAGER_ORIGIN, process.env.MANAGER_ALLOWED_ORIGINS]
    .filter((value): value is string => Boolean(value))
    .flatMap((value) => value.split(','))
    .map((value) => value.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function useSecureCookies(): boolean {
  const origins = configuredOrigins();
  if (origins.length > 0) {
    // A Secure cookie is never sent over plain HTTP, so one HTTP alias in the
    // allowed set must keep the cookie transport non-secure for it to work.
    return origins.every((origin) => {
      try {
        return new URL(origin).protocol === 'https:';
      } catch {
        // Invalid origins are rejected by mutation origin checks. Keep the
        // production-safe cookie default until the installation is corrected.
        return true;
      }
    });
  }
  return process.env.NODE_ENV === 'production';
}
