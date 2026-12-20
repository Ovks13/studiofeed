import React, { useEffect, useMemo, useRef, useState } from "react";
import { FurnitureItem, FurnitureStyle } from "@studiofeed/shared";
import { drawFurnitureThumbnail } from "../engine/IsoRenderer";
import { FURNITURE_COLLECTIONS, collectionItems } from "../data/FurnitureCollections";
import { FURNITURE_COLOR_SWATCHES } from "../data/FurnitureColors";
import { Heart, Palette, RotateCcw } from "lucide-react";

const STYLE_LABELS: Record<FurnitureStyle, string> = {
  retro: "Retro",
  "mid-century": "Mid-Century",
  modern: "Modern"
};

function Thumb({ item, customColor, className }: { item: FurnitureItem; customColor?: string; className: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const raf = requestAnimationFrame(() => drawFurnitureThumbnail(c, item, customColor));
    drawFurnitureThumbnail(c, item, customColor);
    return () => cancelAnimationFrame(raf);
  }, [item, customColor]);
  return <canvas ref={ref} className={className} width={208} height={168} />;
}

function seatLabel(item: FurnitureItem): string {
  if (item.seatCapacity) return item.seatCapacity > 1 ? `Seats 2–${item.seatCapacity}` : "Seats 1";
  if (item.category === "divider") return "Rotatable partition";
  if (item.isFloorDecal) return "Walkable rug";
  if (item.isWallMount) return "Wall decor";
  if (item.category === "desk-pc") return "Music production desk";
  return "Studio decor";
}

export function FurnitureCatalogue({
  likes,
  ownedCounts,
  onBuy,
  compact = false
}: {
  likes: number;
  ownedCounts: Record<string, number>;
  onBuy: (itemId: string, customColor?: string) => void;
  compact?: boolean;
}) {
  const [page, setPage] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewColors, setPreviewColors] = useState<Record<string, string>>({});
  const [flashId, setFlashId] = useState<string | null>(null);
  const total = FURNITURE_COLLECTIONS.length;
  const collection = FURNITURE_COLLECTIONS[page];
  const items = useMemo(() => collectionItems(collection), [collection]);
  const preview = items.find((i) => i.id === previewId) ?? null;
  const activeColor = preview ? previewColors[preview.id] : undefined;

  const setColorFor = (itemId: string, color?: string) => {
    setPreviewColors((prev) => {
      const next = { ...prev };
      if (!color) delete next[itemId];
      else next[itemId] = color;
      return next;
    });
  };

  const go = (next: number) => {
    setPage((next + total) % total);
    setPreviewId(null);
  };

  const buy = (item: FurnitureItem) => {
    const chosen = previewColors[item.id];
    if (likes < item.priceLikes) {
      onBuy(item.id, chosen); // surfaces the "Need N more Likes" toast
      return;
    }
    onBuy(item.id, chosen);
    setFlashId(item.id);
    window.setTimeout(() => setFlashId((cur) => (cur === item.id ? null : cur)), 1100);
  };

  return (
    <div
      className={"fc-catalogue" + (compact ? " compact" : "")}
      style={{ ["--fc-accent" as string]: collection.accent } as React.CSSProperties}
      aria-label="Online Furniture Catalogue"
    >
      <div className="fc-banner">
        <span className="fc-banner-title">{collection.title}</span>
        <span className="fc-banner-likes" title="Spendable Likes">
          <Heart size={12} fill="#fb7185" color="#fb7185" /> {likes.toLocaleString()} Likes
        </span>
      </div>

      <div className="fc-columns">
        <div className="fc-list" role="list">
          {items.map((item) => {
            const owned = ownedCounts[item.id] ?? 0;
            const selected = previewId === item.id;
            const canAfford = likes >= item.priceLikes;
            return (
              <div
                key={item.id}
                role="listitem"
                className={"fc-row" + (selected ? " selected" : "")}
                onClick={() => setPreviewId(item.id)}
              >
                <button
                  type="button"
                  className="fc-row-thumb"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewId(item.id);
                  }}
                  aria-label={`Preview ${item.name}`}
                >
                  <Thumb item={item} customColor={previewColors[item.id]} className="fc-thumb-canvas" />
                </button>
                <button
                  type="button"
                  className="fc-row-info"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewId(item.id);
                  }}
                >
                  <span className="fc-row-name">{item.name}</span>
                  <span className="fc-row-price">
                    {item.priceLikes} {item.priceLikes === 1 ? "Like" : "Likes"}
                    {owned > 0 && <span className="fc-owned">Owned x{owned}</span>}
                  </span>
                </button>
                <button
                  type="button"
                  className={"fc-buy" + (flashId === item.id ? " added" : "")}
                  disabled={!canAfford && flashId !== item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    buy(item);
                  }}
                >
                  {flashId === item.id ? "Added!" : "Buy"}
                </button>
              </div>
            );
          })}
        </div>

        <div className="fc-side">
          <p className="fc-blurb">{collection.blurb}</p>
          <div className={"fc-preview" + (preview ? " filled" : "") + (compact && !preview ? " hide-empty" : "")}>
            <div className="fc-preview-label">Preview</div>
            {preview ? (
              <>
                <div className="fc-preview-stage">
                  <Thumb item={preview} customColor={activeColor} className="fc-preview-canvas" />
                </div>
                <div className="fc-preview-name">{preview.name}</div>
                <div className="fc-preview-tags">
                  <span className={"fc-era " + preview.style}>{STYLE_LABELS[preview.style]}</span>
                  <span className="fc-seat">{seatLabel(preview)}</span>
                </div>
                <div className="fc-color-bar">
                  <div className="fc-color-bar-head">
                    <span><Palette size={11} /> Color</span>
                    <div className="fc-color-bar-actions">
                      <label className="bp-hex-picker compact" title="Custom hex color">
                        <input
                          type="color"
                          value={activeColor ?? preview.primaryColor}
                          onChange={(e) => setColorFor(preview.id, e.target.value)}
                          aria-label="Catalogue custom furniture color"
                        />
                        <span>Hex</span>
                      </label>
                      {activeColor && (
                        <button type="button" className="bp-reset-color" onClick={() => setColorFor(preview.id, undefined)}>
                          <RotateCcw size={10} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="bp-swatch-row compact">
                    {FURNITURE_COLOR_SWATCHES.slice(0, 8).map((sw) => {
                      const isAct = (activeColor ?? "").toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          className={"bp-swatch sm" + (isAct ? " active" : "")}
                          style={{ background: sw.hex }}
                          title={sw.name}
                          onClick={() => setColorFor(preview.id, sw.hex)}
                        />
                      );
                    })}
                  </div>
                </div>
                <div className="fc-preview-price">
                  <Heart size={11} fill="#fb7185" color="#fb7185" /> {preview.priceLikes} Likes
                </div>
              </>
            ) : (
              <div className="fc-preview-empty">Tap an item to preview &amp; customize color.</div>
            )}
          </div>
        </div>
      </div>

      <div className="fc-pager">
        <button type="button" className="fc-page-btn" onClick={() => go(page - 1)} disabled={page === 0}>
          Previous
        </button>
        <span className="fc-page-label">
          Page {page + 1} / {total}
        </span>
        <button type="button" className="fc-page-btn" onClick={() => go(page + 1)} disabled={page === total - 1}>
          Next
        </button>
      </div>
    </div>
  );
}
