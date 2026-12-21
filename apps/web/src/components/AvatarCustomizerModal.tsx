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
  TOP_CATALOG
} from "@studiofeed/shared";
import { ChevronLeft, ChevronRight, Heart, RotateCcw, RotateCw } from "lucide-react";
import { AvatarPreview3D } from "./AvatarPreview3D";
import { AvatarNameInput } from "./AvatarNameInput";
import { getCurrentSessionAccount } from "../auth/accountStore";

const TURN_ORDER: Direction8[] = ["S", "SW", "W", "NW", "N", "NE", "E", "SE"];
const VIBE_STORAGE_KEY = "studiofeed_aura_vibe_v1";

type DrawerTab = "hats" | "glasses" | "jewelry" | "facial" | "body" | "presets";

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

/** Crisp original SVG icons for the 5 classic vertical part stepper slots */
function PartIcon({ kind }: { kind: "hair" | "face" | "top" | "bottom" | "shoes" }) {
  switch (kind) {
    case "hair":
      return (
        <svg viewBox="0 0 36 36" className="ac-part-svg" aria-hidden="true">
          <path
            d="M8 21c0-7.5 4.2-13 10.5-13 4.8 0 8.5 2.8 9.5 7.5 1.8.8 2.5 2.8 1.5 5-1.2 2.4-3.8 2.5-5.5 1.2-1.8-1.4-4-2.2-6.5-2.2-3.5 0-6.2 1.8-7.5 4.2-.8-1-2-1.6-2-2.7z"
            fill="currentColor"
            opacity="0.92"
          />
          <path
            d="M11 14.5c2.2-2.5 5.4-3.5 8.8-2.8"
            stroke="rgba(15,23,42,0.45)"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      );
    case "face":
      return (
        <svg viewBox="0 0 36 36" className="ac-part-svg" aria-hidden="true">
          <ellipse cx="18" cy="18.5" rx="9.5" ry="11" fill="none" stroke="currentColor" strokeWidth="2.1" />
          <circle cx="14.5" cy="16.5" r="1.5" fill="currentColor" />
          <circle cx="21.5" cy="16.5" r="1.5" fill="currentColor" />
          <path d="M14.5 22.2c1.2 1.5 2.4 2 3.5 2s2.3-.5 3.5-2" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case "top":
      return (
        <svg viewBox="0 0 36 36" className="ac-part-svg" aria-hidden="true">
          <path
            d="M13 8.5l5 3 5-3 5.5 3.2-2.3 5.8-2.7-1.4V28H12.5V16.1l-2.7 1.4-2.3-5.8L13 8.5z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          <path d="M15 9.8c1 1.8 5 1.8 6 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "bottom":
      return (
        <svg viewBox="0 0 36 36" className="ac-part-svg" aria-hidden="true">
          <path
            d="M11 8.5h14l1.5 19h-6l-2.5-11.5-2.5 11.5h-6l1.5-19z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          <line x1="11.5" y1="12.5" x2="24.5" y2="12.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case "shoes":
      return (
        <svg viewBox="0 0 36 36" className="ac-part-svg" aria-hidden="true">
          <path
            d="M7 23.5c0-3.5 1.5-7 3.5-8.5l2.5 2.5c1.8 1.5 4.2 1.8 6.8 1.5l5.5 1.2c2.2.5 3.7 1.8 3.7 3.8v1.5H7v-2z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          <line x1="7" y1="26.5" x2="29" y2="26.5" stroke="currentColor" strokeWidth="2.0" strokeLinecap="round" />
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
  onChange: (patch: Partial<AvatarConfig>) => void;
  onPickClothing: (id: string) => void;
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
  onChange,
  onPickClothing,
  onDone,
  doneLabel = "I'm Done"
}: AvatarCustomizerModalProps) {
  const [facing, setFacing] = useState<Direction8>("S");
  const [vibe, setVibe] = useState<string>(() => loadSavedVibe());
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>("hats");

  useEffect(() => {
    saveVibe(vibe);
  }, [vibe]);

  const outfit = resolveAvatarOutfit(avatar);
  const wearableHats = HAT_CATALOG.filter((h) => h.id !== "headphones");

  const hairRoster = getHairStylesForGender(avatar.gender, avatar.hairStyle);
  const hairIdx = hairRoster.findIndex((h) => h.id === avatar.hairStyle);
  const faceIdx = FACE_STYLES.findIndex((f) => f.id === avatar.faceStyle);
  const topIdx = TOP_CATALOG.findIndex((t) => t.id === outfit.topStyle);
  const bottomIdx = BOTTOM_CATALOG.findIndex((b) => b.id === outfit.bottomStyle);
  const shoeIdx = SHOE_CATALOG.findIndex((s) => s.id === outfit.shoeStyle);

  const currentHair = hairRoster[hairIdx >= 0 ? hairIdx : 0];
  const currentFace = FACE_STYLES[faceIdx >= 0 ? faceIdx : 0];
  const headShapeFound = HEAD_SHAPES.findIndex((h) => h.id === (avatar.headShape ?? "oval"));
  const headShapeIdx = headShapeFound >= 0 ? headShapeFound : 0;
  const currentHeadShape = HEAD_SHAPES[headShapeIdx];
  const currentTop = TOP_CATALOG[topIdx >= 0 ? topIdx : 0];
  const currentBottom = BOTTOM_CATALOG[bottomIdx >= 0 ? bottomIdx : 0];
  const currentShoe = SHOE_CATALOG[shoeIdx >= 0 ? shoeIdx : 0];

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

            {onDone && (
              <button type="button" className="btn-primary ac-done-btn" onClick={onDone}>
                {doneLabel}
              </button>
            )}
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
              <span className="ac-part-label">{currentHair.label}</span>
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
              onClick={() => onChange({ faceStyle: cycleItem(FACE_STYLES, faceIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Face: ${currentFace.label}`}>
              <PartIcon kind="face" />
              <span className="ac-part-label">{currentFace.label}</span>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next face style"
              onClick={() => onChange({ faceStyle: cycleItem(FACE_STYLES, faceIdx, 1).id })}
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
              <span className="ac-part-caption">Face Shape</span>
              <PartIcon kind="face" />
              <span className="ac-part-label" data-testid="face-shape-label">{currentHeadShape.label}</span>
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
              onClick={() => onChange({ topStyle: cycleItem(TOP_CATALOG, topIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Top: ${currentTop.name}`}>
              <PartIcon kind="top" />
              <span className="ac-part-label">{currentTop.name}</span>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next top"
              onClick={() => onChange({ topStyle: cycleItem(TOP_CATALOG, topIdx, 1).id })}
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
              onClick={() => onChange({ bottomStyle: cycleItem(BOTTOM_CATALOG, bottomIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Bottoms: ${currentBottom.name}`}>
              <PartIcon kind="bottom" />
              <span className="ac-part-label">{currentBottom.name}</span>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next bottoms"
              onClick={() => onChange({ bottomStyle: cycleItem(BOTTOM_CATALOG, bottomIdx, 1).id })}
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
              onClick={() => onChange({ shoeStyle: cycleItem(SHOE_CATALOG, shoeIdx, -1).id })}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="ac-part-box" title={`Shoes: ${currentShoe.name}`}>
              <PartIcon kind="shoes" />
              <span className="ac-part-label">{currentShoe.name}</span>
            </div>
            <button
              type="button"
              className="ac-arrow-btn"
              aria-label="Next shoes"
              onClick={() => onChange({ shoeStyle: cycleItem(SHOE_CATALOG, shoeIdx, 1).id })}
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
          {activeDrawer === "hats" && (
            <div className="chip-row">
              {wearableHats.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={"chip" + ((avatar.hat ?? "none") === h.id ? " active" : "")}
                  onClick={() => onChange({ hat: h.id })}
                  data-testid={`hat-opt-${h.id}`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          )}

          {activeDrawer === "glasses" && (
            <div className="chip-row">
              {GLASSES_CATALOG.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={"chip" + ((avatar.glasses ?? "none") === g.id ? " active" : "")}
                  onClick={() => onChange({ glasses: g.id })}
                >
                  {g.label}
                </button>
              ))}
            </div>
          )}

          {activeDrawer === "jewelry" && (
            <div className="chip-row">
              {JEWELRY_CATALOG.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  className={"chip" + ((avatar.jewelry ?? "none") === j.id ? " active" : "")}
                  onClick={() => onChange({ jewelry: j.id })}
                >
                  {j.label}
                </button>
              ))}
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
      </div>
    </div>
  );
}
