export function getAuthCallbackUrl(
  next: string | null,
  currentOrigin: string,
  configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL
): string {
  const origin = configuredSiteUrl ? new URL(configuredSiteUrl).origin : currentOrigin;
  const callbackUrl = new URL("/auth/callback", origin);
  if (next) callbackUrl.searchParams.set("next", next);
  return callbackUrl.toString();
}
