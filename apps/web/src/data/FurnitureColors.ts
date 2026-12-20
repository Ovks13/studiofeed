export interface FurnitureColorSwatch {
  name: string;
  hex: string;
}

/** Curated interior aesthetic swatches for customizing furniture in the Backpack, Phone Catalogue, and in-room menu. */
export const FURNITURE_COLOR_SWATCHES: FurnitureColorSwatch[] = [
  { name: "Ivory", hex: "#e8e2d5" },
  { name: "Warm Sand", hex: "#c8a97e" },
  { name: "Terracotta", hex: "#c85a3a" },
  { name: "Mustard", hex: "#d49b2a" },
  { name: "Sage", hex: "#6b8f71" },
  { name: "Teal", hex: "#2d7d86" },
  { name: "Cobalt", hex: "#3559b8" },
  { name: "Plum", hex: "#6d3f7c" },
  { name: "Blush", hex: "#d97a96" },
  { name: "Espresso", hex: "#5a3b2c" },
  { name: "Slate", hex: "#475569" },
  { name: "Obsidian", hex: "#222731" }
];

export function sanitizeHexColor(hex: string | undefined | null): string | undefined {
  if (!hex || typeof hex !== "string") return undefined;
  const trimmed = hex.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : undefined;
}
