import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_ROOM_STYLE,
  FloorPatternId,
  FurnitureItem,
  RoomStyle,
  WallPatternId
} from "@studiofeed/shared";
import { drawFurnitureThumbnail } from "../engine/IsoRenderer";
import { CATALOGUE_TABS, catalogueTabItems } from "../data/FurnitureCollections";
import { FURNITURE_COLOR_SWATCHES } from "../data/FurnitureColors";
import {
  FLOOR_COLORS,
  FLOOR_TEXTURE_NAMES,
  FLOOR_TEXTURE_ORDER,
  FLOOR_TEXTURE_PRICES,
  WALL_COLORS,
  WALL_TEXTURE_NAMES,
  WALL_TEXTURE_ORDER,
  WALL_TEXTURE_PRICES,
  floorDesignKey,
  wallDesignKey
} from "../data/RoomDesigns";
import { drawDesignSwatch, drawRoomCornerPreview } from "../engine/RoomPreview";
import { Heart, X } from "lucide-react";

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

function CornerPreview({ style }: { style: RoomStyle }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    drawRoomCornerPreview(c, style);
    const raf = requestAnimationFrame(() => drawRoomCornerPreview(c, style));
    return () => cancelAnimationFrame(raf);
  }, [style]);
  return <canvas ref={ref} className="fc-corner-canvas" aria-label="Live isometric room corner preview" />;
}

function Swatch({ kind, style }: { kind: "wall" | "floor"; style: RoomStyle }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (c) drawDesignSwatch(c, kind, style);
  }, [kind, style]);
  return <canvas ref={ref} className="fc-design-swatch" width={68} height={68} />;
}

function Stepper({ label, onPrev, onNext, kind }: { label: string; onPrev: () => void; onNext: () => void; kind: string }) {
  return (
    <div className="fc-stepper" role="group" aria-label={kind + " " + label}>
      <button type="button" className="fc-step-arrow" onClick={onPrev} aria-label={"Previous " + kind.toLowerCase() + " " + label.toLowerCase()}>&lsaquo;</button>
      <span className="fc-step-label">{label}</span>
      <button type="button" className="fc-step-arrow" onClick={onNext} aria-label={"Next " + kind.toLowerCase() + " " + label.toLowerCase()}>&rsaquo;</button>
    </div>
  );
}

export interface RoomDesignRequest {
  startPage?: "walls" | "first";
  nonce: number;
}

export function FurnitureCatalogue({
  likes,
  ownedCounts,
  onBuy,
  roomStyle,
  ownedDesigns,
  onApplyDesign,
  onClose,
  startPage = "first",
  pageNonce = 0,
  compact = false
}: {
  likes: number;
  ownedCounts: Record<string, number>;
  onBuy: (itemId: string, customColor?: string) => void;
  roomStyle: RoomStyle;
  ownedDesigns: string[];
  onApplyDesign: (kind: "wall" | "floor", patch: Partial<RoomStyle>, priceLikes: number, designKey: string, label: string) => boolean;
  onClose?: () => void;
  startPage?: "walls" | "first";
  pageNonce?: number;
  compact?: boolean;
}) {
  // Theme tabs: "walls" = Walls & Floors, otherwise a furniture theme tab id.
  // The catalogue always opens on the Walls & Floors tab (Phone Furniture app and the
  // Paint & Style "Walls and Floors Catalogue" shortcut both land there).
  void startPage;
  const [tab, setTab] = useState<string>("walls");
  useEffect(() => {
    setTab("walls");
    setPreviewId(null);
    setNeedMoreId(null);
  }, [startPage, pageNonce]);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewColors, setPreviewColors] = useState<Record<string, string>>({});
  const [flashId, setFlashId] = useState<string | null>(null);
  const [needMoreId, setNeedMoreId] = useState<string | null>(null);

  const applied: RoomStyle = { ...DEFAULT_ROOM_STYLE, ...roomStyle };
  const [wallTex, setWallTex] = useState<WallPatternId>(applied.wallPattern);
  const [wallCol, setWallCol] = useState<string>(applied.wallColor);
  const [floorTex, setFloorTex] = useState<FloorPatternId>(applied.floorPattern);
  const [floorCol, setFloorCol] = useState<string>(applied.floorColor);
  const [designFlash, setDesignFlash] = useState<string | null>(null);

  const collection = tab !== "walls" ? CATALOGUE_TABS.find((c) => c.id === tab) ?? null : null;
  const items = useMemo(() => (collection ? catalogueTabItems(collection) : []), [collection]);
  const preview = items.find((i) => i.id === previewId) ?? null;
  const activeColor = preview ? previewColors[preview.id] : undefined;
  const title = collection ? collection.title : "WALLS AND FLOORS";
  const listRef = useRef<HTMLDivElement | null>(null);

  const selectTab = (id: string) => {
    setTab(id);
    setPreviewId(null);
    setNeedMoreId(null);
    if (listRef.current) listRef.current.scrollTop = 0;
  };

  const flashNeedMore = (id: string) => {
    setNeedMoreId(id);
    window.setTimeout(() => setNeedMoreId((cur) => (cur === id ? null : cur)), 1400);
  };

  const setColorFor = (itemId: string, color?: string) => {
    setPreviewColors((prev) => {
      const next = { ...prev };
      if (!color) delete next[itemId];
      else next[itemId] = color;
      return next;
    });
  };

  const buy = (item: FurnitureItem) => {
    const chosen = previewColors[item.id];
    if (likes < item.priceLikes) {
      flashNeedMore(item.id);
      onBuy(item.id, chosen);
      return;
    }
    onBuy(item.id, chosen);
    if (likes >= item.priceLikes) {
      setFlashId(item.id);
      window.setTimeout(() => setFlashId((cur) => (cur === item.id ? null : cur)), 1100);
    }
  };

  const cycle = <T,>(arr: T[], cur: T, dir: number): T => {
    const i = Math.max(0, arr.indexOf(cur));
    return arr[(i + dir + arr.length) % arr.length];
  };
  const cycleColor = (arr: { hex: string }[], cur: string, dir: number) => {
    const i = arr.findIndex((c) => c.hex.toLowerCase() === cur.toLowerCase());
    const base = i < 0 ? 0 : i;
    return arr[(base + dir + arr.length) % arr.length].hex;
  };

  const wallOwned = WALL_TEXTURE_PRICES[wallTex] === 0 || ownedDesigns.includes(wallDesignKey(wallTex)) || applied.wallPattern === wallTex;
  const floorOwned = FLOOR_TEXTURE_PRICES[floorTex] === 0 || ownedDesigns.includes(floorDesignKey(floorTex)) || applied.floorPattern === floorTex;
  const wallColorIdx = WALL_COLORS.findIndex((c) => c.hex.toLowerCase() === wallCol.toLowerCase());
  const floorColorIdx = FLOOR_COLORS.findIndex((c) => c.hex.toLowerCase() === floorCol.toLowerCase());

  const applyDesign = (kind: "wall" | "floor") => {
    const ok =
      kind === "wall"
        ? onApplyDesign("wall", { wallPattern: wallTex, wallColor: wallCol }, wallOwned ? 0 : WALL_TEXTURE_PRICES[wallTex], wallDesignKey(wallTex), WALL_TEXTURE_NAMES[wallTex])
        : onApplyDesign("floor", { floorPattern: floorTex, floorColor: floorCol }, floorOwned ? 0 : FLOOR_TEXTURE_PRICES[floorTex], floorDesignKey(floorTex), FLOOR_TEXTURE_NAMES[floorTex]);
    if (!ok && !(kind === "wall" ? wallOwned : floorOwned)) {
      flashNeedMore("design-" + kind);
    }
    if (ok) {
      setDesignFlash(kind);
      window.setTimeout(() => setDesignFlash((c) => (c === kind ? null : c)), 1100);
    }
  };

  const previewStyle: RoomStyle = { wallPattern: wallTex, wallColor: wallCol, floorPattern: floorTex, floorColor: floorCol };

  return (
    <div
      className={"fc-catalogue fc-window" + (compact ? " compact" : "")}
      style={{ ["--fc-accent" as string]: collection ? collection.accent : "#38bdf8" } as React.CSSProperties}
      aria-label="Online Catalogue"
    >
      <div className="fc-window-head">
        <span className="fc-window-title">Online Catalogue</span>
        {onClose && (
          <button type="button" className="fc-window-close" onClick={onClose} aria-label="Close Online Catalogue">
            <X size={13} strokeWidth={3} />
          </button>
        )}
      </div>

      <div className="fc-tabs" role="tablist" aria-label="Catalogue themes">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "walls"}
          className={"fc-tab" + (tab === "walls" ? " active" : "")}
          style={{ ["--fc-tab-accent" as string]: "#38bdf8" } as React.CSSProperties}
          onClick={() => selectTab("walls")}
        >
          Walls &amp; Floors
        </button>
        {CATALOGUE_TABS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={tab === c.id}
            className={"fc-tab" + (tab === c.id ? " active" : "")}
            style={{ ["--fc-tab-accent" as string]: c.accent } as React.CSSProperties}
            onClick={() => selectTab(c.id)}
          >
            {c.tabLabel}
          </button>
        ))}
      </div>

      <div className="fc-window-body">
        <div className="fc-banner">
          <span className="fc-banner-title">{title}</span>
        </div>

        {tab === "walls" ? (
          <div className="fc-columns fc-walls-columns">
            <div className="fc-design-col">
              <div className="fc-design-section">
                <div className="fc-design-top">
                  <Swatch kind="wall" style={previewStyle} />
                  <p className="fc-design-help">Use the arrows to select your wall design</p>
                  <div className="fc-steppers">
                    <Stepper kind="Wall" label="Texture" onPrev={() => setWallTex((t) => cycle(WALL_TEXTURE_ORDER, t, -1))} onNext={() => setWallTex((t) => cycle(WALL_TEXTURE_ORDER, t, 1))} />
                    <Stepper kind="Wall" label="Color" onPrev={() => setWallCol((c) => cycleColor(WALL_COLORS, c, -1))} onNext={() => setWallCol((c) => cycleColor(WALL_COLORS, c, 1))} />
                  </div>
                </div>
                <div className="fc-design-bottom">
                  <div className="fc-design-name">
                    <span>{WALL_TEXTURE_NAMES[wallTex]}: {wallColorIdx >= 0 ? wallColorIdx + 1 : "Custom"}</span>
                    <small>{wallOwned ? "Owned" : WALL_TEXTURE_PRICES[wallTex] + " Likes"}{wallColorIdx >= 0 ? " · " + WALL_COLORS[wallColorIdx].label : ""}</small>
                  </div>
                  <button type="button" className={"fc-buy" + (designFlash === "wall" ? " added" : "") + (needMoreId === "design-wall" ? " need-more" : "")} onClick={() => applyDesign("wall")}>
                    {needMoreId === "design-wall" ? "Need more Likes" : designFlash === "wall" ? "Applied!" : wallOwned ? "Apply" : "Buy"}
                  </button>
                </div>
              </div>

              <div className="fc-design-section">
                <div className="fc-design-top">
                  <Swatch kind="floor" style={previewStyle} />
                  <p className="fc-design-help">Use the arrows to select your floor design</p>
                  <div className="fc-steppers">
                    <Stepper kind="Floor" label="Texture" onPrev={() => setFloorTex((t) => cycle(FLOOR_TEXTURE_ORDER, t, -1))} onNext={() => setFloorTex((t) => cycle(FLOOR_TEXTURE_ORDER, t, 1))} />
                    <Stepper kind="Floor" label="Color" onPrev={() => setFloorCol((c) => cycleColor(FLOOR_COLORS, c, -1))} onNext={() => setFloorCol((c) => cycleColor(FLOOR_COLORS, c, 1))} />
                  </div>
                </div>
                <div className="fc-design-bottom">
                  <div className="fc-design-name">
                    <span>{FLOOR_TEXTURE_NAMES[floorTex]}: {floorColorIdx >= 0 ? floorColorIdx + 1 : "Custom"}</span>
                    <small>{floorOwned ? "Owned" : FLOOR_TEXTURE_PRICES[floorTex] + " Likes"}{floorColorIdx >= 0 ? " · " + FLOOR_COLORS[floorColorIdx].label : ""}</small>
                  </div>
                  <button type="button" className={"fc-buy" + (designFlash === "floor" ? " added" : "") + (needMoreId === "design-floor" ? " need-more" : "")} onClick={() => applyDesign("floor")}>
                    {needMoreId === "design-floor" ? "Need more Likes" : designFlash === "floor" ? "Applied!" : floorOwned ? "Apply" : "Buy"}
                  </button>
                </div>
              </div>
            </div>

            <div className="fc-side">
              <p className="fc-blurb">You can customize the way your Studio looks with these wall and floor variations. Be sure to pick matching colors!</p>
              <div className="fc-preview filled fc-corner-preview">
                <div className="fc-preview-label">Preview</div>
                <CornerPreview style={previewStyle} />
              </div>
            </div>
          </div>
        ) : (
          <div className="fc-columns">
            <div className="fc-list" role="list" ref={listRef}>
              {items.map((item) => {
                const owned = ownedCounts[item.id] ?? 0;
                const selected = previewId === item.id;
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
                      aria-label={"Preview " + item.name}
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
                      <span className="fc-row-name">
                        {item.name} <span className="fc-row-dash">-</span> <span className="fc-row-likes">{item.priceLikes} Likes</span>
                      </span>
                      {owned > 0 && <span className="fc-owned">Owned x{owned}</span>}
                    </button>
                    <button
                      type="button"
                      className={"fc-buy" + (flashId === item.id ? " added" : "") + (needMoreId === item.id ? " need-more" : "")}
                      onClick={(e) => {
                        e.stopPropagation();
                        buy(item);
                      }}
                    >
                      {needMoreId === item.id ? "Need more Likes" : flashId === item.id ? "Added!" : "Buy"}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="fc-side">
              <p className="fc-blurb">{collection?.blurb}</p>
              <div className={"fc-preview" + (preview ? " filled" : "")}>
                <div className="fc-preview-label">Preview</div>
                {preview ? (
                  <>
                    <div className="fc-preview-stage">
                      <Thumb item={preview} customColor={activeColor} className="fc-preview-canvas" />
                    </div>
                    <div className="fc-preview-name">{preview.name}</div>
                    <div className="fc-dots" role="group" aria-label="Preview colors">
                      <button
                        type="button"
                        className={"fc-dot fc-dot-default" + (!activeColor ? " active" : "")}
                        style={{ background: preview.primaryColor }}
                        title="Original color"
                        onClick={() => setColorFor(preview.id, undefined)}
                      />
                      {FURNITURE_COLOR_SWATCHES.slice(0, 9).map((sw) => {
                        const isAct = (activeColor ?? "").toLowerCase() === sw.hex.toLowerCase();
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            className={"fc-dot" + (isAct ? " active" : "")}
                            style={{ background: sw.hex }}
                            title={sw.name}
                            onClick={() => setColorFor(preview.id, sw.hex)}
                          />
                        );
                      })}
                    </div>
                    <div className="fc-preview-price">
                      <Heart size={11} fill="#fb7185" color="#fb7185" /> {preview.priceLikes} Likes
                    </div>
                  </>
                ) : (
                  <div className="fc-preview-empty">"Click an icon on the left."</div>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
