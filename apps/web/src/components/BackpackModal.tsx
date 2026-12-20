import React, { useEffect, useMemo, useRef, useState } from "react";
import { FURNITURE_CATALOG, FurnitureCategory, FurnitureItem, FurnitureStyle, PlacedFurniture } from "@studiofeed/shared";
import { drawFurnitureThumbnail } from "../engine/IsoRenderer";
import { Backpack, Heart, ShoppingBag, X, Sparkles, PackageOpen } from "lucide-react";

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
  plant: "Plants"
};

function SlotThumb({ item, size = 48 }: { item: FurnitureItem; size?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawFurnitureThumbnail(ref.current, item);
  }, [item]);
  return <canvas ref={ref} className="bp-slot-canvas" width={104} height={84} style={{ width: size, height: Math.round(size * 0.8) }} />;
}

export function BackpackModal({
  backpack,
  likes,
  inPrivateRoom,
  currentRoomName,
  placedFurniture,
  onPlaceItem,
  onSelectPlaced,
  onBuyFurniture,
  onClose
}: {
  backpack: Record<string, number>;
  likes: number;
  inPrivateRoom: boolean;
  currentRoomName: string | null;
  placedFurniture: PlacedFurniture[];
  onPlaceItem: (itemId: string) => void;
  onSelectPlaced: (instanceId: string) => void;
  onBuyFurniture: (itemId: string) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<"bag" | "catalogue">("bag");
  const [catStyle, setCatStyle] = useState<FurnitureStyle | "all">("all");
  const [catType, setCatType] = useState<FurnitureCategory | "all">("all");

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
  const slotsUsed = Math.min(TOTAL_SLOTS, entries.length);
  const totalPieces = entries.reduce((sum, e) => sum + e.count, 0);

  const catalogueItems = useMemo(
    () =>
      FURNITURE_CATALOG.filter(
        (f) => (catStyle === "all" || f.style === catStyle) && (catType === "all" || f.category === catType)
      ),
    [catStyle, catType]
  );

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
                  <div className="backpack-title">Backpack</div>
                  <div className="backpack-subtitle">
                    {slotsUsed} / {TOTAL_SLOTS} slots used · {totalPieces} {totalPieces === 1 ? "item" : "items"}
                  </div>
                </div>
              </div>
              <div className="backpack-header-right">
                <span className="likes-inline">
                  <Heart size={13} fill="#f43f5e" color="#f43f5e" /> {likes}
                </span>
                <button type="button" className="modal-close" onClick={onClose} aria-label="Close Backpack">
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Mode Switch: Bag (5x10) vs Online Catalogue */}
            <div className="backpack-flap-tabs">
              <button
                type="button"
                className={"bp-tab-btn" + (view === "bag" ? " active" : "")}
                onClick={() => setView("bag")}
              >
                <PackageOpen size={14} /> Furniture Bag ({slotsUsed}/50)
              </button>
              <button
                type="button"
                className={"bp-tab-btn" + (view === "catalogue" ? " active" : "")}
                onClick={() => setView("catalogue")}
              >
                <ShoppingBag size={14} /> Online Catalogue
              </button>
            </div>

            {/* Stitched seam + metallic zipper pull */}
            <div className="backpack-zipper-seam" aria-hidden="true">
              <span className="backpack-zipper-pull" />
            </div>
          </div>

          {/* Scrollable Main Compartment */}
          <div className="backpack-compartment">
            {view === "bag" ? (
              <>
                {!inPrivateRoom && (
                  <div className="info-box small" style={{ marginBottom: 10 }}>
                    You're in a public venue. Travel to one of your Private Rooms (Map → Private Rooms) to place furniture.
                  </div>
                )}

                {/* Selected Item Inspector / Quick Action Bar */}
                {selectedEntry ? (
                  <div className="bp-inspector">
                    <div className="bp-inspector-thumb">
                      <SlotThumb item={selectedEntry.item} size={62} />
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
                      onClick={() => onPlaceItem(selectedEntry.item.id)}
                    >
                      Place
                    </button>
                  </div>
                ) : (
                  <div className="bp-inspector empty">
                    <span className="muted small">Your backpack is empty. Open Online Catalogue to buy furniture with Likes.</span>
                    <button type="button" className="btn-primary" onClick={() => setView("catalogue")}>
                      <ShoppingBag size={14} /> Catalogue
                    </button>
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
                    return (
                      <button
                        key={entry.item.id}
                        type="button"
                        role="gridcell"
                        className={"bp-slot occupied" + (isSelected ? " selected" : "")}
                        title={`${entry.item.name} (${STYLE_LABELS[entry.item.style]} · ×${entry.count})`}
                        onClick={() => setSelectedId(entry.item.id)}
                        onDoubleClick={() => {
                          if (inPrivateRoom) onPlaceItem(entry.item.id);
                        }}
                      >
                        <SlotThumb item={entry.item} size={46} />
                        <span className="bp-slot-label">{entry.item.name}</span>
                        <span className="bp-slot-qty">×{entry.count}</span>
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
                          <span>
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
              </>
            ) : (
              <div>
                <div className="catalog-banner">
                  <div className="catalog-kicker">
                    <Sparkles size={12} style={{ verticalAlign: "-1px" }} /> STUDIOFEED ONLINE CATALOGUE
                  </div>
                  <div className="catalog-headline">Turn your Likes into furniture.</div>
                  <div className="muted small">Purchased items go straight into your 50-slot Backpack.</div>
                </div>
                <div className="chip-row">
                  {(["all", "retro", "mid-century", "modern"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={"chip" + (catStyle === s ? " active" : "")}
                      onClick={() => setCatStyle(s)}
                    >
                      {s === "all" ? "All Styles" : STYLE_LABELS[s]}
                    </button>
                  ))}
                </div>
                <div className="chip-row">
                  <button type="button" className={"chip" + (catType === "all" ? " active" : "")} onClick={() => setCatType("all")}>
                    All
                  </button>
                  {(Object.keys(CATEGORY_LABELS) as FurnitureCategory[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={"chip" + (catType === c ? " active" : "")}
                      onClick={() => setCatType(c)}
                    >
                      {CATEGORY_LABELS[c]}
                    </button>
                  ))}
                </div>
                <div className="grid-3">
                  {catalogueItems.map((f) => (
                    <div key={f.id} className="card-box catalog-card">
                      <div className="furn-thumb-wrap">
                        <SlotThumb item={f} size={86} />
                      </div>
                      <div className="card-title">{f.name}</div>
                      <div className="muted small">
                        {STYLE_LABELS[f.style]} · {CATEGORY_LABELS[f.category]}
                      </div>
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={likes < f.priceLikes}
                        onClick={() => onBuyFurniture(f.id)}
                      >
                        <Heart size={13} /> {f.priceLikes}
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
