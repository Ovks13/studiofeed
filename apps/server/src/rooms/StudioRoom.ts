import { Room, Client, ServerError } from "colyseus";
import {
  DOWNVOTE_CUTOFF,
  TRACK_MAX_SECONDS,
  isWithinProximity,
  RoomAccessMode
} from "@studiofeed/shared";
import {
  StudioRoomState,
  PlayerState,
  FurniturePlacementState,
  TrackQueueItem,
  ActiveTrackState
} from "../schema/StudioState.js";

interface RoomOptions {
  roomKind?: "venue" | "private";
  venueOrShapeId?: string;
  ownerId?: string;
  accessMode?: RoomAccessMode;
  passcode?: string;
  vipGuestList?: string[];
  friendsList?: string[];
  capacityLimit?: number;
}

interface JoinOptions {
  userId?: string;
  displayName?: string;
  passcode?: string;
  avatar?: Partial<PlayerState>;
}

export class StudioRoom extends Room<StudioRoomState> {
  private passcode = "";
  private vipGuestList = new Set<string>();
  private friendsList = new Set<string>();
  private approvedDoorbellUsers = new Set<string>();
  private activeVotes = new Map<string, "up" | "down">();
  private trackTimer?: ReturnType<typeof setTimeout>;

  onCreate(options: RoomOptions) {
    this.setState(new StudioRoomState());
    this.state.roomKind = options.roomKind ?? "venue";
    this.state.venueOrShapeId = options.venueOrShapeId ?? "bangkok-nightlife";
    this.state.ownerId = options.ownerId ?? "";
    this.state.accessMode = options.accessMode ?? "open";
    this.state.capacityLimit = options.capacityLimit ?? 25;
    this.maxClients = this.state.capacityLimit;

    this.passcode = options.passcode ?? "";
    (options.vipGuestList ?? []).forEach((id) => this.vipGuestList.add(id.toLowerCase()));
    (options.friendsList ?? []).forEach((id) => this.friendsList.add(id.toLowerCase()));

    // 8-direction movement
    this.onMessage("move", (client, data: { x: number; y: number; facing?: string }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.x = Math.max(0, Math.min(24, Number(data.x) || 0));
      player.y = Math.max(0, Math.min(24, Number(data.y) || 0));
      if (data.facing) player.facing = data.facing;
    });

    // Server-enforced 1–2 unit proximity chat
    this.onMessage("proximity_chat", (client, data: { text: string }) => {
      const sender = this.state.players.get(client.sessionId);
      const text = (data?.text ?? "").trim().slice(0, 240);
      if (!sender || !text) return;

      const payload = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderId: client.sessionId,
        senderName: sender.displayName,
        text,
        timestamp: Date.now()
      };

      let recipients = 0;
      for (const targetClient of this.clients) {
        const targetPlayer = this.state.players.get(targetClient.sessionId);
        if (!targetPlayer) continue;
        if (targetClient.sessionId === client.sessionId) {
          continue;
        }
        if (isWithinProximity(sender.x, sender.y, targetPlayer.x, targetPlayer.y)) {
          targetClient.send("proximity_chat", payload);
          recipients += 1;
        }
      }

      // Always echo back to sender with exact count of listeners within 1–2 units
      client.send("proximity_chat", { ...payload, heardByCount: recipients });
    });

    // Queue a 30-second max track on the live DJ stage / room stereo
    this.onMessage("queue_track", (client, data: {
      trackId: string;
      title: string;
      packId: string;
      bpm: number;
      durationSec: number;
      patternJson: string;
    }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;

      const item = new TrackQueueItem();
      item.trackId = data.trackId || `trk-${Date.now()}`;
      item.title = (data.title || "Untitled Beat").slice(0, 48);
      item.authorSessionId = client.sessionId;
      item.authorName = player.displayName;
      item.packId = data.packId || "electronic";
      item.bpm = Math.max(70, Math.min(160, Number(data.bpm) || 120));
      item.durationSec = Math.max(5, Math.min(TRACK_MAX_SECONDS, Number(data.durationSec) || TRACK_MAX_SECONDS));
      item.patternJson = data.patternJson || "[]";

      this.state.djQueue.push(item);
      if (!this.state.activeTrack.trackId) {
        this.startNextTrack();
      }
    });

    // Live Upvote / Downvote voting (>10 downvotes ends track immediately; +1 Like per upvote)
    this.onMessage("vote_track", (client, data: { vote: "up" | "down" }) => {
      const active = this.state.activeTrack;
      if (!active.trackId) return;
      if (data.vote !== "up" && data.vote !== "down") return;

      const prev = this.activeVotes.get(client.sessionId);
      if (prev === data.vote) return;

      if (prev === "up") active.upvotes = Math.max(0, active.upvotes - 1);
      if (prev === "down") active.downvotes = Math.max(0, active.downvotes - 1);

      this.activeVotes.set(client.sessionId, data.vote);

      if (data.vote === "up") {
        active.upvotes += 1;
        const author = this.state.players.get(active.authorSessionId);
        if (author) {
          author.likes += 1;
        }
      } else {
        active.downvotes += 1;
        if (active.downvotes > DOWNVOTE_CUTOFF) {
          this.broadcast("track_ended", {
            reason: "downvotes",
            title: active.title,
            downvotes: active.downvotes
          });
          this.endCurrentTrack();
        }
      }
    });

    // Private room furniture placement
    this.onMessage("place_furniture", (client, data: {
      instanceId: string;
      itemId: string;
      x: number;
      y: number;
      rotation: number;
    }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || this.state.roomKind !== "private") return;
      if (this.state.ownerId && player.userId !== this.state.ownerId) return;

      const item = new FurniturePlacementState();
      item.instanceId = data.instanceId || `furn-${Date.now()}`;
      item.itemId = data.itemId;
      item.x = data.x;
      item.y = data.y;
      item.rotation = data.rotation % 4;
      this.state.furniture.set(item.instanceId, item);
    });

    this.onMessage("remove_furniture", (client, data: { instanceId: string }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || this.state.roomKind !== "private") return;
      if (this.state.ownerId && player.userId !== this.state.ownerId) return;
      this.state.furniture.delete(data.instanceId);
    });

    // Doorbell approval by room owner
    this.onMessage("approve_doorbell", (client, data: { userId: string }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || player.userId !== this.state.ownerId) return;
      if (data.userId) {
        this.approvedDoorbellUsers.add(data.userId.toLowerCase());
      }
    });
  }

  onAuth(_client: Client, options: JoinOptions) {
    if (this.state.roomKind !== "private") return true;
    const userId = (options.userId ?? "").toLowerCase();
    const isOwner = this.state.ownerId && userId === this.state.ownerId.toLowerCase();
    if (isOwner) return true;

    if (this.clients.length >= this.state.capacityLimit) {
      throw new ServerError(403, "Room is at capacity.");
    }

    switch (this.state.accessMode as RoomAccessMode) {
      case "open":
        return true;
      case "friends":
        if (!this.friendsList.has(userId)) {
          throw new ServerError(403, "Friends Only room.");
        }
        return true;
      case "passcode":
        if (!options.passcode || options.passcode !== this.passcode) {
          throw new ServerError(403, "Invalid room passcode.");
        }
        return true;
      case "vip":
        if (!this.vipGuestList.has(userId)) {
          throw new ServerError(403, "VIP Guest List required.");
        }
        return true;
      case "doorbell":
        if (!this.approvedDoorbellUsers.has(userId)) {
          this.broadcast("doorbell_ring", { userId, displayName: options.displayName ?? "Guest" });
          throw new ServerError(403, "Doorbell rung — waiting for owner approval.");
        }
        return true;
      default:
        return true;
    }
  }

  onJoin(client: Client, options: JoinOptions) {
    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.userId = options.userId ?? client.sessionId;
    player.displayName = (options.displayName ?? "Producer").slice(0, 24);
    player.x = 4 + Math.floor(Math.random() * 3);
    player.y = 4 + Math.floor(Math.random() * 3);
    if (options.avatar) {
      if (options.avatar.gender) player.gender = options.avatar.gender;
      if (options.avatar.clothingId) player.clothingId = options.avatar.clothingId;
      if (options.avatar.hairStyle) player.hairStyle = options.avatar.hairStyle;
      if (options.avatar.hairColor) player.hairColor = options.avatar.hairColor;
      if (options.avatar.bodySize) player.bodySize = options.avatar.bodySize;
      if (options.avatar.faceStyle) player.faceStyle = options.avatar.faceStyle;
      if (options.avatar.skinTone) player.skinTone = options.avatar.skinTone;
    }
    this.state.players.set(client.sessionId, player);
  }

  onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    this.activeVotes.delete(client.sessionId);
  }

  onDispose() {
    if (this.trackTimer) clearTimeout(this.trackTimer);
  }

  private startNextTrack() {
    if (this.trackTimer) clearTimeout(this.trackTimer);
    this.activeVotes.clear();

    const next = this.state.djQueue.shift();
    if (!next) {
      this.state.activeTrack = new ActiveTrackState();
      return;
    }

    const active = new ActiveTrackState();
    active.trackId = next.trackId;
    active.title = next.title;
    active.authorSessionId = next.authorSessionId;
    active.authorName = next.authorName;
    active.packId = next.packId;
    active.bpm = next.bpm;
    active.durationSec = Math.min(TRACK_MAX_SECONDS, next.durationSec);
    active.startedAt = Date.now();
    active.upvotes = 0;
    active.downvotes = 0;
    active.patternJson = next.patternJson;
    this.state.activeTrack = active;

    this.trackTimer = setTimeout(() => {
      this.broadcast("track_ended", { reason: "completed", title: active.title });
      this.endCurrentTrack();
    }, active.durationSec * 1000);
  }

  private endCurrentTrack() {
    if (this.trackTimer) clearTimeout(this.trackTimer);
    this.startNextTrack();
  }
}
