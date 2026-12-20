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
 * exactly one page; eras with more than 8 pieces are split into balanced pages.
 */
export const FURNITURE_COLLECTIONS: FurnitureCollection[] = [
  {
    id: "retro-lounge",
    title: "RETRO COLLECTION",
    blurb:
      "Warm velvet seating, glowing cube lamps, sunburst weaves, and throwback lounge pieces built for late-night sessions.",
    accent: "#f59e0b",
    itemIds: ["chair-retro", "couch-retro", "lamp-cube", "rug-retro", "plant-retro"]
  },
  {
    id: "retro-studio",
    title: "RETRO STUDIO COLLECTION",
    blurb:
      "Vintage hi-fi monitors, pastel chrome fridges, and framed soundwave prints for a classic studio corner.",
    accent: "#fb923c",
    itemIds: ["speaker-retro", "fridge-retro", "minifridge-retro", "poster-retro"]
  },
  {
    id: "mid-century-lounge",
    title: "MID-CENTURY LOUNGE COLLECTION",
    blurb:
      "Sculpted walnut shells, clean tapered legs, and warm architectural lines for a relaxed listening lounge.",
    accent: "#14b8a6",
    itemIds: ["chair-mid", "couch-mid", "couch-booth", "lamp-mid", "plant-mid"]
  },
  {
    id: "mid-century-studio",
    title: "MID-CENTURY STUDIO COLLECTION",
    blurb:
      "Sculptural pod speakers, walnut-and-brass appliances, Bauhaus weaves, and Swiss-grid jazz prints.",
    accent: "#d4a359",
    itemIds: ["speaker-mid", "fridge-mid", "minifridge-mid", "rug-mid", "poster-mid"]
  },
  {
    id: "modern",
    title: "MODERN COLLECTION",
    blurb:
      "Sleek chrome, matte slate, neon accents, and contemporary lounge builds for a polished studio loft.",
    accent: "#38bdf8",
    itemIds: [
      "chair-modern",
      "couch-modern",
      "fridge-modern",
      "minifridge-modern",
      "rug-modern",
      "poster-modern",
      "lamp-uplight",
      "plant-modern"
    ]
  },
  {
    id: "studio-dividers",
    title: "STUDIO & DIVIDERS COLLECTION",
    blurb:
      "Partition your loft with rotatable room dividers and set up your beat-making station with the Studio PC and pro audio towers.",
    accent: "#a855f7",
    itemIds: ["studio-desk-pc", "divider-half", "divider-full", "speaker-rack", "speaker-modern"]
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
