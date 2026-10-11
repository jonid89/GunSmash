import { defineConfig, type ProxyOptions } from "vite";

const clerkProxy: Record<string, ProxyOptions> = {
  "/__clerk": {
    target: "https://frontend-api.clerk.dev",
    changeOrigin: true,
    secure: true,
    rewrite: (path) => path.replace(/^\/__clerk/, "") || "/",
    configure(proxy) {
      proxy.on("proxyReq", (proxyReq, req) => {
        const host = req.headers.host ?? "localhost:5173";
        const proto = host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";
        proxyReq.setHeader("Clerk-Proxy-Url", `${proto}://${host}/__clerk`);
        const secret = process.env.CLERK_SECRET_KEY;
        if (secret) {
          proxyReq.setHeader("Clerk-Secret-Key", secret);
        }
      });
    },
  },
};

export default defineConfig({
  server: {
    port: 5173,
    proxy: clerkProxy,
  },
  preview: {
    proxy: clerkProxy,
  },
});
