import {
  DEFAULT_ROOM_STYLE,
  FLOOR_PATTERNS,
  ROOM_FLOOR_SWATCHES,
  ROOM_WALL_SWATCHES,
  WALL_PATTERNS,
  FloorPatternId,
  WallPatternId
} from "@studiofeed/shared";

/** Catalogue-facing names for wall textures (original StudioFeed names). */
export const WALL_TEXTURE_NAMES: Record<WallPatternId, string> = {
  matte: "Acoustic Foam",
  stripes: "Plate Reverb",
  brick: "Exposed Brick",
  "wood-slats": "Warm Wood Slats",
  wainscot: "Studio Wainscot",
  geometric: "Neon Studio Grid"
};

export const FLOOR_TEXTURE_NAMES: Record<FloorPatternId, string> = {
  hardwood: "Warm Wood Planks",
  herringbone: "Studio Herringbone",
  checkerboard: "Checkered Tile",
  terrazzo: "Twirly Groove",
  concrete: "Polished Concrete",
  marble: "Veined Marble"
};

/** Likes price per texture. Starter textures (the default room) are free. */
export const WALL_TEXTURE_PRICES: Record<WallPatternId, number> = {
  matte: 0,
  stripes: 20,
  brick: 30,
  "wood-slats": 25,
  wainscot: 25,
  geometric: 35
};

export const FLOOR_TEXTURE_PRICES: Record<FloorPatternId, number> = {
  hardwood: 0,
  herringbone: 25,
  checkerboard: 20,
  terrazzo: 30,
  concrete: 20,
  marble: 35
};

export const WALL_TEXTURE_ORDER: WallPatternId[] = WALL_PATTERNS.map((p) => p.id);
export const FLOOR_TEXTURE_ORDER: FloorPatternId[] = FLOOR_PATTERNS.map((p) => p.id);
export const WALL_COLORS = ROOM_WALL_SWATCHES;
export const FLOOR_COLORS = ROOM_FLOOR_SWATCHES;

export const wallDesignKey = (p: WallPatternId) => "wall:" + p;
export const floorDesignKey = (p: FloorPatternId) => "floor:" + p;

export const STARTER_DESIGN_KEYS = [wallDesignKey(DEFAULT_ROOM_STYLE.wallPattern), floorDesignKey(DEFAULT_ROOM_STYLE.floorPattern)];

export function colorIndex(list: { hex: string }[], hex: string): number {
  const i = list.findIndex((c) => c.hex.toLowerCase() === hex.toLowerCase());
  return i;
}
