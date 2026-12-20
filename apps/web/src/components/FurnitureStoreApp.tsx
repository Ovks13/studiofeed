import React, { useEffect, useMemo, useRef, useState } from "react";
import { FURNITURE_CATALOG, FurnitureCategory, FurnitureItem, FurnitureStyle } from "@studiofeed/shared";
import { drawFurnitureThumbnail } from "../engine/IsoRenderer";
import { Backpack, Heart, Search, Users } from "lucide-react";
import type { PhoneStyle } from "./PhoneFrameModal";

type StoreGroup = "all" | "seating" | "dividers" | "audio" | "fridges" | "decor";

const GROUPS: { id: StoreGroup; label: string; cats: FurnitureCategory[] }[] = [
  { id: "all", label: "All", cats: [] },
  { id: "seating", label: "Seating", cats: ["chair", "couch"] },
  { id: "dividers", label: "Dividers", cats: ["divider"] },
  { id: "audio", label: "Audio & Tech", cats: ["desk-pc", "speaker"] },
  { id: "fridges", label: "Fridges", cats: ["full-fridge", "mini-fridge"] },
  { id: "decor", label: "Decor & Rugs", cats: ["rug", "poster", "lamp", "plant"] }
];

const STYLE_LABELS: Record<FurnitureStyle, string> = {
  retro: "Retro",
  "mid-century": "Mid-Century",
  modern: "Modern"
};

function StoreThumb({ item }: { item: FurnitureItem }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawFurnitureThumbnail(ref.current, item);
  }, [item]);
  return (
    <div className="fstore-thumb">
      <canvas ref={ref} width={104} height={84} />
    </div>
  );
}

export function FurnitureStoreApp({
  phoneStyle,
  likes,
  backpack,
  placedCounts,
  onBuy
}: {
  phoneStyle: PhoneStyle;
  likes: number;
  backpack: Record<string, number>;
  placedCounts: Record<string, number>;
  onBuy: (itemId: string) => void;
}) {
  const [group, setGroup] = useState<StoreGroup>("all");
  const [style, setStyle] = useState<FurnitureStyle | "all">("all");
  const [query, setQuery] = useState("");
  const [justBought, setJustBought] = useState<string | null>(null);

  const bagTotal = useMemo(() => Object.values(backpack).reduce((a, b) => a + b, 0), [backpack]);

  const items = useMemo(() => {
    const activeGroup = GROUPS.find((g) => g.id === group);
    const q = query.trim().toLowerCase();
    return FURNITURE_CATALOG.filter((item) => {
      if (activeGroup && activeGroup.cats.length > 0 && !activeGroup.cats.includes(item.category)) return false;
      if (style !== "all" && item.style !== style) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [group, style, query]);

  const handleBuy = (id: string) => {
    onBuy(id);
    setJustBought(id);
    window.setTimeout(() => setJustBought((cur) => (cur === id ? null : cur)), 1100);
  };

  return (
    <div className={"fstore-app " + (phoneStyle === "iphone" ? "ios" : "android")}>
      <div className="fstore-hero">
        <div className="fstore-hero-top">
          <div>
            <div className="fstore-kicker">FURNITURE CATALOG</div>
            <div className="fstore-headline">Design Your Studio</div>
          </div>
          <div className="fstore-balance-pill" title="Spendable Likes">
            <Heart size={13} fill="#f43f5e" color="#f43f5e" />
            <span>{likes.toLocaleString()}</span>
          </div>
        </div>
        <div className="fstore-hero-sub">
          <span className="muted small">Purchases go straight to your 5×10 Backpack</span>
          <span className="fstore-bag-pill">
            <Backpack size={11} /> {bagTotal} in bag
          </span>
        </div>
      </div>

      <div className="fstore-search-wrap">
        <Search size={13} className="fstore-search-icon" />
        <input
          className="fstore-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sofas, dividers, fridges, rugs…"
          aria-label="Search furniture"
        />
      </div>

      <div className="fstore-chips" role="tablist" aria-label="Furniture categories">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"fstore-chip" + (group === g.id ? " active" : "")}
            onClick={() => setGroup(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="fstore-style-row" role="tablist" aria-label="Furniture styles">
        {(["all", "retro", "mid-century", "modern"] as const).map((s) => (
          <button
            key={s}
            type="button"
            className={"fstore-style-pill" + (style === s ? " active" : "")}
            onClick={() => setStyle(s)}
          >
            {s === "all" ? "All Eras" : STYLE_LABELS[s]}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="card-box" style={{ textAlign: "center", padding: 18 }}>
          <p className="muted small">No furniture matches that filter.</p>
        </div>
      ) : (
        <div className="fstore-grid">
          {items.map((item) => {
            const owned = (backpack[item.id] ?? 0) + (placedCounts[item.id] ?? 0);
            const canAfford = likes >= item.priceLikes;
            const boughtFlash = justBought === item.id;
            return (
              <div key={item.id} className={"fstore-card" + (boughtFlash ? " flash" : "")}>
                <div className="fstore-card-badges">
                  <span className={"fstore-era " + item.style}>{STYLE_LABELS[item.style]}</span>
                  {owned > 0 && <span className="fstore-owned">Owned {owned}</span>}
                </div>
                <StoreThumb item={item} />
                <div className="fstore-name">{item.name}</div>
                <div className="fstore-meta">
                  {item.seatCapacity ? (
                    <span className="fstore-seat-badge">
                      <Users size={10} /> Seats {item.seatCapacity}
                    </span>
                  ) : item.category === "divider" ? (
                    <span className="fstore-seat-badge">Rotatable</span>
                  ) : item.isFloorDecal ? (
                    <span className="fstore-seat-badge">Walkable Rug</span>
                  ) : item.isWallMount ? (
                    <span className="fstore-seat-badge">Wall Decor</span>
                  ) : (
                    <span className="fstore-seat-badge">Studio Gear</span>
                  )}
                </div>
                <button
                  type="button"
                  className={"fstore-buy-btn" + (boughtFlash ? " bought" : "")}
                  disabled={!canAfford}
                  onClick={() => handleBuy(item.id)}
                >
                  {boughtFlash ? (
                    "Added!"
                  ) : (
                    <>
                      <span>Buy</span>
                      <span className="fstore-price">
                        <Heart size={11} fill="currentColor" /> {item.priceLikes}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
