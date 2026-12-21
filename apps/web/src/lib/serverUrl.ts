const defaultServerUrl = "http://localhost:4000";

export function getServerBaseUrl(configuredUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? defaultServerUrl): string {
  return configuredUrl.trim().replace(/\/+$/, "");
}

export function serverApiUrl(path: string, configuredUrl?: string): string {
  return `${getServerBaseUrl(configuredUrl)}/api/${path.replace(/^\/+/, "")}`;
}
