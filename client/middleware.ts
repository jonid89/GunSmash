const FAPI = "https://frontend-api.clerk.dev";

export const config = {
  matcher: "/__clerk/:path*",
};

export default async function middleware(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const fapiPath = url.pathname.replace(/^\/__clerk/, "") || "/";
  const dest = `${FAPI}${fapiPath}${url.search}`;
  const proxyUrl = `${url.origin}/__clerk`;
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.set("Clerk-Proxy-Url", proxyUrl);
  const secret = process.env.CLERK_SECRET_KEY;
  if (secret) {
    headers.set("Clerk-Secret-Key", secret);
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    headers.set("X-Forwarded-For", forwarded.split(",")[0]!.trim());
  }

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
    Object.assign(init, { duplex: "half" });
  }

  const upstream = await fetch(dest, init);
  const outHeaders = new Headers(upstream.headers);
  const location = outHeaders.get("location");
  if (location?.startsWith(FAPI)) {
    outHeaders.set("location", location.replace(FAPI, proxyUrl));
  }
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders,
  });
}
