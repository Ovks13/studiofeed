import { FURNITURE_CATALOG, FurnitureItem } from "@studiofeed/shared";

export interface FurnitureCollection {
  id: string;
  title: string;
  blurb: string;
  accent: string;
  itemIds: string[];
}

/**
 * Themed catalogue pages. Every purchasable item in FURNITURE_CATALOG appears on
 * exactly one page; each style theme (Retro, Mid-Century, Modern) gets its own page with the complete 9-piece matching set; decor, studio gear and dividers follow.
 */
export const FURNITURE_COLLECTIONS: FurnitureCollection[] = [
  {
    id: "studio-essentials",
    title: "STUDIO ESSENTIALS",
    blurb:
      "Authentic-looking studio equipment helps you look more professional and gets your creative juices flowing.",
    accent: "#22d3ee",
    itemIds: [
      "gear-rack-tech",
      "sampler-vinyl-rack",
      "monitor-speakers",
      "mic-stand-studio",
      "cables-wires",
      "oscilloscope-monitor",
      "lamp-studio-desk",
      "cd-stack-blank"
    ]
  },
  {
    id: "retro",
    title: "RETRO COLLECTION",
    blurb:
      "The complete 9-piece Retro set: shag velvet couch, corduroy sofa, lounge chair, chrome diner stool, record side table, kidney coffee table, pastel fridge, mini fridge, and wood-grain hi-fi speaker.",
    accent: "#f59e0b",
    itemIds: [
      "couch-retro-velvet",
      "couch-retro",
      "chair-retro",
      "stool-retro",
      "sidetable-retro",
      "coffeetable-retro",
      "fridge-retro",
      "minifridge-retro",
      "speaker-retro"
    ]
  },
  {
    id: "mid-century",
    title: "MID-CENTURY COLLECTION",
    blurb:
      "The complete 9-piece Mid-Century set: tufted couch, walnut frame sofa, shell chair, walnut counter stool, tapered side table, walnut slab coffee table, brass-trim fridge, mini fridge, and woven-grille speaker.",
    accent: "#14b8a6",
    itemIds: [
      "couch-mid",
      "couch-booth",
      "chair-mid",
      "stool-mid",
      "sidetable-mid",
      "coffeetable-mid",
      "fridge-mid",
      "minifridge-mid",
      "speaker-mid"
    ]
  },
  {
    id: "modern",
    title: "MODERN COLLECTION",
    blurb:
      "The complete 9-piece Modern set: modular couch, low-profile sectional sofa, sculpted accent chair, studio stool, glass & chrome side table, matte-slate coffee table, smart fridge, LED mini fridge, and monolith studio monitor.",
    accent: "#38bdf8",
    itemIds: [
      "couch-modern",
      "sofa-modern",
      "chair-modern",
      "stool-modern",
      "sidetable-modern",
      "coffeetable-modern",
      "fridge-modern",
      "minifridge-modern",
      "speaker-modern"
    ]
  },
  {
    id: "dividers-decor",
    title: "DIVIDERS & DECOR",
    blurb:
      "Rotatable room dividers, the Studio PC beat-making desk, and the turntable & amp rack, plus glowing lamps, rugs, plants, and framed prints to finish your studio.",
    accent: "#a855f7",
    itemIds: [
      "divider-half",
      "divider-full",
      "studio-desk-pc",
      "speaker-rack",
      "lamp-cube",
      "lamp-mid",
      "lamp-uplight",
      "rug-retro"
    ]
  },
  {
    id: "studio-decor",
    title: "DIVIDERS & DECOR",
    blurb:
      "More studio decor: sunburst, Bauhaus, and velvet rugs, studio palms, monstera and ficus planters, and vinyl, jazz, and holo synth prints.",
    accent: "#fb923c",
    itemIds: [
      "rug-mid",
      "rug-modern",
      "plant-retro",
      "plant-mid",
      "plant-modern",
      "poster-retro",
      "poster-mid",
      "poster-modern"
    ]
  }
];

const BY_ID = new Map(FURNITURE_CATALOG.map((f) => [f.id, f]));

export function collectionItems(c: FurnitureCollection): FurnitureItem[] {
  return c.itemIds.map((id) => BY_ID.get(id)).filter((f): f is FurnitureItem => Boolean(f));
}

// Safety net: any catalog item not explicitly assigned lands on the last page.
const assigned = new Set(FURNITURE_COLLECTIONS.flatMap((c) => c.itemIds));
const missing = FURNITURE_CATALOG.filter((f) => !assigned.has(f.id)).map((f) => f.id);
if (missing.length) FURNITURE_COLLECTIONS[FURNITURE_COLLECTIONS.length - 1].itemIds.push(...missing);
