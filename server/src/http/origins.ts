const LOCAL_DEV_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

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
  return false;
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
