import { FURNITURE_CATALOG, FurnitureItem } from "@studiofeed/shared";

export interface FurnitureCollection {
  id: string;
  title: string;
  /** Short label shown on the catalogue theme tab. */
  tabLabel?: string;
  blurb: string;
  accent: string;
  itemIds: string[];
}

/**
 * Themed catalogue collections (shown as theme tabs). Every purchasable item in FURNITURE_CATALOG appears on
 * exactly one page; each style theme (Retro, Mid-Century, Modern) gets its own page with the complete 9-piece matching set; decor, studio gear and dividers follow.
 */
export const FURNITURE_COLLECTIONS: FurnitureCollection[] = [
  {
    id: "chibi-lounge-props",
    title: "RETRO-MODERN LOUNGE PROPS",
    tabLabel: "Lounge Props",
    blurb:
      "Chunky cel-shaded lounge favorites: plush modular sofa, glowing retro arcade cabinet, customizable drink cooler, stackable lava lamp, vinyl record shelf, neon music-note wall art, and beat-synced light-up dance tiles.",
    accent: "#ec4899",
    itemIds: [
      "couch-plush-modular",
      "arcade-retro",
      "cooler-custom",
      "lamp-lava",
      "vinyl-shelf",
      "neon-music-art",
      "dance-tile-led"
    ]
  },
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
  },
  {
    id: "plants-flowers",
    title: "PLANTS & FLOWERS",
    tabLabel: "Plants & Flowers",
    blurb:
      "Cozy chibi potted indoor plants and blooming flowers in ceramic and terracotta pots — Monstera, Fiddle-Leaf Fig, Trailing Ivy, Aloe & Succulent Duo, String of Pearls, Tulips, Daisies, and Coral Blossoms.",
    accent: "#22c55e",
    itemIds: [
      "plant-monstera-pot",
      "plant-fiddle-fig",
      "plant-trailing-ivy",
      "plant-aloe-succulent",
      "plant-string-pearls",
      "plant-tulips-pot",
      "plant-daisy-planter",
      "plant-coral-blossom"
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

export interface CatalogueTab {
  id: string;
  title: string;
  tabLabel: string;
  blurb: string;
  accent: string;
  itemIds: string[];
}

const TAB_LABELS: Record<string, string> = {
  "studio-essentials": "Studio Essentials",
  retro: "Retro",
  "mid-century": "Mid-Century",
  modern: "Modern"
};

/**
 * Theme tabs for the Online Catalogue (after the Walls & Floors tab).
 * The two "Dividers & Decor" collections are merged into one scrollable tab.
 */
export const CATALOGUE_TABS: CatalogueTab[] = (() => {
  const tabs: CatalogueTab[] = [];
  for (const c of FURNITURE_COLLECTIONS) {
    if (c.title === "DIVIDERS & DECOR") {
      const existing = tabs.find((t) => t.id === "dividers-decor");
      if (existing) {
        for (const id of c.itemIds) if (!existing.itemIds.includes(id)) existing.itemIds.push(id);
        continue;
      }
      tabs.push({
        id: "dividers-decor",
        title: "DIVIDERS & DECOR",
        tabLabel: "Dividers & Decor",
        blurb:
          "Rotatable room dividers, the Studio PC beat-making desk, and the turntable & amp rack, plus glowing lamps, rugs, plants, planters, and framed prints to finish your studio.",
        accent: c.accent,
        itemIds: [...c.itemIds]
      });
      continue;
    }
    tabs.push({
      id: c.id,
      title: c.title,
      tabLabel: c.tabLabel ?? TAB_LABELS[c.id] ?? c.title,
      blurb: c.blurb,
      accent: c.accent,
      itemIds: [...c.itemIds]
    });
  }
  return tabs;
})();

export function catalogueTabItems(t: CatalogueTab): FurnitureItem[] {
  return t.itemIds.map((id) => BY_ID.get(id)).filter((f): f is FurnitureItem => Boolean(f));
}
