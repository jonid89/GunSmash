import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { GameRoom } from "./rooms/GameRoom.js";

const PORT = 2567;

const gameServer = new Server({
  transport: new WebSocketTransport(),
  express: (app) => {
    app.use((_req, res, next) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization",
      );
      next();
    });
  },
});

gameServer.define("game", GameRoom);

await gameServer.listen(PORT);
console.log(`Colyseus listening on ws://localhost:${PORT}`);
