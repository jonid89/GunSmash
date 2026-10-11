const FAPI = "https://frontend-api.clerk.dev";

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

export const config = {
  matcher: "/__clerk/:path*",
};

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const publicOrigin = publicOriginFrom(request, url);
  const proxyUrl = `${publicOrigin}/__clerk`;
  const fapiPath = url.pathname.replace(/^\/__clerk/, "") || "/";
  const dest = new URL(`${FAPI}${fapiPath}`);
  dest.search = url.search;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!HOP_BY_HOP.has(lower) && lower !== "host") {
      headers.set(key, value);
    }
  });
  headers.set("Host", "frontend-api.clerk.dev");
  headers.set("Accept-Encoding", "identity");
  headers.set("Clerk-Proxy-Url", proxyUrl);
  const secret = process.env.CLERK_SECRET_KEY;
  if (secret) {
    headers.set("Clerk-Secret-Key", secret);
  }
  const clientIp =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (clientIp) {
    headers.set("X-Forwarded-For", clientIp);
  }
  if (!headers.has("X-Forwarded-Host")) {
    headers.set("X-Forwarded-Host", url.host);
  }
  if (!headers.has("X-Forwarded-Proto")) {
    headers.set("X-Forwarded-Proto", url.protocol.replace(":", ""));
  }

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: "manual",
  };
  if (request.body) {
    init.body = request.body;
    Object.assign(init, { duplex: "half" });
  }

  const upstream = await fetch(dest, init);
  const outHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP.has(lower) || lower === "content-encoding" || lower === "content-length") {
      return;
    }
    if (lower === "set-cookie") {
      outHeaders.append(key, rewriteCookieDomain(value, url.hostname));
      return;
    }
    outHeaders.set(key, value);
  });
  const location = outHeaders.get("location");
  if (location) {
    try {
      const loc = new URL(location, FAPI);
      if (loc.host === "frontend-api.clerk.dev") {
        outHeaders.set("location", `${proxyUrl}${loc.pathname}${loc.search}${loc.hash}`);
      }
    } catch {
      // keep upstream Location
    }
  }
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders,
  });
}

function publicOriginFrom(request: Request, url: URL): string {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (proto && host) {
    return `${proto}://${host}`;
  }
  return url.origin;
}

function rewriteCookieDomain(cookie: string, hostname: string): string {
  return cookie.replace(/Domain=\.?frontend-api\.clerk\.dev/i, `Domain=${hostname}`);
}
