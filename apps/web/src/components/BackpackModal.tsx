import React, { useEffect, useMemo, useRef, useState } from "react";
import { FURNITURE_CATALOG, FurnitureCategory, FurnitureItem, FurnitureStyle, PlacedFurniture } from "@studiofeed/shared";
import { drawFurnitureThumbnail } from "../engine/IsoRenderer";
import { FURNITURE_COLOR_SWATCHES } from "../data/FurnitureColors";
import { Backpack, Heart, Palette, RotateCcw, Smartphone, X } from "lucide-react";

const TOTAL_SLOTS = 50; // 5 columns x 10 rows
const FURN_BY_ID = new Map(FURNITURE_CATALOG.map((f) => [f.id, f]));

const STYLE_LABELS: Record<FurnitureStyle, string> = {
  retro: "Retro",
  "mid-century": "Mid-Century",
  modern: "Modern"
};

const CATEGORY_LABELS: Record<FurnitureCategory, string> = {
  "desk-pc": "Studio PC",
  chair: "Chairs",
  couch: "Couches & Booths",
  speaker: "Speakers",
  divider: "Room Dividers",
  "full-fridge": "Full Fridges",
  "mini-fridge": "Mini Fridges",
  rug: "Rugs",
  poster: "Posters",
  lamp: "Lamps",
  plant: "Plants",
  stool: "Stools",
  "side-table": "Side Tables",
  "coffee-table": "Coffee Tables",
  arcade: "Arcade Cabinets",
  cooler: "Drink Coolers",
  "vinyl-shelf": "Vinyl Shelves",
  "neon-art": "Neon Wall Art",
  "dance-tile": "Dance Tiles"
};

function SlotThumb({ item, customColor, size = 48 }: { item: FurnitureItem; customColor?: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawFurnitureThumbnail(ref.current, item, customColor);
  }, [item, customColor]);
  return <canvas ref={ref} className="bp-slot-canvas" width={104} height={84} style={{ width: size, height: Math.round(size * 0.8) }} />;
}

export function BackpackModal({
  backpack,
  backpackColors,
  likes,
  inPrivateRoom,
  currentRoomName,
  placedFurniture,
  onSetItemColor,
  onPlaceItem,
  onSelectPlaced,
  onOpenPhoneCatalogue,
  onClose
}: {
  backpack: Record<string, number>;
  backpackColors: Record<string, string>;
  likes: number;
  inPrivateRoom: boolean;
  currentRoomName: string | null;
  placedFurniture: PlacedFurniture[];
  onSetItemColor: (itemId: string, color?: string) => void;
  onPlaceItem: (itemId: string, customColor?: string) => void;
  onSelectPlaced: (instanceId: string) => void;
  onOpenPhoneCatalogue?: () => void;
  onClose: () => void;
}) {
  const entries = useMemo(() => {
    const list: { item: FurnitureItem; count: number }[] = [];
    for (const [id, count] of Object.entries(backpack)) {
      if (count <= 0) continue;
      const item = FURN_BY_ID.get(id);
      if (item) list.push({ item, count });
    }
    return list;
  }, [backpack]);

  const [selectedId, setSelectedId] = useState<string | null>(() => entries[0]?.item.id ?? null);

  useEffect(() => {
    if (selectedId && !entries.some((e) => e.item.id === selectedId)) {
      setSelectedId(entries[0]?.item.id ?? null);
    } else if (!selectedId && entries.length > 0) {
      setSelectedId(entries[0].item.id);
    }
  }, [entries, selectedId]);

  const selectedEntry = entries.find((e) => e.item.id === selectedId) ?? null;
  const selectedColor = selectedEntry ? backpackColors[selectedEntry.item.id] : undefined;
  const slotsUsed = Math.min(TOTAL_SLOTS, entries.length);
  const totalPieces = entries.reduce((sum, e) => sum + e.count, 0);

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="backpack-shell" role="dialog" aria-modal="true" aria-label="Furniture Backpack">
        {/* Top curved padded carry handle */}
        <div className="backpack-handle" aria-hidden="true">
          <div className="backpack-handle-inner" />
        </div>

        {/* Left & Right subtle side pockets / straps */}
        <div className="backpack-side-pocket left" aria-hidden="true" />
        <div className="backpack-side-pocket right" aria-hidden="true" />

        {/* Main Backpack Body */}
        <div className="backpack-body">
          {/* Arched Top Flap + Zipper Header */}
          <div className="backpack-flap">
            <div className="backpack-flap-row">
              <div className="backpack-title-group">
                <span className="backpack-icon-badge">
                  <Backpack size={18} />
                </span>
                <div>
                  <div className="backpack-title">Furniture Backpack</div>
                  <div className="backpack-subtitle">
                    {slotsUsed} / {TOTAL_SLOTS} slots · {totalPieces} {totalPieces === 1 ? "piece" : "pieces"} owned
                  </div>
                </div>
              </div>
              <div className="backpack-header-right">
                <span className="likes-inline">
                  <Heart size={13} fill="#f43f5e" color="#f43f5e" /> {likes.toLocaleString()}
                </span>
                <button type="button" className="modal-close" onClick={onClose} aria-label="Close Backpack">
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Stitched seam + metallic zipper pull */}
            <div className="backpack-zipper-seam" aria-hidden="true">
              <span className="backpack-zipper-pull" />
            </div>
          </div>

          {/* Scrollable Main Compartment — Owned Furniture Only */}
          <div className="backpack-compartment">
            {!inPrivateRoom && (
              <div className="info-box small" style={{ marginBottom: 10 }}>
                You&apos;re in a public venue. Travel to one of your Private Studios (Map → User Studios) to place furniture. You can still customize your owned furniture colors below!
              </div>
            )}

            {/* Selected Item Inspector + Custom Color Studio */}
            {selectedEntry ? (
              <div className="bp-inspector-card">
                <div className="bp-inspector">
                  <div className="bp-inspector-thumb">
                    <SlotThumb item={selectedEntry.item} customColor={selectedColor} size={68} />
                  </div>
                  <div className="bp-inspector-info">
                    <div className="bp-inspector-name">
                      {selectedEntry.item.name}
                      <span className="bp-inspector-qty">×{selectedEntry.count}</span>
                    </div>
                    <div className="muted small">
                      {STYLE_LABELS[selectedEntry.item.style]} · {CATEGORY_LABELS[selectedEntry.item.category]}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-primary bp-place-btn"
                    disabled={!inPrivateRoom}
                    onClick={() => onPlaceItem(selectedEntry.item.id, selectedColor)}
                  >
                    Place
                  </button>
                </div>

                <div className="bp-color-customizer" aria-label="Customize furniture color">
                  <div className="bp-color-head">
                    <span className="bp-color-title">
                      <Palette size={13} /> Customize Color
                    </span>
                    <div className="bp-color-actions">
                      <label className="bp-hex-picker" title="Pick any custom color">
                        <input
                          type="color"
                          value={selectedColor ?? selectedEntry.item.primaryColor}
                          onChange={(e) => onSetItemColor(selectedEntry.item.id, e.target.value)}
                          aria-label="Custom furniture hex color"
                        />
                        <span>Custom</span>
                      </label>
                      {selectedColor && (
                        <button
                          type="button"
                          className="bp-reset-color"
                          onClick={() => onSetItemColor(selectedEntry.item.id, undefined)}
                          title="Reset to original color"
                        >
                          <RotateCcw size={11} /> Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="bp-swatch-row">
                    {FURNITURE_COLOR_SWATCHES.map((sw) => {
                      const active = (selectedColor ?? "").toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          className={"bp-swatch" + (active ? " active" : "")}
                          style={{ background: sw.hex }}
                          title={sw.name}
                          aria-label={`Color ${sw.name}`}
                          aria-pressed={active}
                          onClick={() => onSetItemColor(selectedEntry.item.id, sw.hex)}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="bp-inspector empty">
                <span className="muted small">Your backpack is empty. Buy furniture from the Phone → Furniture Catalogue.</span>
                {onOpenPhoneCatalogue && (
                  <button type="button" className="btn-primary" onClick={onOpenPhoneCatalogue}>
                    <Smartphone size={14} /> Open Phone
                  </button>
                )}
              </div>
            )}

            {/* 5 columns x 10 rows = 50 slots */}
            <div className="backpack-grid-5x10" role="grid" aria-label="5 by 10 Furniture Inventory Slots">
              {Array.from({ length: TOTAL_SLOTS }, (_, idx) => {
                const entry = entries[idx];
                if (!entry) {
                  return (
                    <div key={"empty-" + idx} className="bp-slot empty" role="gridcell" aria-label={`Empty slot ${idx + 1}`}>
                      <span className="bp-slot-num">{idx + 1}</span>
                    </div>
                  );
                }
                const isSelected = selectedEntry?.item.id === entry.item.id;
                const itemColor = backpackColors[entry.item.id];
                return (
                  <button
                    key={entry.item.id}
                    type="button"
                    role="gridcell"
                    className={"bp-slot occupied" + (isSelected ? " selected" : "")}
                    title={`${entry.item.name} (${STYLE_LABELS[entry.item.style]} · ×${entry.count})`}
                    onClick={() => setSelectedId(entry.item.id)}
                    onDoubleClick={() => {
                      if (inPrivateRoom) onPlaceItem(entry.item.id, itemColor);
                    }}
                  >
                    <SlotThumb item={entry.item} customColor={itemColor} size={46} />
                    <span className="bp-slot-label">{entry.item.name}</span>
                    <span className="bp-slot-qty">×{entry.count}</span>
                    {itemColor && <span className="bp-slot-color-dot" style={{ background: itemColor }} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {inPrivateRoom && currentRoomName && placedFurniture.length > 0 && (
              <div className="bp-placed-section">
                <h4 className="section-title">Placed in {currentRoomName}</h4>
                <div className="list">
                  {placedFurniture.map((f) => (
                    <div key={f.instanceId} className="list-row">
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        {f.customColor && <span className="bp-inline-dot" style={{ background: f.customColor }} />}
                        {FURN_BY_ID.get(f.itemId)?.name}{" "}
                        <span className="muted small">
                          ({f.x},{f.y})
                        </span>
                      </span>
                      <button type="button" className="btn-secondary" onClick={() => onSelectPlaced(f.instanceId)}>
                        Select
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
