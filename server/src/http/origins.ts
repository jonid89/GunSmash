const PRODUCTION_HOSTS = new Set([
  "nomadfort.com",
  "www.nomadfort.com",
  "nomad-defense.vercel.app",
]);
const LOCAL_DEV_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const PREVIEW_HOST = /^nomad-defense([.-].+)?\.vercel\.app$/i;

export function isOriginAllowed(origin: string): boolean {
  if (process.env.NODE_ENV !== "production") {
    return true;
  }
  if (!origin) {
    return false;
  }
  if (LOCAL_DEV_ORIGINS.has(origin) || extraOrigins().has(origin)) {
    return true;
  }
  let host: string;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:") {
      return false;
    }
    host = url.hostname;
  } catch {
    return false;
  }
  return PRODUCTION_HOSTS.has(host) || PREVIEW_HOST.test(host);
}

function extraOrigins(): Set<string> {
  const raw = process.env.CORS_ORIGINS ?? "";
  return new Set(
    raw
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
  );
}
