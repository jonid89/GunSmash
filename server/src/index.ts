import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { loadServerEnv } from "./env.js";
import { isOriginAllowed } from "./http/origins.js";
import { GameRoom } from "./rooms/GameRoom.js";

loadServerEnv();

const port = Number(process.env.PORT) || 2567;

const gameServer = new Server({
  transport: new WebSocketTransport({
    beforeUpgrade: (request) => {
      const origin = request.headers.get("origin") ?? "";
      if (!isOriginAllowed(origin)) {
        console.warn("origin rejected", {
          origin: origin || "(none)",
          path: request.url,
          nodeEnv: process.env.NODE_ENV ?? "(unset)",
        });
        return new Response("origin not allowed", { status: 403 });
      }
    },
  }),
  express: (app) => {
    app.get("/health", (_req, res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.json({ ok: true });
    });
    app.use((req, res, next) => {
      const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
      if (isOriginAllowed(origin)) {
        if (origin) {
          res.setHeader("Access-Control-Allow-Origin", origin);
          res.setHeader("Vary", "Origin");
        } else {
          res.setHeader("Access-Control-Allow-Origin", "*");
        }
      }
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, Client-Id",
      );
      if (req.method === "OPTIONS") {
        res.status(204).end();
        return;
      }
      next();
    });
  },
});

gameServer.define("game", GameRoom);

await gameServer.listen(port);
process.send?.("ready");
console.log(`Colyseus listening on ws://0.0.0.0:${port}`);
console.log(`auth, clerk secret: ${process.env.CLERK_SECRET_KEY?.trim() ? "set" : "missing"}`);
