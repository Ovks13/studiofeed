import React, { useEffect, useMemo, useRef, useState } from "react";
import { FurnitureItem, FurnitureStyle } from "@studiofeed/shared";
import { drawFurnitureThumbnail } from "../engine/IsoRenderer";
import { FURNITURE_COLLECTIONS, collectionItems } from "../data/FurnitureCollections";
import { Heart } from "lucide-react";

const STYLE_LABELS: Record<FurnitureStyle, string> = {
  retro: "Retro",
  "mid-century": "Mid-Century",
  modern: "Modern"
};

function Thumb({ item, className }: { item: FurnitureItem; className: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const raf = requestAnimationFrame(() => drawFurnitureThumbnail(c, item));
    drawFurnitureThumbnail(c, item);
    return () => cancelAnimationFrame(raf);
  }, [item]);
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
  onBuy: (itemId: string) => void;
  compact?: boolean;
}) {
  const [page, setPage] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const total = FURNITURE_COLLECTIONS.length;
  const collection = FURNITURE_COLLECTIONS[page];
  const items = useMemo(() => collectionItems(collection), [collection]);
  const preview = items.find((i) => i.id === previewId) ?? null;

  const go = (next: number) => {
    setPage((next + total) % total);
    setPreviewId(null);
  };

  const buy = (item: FurnitureItem) => {
    if (likes < item.priceLikes) {
      onBuy(item.id); // surfaces the "Need N more Likes" toast
      return;
    }
    onBuy(item.id);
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
                  <Thumb item={item} className="fc-thumb-canvas" />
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
                  <Thumb item={preview} className="fc-preview-canvas" />
                </div>
                <div className="fc-preview-name">{preview.name}</div>
                <div className="fc-preview-tags">
                  <span className={"fc-era " + preview.style}>{STYLE_LABELS[preview.style]}</span>
                  <span className="fc-seat">{seatLabel(preview)}</span>
                </div>
                <div className="fc-preview-price">
                  <Heart size={11} fill="#fb7185" color="#fb7185" /> {preview.priceLikes} Likes
                </div>
              </>
            ) : (
              <div className="fc-preview-empty">Tap an item to preview it here.</div>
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
