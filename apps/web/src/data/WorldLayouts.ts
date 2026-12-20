import {
  AvatarConfig,
  Direction8,
  PlacedFurniture,
  RoomShapeId,
  VenueId
} from "@studiofeed/shared";
import { tileKey } from "../engine/Pathfinding";

export interface VenueProp {
  id: string;
  kind: "stage" | "speaker" | "lounge" | "palm" | "bar" | "desk-pc" | "lamp" | "plant" | "table";
  /** Lounge seat style for venue seating (defaults to "booth"). */
  seat?: "chair" | "couch" | "booth" | "lounger";
  /** Table material theme. */
  table?: "wood" | "glass" | "marble" | "teak";
  x: number;
  y: number;
  label?: string;
  sittable?: boolean;
  facing?: Direction8;
}

export interface WorldNpc {
  id: string;
  x: number;
  y: number;
  facing: Direction8;
  avatar: AvatarConfig;
  replies: string[];
  homeX: number;
  homeY: number;
  sitting?: boolean;
}

export type TileKind = "normal" | "stage" | "water" | "accent" | "dancefloor" | "sand" | "deck" | "ocean";

export interface SceneLayout {
  tiles: { x: number; y: number; kind?: TileKind }[];
  walkableTiles: Set<string>;
  spawn: { x: number; y: number };
  props: VenueProp[];
  npcs: WorldNpc[];
  deskPcTile?: { x: number; y: number };
  /** Tile directly inside the entrance door / beach gate (exit threshold). */
  doorTile: { x: number; y: number };
  /** Open-air beach venue (no enclosing walls). */
  outdoor?: boolean;
}

function isMonacoLike(venueId: VenueId) {
  return venueId === "monaco-beach" || venueId === "korea-loft";
}

export function buildVenueLayout(venueId: VenueId): SceneLayout {
  const tiles: { x: number; y: number; kind?: TileKind }[] = [];
  const blocked = new Set<string>();
  const props: VenueProp[] = [];

  const isBeach = venueId === "miami-beach" || venueId === "monaco-beach";
  const isLA = venueId === "la-rooftop";
  const isTokyo = venueId === "tokyo-lounge";
  const isKorea = venueId === "korea-loft";
  const isGermany = venueId === "germany-underground";
  const isSeattle = venueId === "seattle-underground";
  const isNY = venueId === "ny-rooftop";

  // 14 x 12 architectural cutaway diorama footprint
  const W = 14;
  const H = 12;

  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      let kind: TileKind = "normal";

      // Raised DJ / performance stage platform at back center
      if (y <= 2 && x >= 4 && x <= 9) {
        kind = "stage";
      }

      // Glowing dancefloor in Tokyo, Germany Underground, and NY Rooftop
      if ((isTokyo || isGermany) && y >= 3 && y <= 6 && x >= 3 && x <= 9) {
        kind = "dancefloor";
      } else if (isNY && y >= 3 && y <= 5 && x >= 4 && x <= 9) {
        kind = "dancefloor";
      }

      // Outdoor beaches: open ocean surf along the front shoreline, golden sand, patio deck inland
      if (isBeach) {
        // Ocean lies directly BEHIND the stage (back rows), shoreline sand in front of it
        if (y === 0 && !(x >= 4 && x <= 9)) {
          kind = "ocean";
          blocked.add(tileKey(x, y));
        } else if (y <= 2 && x >= 4 && x <= 9) {
          kind = "stage";
        } else if (x >= 2 && x <= 11 && y >= 3 && y <= 7) {
          kind = "deck";
        } else {
          kind = "sand";
        }
      } else if (isLA && y >= 7 && y <= 10 && x >= 8 && x <= 12) {
        // Sunken infinity pool pit with central island lounge
        if (!(x === 10 && y === 8)) {
          kind = "water";
          blocked.add(tileKey(x, y));
        } else {
          kind = "accent";
        }
      }

      // Accent walkway / sunlit parquet / gallery carpet zones
      if (kind === "normal") {
        if (isKorea && ((x >= 4 && x <= 9 && y >= 4 && y <= 7) || (x === 6 || x === 7) && y >= 3)) {
          kind = "accent";
        } else if (isSeattle && x >= 4 && x <= 9 && y >= 4 && y <= 7) {
          kind = "accent";
        } else if (isTokyo && y >= 8 && x >= 2 && x <= 11) {
          kind = "accent";
        } else if (isLA && x >= 2 && x <= 6 && y >= 5 && y <= 8) {
          kind = "accent";
        } else if (isBeach && y === 8) {
          kind = "accent";
        }
      }

      tiles.push({ x, y, kind });
    }
  }

  // Main DJ & live track stage
  props.push({ id: "main-stage", kind: "stage", x: 6.5, y: 1, label: "Live DJ Stage" });
  for (let sx = 4; sx <= 9; sx++) {
    blocked.add(tileKey(sx, 0));
    blocked.add(tileKey(sx, 1));
  }

  // Stage speakers flanking the booth
  props.push({ id: "spk-left", kind: "speaker", x: 3, y: 1, facing: "SE" });
  props.push({ id: "spk-right", kind: "speaker", x: 10, y: 1, facing: "SW" });
  blocked.add(tileKey(3, 1));
  blocked.add(tileKey(10, 1));

  // Cohesive lounge seating groups: couches + chairs facing inward around a central table
  type SeatStyle = "chair" | "couch" | "booth" | "lounger";
  const tableMat: NonNullable<VenueProp["table"]> = isBeach
    ? "teak"
    : isLA || isSeattle
    ? "wood"
    : isMonacoLike(venueId)
    ? "marble"
    : "glass";
  const couchStyle: SeatStyle = isBeach ? "couch" : "couch";
  const chairStyle: SeatStyle = "chair";
  const groups: { table: [number, number]; seats: [number, number, Direction8, SeatStyle][] }[] = [
    // Left lounge group
    {
      table: [2, 6],
      seats: [
        [2, 5, "SW", couchStyle],
        [2, 7, "NE", chairStyle],
        [1, 6, "SE", chairStyle],
        [3, 6, "NW", chairStyle]
      ]
    },
    // Right lounge group (kept clear of the LA infinity pool)
    isLA
      ? {
          table: [11, 5],
          seats: [
            [11, 4, "SW", couchStyle],
            [10, 5, "SE", chairStyle],
            [12, 5, "NW", chairStyle],
            [11, 6, "NE", chairStyle]
          ]
        }
      : {
          table: [11, 6],
          seats: [
            [11, 5, "SW", couchStyle],
            [11, 7, "NE", chairStyle],
            [10, 6, "SE", chairStyle],
            [12, 6, "NW", chairStyle]
          ]
        },
    // Front lounge group (on the sand for beaches, with loungers facing the ocean)
    isBeach
      ? {
          table: [6, 8],
          seats: [
            [5, 8, "NE", "lounger"],
            [7, 8, "NW", "lounger"],
            [6, 7, "SW", couchStyle]
          ]
        }
      : {
          table: [7, 10],
          seats: [
            [7, 9, "SW", couchStyle],
            [7, 11, "NE", chairStyle],
            [6, 10, "SE", chairStyle],
            [8, 10, "NW", chairStyle]
          ]
        }
  ];
  groups.forEach((g, gi) => {
    props.push({ id: "table-" + gi, kind: "table", x: g.table[0], y: g.table[1], table: tableMat });
    blocked.add(tileKey(g.table[0], g.table[1]));
    g.seats.forEach(([sx, sy, dir, style], si) => {
      props.push({ id: "lounge-" + gi + "-" + si, kind: "lounge", x: sx, y: sy, sittable: true, facing: dir, seat: style });
      blocked.add(tileKey(sx, sy));
    });
  });

  // Bar / listening counter
  const barPos = isKorea ? { x: 12, y: 2 } : isTokyo ? { x: 12, y: 3 } : { x: 12, y: 2 };
  props.push({ id: "bar-1", kind: "bar", x: barPos.x, y: barPos.y });
  blocked.add(tileKey(barPos.x, barPos.y));

  // Palms on beaches & LA rooftop; ambient studio lamps & potted plants in indoor venues
  if (isBeach || isLA) {
    props.push({ id: "palm-1", kind: "palm", x: 1, y: 2 });
    props.push({ id: "palm-2", kind: "palm", x: 12, y: isBeach ? 7 : 5 });
    blocked.add(tileKey(1, 2));
    blocked.add(tileKey(12, isBeach ? 7 : 5));
  } else {
    props.push({ id: "lamp-1", kind: "lamp", x: 1, y: 2 });
    props.push({ id: "lamp-2", kind: "lamp", x: 12, y: 9 });
    props.push({ id: "plant-1", kind: "plant", x: 1, y: 9 });
    blocked.add(tileKey(1, 2));
    blocked.add(tileKey(12, 9));
    blocked.add(tileKey(1, 9));
  }

  const walkableTiles = new Set<string>();
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (!blocked.has(k)) walkableTiles.add(k);
  }

  const npcs = buildVenueNpcs(venueId);

  return {
    tiles,
    walkableTiles,
    spawn: { x: 6, y: 6 },
    props,
    npcs,
    doorTile: { x: 0, y: 3 },
    outdoor: isBeach
  };
}

function buildVenueNpcs(venueId: VenueId): WorldNpc[] {
  if (venueId === "tokyo-lounge") {
    return [
      {
        id: "npc-kenji",
        x: 5,
        y: 5,
        homeX: 5,
        homeY: 5,
        facing: "SE",
        avatar: {
          displayName: "Kenji",
          gender: "male",
          clothingId: "m-berlin-tech",
          hairStyle: "wavy",
          hairColor: "#18181b",
          bodySize: "slim",
          faceStyle: "classic",
          skinTone: "#fde2cf",
          glasses: "round-wire",
          jewelry: "silver-chain"
        },
        replies: [
          "Shibuya synth set is about to peak — jump on the dancefloor!",
          "Drop a 30s electronic beat on stage and I'll smash 👍!",
          "Try the Dance or Hop buttons while the floor lights pulse!"
        ]
      },
      {
        id: "npc-sora",
        x: 8,
        y: 5,
        homeX: 8,
        homeY: 5,
        facing: "SW",
        avatar: {
          displayName: "Sora",
          gender: "female",
          clothingId: "f-cyber-glam",
          hairStyle: "buns",
          hairColor: "#2d343d",
          bodySize: "slim",
          faceStyle: "expressive",
          skinTone: "#fde2cf",
          hat: "headphones",
          jewelry: "hoop-earrings"
        },
        replies: [
          "Love the neon cyan glow in Tokyo Electric Lounge!",
          "Proximity chat keeps our little corner cozy — 2 units max.",
          "Tap any lounge booth to sit and chill between tracks!"
        ]
      },
      {
        id: "npc-hana",
        x: 4,
        y: 8,
        homeX: 4,
        homeY: 8,
        facing: "NE",
        avatar: {
          displayName: "Hana",
          gender: "female",
          clothingId: "f-cropped-neon",
          hairStyle: "bob",
          hairColor: "#4a2535",
          bodySize: "athletic",
          faceStyle: "friendly",
          skinTone: "#f3c6a5"
        },
        replies: [
          "Just unlocked the Globe Pod Speaker for my V-Shape studio!",
          "Wave hello or drop a ❤️ emote if you're vibing!"
        ]
      },
      {
        id: "npc-ren",
        x: 9,
        y: 7,
        homeX: 9,
        homeY: 7,
        facing: "W",
        avatar: {
          displayName: "Ren",
          gender: "male",
          clothingId: "m-bomber-gold",
          hairStyle: "fade",
          hairColor: "#b8b4ae",
          bodySize: "athletic",
          faceStyle: "classic",
          skinTone: "#f3c6a5",
          facialHair: "stubble",
          hat: "beanie"
        },
        replies: [
          "That elevated balcony DJ booth sounds unreal.",
          "Over 10 downvotes cuts a track right off — keep it bouncy!"
        ]
      }
    ];
  }

  if (venueId === "korea-loft") {
    return [
      {
        id: "npc-minjun",
        x: 5,
        y: 6,
        homeX: 5,
        homeY: 6,
        facing: "SE",
        avatar: {
          displayName: "Minjun",
          gender: "male",
          clothingId: "m-monaco-blazer",
          hairStyle: "wavy",
          hairColor: "#18181b",
          bodySize: "athletic",
          faceStyle: "friendly",
          skinTone: "#fde2cf",
          glasses: "rimless",
          jewelry: "chain-watch"
        },
        replies: [
          "Welcome to Korea Sound Loft in Hongdae! Love these sunlit arches.",
          "Play your own 30-second K-groove on stage — every 👍 is +1 Like!"
        ]
      },
      {
        id: "npc-jiwoo",
        x: 8,
        y: 6,
        homeX: 8,
        homeY: 6,
        facing: "SW",
        avatar: {
          displayName: "Jiwoo",
          gender: "female",
          clothingId: "f-riviera-chic",
          hairStyle: "long",
          hairColor: "#452414",
          bodySize: "slim",
          faceStyle: "dreamy",
          skinTone: "#fde2cf",
          hat: "bucket-hat",
          jewelry: "pearl-necklace"
        },
        replies: [
          "The golden hour light shafts across the loft floor are so cozy.",
          "I decorated my private room with the Gold Record Plaque and Cube Lamp!"
        ]
      },
      {
        id: "npc-tae",
        x: 4,
        y: 8,
        homeX: 4,
        homeY: 8,
        facing: "NE",
        avatar: {
          displayName: "Tae",
          gender: "male",
          clothingId: "m-street-hoodie",
          topStyle: "sweater",
          topColor: "#264a3b",
          bottomStyle: "trousers",
          bottomColor: "#1f2530",
          shoeStyle: "chelsea",
          shoeColor: "#3a2518",
          hairStyle: "slick",
          hairColor: "#18181b",
          bodySize: "broad",
          faceStyle: "classic",
          skinTone: "#f3c6a5",
          facialHair: "goatee",
          glasses: "aviators"
        },
        replies: [
          "Pull up to the marble listening bar or grab a velvet booth!",
          "Try waving or hopping — the crowd loves the energy."
        ]
      },
      {
        id: "npc-seoyeon",
        x: 9,
        y: 8,
        homeX: 9,
        homeY: 8,
        facing: "NW",
        avatar: {
          displayName: "Seoyeon",
          gender: "female",
          clothingId: "f-sunset-dress",
          topStyle: "cropped",
          topColor: "#b5583a",
          bottomStyle: "skirt",
          bottomColor: "#4a271b",
          shoeStyle: "platform",
          shoeColor: "#181a20",
          hairStyle: "ponytail",
          hairColor: "#9a3412",
          bodySize: "curvy",
          faceStyle: "expressive",
          skinTone: "#f3c6a5"
        },
        replies: [
          "Just saved 3 new tracks in my Studio PC! Who's up next on stage?",
          "Only folks within 1–2 units can hear us right here."
        ]
      }
    ];
  }

  return [
    {
      id: "npc-maya",
      x: 5,
      y: 5,
      homeX: 5,
      homeY: 5,
      facing: "SE",
      avatar: {
        displayName: "Maya",
        gender: "female",
        clothingId: "f-cropped-neon",
        topStyle: "cropped",
        topColor: "#a84a62",
        bottomStyle: "wideleg",
        bottomColor: "#283040",
        shoeStyle: "runners",
        shoeColor: "#ece9e2",
        hairStyle: "buns",
        hairColor: "#3e2723",
        bodySize: "slim",
        faceStyle: "expressive",
        skinTone: "#d89b6a",
        glasses: "cat-eye",
        jewelry: "hoop-earrings"
      },
      replies: [
        "Love the vibe here! Step within 2 tiles so we can hear each other.",
        "Drop a 30-second track from your Phone — I'll upvote it!",
        "Have you checked out Tokyo Electric Lounge and Korea Sound Loft yet?"
      ]
    },
    {
      id: "npc-devon",
      x: 8,
      y: 5,
      homeX: 8,
      homeY: 5,
      facing: "SW",
      avatar: {
        displayName: "Devon",
        gender: "male",
        clothingId: "m-bomber-gold",
        topStyle: "bomber",
        topColor: "#23262d",
        bottomStyle: "cargo",
        bottomColor: "#4b553f",
        shoeStyle: "hightops",
        shoeColor: "#1e222a",
        hairStyle: "fade",
        hairColor: "#18181b",
        bodySize: "athletic",
        faceStyle: "classic",
        skinTone: "#864e2c",
        facialHair: "full-beard",
        hat: "snapback",
        jewelry: "gold-chain"
      },
      replies: [
        "Just made a sick 808 loop on my Studio PC. Ready for the stage!",
        "Every upvote adds +1 Like to your balance. Over 10 downvotes cuts the track!",
        "Try the Dance button when a track drops!"
      ]
    },
    {
      id: "npc-chloe",
      x: 4,
      y: 7,
      homeX: 4,
      homeY: 7,
      facing: "NE",
      avatar: {
        displayName: "Chloe",
        gender: "female",
        clothingId: "f-riviera-chic",
        topStyle: "blazer",
        topColor: "#ebe6dc",
        bottomStyle: "jeans",
        bottomColor: "#2e4566",
        shoeStyle: "loafers",
        shoeColor: "#4a2e1f",
        hairStyle: "long",
        hairColor: "#c8a265",
        bodySize: "curvy",
        faceStyle: "friendly",
        skinTone: "#fde2cf",
        hat: "fedora",
        jewelry: "gold-studs"
      },
      replies: [
        "I just furnished my Large V-Shape penthouse with the Turntable Rack and Cube Lamps!",
        "Tap any lounge seat to sit down and hang out.",
        "Proximity chat keeps crowds feeling super natural."
      ]
    },
    {
      id: "npc-kai",
      x: 9,
      y: 6,
      homeX: 9,
      homeY: 6,
      facing: "W",
      avatar: {
        displayName: "Kai",
        gender: "male",
        clothingId: "m-miami-linen",
        topStyle: "linen",
        topColor: "#3482b8",
        bottomStyle: "shorts",
        bottomColor: "#cbbba2",
        shoeStyle: "slides",
        shoeColor: "#343a46",
        hairStyle: "wavy",
        hairColor: "#29323c",
        bodySize: "broad",
        faceStyle: "classic",
        skinTone: "#b57445",
        facialHair: "mustache",
        hat: "headphones"
      },
      replies: [
        venueId === "germany-underground"
          ? "Berlin sub bass is shaking the concrete arches!"
          : venueId === "miami-beach"
          ? "Ocean breeze + electronic synth = perfection."
          : venueId === "seattle-underground"
          ? "Warm brick cellar acoustics are unbeatable."
          : venueId === "la-rooftop"
          ? "Golden hour by the sunken infinity pool!"
          : "Great crowd tonight — hop up on stage and spin a beat!"
      ]
    }
  ];
}

export function buildPrivateRoomLayout(
  shape: RoomShapeId,
  placedFurniture: PlacedFurniture[],
  floorDecalIds: Set<string>
): SceneLayout {
  const tiles: { x: number; y: number; kind?: TileKind }[] = [];

  if (shape === "square") {
    // 10 x 10
    for (let x = 0; x < 10; x++) {
      for (let y = 0; y < 10; y++) {
        tiles.push({ x, y, kind: "normal" });
      }
    }
  } else if (shape === "medium-rect") {
    // 10 x 15
    for (let x = 0; x < 10; x++) {
      for (let y = 0; y < 15; y++) {
        tiles.push({ x, y, kind: "normal" });
      }
    }
  } else {
    // Large V-Shape: two connected isometric wings forming an unmistakable notched V-shape studio diorama
    const seen = new Set<string>();
    for (let x = 0; x < 15; x++) {
      for (let y = 0; y < 7; y++) {
        seen.add(tileKey(x, y));
        tiles.push({ x, y, kind: "normal" });
      }
    }
    for (let x = 0; x < 7; x++) {
      for (let y = 7; y < 15; y++) {
        const k = tileKey(x, y);
        if (!seen.has(k)) {
          seen.add(k);
          tiles.push({ x, y, kind: "normal" });
        }
      }
    }
  }

  // Every private room includes a personal Desk + Studio PC
  const deskPcTile = { x: 2, y: 1 };
  const props: VenueProp[] = [
    { id: "studio-desk-pc", kind: "desk-pc", x: deskPcTile.x, y: deskPcTile.y, label: "Studio PC", facing: "SE" }
  ];

  const blocked = new Set<string>([tileKey(deskPcTile.x, deskPcTile.y)]);
  for (const furn of placedFurniture) {
    if (!floorDecalIds.has(furn.itemId)) {
      blocked.add(tileKey(furn.x, furn.y));
    }
  }

  const walkableTiles = new Set<string>();
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (!blocked.has(k)) walkableTiles.add(k);
  }

  return {
    tiles,
    walkableTiles,
    spawn: { x: 4, y: 4 },
    props,
    npcs: [],
    deskPcTile,
    doorTile: { x: 0, y: 3 }
  };
}
