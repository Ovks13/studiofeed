import React, { useMemo, useState } from "react";
import {
  BOTTOM_CATALOG,
  GLASSES_CATALOG,
  HAT_CATALOG,
  JEWELRY_CATALOG,
  SHOE_CATALOG,
  TOP_CATALOG,
  WardrobeCategory,
  clothingItemKey,
  MENS_HAIR_STYLES,
  WOMENS_HAIR_STYLES,
  FACE_STYLES,
  ClothingGender,
  hairUnlockPrice,
  faceUnlockPrice,
  starterHairForGender,
  starterFacesForGender
} from "@studiofeed/shared";
import { Check, Heart, ShoppingBag, Sparkles } from "lucide-react";

type CatalogueTab = WardrobeCategory;

const TABS: { id: CatalogueTab; label: string; subtitle: string }[] = [
  { id: "top", label: "Tops", subtitle: "Tees, Hoodies, Jackets & Blazers" },
  { id: "bottom", label: "Bottoms", subtitle: "Jeans, Cargos, Skirts & Trousers" },
  { id: "shoe", label: "Shoes", subtitle: "Sneakers, High-Tops, Loafers & Boots" },
  { id: "hat", label: "Hats", subtitle: "Caps, Beanies, Snapbacks & Brims" },
  { id: "glasses", label: "Glasses", subtitle: "Shades & Street Frames" },
  { id: "jewelry", label: "Bags & Jewelry", subtitle: "Crossbody Bags, Scarves, Chains, Studs & Hoops" },
  { id: "hair", label: "Hair", subtitle: "Extra chibi cuts beyond your 5 starters" },
  { id: "face", label: "Faces", subtitle: "Extra expressions beyond your 5 starters" }
];

interface ShopItem {
  category: WardrobeCategory;
  id: string;
  key: string;
  name: string;
  styleTag: string;
  priceLikes: number;
  swatchColor: string;
}

function ItemSwatchIcon({ category, color }: { category: WardrobeCategory; color: string }) {
  const ink = "#2d1f1a";
  switch (category) {
    case "top":
      return (
        <svg viewBox="0 0 48 48" className="cc-item-svg" aria-hidden="true">
          <path
            d="M16 10l8 4 8-4 8 5-3.5 9-4-2V39H15.5V22l-4 2L8 15l8-5z"
            fill={color}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M19 12c2 3 8 3 10 0" fill="none" stroke={ink} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case "bottom":
      return (
        <svg viewBox="0 0 48 48" className="cc-item-svg" aria-hidden="true">
          <path
            d="M14 9h20l2.5 30h-8.5L24 23l-4 16h-8.5L14 9z"
            fill={color}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <line x1="14.5" y1="15" x2="33.5" y2="15" stroke={ink} strokeWidth="2" />
        </svg>
      );
    case "shoe":
      return (
        <svg viewBox="0 0 48 48" className="cc-item-svg" aria-hidden="true">
          <path
            d="M8 31c0-5 2-10 5-12l4 3.5c2.5 2 6 2.5 9.5 2l7.5 1.8c3 .8 5 2.5 5 5.2V35H8v-4z"
            fill={color}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M8 35h31v3.5H8z" fill="#f8fafc" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case "hat":
      return (
        <svg viewBox="0 0 48 48" className="cc-item-svg" aria-hidden="true">
          <path
            d="M11 29c0-9 5.5-15 13-15s13 6 13 15H11z"
            fill={color}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M7 29h34c1.5 0 2.5 1 2.5 2.5S42.5 34 41 34H7c-1.5 0-2.5-1-2.5-2.5S5.5 29 7 29z"
            fill={color}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "glasses":
      return (
        <svg viewBox="0 0 48 48" className="cc-item-svg" aria-hidden="true">
          <rect x="6" y="18" width="15" height="12" rx="4" fill={color} fillOpacity="0.88" stroke={ink} strokeWidth="2.4" />
          <rect x="27" y="18" width="15" height="12" rx="4" fill={color} fillOpacity="0.88" stroke={ink} strokeWidth="2.4" />
          <path d="M21 23h6" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case "jewelry":
      return (
        <svg viewBox="0 0 48 48" className="cc-item-svg" aria-hidden="true">
          <path
            d="M12 12c0 12 5 20 12 20s12-8 12-20"
            fill="none"
            stroke={ink}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M12 12c0 12 5 20 12 20s12-8 12-20"
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <polygon points="24,28 29,34 24,40 19,34" fill={color} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
        </svg>
      );
  }
}

export interface ClothesCatalogueAppProps {
  likes: number;
  ownedItems: string[];
  gender?: ClothingGender;
  inOwnPrivateRoom: boolean;
  onBuyItem: (category: WardrobeCategory, id: string, name: string, priceLikes: number) => void;
  onOpenCloset?: () => void;
}

export function ClothesCatalogueApp({
  likes,
  ownedItems,
  gender = "male",
  inOwnPrivateRoom,
  onBuyItem,
  onOpenCloset
}: ClothesCatalogueAppProps) {
  const [activeTab, setActiveTab] = useState<CatalogueTab>("top");

  const ownedSet = useMemo(() => new Set(ownedItems), [ownedItems]);

  const itemsByTab = useMemo<Partial<Record<CatalogueTab, ShopItem[]>> & Record<string, ShopItem[]>>(() => {
    return {
      top: TOP_CATALOG.map((t) => ({
        category: "top",
        id: t.id,
        key: clothingItemKey("top", t.id),
        name: t.name,
        styleTag: t.styleTag ?? "Apparel",
        priceLikes: t.priceLikes,
        swatchColor: t.defaultColor
      })),
      bottom: BOTTOM_CATALOG.map((b) => ({
        category: "bottom",
        id: b.id,
        key: clothingItemKey("bottom", b.id),
        name: b.name,
        styleTag: b.styleTag ?? "Bottoms",
        priceLikes: b.priceLikes,
        swatchColor: b.defaultColor
      })),
      shoe: SHOE_CATALOG.map((s) => ({
        category: "shoe",
        id: s.id,
        key: clothingItemKey("shoe", s.id),
        name: s.name,
        styleTag: s.styleTag ?? "Footwear",
        priceLikes: s.priceLikes,
        swatchColor: s.defaultColor
      })),
      hat: HAT_CATALOG.filter((h) => h.id !== "none" && h.id !== "headphones").map((h) => ({
        category: "hat",
        id: h.id,
        key: clothingItemKey("hat", h.id),
        name: h.label,
        styleTag: h.styleTag,
        priceLikes: h.priceLikes,
        swatchColor: h.previewColor
      })),
      glasses: GLASSES_CATALOG.filter((g) => g.id !== "none").map((g) => ({
        category: "glasses",
        id: g.id,
        key: clothingItemKey("glasses", g.id),
        name: g.label,
        styleTag: g.styleTag,
        priceLikes: g.priceLikes,
        swatchColor: g.previewColor
      })),
      jewelry: JEWELRY_CATALOG.filter((j) => j.id !== "none").map((j) => ({
        category: "jewelry",
        id: j.id,
        key: clothingItemKey("jewelry", j.id),
        name: j.label,
        styleTag: j.styleTag,
        priceLikes: j.priceLikes,
        swatchColor: j.previewColor
      })),
      hair: (gender === "female" ? WOMENS_HAIR_STYLES : MENS_HAIR_STYLES).map((h) => ({
        category: "hair" as const,
        id: h.id,
        key: clothingItemKey("hair", h.id),
        name: h.label,
        styleTag: starterHairForGender(gender).includes(h.id) ? "Starter" : gender === "female" ? "Women's Cut" : "Men's Cut",
        priceLikes: hairUnlockPrice(h.id, gender),
        swatchColor: "#5b3a29"
      })),
      face: FACE_STYLES.map((f) => ({
        category: "face" as const,
        id: f.id,
        key: clothingItemKey("face", f.id),
        name: f.label,
        styleTag: starterFacesForGender(gender).includes(f.id) ? "Starter" : "Expression",
        priceLikes: faceUnlockPrice(f.id, gender),
        swatchColor: "#f2c9a8"
      }))
    };
  }, [gender]);

  const allItems = useMemo(() => Object.values(itemsByTab).flat(), [itemsByTab]);
  const totalOwned = useMemo(
    () => allItems.filter((it) => ownedSet.has(it.key)).length,
    [allItems, ownedSet]
  );

  const currentTabMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];
  const visibleItems = [...(itemsByTab[activeTab] ?? [])].sort((a, b) => {
    const aOwned = ownedSet.has(a.key) ? 1 : 0;
    const bOwned = ownedSet.has(b.key) ? 1 : 0;
    if (aOwned !== bOwned) return aOwned - bOwned;
    return a.priceLikes - b.priceLikes;
  });

  return (
    <div className="cc-shell" data-testid="clothes-catalogue-app">
      {/* Header Banner */}
      <div className="cc-hero">
        <div className="cc-hero-top">
          <div className="cc-hero-title-wrap">
            <ShoppingBag size={16} color="#fbbf24" />
            <div>
              <div className="cc-hero-title">Clothes &amp; Accessories</div>
              <div className="cc-hero-sub">
                {totalOwned}/{allItems.length} unlocked · Spend Likes without affecting track Likes
              </div>
            </div>
          </div>
          <div className="cc-likes-pill" data-testid="cc-likes-balance" title="Spendable Likes">
            <Heart size={13} fill="#f43f5e" color="#f43f5e" />
            <span>{likes.toLocaleString()}</span>
          </div>
        </div>

        <div className="cc-closet-hint">
          <Sparkles size={13} color="#38bdf8" />
          <span>
            {inOwnPrivateRoom
              ? "Owned items are ready in your Room Closet."
              : "Visit your Private Room and tap Closet to wear what you buy."}
          </span>
          {inOwnPrivateRoom && onOpenCloset && (
            <button type="button" className="cc-closet-jump-btn" onClick={onOpenCloset}>
              Open Closet
            </button>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      <div className="cc-tabs" role="tablist" aria-label="Clothes and accessories categories">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            className={"cc-tab" + (activeTab === t.id ? " active" : "")}
            onClick={() => setActiveTab(t.id)}
            data-testid={"cc-tab-" + t.id}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="cc-section-head">
        <span className="cc-section-title">{currentTabMeta.label}</span>
        <span className="cc-section-sub">{currentTabMeta.subtitle}</span>
      </div>

      {/* Item Grid */}
      <div className="cc-grid">
        {visibleItems.map((item) => {
          const owned = ownedSet.has(item.key);
          const canAfford = likes >= item.priceLikes;
          return (
            <div
              key={item.key}
              className={"cc-card" + (owned ? " owned" : "")}
              data-testid={"cc-item-" + item.category + "-" + item.id}
            >
              <div className="cc-card-preview">
                <ItemSwatchIcon category={item.category} color={item.swatchColor} />
                <span className="cc-style-tag">{item.styleTag}</span>
              </div>

              <div className="cc-card-name">{item.name}</div>

              <div className="cc-card-footer">
                {owned ? (
                  <span className="cc-owned-badge" data-testid={"cc-owned-" + item.category + "-" + item.id}>
                    <Check size={13} strokeWidth={3} /> Owned
                  </span>
                ) : (
                  <button
                    type="button"
                    className={"cc-buy-btn" + (canAfford ? "" : " disabled")}
                    disabled={!canAfford}
                    onClick={() => onBuyItem(item.category, item.id, item.name, item.priceLikes)}
                    data-testid={"cc-buy-" + item.category + "-" + item.id}
                  >
                    {canAfford ? (
                      <>
                        Buy · <Heart size={12} fill="#fff7e8" color="#fff7e8" /> {item.priceLikes}
                      </>
                    ) : (
                      <>
                        <Heart size={12} color="#fca5a5" /> {item.priceLikes} (Need {item.priceLikes - likes})
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
