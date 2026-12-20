import http from "http";
import express from "express";
import cors from "cors";
import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { VENUES, ROOM_SHAPES, PROXIMITY_MAX_UNITS, DOWNVOTE_CUTOFF } from "@studiofeed/shared";
import { StudioRoom } from "./rooms/StudioRoom.js";

const PORT = Number(process.env.PORT) || 2567;
const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "studiofeed-server",
    venues: VENUES.length,
    roomShapes: ROOM_SHAPES.length,
    proximityMaxUnits: PROXIMITY_MAX_UNITS,
    downvoteCutoff: DOWNVOTE_CUTOFF
  });
});

const httpServer = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer })
});

gameServer.define("venue", StudioRoom);
gameServer.define("private_room", StudioRoom);

httpServer.listen(PORT, () => {
  console.log(`StudioFeed multiplayer server listening on http://localhost:${PORT}`);
});
