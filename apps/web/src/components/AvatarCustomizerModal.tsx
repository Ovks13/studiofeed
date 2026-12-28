import React, { useEffect, useRef, useState } from "react";
import {
  AvatarConfig,
  BOTTOM_CATALOG,
  BODY_SIZES,
  CLOTHING_CATALOG,
  CLOTHING_COLOR_SWATCHES,
  Direction8,
  EYE_COLORS,
  FACE_STYLES,
  FACIAL_HAIR_STYLES,
  GLASSES_CATALOG,
  HAIR_COLORS,
  getHairStylesForGender,
  HEAD_SHAPES,
  HAT_CATALOG,
  JEWELRY_CATALOG,
  resolveAvatarOutfit,
  SHOE_CATALOG,
  SKIN_TONES,
  starterItemKeysForGender,
  TOP_CATALOG,
  clothingItemKey
} from "@studiofeed/shared";
import { ChevronLeft, ChevronRight, Heart, Lock, RotateCcw, RotateCw, ShoppingBag } from "lucide-react";
import { AvatarPreview3D } from "./AvatarPreview3D";
import { AvatarNameInput } from "./AvatarNameInput";
import { getCurrentSessionAccount } from "../auth/accountStore";

const TURN_ORDER: Direction8[] = ["S", "SW", "W", "NW", "N", "NE", "E", "SE"];
const VIBE_STORAGE_KEY = "studiofeed_aura_vibe_v1";

type DrawerTab = "faces" | "hats" | "glasses" | "jewelry" | "facial" | "body" | "presets";

function loadSavedVibe(): string {
  try {
    const acc = getCurrentSessionAccount();
    const key = acc?.email ? `${VIBE_STORAGE_KEY}:${acc.email}` : VIBE_STORAGE_KEY;
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function saveVibe(val: string) {
  try {
    const acc = getCurrentSessionAccount();
    const key = acc?.email ? `${VIBE_STORAGE_KEY}:${acc.email}` : VIBE_STORAGE_KEY;
    localStorage.setItem(key, val);
  } catch {
    // ignore storage errors
  }
}

function cycleItem<T>(list: readonly T[], currentIndex: number, delta: -1 | 1): T {
  const len = list.length;
  const idx = currentIndex < 0 ? 0 : currentIndex;
  return list[(idx + delta + len) % len];
}

function cycleSwatchHex(swatches: readonly { hex: string }[], currentHex: string, delta: -1 | 1): string {
  const norm = (currentHex || "").toLowerCase();
  const idx = swatches.findIndex((s) => s.hex.toLowerCase() === norm);
  return cycleItem(swatches, idx, delta).hex;
}


function PartIcon({ kind }: { kind: "hair" | "face" | "shape" | "top" | "bottom" | "shoes" }) {
  const stroke = "#2d1f1a";
  switch (kind) {
    case "hair":
      return (
        <svg viewBox="0 0 32 32" className="ac-part-svg" aria-hidden="true">
          <path d="M7 22c-1.5-5 0-12 5-14 2.5-1 5.5-1.5 8-0.5 4.5 1.8 6.5 7 5 13-1.2-3.5-3.5-5.5-6.5-5-1.8 0.3-3.5-1.5-5.5-0.8-2.5 0.9-4.5 3.3-6 7.3z" fill="#c98e54" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M11 10.5c2.5-1.5 6.5-1.5 9.5 0.5" fill="none" stroke="#fff3df" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "face":
      return (
        <svg viewBox="0 0 32 32" className="ac-part-svg" aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" fill="#f3cfa8" stroke={stroke} strokeWidth="2" />
          <circle cx="12.2" cy="14.5" r="1.6" fill={stroke} />
          <circle cx="19.8" cy="14.5" r="1.6" fill={stroke} />
          <path d="M12.5 20c2 1.8 5 1.8 7 0" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case "shape":
      return (
        <svg viewBox="0 0 32 32" className="ac-part-svg" aria-hidden="true">
          <path d="M9 12c0-4.5 3-7 7-7s7 2.5 7 7c0 5.5-2.8 11.5-7 13.5-4.2-2-7-8-7-13.5z" fill="#f6d8b8" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M12 13.5h8" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2.5" />
        </svg>
      );
    case "top":
      return (
        <svg viewBox="0 0 32 32" className="ac-part-svg" aria-hidden="true">
          <path d="M11 7l5 2.5L21 7l6 4.5-3 5-3-1.5V26H11V15l-3 1.5-3-5L11 7z" fill="#7aa6d6" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case "bottom":
      return (
        <svg viewBox="0 0 32 32" className="ac-part-svg" aria-hidden="true">
          <path d="M9 6h14l2 20h-6.5L16 15.5 13.5 26H7L9 6z" fill="#4f6b8a" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case "shoes":
      return (
        <svg viewBox="0 0 32 32" className="ac-part-svg" aria-hidden="true">
          <path d="M6 19c0-4 2-7 5-7h4l3 4h6c2.2 0 3.5 1.5 3.5 3.5V23H6v-4z" fill="#d97757" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M6 21.5h21.5" stroke="#fff7ec" strokeWidth="1.8" />
        </svg>
      );
  }
}

interface ColorStepperProps {
  ariaLabel: string;
  color: string;
  swatches: readonly { id: string; label: string; hex: string }[];
  allowCustomPicker?: boolean;
  onChange: (hex: string) => void;
}

function ColorStepper({ ariaLabel, color, swatches, allowCustomPicker = true, onChange }: ColorStepperProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(color) ? color : swatches[0]?.hex ?? "#38bdf8";

  return (
    <div className="ac-stepper-row ac-color-row" aria-label={ariaLabel}>
      <button
        type="button"
        className="ac-arrow-btn"
        aria-label={`Previous ${ariaLabel}`}
        onClick={() => onChange(cycleSwatchHex(swatches, safeHex, -1))}
      >
        <ChevronLeft size={16} />
      </button>
      <button
        type="button"
        className="ac-color-box"
        style={{ background: safeHex }}
        title={allowCustomPicker ? `${ariaLabel} — click for custom color` : ariaLabel}
        onClick={() => {
          if (allowCustomPicker && inputRef.current) {
            inputRef.current.click();
          } else {
            onChange(cycleSwatchHex(swatches, safeHex, 1));
          }
        }}
      >
        <span className="ac-color-gloss" />
        {allowCustomPicker && (
          <input
            ref={inputRef}
            type="color"
            value={safeHex}
            aria-label={`Custom ${ariaLabel}`}
            className="ac-color-hidden-input"
            onChange={(e) => onChange(e.target.value)}
          />
        )}
      </button>
      <button
        type="button"
        className="ac-arrow-btn"
        aria-label={`Next ${ariaLabel}`}
        onClick={() => onChange(cycleSwatchHex(swatches, safeHex, 1))}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

export interface AvatarCustomizerModalProps {
  avatar: AvatarConfig;
  owned: string[];
  /** Individual owned clothes & accessories keys ("top:hoodie", "hat:snapback", etc.). */
  ownedItems?: string[];
  onChange: (patch: Partial<AvatarConfig>) => void;
  onPickClothing: (id: string) => void;
  onOpenClothesShop?: () => void;
  onDone?: () => void;
  doneLabel?: string;
}

/**
 * Classic Side-by-Side Avatar Customizer in StudioFeed's modern dark/glass styling:
 * - Left column: 5 vertical < [Part Icon + Label] > arrow steppers (Hair, Face, Top, Bottoms, Shoes)
 * - Center column: Large live 3D Aura on circular pedestal + Back / Turn buttons underneath
 * - Right column: 5 vertical < [Big Color Swatch] > steppers aligned row-for-row (Hair, Skin, Top, Bottoms, Shoes)
 * - Profile panel: Aura Name, Male/Female radio toggle, Your Vibe, and I'm Done button
 * - Compact secondary drawer strip below for Hats, Glasses, Jewelry, Facial Hair, Body Size & Presets
 */
export function AvatarCustomizerModal({
  avatar,
  owned,
  ownedItems,
  onChange,
  onPickClothing,
  onOpenClothesShop,
  onDone,
  doneLabel = "I'm Done"
}: AvatarCustomizerModalProps) {
  const [facing, setFacing] = useState<Direction8>("S");
  const [vibe, setVibe] = useState<string>(() => loadSavedVibe());
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>("faces");

  useEffect(() => {
    saveVibe(vibe);
  }, [vibe]);

  const outfit = resolveAvatarOutfit(avatar);
  const wearableHats = HAT_CATALOG.filter((h) => h.id !== "headphones");

  const ownedItemSet = new Set<string>(ownedItems && ownedItems.length > 0 ? ownedItems : starterItemKeysForGender(avatar.gender));
  // Always treat currently equipped pieces as owned so the player is never locked out of their active look
  if (outfit.topStyle) ownedItemSet.add(clothingItemKey("top", outfit.topStyle));
  if (outfit.bottomStyle) ownedItemSet.add(clothingItemKey("bottom", outfit.bottomStyle));
  if (outfit.shoeStyle) ownedItemSet.add(clothingItemKey("shoe", outfit.shoeStyle));
  if (avatar.hat && avatar.hat !== "headphones") ownedItemSet.add(clothingItemKey("hat", avatar.hat));
  if (avatar.glasses) ownedItemSet.add(clothingItemKey("glasses", avatar.glasses));
  if (avatar.jewelry) ownedItemSet.add(clothingItemKey("jewelry", avatar.jewelry));
  if (avatar.hairStyle) ownedItemSet.add(clothingItemKey("hair", avatar.hairStyle));
  if (avatar.faceStyle) ownedItemSet.add(clothingItemKey("face", avatar.faceStyle));

  const ownedTops = TOP_CATALOG.filter((t) => ownedItemSet.has(clothingItemKey("top", t.id)));
  const ownedBottoms = BOTTOM_CATALOG.filter((b) => ownedItemSet.has(clothingItemKey("bottom", b.id)));
  const ownedShoes = SHOE_CATALOG.filter((s) => ownedItemSet.has(clothingItemKey("shoe", s.id)));

  const hairRoster = getHairStylesForGender(avatar.gender, avatar.hairStyle).filter(
    (h) => h.id === avatar.hairStyle || ownedItemSet.has(clothingItemKey("hair", h.id))
  );
  const ownedFaces = FACE_STYLES.filter(
    (f) => f.id === avatar.faceStyle || ownedItemSet.has(clothingItemKey("face", f.id))
  );
  const hairIdx = hairRoster.findIndex((h) => h.id === avatar.hairStyle);
  const faceIdx = ownedFaces.findIndex((f) => f.id === avatar.faceStyle);
  const topIdx = ownedTops.findIndex((t) => t.id === outfit.topStyle);
  const bottomIdx = ownedBottoms.findIndex((b) => b.id === outfit.bottomStyle);
  const shoeIdx = ownedShoes.findIndex((s) => s.id === outfit.shoeStyle);

  const currentHair = hairRoster[hairIdx >= 0 ? hairIdx : 0];
  const currentFace = FACE_STYLES[faceIdx >= 0 ? faceIdx : 0];
  const headShapeFound = HEAD_SHAPES.findIndex((h) => h.id === (avatar.headShape ?? "oval"));
  const headShapeIdx = headShapeFound >= 0 ? headShapeFound : 0;
  const currentHeadShape = HEAD_SHAPES[headShapeIdx];
  const currentTop = ownedTops[topIdx >= 0 ? topIdx : 0] ?? TOP_CATALOG[0];
  const currentBottom = ownedBottoms[bottomIdx >= 0 ? bottomIdx : 0] ?? BOTTOM_CATALOG[0];
  const currentShoe = ownedShoes[shoeIdx >= 0 ? shoeIdx : 0] ?? SHOE_CATALOG[0];

  const turnNext = () => {
    const idx = TURN_ORDER.indexOf(facing);
    setFacing(TURN_ORDER[(idx + 1) % TURN_ORDER.length]);
  };
  const toggleBack = () => setFacing((f) => (f === "N" ? "S" : "N"));

  const handleGenderChange = (nextGender: "male" | "female") => {
    if (avatar.gender === nextGender) return;
    onChange({ gender: nextGender });
  };

  return (
    <div className="ac-shell" data-testid="avatar-customizer-v4">
      {/* Top / Profile Identity Bar (Aura Name + Male/Female Radio + Your Vibe + I'm Done) */}
      <div className="ac-profile-bar">
        <div className="ac-profile-fields">
          <div className="ac-name-gender-row">
            <div className="ac-field-group ac-name-field">
              <label className="ac-label">Aura Name</label>
              <AvatarNameInput
                value={avatar.displayName}
                onCommit={(n) => onChange({ displayName: n })}
                className="ac-input"
              />
            </div>

            <div className="ac-gender-group" role="radiogroup" aria-label="Style silhouette">
              <label className={"ac-radio-label" + (avatar.gender === "male" ? " active" : "")}>
                <input
                  type="radio"
                  name="aura-gender"
                  checked={avatar.gender === "male"}
                  onChange={() => handleGenderChange("male")}
                />
                <span>Male</span>
              </label>
              <label className={"ac-radio-label" + (avatar.gender === "female" ? " active" : "")}>
                <input
                  type="radio"
                  name="aura-gender"
                  checked={avatar.gender === "female"}
                  onChange={() => handleGenderChange("female")}
                />
                <span>Female</span>
              </label>
            </div>
          </div>

          <div className="ac-vibe-row">
            <div className="ac-field-group ac-vibe-field">
              <label className="ac-label" htmlFor="aura-vibe-input">Your Vibe</label>
              <input
                id="aura-vibe-input"
                type="text"
                maxLength={60}
                className="ac-input"
                placeholder="Late-night rooftop beats & synth grooves..."
                value={vibe}
                onChange={(e) => setVibe(e.target.value)}
              />
            </div>

            <span className="ac-tagline">Ready to reinvent yourself? Go ahead, you know the routine.</span>
          </div>
        </div>
      </div>

      {/* Centerpiece 3-Column Customizer Stage */}
      <div className="ac-stage-grid">
        {/* LEFT COLUMN: 5 Vertical Part Arrow Steppers */}
        <div className="ac-col ac-col-left" aria-label="Aura parts">
          {/* 1. Hair */}
          <div className="ac-stepper-row">
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Previous hairstyle"
              onClick={() => onChange({ hairStyle: cycleItem(hairRoster, hairIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Hair: ${currentHair.label}`}>
              <PartIcon kind="hair" />
              <div className="ac-part-text">
                <span className="ac-part-caption">Hair · {hairRoster.length}/{getHairStylesForGender(avatar.gender).length}</span>
                <span className="ac-part-label">{currentHair.label}</span>
              </div>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next hairstyle"
              onClick={() => onChange({ hairStyle: cycleItem(hairRoster, hairIdx, 1).id })}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* 2. Face */}
          <div className="ac-stepper-row">
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Previous face style"
              onClick={() => onChange({ faceStyle: cycleItem(ownedFaces, faceIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Face: ${currentFace.label}`}>
              <PartIcon kind="face" />
              <div className="ac-part-text">
                <span className="ac-part-caption">Expression · {ownedFaces.length}/{FACE_STYLES.length}</span>
                <span className="ac-part-label">{currentFace.label}</span>
              </div>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next face style"
              onClick={() => onChange({ faceStyle: cycleItem(ownedFaces, faceIdx, 1).id })}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* 2b. Face Shape */}
          <div className="ac-stepper-row ac-face-shape-row">
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Previous face shape"
              data-testid="face-shape-prev"
              onClick={() => onChange({ headShape: cycleItem(HEAD_SHAPES, headShapeIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Face Shape: ${currentHeadShape.label}`}>
              <PartIcon kind="shape" />
              <div className="ac-part-text">
                <span className="ac-part-caption">Face Shape</span>
                <span className="ac-part-label" data-testid="face-shape-label">{currentHeadShape.label}</span>
              </div>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next face shape"
              data-testid="face-shape-next"
              onClick={() => onChange({ headShape: cycleItem(HEAD_SHAPES, headShapeIdx, 1).id })}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* 3. Top */}
          <div className="ac-stepper-row">
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Previous top"
              onClick={() => onChange({ topStyle: cycleItem(ownedTops, topIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Top: ${currentTop.name}`}>
              <PartIcon kind="top" />
              <div className="ac-part-text">
                <span className="ac-part-caption">Top · {ownedTops.length}/{TOP_CATALOG.length}</span>
                <span className="ac-part-label">{currentTop.name}</span>
              </div>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next top"
              onClick={() => onChange({ topStyle: cycleItem(ownedTops, topIdx, 1).id })}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* 4. Bottoms */}
          <div className="ac-stepper-row">
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Previous bottoms"
              onClick={() => onChange({ bottomStyle: cycleItem(ownedBottoms, bottomIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Bottoms: ${currentBottom.name}`}>
              <PartIcon kind="bottom" />
              <div className="ac-part-text">
                <span className="ac-part-caption">Bottoms · {ownedBottoms.length}/{BOTTOM_CATALOG.length}</span>
                <span className="ac-part-label">{currentBottom.name}</span>
              </div>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next bottoms"
              onClick={() => onChange({ bottomStyle: cycleItem(ownedBottoms, bottomIdx, 1).id })}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* 5. Shoes */}
          <div className="ac-stepper-row">
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Previous shoes"
              onClick={() => onChange({ shoeStyle: cycleItem(ownedShoes, shoeIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Shoes: ${currentShoe.name}`}>
              <PartIcon kind="shoes" />
              <div className="ac-part-text">
                <span className="ac-part-caption">Shoes · {ownedShoes.length}/{SHOE_CATALOG.length}</span>
                <span className="ac-part-label">{currentShoe.name}</span>
              </div>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next shoes"
              onClick={() => onChange({ shoeStyle: cycleItem(ownedShoes, shoeIdx, 1).id })}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* CENTER COLUMN: Live 3D Aura Turntable + Back / Turn Controls */}
        <div className="ac-col ac-col-center">
          <div className="ac-turntable-frame">
            <AvatarPreview3D avatar={avatar} facing={facing} className="ac-preview-3d" />
            <div className="ac-drag-hint">Drag to spin 360°</div>
          </div>
          <div className="ac-turntable-actions">
            <button
              type="button"
              className={"btn-secondary ac-turn-btn" + (facing === "N" ? " active" : "")}
              onClick={toggleBack}
              data-testid="aura-back-btn"
            >
              <RotateCcw size={13} /> {facing === "N" ? "Front" : "Back"}
            </button>
            <button
              type="button"
              className="btn-secondary ac-turn-btn"
              onClick={turnNext}
              data-testid="aura-turn-btn"
            >
              <RotateCw size={13} /> Turn
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: 5 Aligned Color Swatch Steppers */}
        <div className="ac-col ac-col-right" aria-label="Aura colors">
          <ColorStepper
            ariaLabel="Hair color"
            color={avatar.hairColor}
            swatches={HAIR_COLORS}
            allowCustomPicker
            onChange={(hex) => onChange({ hairColor: hex })}
          />
          <ColorStepper
            ariaLabel="Skin tone"
            color={avatar.skinTone}
            swatches={SKIN_TONES}
            allowCustomPicker={false}
            onChange={(hex) => onChange({ skinTone: hex })}
          />
          <ColorStepper
            ariaLabel="Eye color"
            color={avatar.eyeColor ?? EYE_COLORS[0].hex}
            swatches={EYE_COLORS}
            allowCustomPicker
            onChange={(hex) => onChange({ eyeColor: hex })}
          />
          <ColorStepper
            ariaLabel="Top color"
            color={outfit.topColor}
            swatches={CLOTHING_COLOR_SWATCHES}
            allowCustomPicker
            onChange={(hex) => onChange({ topColor: hex })}
          />
          <ColorStepper
            ariaLabel="Bottoms color"
            color={outfit.bottomColor}
            swatches={CLOTHING_COLOR_SWATCHES}
            allowCustomPicker
            onChange={(hex) => onChange({ bottomColor: hex })}
          />
          <ColorStepper
            ariaLabel="Shoes color"
            color={outfit.shoeColor}
            swatches={CLOTHING_COLOR_SWATCHES}
            allowCustomPicker
            onChange={(hex) => onChange({ shoeColor: hex })}
          />
        </div>
      </div>

      {/* Compact Secondary Pill Strip & Drawer for Hats, Glasses, Jewelry, Facial Hair, Body Size & Presets */}
      <div className="ac-drawer-section">
        <div className="ac-drawer-tabs" role="tablist" aria-label="More customization options">
          {(
            [
              ["faces", "Faces"],
              ["hats", "Hats"],
              ["glasses", "Glasses"],
              ["jewelry", "Jewelry"],
              ["facial", "Facial Hair"],
              ["body", "Body & Head"],
              ["presets", "Presets"]
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeDrawer === id}
              className={"ac-drawer-tab" + (activeDrawer === id ? " active" : "")}
              onClick={() => setActiveDrawer(id)}
              data-testid={`ac-tab-${id}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ac-drawer-body">
          {activeDrawer === "faces" && (
            <div className="chip-row">
              {ownedFaces.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={"chip" + (avatar.faceStyle === f.id ? " active" : "")}
                  onClick={() => onChange({ faceStyle: f.id })}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {activeDrawer === "hats" && (
            <div className="chip-row">
              {wearableHats.map((h) => {
                const isOwned = h.id === "none" || h.priceLikes === 0 || ownedItemSet.has(clothingItemKey("hat", h.id));
                return (
                  <button
                    key={h.id}
                    type="button"
                    className={"chip" + ((avatar.hat ?? "none") === h.id ? " active" : "") + (!isOwned ? " ac-chip-locked" : "")}
                    onClick={() => {
                      if (isOwned) onChange({ hat: h.id });
                      else onOpenClothesShop?.();
                    }}
                    title={isOwned ? h.label : `Buy ${h.label} in Phone → Clothes (${h.priceLikes} Likes)`}
                    data-testid={`hat-opt-${h.id}`}
                  >
                    {!isOwned && <Lock size={11} />}
                    <span>{h.label}</span>
                    {!isOwned && <span className="ac-chip-price"><Heart size={10} /> {h.priceLikes}</span>}
                  </button>
                );
              })}
              {(avatar.hat ?? "none") !== "none" && (
                <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="muted small">Hat color</span>
                  <ColorStepper
                    ariaLabel="Hat color"
                    color={avatar.hatColor ?? CLOTHING_COLOR_SWATCHES[0].hex}
                    swatches={CLOTHING_COLOR_SWATCHES}
                    allowCustomPicker
                    onChange={(hex) => onChange({ hatColor: hex })}
                  />
                </div>
              )}
            </div>
          )}

          {activeDrawer === "glasses" && (
            <div className="chip-row">
              {GLASSES_CATALOG.map((g) => {
                const isOwned = g.id === "none" || g.priceLikes === 0 || ownedItemSet.has(clothingItemKey("glasses", g.id));
                return (
                  <button
                    key={g.id}
                    type="button"
                    className={"chip" + ((avatar.glasses ?? "none") === g.id ? " active" : "") + (!isOwned ? " ac-chip-locked" : "")}
                    onClick={() => {
                      if (isOwned) onChange({ glasses: g.id });
                      else onOpenClothesShop?.();
                    }}
                    title={isOwned ? g.label : `Buy ${g.label} in Phone → Clothes (${g.priceLikes} Likes)`}
                    data-testid={`glasses-opt-${g.id}`}
                  >
                    {!isOwned && <Lock size={11} />}
                    <span>{g.label}</span>
                    {!isOwned && <span className="ac-chip-price"><Heart size={10} /> {g.priceLikes}</span>}
                  </button>
                );
              })}
            </div>
          )}

          {activeDrawer === "jewelry" && (
            <div className="chip-row">
              {JEWELRY_CATALOG.map((j) => {
                const isOwned = j.id === "none" || j.priceLikes === 0 || ownedItemSet.has(clothingItemKey("jewelry", j.id));
                return (
                  <button
                    key={j.id}
                    type="button"
                    className={"chip" + ((avatar.jewelry ?? "none") === j.id ? " active" : "") + (!isOwned ? " ac-chip-locked" : "")}
                    onClick={() => {
                      if (isOwned) onChange({ jewelry: j.id });
                      else onOpenClothesShop?.();
                    }}
                    title={isOwned ? j.label : `Buy ${j.label} in Phone → Clothes (${j.priceLikes} Likes)`}
                    data-testid={`jewelry-opt-${j.id}`}
                  >
                    {!isOwned && <Lock size={11} />}
                    <span>{j.label}</span>
                    {!isOwned && <span className="ac-chip-price"><Heart size={10} /> {j.priceLikes}</span>}
                  </button>
                );
              })}
            </div>
          )}

          {activeDrawer === "facial" && (
            <div className="chip-row">
              {FACIAL_HAIR_STYLES.map((fh) => (
                <button
                  key={fh.id}
                  type="button"
                  className={"chip" + ((avatar.facialHair ?? "none") === fh.id ? " active" : "")}
                  onClick={() => onChange({ facialHair: fh.id })}
                >
                  {fh.label}
                </button>
              ))}
            </div>
          )}

          {activeDrawer === "body" && (
            <div className="ac-body-head-drawer">
            <div className="ac-drawer-subtitle">Body Size</div>
            <div className="chip-row">
              {BODY_SIZES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={"chip" + (avatar.bodySize === b.id ? " active" : "")}
                  onClick={() => onChange({ bodySize: b.id })}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <div className="ac-drawer-subtitle" style={{ marginTop: 8 }}>Face Shape</div>
            <div className="chip-row" role="radiogroup" aria-label="Face shape">
              {HEAD_SHAPES.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  role="radio"
                  aria-checked={(avatar.headShape ?? "oval") === h.id}
                  className={"chip" + ((avatar.headShape ?? "oval") === h.id ? " active" : "")}
                  onClick={() => onChange({ headShape: h.id })}
                  data-testid={"head-shape-" + h.id}
                >
                  {h.label}
                </button>
              ))}
            </div>
            </div>
          )}

          {activeDrawer === "presets" && (
            <div className="chip-row">
              {CLOTHING_CATALOG.map((c) => {
                const isOwned = owned.includes(c.id);
                const wearing = avatar.clothingId === c.id && !avatar.topStyle;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={"chip" + (wearing ? " active" : "")}
                    onClick={() => onPickClothing(c.id)}
                  >
                    {c.name} {!isOwned && c.priceLikes > 0 && <><Heart size={11} /> {c.priceLikes}</>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div className="ac-footer-bar">
          {onOpenClothesShop ? (
            <button type="button" className="ac-shop-banner-btn" onClick={onOpenClothesShop} data-testid="closet-open-shop-btn">
              <ShoppingBag size={14} /> Shop in Phone → Clothes
            </button>
          ) : (
            <span className="ac-footer-spacer" />
          )}
          {onDone && (
            <button type="button" className="btn-primary ac-done-btn" onClick={onDone} data-testid="aura-done-btn">
              {doneLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
