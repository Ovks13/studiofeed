import { Schema, MapSchema, ArraySchema, type } from "@colyseus/schema";

export class PlayerState extends Schema {
  @type("string") sessionId: string = "";
  @type("string") userId: string = "";
  @type("string") displayName: string = "Guest";
  @type("number") x: number = 4;
  @type("number") y: number = 4;
  @type("string") facing: string = "S";
  @type("number") likes: number = 50;
  @type("string") gender: string = "male";
  @type("string") clothingId: string = "m-street-hoodie";
  @type("string") hairStyle: string = "fade";
  @type("string") hairColor: string = "#18181b";
  @type("string") bodySize: string = "athletic";
  @type("string") faceStyle: string = "friendly";
  @type("string") skinTone: string = "#d89b6a";
}

export class FurniturePlacementState extends Schema {
  @type("string") instanceId: string = "";
  @type("string") itemId: string = "";
  @type("number") x: number = 0;
  @type("number") y: number = 0;
  @type("number") rotation: number = 0;
}

export class TrackQueueItem extends Schema {
  @type("string") trackId: string = "";
  @type("string") title: string = "";
  @type("string") authorSessionId: string = "";
  @type("string") authorName: string = "";
  @type("string") packId: string = "electronic";
  @type("number") bpm: number = 120;
  @type("number") durationSec: number = 30;
  @type("string") patternJson: string = "[]";
}

export class ActiveTrackState extends Schema {
  @type("string") trackId: string = "";
  @type("string") title: string = "";
  @type("string") authorSessionId: string = "";
  @type("string") authorName: string = "";
  @type("string") packId: string = "electronic";
  @type("number") bpm: number = 120;
  @type("number") durationSec: number = 30;
  @type("number") startedAt: number = 0;
  @type("number") upvotes: number = 0;
  @type("number") downvotes: number = 0;
  @type("string") patternJson: string = "[]";
}

export class StudioRoomState extends Schema {
  @type("string") roomKind: string = "venue"; // "venue" | "private"
  @type("string") venueOrShapeId: string = "bangkok-nightlife";
  @type("string") ownerId: string = "";
  @type("string") accessMode: string = "open"; // open | friends | passcode | doorbell | vip
  @type("number") capacityLimit: number = 25;
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: FurniturePlacementState }) furniture = new MapSchema<FurniturePlacementState>();
  @type([TrackQueueItem]) djQueue = new ArraySchema<TrackQueueItem>();
  @type(ActiveTrackState) activeTrack = new ActiveTrackState();
}
