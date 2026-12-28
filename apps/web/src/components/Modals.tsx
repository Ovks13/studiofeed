import { AvatarNameInput } from "./AvatarNameInput";
import { useEffect, useRef, useState } from "react";
import {
  ANNOUNCEMENTS,
  AvatarConfig,
  BODY_SIZES,
  CLOTHING_CATALOG,
  ClothingGender,
  EXTRA_ROOM_SLOT_COST,
  FACE_STYLES,
  FURNITURE_CATALOG,
  FurnitureCategory,
  FurnitureStyle,
  HAIR_COLORS,
  HAIR_STYLES,
  MUSIC_PACKS,
  MusicPackId,
  PrivateRoom,
  ROOM_ACCESS_LABELS,
  ROOM_SHAPES,
  RoomAccessMode,
  RoomShapeId,
  SKIN_TONES,
  StudioTrack,
  TRACK_MAX_SECONDS,
  VENUES,
  VenueId
} from "@studiofeed/shared";
import { drawAvatarPreview } from "../engine/IsoRenderer";
import { musicEngine } from "../audio/MusicEngine";

export function Modal({
  title,
  onClose,
  children,
  phone,
  tabs
}: {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  phone?: boolean;
  tabs?: React.ReactNode;
}) {
  return (
    <div className="modal-backdrop" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={"modal-card" + (phone ? " phone-frame" : "")}>
        <div className="modal-header">
          <div className="modal-title">{title}</div>
          <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {tabs}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function LikesBadge({ likes }: { likes: number }) {
  return <span className="glass-pill" style={{ padding: "4px 10px" }}>❤️ {likes} Likes</span>;
}

// ---------------- Avatar ----------------

export function AvatarPreview({ avatar, size = 180 }: { avatar: AvatarConfig; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.style.width = size + "px";
    c.style.height = size + "px";
    drawAvatarPreview(c, avatar, "S");
  }, [avatar, size]);
  return <canvas ref={ref} style={{ width: size, height: size, display: "block", margin: "0 auto" }} />;
}

export function AvatarCustomizer({
  avatar,
  ownedClothing,
  likes,
  onChange,
  onBuy
}: {
  avatar: AvatarConfig;
  ownedClothing: string[];
  likes: number;
  onChange: (a: AvatarConfig) => void;
  onBuy: (id: string, price: number) => void;
}) {
  const [genderTab, setGenderTab] = useState<ClothingGender>(avatar.gender);
  const set = (patch: Partial<AvatarConfig>) => onChange({ ...avatar, ...patch });
  const chip = (active: boolean): React.CSSProperties => ({
    padding: "7px 11px",
    borderRadius: 10,
    fontSize: 12.5,
    fontWeight: 700,
    background: active ? "rgba(56,189,248,0.28)" : "rgba(255,255,255,0.06)",
    border: active ? "1px solid rgba(56,189,248,0.7)" : "1px solid rgba(255,255,255,0.1)"
  });
  const label: React.CSSProperties = { fontSize: 12, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 0.6, margin: "12px 0 6px" };

  return (
    <div>
      <div className="card-box" style={{ alignItems: "center" }}>
        <AvatarPreview avatar={avatar} />
        <AvatarNameInput style={{ maxWidth: 240, textAlign: "center" }} value={avatar.displayName} onCommit={(n) => set({ displayName: n })} />
      </div>

      <div style={label}>Clothing</div>
      <div style={{ display: "flex", gap: 6 }}>
        <button style={chip(genderTab === "male")} onClick={() => setGenderTab("male")}>Male Clothing</button>
        <button style={chip(genderTab === "female")} onClick={() => setGenderTab("female")}>Female Clothing</button>
      </div>
      <div className="grid-2" style={{ marginTop: 8 }}>
        {CLOTHING_CATALOG.filter((c) => c.gender === genderTab).map((c) => {
          const owned = ownedClothing.includes(c.id);
          const worn = avatar.clothingId === c.id;
          return (
            <div key={c.id} className="card-box" style={{ flexDirection: "row", alignItems: "center", borderColor: worn ? "rgba(56,189,248,0.7)" : undefined }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: `linear-gradient(135deg, ${c.topColor}, ${c.bottomColor})`, border: `2px solid ${c.accentColor}`, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{c.name}</div>
                <div style={{ fontSize: 11, color: "#94a3b8" }}>{owned ? "Owned" : `❤️ ${c.priceLikes}`}</div>
              </div>
              {owned ? (
                <button className={worn ? "btn-secondary" : "btn-primary"} onClick={() => set({ clothingId: c.id, gender: c.gender })}>{worn ? "Wearing" : "Wear"}</button>
              ) : (
                <button className="btn-primary" disabled={likes < c.priceLikes} style={{ opacity: likes < c.priceLikes ? 0.5 : 1 }} onClick={() => onBuy(c.id, c.priceLikes)}>Buy</button>
              )}
            </div>
          );
        })}
      </div>

      <div style={label}>Hair Style</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {HAIR_STYLES.map((h) => <button key={h.id} style={chip(avatar.hairStyle === h.id)} onClick={() => set({ hairStyle: h.id })}>{h.label}</button>)}
      </div>
      <div style={label}>Hair Color</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {HAIR_COLORS.map((h) => (
          <button key={h.id} title={h.label} onClick={() => set({ hairColor: h.hex })} style={{ width: 32, height: 32, borderRadius: "50%", background: h.hex, border: avatar.hairColor === h.hex ? "3px solid #38bdf8" : "2px solid rgba(255,255,255,0.25)" }} />
        ))}
      </div>
      <div style={label}>Body Size</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {BODY_SIZES.map((b) => <button key={b.id} style={chip(avatar.bodySize === b.id)} onClick={() => set({ bodySize: b.id })}>{b.label}</button>)}
      </div>
      <div style={label}>Face Style</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {FACE_STYLES.map((f) => <button key={f.id} style={chip(avatar.faceStyle === f.id)} onClick={() => set({ faceStyle: f.id })}>{f.label}</button>)}
      </div>
      <div style={label}>Skin Tone</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {SKIN_TONES.map((s) => (
          <button key={s.id} title={s.label} onClick={() => set({ skinTone: s.hex })} style={{ width: 32, height: 32, borderRadius: "50%", background: s.hex, border: avatar.skinTone === s.hex ? "3px solid #38bdf8" : "2px solid rgba(255,255,255,0.25)" }} />
        ))}
      </div>
    </div>
  );
}

// ---------------- Phone ----------------

export interface Friend {
  id: string;
  name: string;
  status: string;
  online: boolean;
}

export function PhoneModal({
  likes,
  friends,
  tracks,
  ownedFurniture,
  ownedClothing,
  avatar,
  roomSlots,
  onClose,
  onAvatarChange,
  onBuyClothing,
  onBuyFurniture,
  onBuyRoomSlot,
  onPlayTrack,
  onDeleteTrack,
  onOpenStudio
}: {
  likes: number;
  friends: Friend[];
  tracks: StudioTrack[];
  ownedFurniture: string[];
  ownedClothing: string[];
  avatar: AvatarConfig;
  roomSlots: number;
  onClose: () => void;
  onAvatarChange: (a: AvatarConfig) => void;
  onBuyClothing: (id: string, price: number) => void;
  onBuyFurniture: (id: string, price: number) => void;
  onBuyRoomSlot: () => void;
  onPlayTrack: (t: StudioTrack) => void;
  onDeleteTrack: (id: string) => void;
  onOpenStudio: () => void;
}) {
  const [tab, setTab] = useState<"friends" | "music" | "shop" | "avatar">("friends");
  const [shopCat, setShopCat] = useState<"clothes" | "furniture" | "rooms">("furniture");
  const packName = (id: MusicPackId) => MUSIC_PACKS.find((p) => p.id === id)?.shortName ?? id;

  return (
    <Modal
      phone
      title={<>📱 Phone <LikesBadge likes={likes} /></>}
      onClose={onClose}
      tabs={
        <div className="tabs-row">
          <button className={"tab-btn" + (tab === "friends" ? " active" : "")} onClick={() => setTab("friends")}>Friends</button>
          <button className={"tab-btn" + (tab === "music" ? " active" : "")} onClick={() => setTab("music")}>Music</button>
          <button className={"tab-btn" + (tab === "shop" ? " active" : "")} onClick={() => setTab("shop")}>Shop</button>
          <button className={"tab-btn" + (tab === "avatar" ? " active" : "")} onClick={() => setTab("avatar")}>Aura</button>
        </div>
      }
    >
      {tab === "friends" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {friends.map((f) => (
            <div key={f.id} className="card-box" style={{ flexDirection: "row", alignItems: "center" }}>
              <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg,#38bdf8,#a855f7)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>{f.name[0]}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{f.name}</div>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>{f.status}</div>
              </div>
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: f.online ? "#10b981" : "#64748b" }} />
            </div>
          ))}
        </div>
      )}

      {tab === "music" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button className="btn-secondary" onClick={onOpenStudio}>🎹 Open Studio PC Music Creator</button>
          {tracks.length === 0 && <div style={{ color: "#94a3b8", fontSize: 13 }}>No saved tracks yet. Visit a private room, tap the desk PC and make a 30-second beat!</div>}
          {tracks.map((t) => (
            <div key={t.id} className="card-box" style={{ flexDirection: "row", alignItems: "center" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{t.title}</div>
                <div style={{ fontSize: 12, color: "#94a3b8" }}>{packName(t.packId)} · {t.bpm} BPM · {t.durationSec}s</div>
              </div>
              <button className="btn-primary" onClick={() => onPlayTrack(t)}>▶ Play</button>
              <button className="btn-secondary" onClick={() => onDeleteTrack(t.id)}>🗑</button>
            </div>
          ))}
        </div>
      )}

      {tab === "shop" && (
        <div>
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            {(["clothes", "furniture", "rooms"] as const).map((c) => (
              <button key={c} className={"tab-btn" + (shopCat === c ? " active" : "")} onClick={() => setShopCat(c)}>{c === "clothes" ? "Clothes" : c === "furniture" ? "Furniture" : "Room Slots"}</button>
            ))}
          </div>
          {shopCat === "clothes" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {CLOTHING_CATALOG.map((c) => {
                const owned = ownedClothing.includes(c.id);
                return (
                  <div key={c.id} className="card-box" style={{ flexDirection: "row", alignItems: "center" }}>
                    <div style={{ width: 30, height: 30, borderRadius: 8, background: `linear-gradient(135deg, ${c.topColor}, ${c.bottomColor})`, border: `2px solid ${c.accentColor}` }} />
                    <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 13 }}>{c.name}</div><div style={{ fontSize: 11, color: "#94a3b8" }}>{c.gender === "male" ? "Male" : "Female"}</div></div>
                    {owned ? <span style={{ fontSize: 12, color: "#6ee7b7" }}>Owned</span> : <button className="btn-primary" disabled={likes < c.priceLikes} style={{ opacity: likes < c.priceLikes ? 0.5 : 1 }} onClick={() => onBuyClothing(c.id, c.priceLikes)}>❤️ {c.priceLikes}</button>}
                  </div>
                );
              })}
            </div>
          )}
          {shopCat === "furniture" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {FURNITURE_CATALOG.map((f) => {
                const count = ownedFurniture.filter((id) => id === f.id).length;
                return (
                  <div key={f.id} className="card-box" style={{ flexDirection: "row", alignItems: "center" }}>
                    <div style={{ width: 30, height: 30, borderRadius: 8, background: f.primaryColor, border: `2px solid ${f.accentColor}` }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{f.name}</div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>{styleLabel(f.style)} · {categoryLabel(f.category)}{count ? ` · in backpack: ${count}` : ""}</div>
                    </div>
                    <button className="btn-primary" disabled={likes < f.priceLikes} style={{ opacity: likes < f.priceLikes ? 0.5 : 1 }} onClick={() => onBuyFurniture(f.id, f.priceLikes)}>❤️ {f.priceLikes}</button>
                  </div>
                );
              })}
            </div>
          )}
          {shopCat === "rooms" && (
            <div className="card-box">
              <div style={{ fontWeight: 800 }}>Private Room Slots: {roomSlots}</div>
              <div style={{ fontSize: 12.5, color: "#94a3b8" }}>You start with 2 private rooms. Buy extra slots with Likes.</div>
              <button className="btn-primary" disabled={likes < EXTRA_ROOM_SLOT_COST} style={{ opacity: likes < EXTRA_ROOM_SLOT_COST ? 0.5 : 1 }} onClick={onBuyRoomSlot}>Buy +1 Room Slot · ❤️ {EXTRA_ROOM_SLOT_COST}</button>
            </div>
          )}
        </div>
      )}

      {tab === "avatar" && (
        <AvatarCustomizer avatar={avatar} ownedClothing={ownedClothing} likes={likes} onChange={onAvatarChange} onBuy={onBuyClothing} />
      )}
    </Modal>
  );
}

export function styleLabel(s: FurnitureStyle) {
  return s === "retro" ? "Retro" : s === "mid-century" ? "Mid-Century" : "Modern";
}
export function categoryLabel(c: FurnitureCategory) {
  return {
    "desk-pc": "Studio PC",
    chair: "Chair",
    couch: "Couch",
    speaker: "Speaker",
    divider: "Room Divider",
    "full-fridge": "Full Fridge",
    "mini-fridge": "Mini Fridge",
    rug: "Rug",
    poster: "Poster",
    lamp: "Lamp",
    plant: "Plant",
    stool: "Stool",
    "side-table": "Side Table",
    "coffee-table": "Coffee Table",
    arcade: "Arcade Cabinet",
    cooler: "Drink Cooler",
    "vinyl-shelf": "Vinyl Shelf",
    "neon-art": "Neon Wall Art",
    "dance-tile": "Dance Tile"
  }[c];
}

// ---------------- Backpack ----------------

export function BackpackModal({
  backpack,
  inPrivateRoom,
  onClose,
  onPlace,
  onOpenShop
}: {
  backpack: string[];
  inPrivateRoom: boolean;
  onClose: () => void;
  onPlace: (itemId: string) => void;
  onOpenShop: () => void;
}) {
  const [style, setStyle] = useState<FurnitureStyle | "all">("all");
  const [cat, setCat] = useState<FurnitureCategory | "all">("all");
  const counts = new Map<string, number>();
  backpack.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
  const items = [...counts.keys()]
    .map((id) => FURNITURE_CATALOG.find((f) => f.id === id)!)
    .filter(Boolean)
    .filter((f) => (style === "all" || f.style === style) && (cat === "all" || f.category === cat));

  return (
    <Modal title="🎒 Backpack" onClose={onClose}>
      {!inPrivateRoom && <div style={{ fontSize: 13, color: "#fde68a", marginBottom: 10 }}>Go to one of your Private Rooms to place furniture.</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
        {(["all", "retro", "mid-century", "modern"] as const).map((s) => (
          <button key={s} className={"tab-btn" + (style === s ? " active" : "")} onClick={() => setStyle(s)}>{s === "all" ? "All Styles" : styleLabel(s)}</button>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {(["all", "chair", "couch", "speaker", "full-fridge", "mini-fridge", "rug", "poster"] as const).map((c) => (
          <button key={c} className={"tab-btn" + (cat === c ? " active" : "")} onClick={() => setCat(c)}>{c === "all" ? "All" : categoryLabel(c) + "s"}</button>
        ))}
      </div>
      {items.length === 0 && <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 10 }}>Nothing here yet.</div>}
      <div className="grid-3">
        {items.map((f) => (
          <div key={f.id} className="card-box">
            <div style={{ height: 46, borderRadius: 10, background: `linear-gradient(135deg, ${f.primaryColor}, ${f.accentColor})` }} />
            <div style={{ fontWeight: 700, fontSize: 13 }}>{f.name}</div>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>{styleLabel(f.style)} · {categoryLabel(f.category)} · x{counts.get(f.id)}</div>
            <button className="btn-primary" disabled={!inPrivateRoom} style={{ opacity: inPrivateRoom ? 1 : 0.5 }} onClick={() => onPlace(f.id)}>Place</button>
          </div>
        ))}
      </div>
      <button className="btn-secondary" style={{ marginTop: 12 }} onClick={onOpenShop}>🛍 Buy more furniture with Likes</button>
    </Modal>
  );
}

// ---------------- World Map ----------------

export function WorldMapModal({
  rooms,
  roomSlots,
  likes,
  currentKey,
  onClose,
  onGoVenue,
  onGoRoom,
  onCreateRoom,
  onDeleteRoom,
  onUpdateRoom,
  onBuyRoomSlot
}: {
  rooms: PrivateRoom[];
  roomSlots: number;
  likes: number;
  currentKey: string;
  onClose: () => void;
  onGoVenue: (id: VenueId) => void;
  onGoRoom: (id: string) => void;
  onCreateRoom: (name: string, shape: RoomShapeId) => void;
  onDeleteRoom: (id: string) => void;
  onUpdateRoom: (room: PrivateRoom) => void;
  onBuyRoomSlot: () => void;
}) {
  const [tab, setTab] = useState<"venues" | "rooms">("venues");
  const [newName, setNewName] = useState("");
  const [newShape, setNewShape] = useState<RoomShapeId>("square");
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <Modal
      title="🗺 World Map & Private Rooms"
      onClose={onClose}
      tabs={
        <div className="tabs-row">
          <button className={"tab-btn" + (tab === "venues" ? " active" : "")} onClick={() => setTab("venues")}>13 Nightlife Venues</button>
          <button className={"tab-btn" + (tab === "rooms" ? " active" : "")} onClick={() => setTab("rooms")}>Private Rooms ({rooms.length}/{roomSlots})</button>
        </div>
      }
    >
      {tab === "venues" && (
        <div className="grid-2">
          {VENUES.map((v) => (
            <div key={v.id} className="card-box" style={{ borderColor: currentKey === "venue:" + v.id ? "rgba(56,189,248,0.8)" : undefined }}>
              <div style={{ height: 64, borderRadius: 12, background: `linear-gradient(160deg, ${v.skyTop}, ${v.skyBottom} 60%, ${v.floorPrimary})`, position: "relative", overflow: "hidden" }}>
                <div style={{ position: "absolute", right: 10, bottom: 8, width: 34, height: 10, borderRadius: 4, background: v.stageAccent, boxShadow: `0 0 14px ${v.stageAccent}` }} />
                <div style={{ position: "absolute", left: 10, top: 8, fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.6 }}>{v.vibe}</div>
              </div>
              <div style={{ fontWeight: 800 }}>{v.name}</div>
              <div style={{ fontSize: 11.5, color: "#94a3b8" }}>{v.city} · ~{v.baseCrowd} here</div>
              <div style={{ fontSize: 12.5, color: "#cbd5e1" }}>{v.tagline}</div>
              <button className="btn-primary" onClick={() => onGoVenue(v.id)}>{currentKey === "venue:" + v.id ? "You're here" : "Go"}</button>
            </div>
          ))}
        </div>
      )}

      {tab === "rooms" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {rooms.map((r) => {
            const shape = ROOM_SHAPES.find((s) => s.id === r.shape)!;
            const isEdit = editing === r.id;
            return (
              <div key={r.id} className="card-box">
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 140 }}>
                    <div style={{ fontWeight: 800 }}>{r.name}</div>
                    <div style={{ fontSize: 12, color: "#94a3b8" }}>{shape.name} · {shape.dimensionsLabel} · {ROOM_ACCESS_LABELS[r.access.mode].label} · cap {r.access.capacityLimit} · {r.furniture.length} items</div>
                  </div>
                  <button className="btn-primary" onClick={() => onGoRoom(r.id)}>{currentKey === "room:" + r.id ? "You're here" : "Enter"}</button>
                  <button className="btn-secondary" onClick={() => setEditing(isEdit ? null : r.id)}>{isEdit ? "Done" : "Access"}</button>
                  <button className="btn-danger" onClick={() => onDeleteRoom(r.id)}>Delete</button>
                </div>
                {isEdit && <RoomAccessEditor room={r} onChange={onUpdateRoom} />}
              </div>
            );
          })}

          <div className="card-box">
            <div style={{ fontWeight: 800 }}>Create Private Room</div>
            {rooms.length < roomSlots ? (
              <>
                <input className="field-input" placeholder="Room name" value={newName} maxLength={28} onChange={(e) => setNewName(e.target.value)} />
                <div className="grid-3">
                  {ROOM_SHAPES.map((s) => (
                    <button key={s.id} className="card-box" style={{ textAlign: "left", borderColor: newShape === s.id ? "rgba(56,189,248,0.8)" : undefined }} onClick={() => setNewShape(s.id)}>
                      <ShapePreview shape={s.id} />
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{s.name}</div>
                      <div style={{ fontSize: 11, color: "#94a3b8" }}>{s.dimensionsLabel}</div>
                    </button>
                  ))}
                </div>
                <button className="btn-primary" onClick={() => { onCreateRoom(newName.trim() || `My Studio ${rooms.length + 1}`, newShape); setNewName(""); }}>Create Room</button>
              </>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: 13, color: "#fde68a" }}>All {roomSlots} room slots are used.</div>
                <button className="btn-primary" disabled={likes < EXTRA_ROOM_SLOT_COST} style={{ opacity: likes < EXTRA_ROOM_SLOT_COST ? 0.5 : 1 }} onClick={onBuyRoomSlot}>Buy Extra Room Slot · ❤️ {EXTRA_ROOM_SLOT_COST}</button>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function ShapePreview({ shape }: { shape: RoomShapeId }) {
  const cells: [number, number][] = [];
  if (shape === "square") for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) cells.push([x, y]);
  else if (shape === "medium-rect") for (let x = 0; x < 10; x++) for (let y = 0; y < 15; y++) cells.push([x, y]);
  else if (shape === "penthouse") for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) cells.push([x, y]);
  else {
    for (let x = 0; x < 15; x++) for (let y = 0; y < 7; y++) cells.push([x, y]);
    for (let x = 0; x < 7; x++) for (let y = 7; y < 15; y++) cells.push([x, y]);
  }
  return (
    <svg viewBox="-16 -8 32 16" style={{ width: "100%", height: 48 }}>
      {cells.map(([x, y]) => {
        const sx = ((x - y) * 1) / 2;
        const sy = ((x + y) * 0.5) / 2 - 3.5;
        return <polygon key={`${x},${y}`} points={`${sx},${sy - 0.25} ${sx + 0.5},${sy} ${sx},${sy + 0.25} ${sx - 0.5},${sy}`} fill="rgba(56,189,248,0.55)" stroke="rgba(255,255,255,0.25)" strokeWidth={0.04} />;
      })}
    </svg>
  );
}

function RoomAccessEditor({ room, onChange }: { room: PrivateRoom; onChange: (r: PrivateRoom) => void }) {
  const [vipText, setVipText] = useState(room.access.vipGuestList.join(", "));
  const modes = Object.keys(ROOM_ACCESS_LABELS) as RoomAccessMode[];
  const upd = (patch: Partial<PrivateRoom["access"]>) => onChange({ ...room, access: { ...room.access, ...patch } });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
      <input className="field-input" value={room.name} maxLength={28} onChange={(e) => onChange({ ...room, name: e.target.value })} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {modes.map((m) => (
          <button key={m} className={"tab-btn" + (room.access.mode === m ? " active" : "")} onClick={() => upd({ mode: m })}>{ROOM_ACCESS_LABELS[m].label}</button>
        ))}
        <span className="tab-btn" style={{ opacity: 0.9 }}>Capacity Limit: {room.access.capacityLimit}</span>
      </div>
      <div style={{ fontSize: 12, color: "#94a3b8" }}>{ROOM_ACCESS_LABELS[room.access.mode].description} Capacity limit applies to every mode.</div>
      {room.access.mode === "passcode" && (
        <input className="field-input" placeholder="Passcode" value={room.access.passcode} maxLength={12} onChange={(e) => upd({ passcode: e.target.value })} />
      )}
      {room.access.mode === "vip" && (
        <input className="field-input" placeholder="VIP names, comma separated" value={vipText} onChange={(e) => { setVipText(e.target.value); upd({ vipGuestList: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }); }} />
      )}
      <label style={{ fontSize: 12.5, display: "flex", alignItems: "center", gap: 8 }}>
        Capacity limit
        <input type="range" min={2} max={40} value={room.access.capacityLimit} onChange={(e) => upd({ capacityLimit: Number(e.target.value) })} style={{ flex: 1 }} />
      </label>
    </div>
  );
}

// ---------------- Help ----------------

export function HelpModal({ onClose, onToast }: { onClose: () => void; onToast: (s: string) => void }) {
  const [tab, setTab] = useState<"controls" | "report" | "news">("controls");
  const [issue, setIssue] = useState("");
  const [category, setCategory] = useState("Gameplay");
  const [reports, setReports] = useState<{ id: string; category: string; text: string; at: string }[]>(() => {
    try { return JSON.parse(localStorage.getItem("sf_reports") || "[]"); } catch { return []; }
  });
  return (
    <Modal
      title="❓ Help"
      onClose={onClose}
      tabs={
        <div className="tabs-row">
          <button className={"tab-btn" + (tab === "controls" ? " active" : "")} onClick={() => setTab("controls")}>How to Play</button>
          <button className={"tab-btn" + (tab === "report" ? " active" : "")} onClick={() => setTab("report")}>Report Issue</button>
          <button className={"tab-btn" + (tab === "news" ? " active" : "")} onClick={() => setTab("news")}>Announcements</button>
        </div>
      }
    >
      {tab === "controls" && (
        <ul style={{ fontSize: 13.5, lineHeight: 1.6, paddingLeft: 18, margin: 0 }}>
          <li>Move: tap a tile (Tap-to-Move), use the Virtual Joystick, or WASD / Arrow keys.</li>
          <li>Chat only reaches people within 1–2 tiles. Toggle the proximity circle in the top bar.</li>
          <li>Tap a venue stage (or walk up to it) to play one of your tracks live. Upvotes earn ❤️ Likes; more than 10 downvotes ends the track.</li>
          <li>In your private room, tap the desk PC to open the Studio PC Music Creator (30s max).</li>
          <li>Backpack: place furniture, then tap placed furniture to rotate, move, or pick it up.</li>
        </ul>
      )}
      {tab === "report" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <select className="field-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            {["Gameplay", "Audio", "Graphics", "Chat / Safety", "Other"].map((c) => <option key={c}>{c}</option>)}
          </select>
          <textarea className="field-textarea" rows={4} placeholder="Describe the issue..." value={issue} onChange={(e) => setIssue(e.target.value)} />
          <button className="btn-primary" disabled={!issue.trim()} onClick={() => {
            const next = [{ id: String(Date.now()), category, text: issue.trim(), at: new Date().toLocaleString() }, ...reports];
            setReports(next);
            localStorage.setItem("sf_reports", JSON.stringify(next));
            setIssue("");
            onToast("Thanks! Your report was submitted.");
          }}>Submit Report</button>
          {reports.map((r) => (
            <div key={r.id} className="card-box" style={{ fontSize: 12.5 }}>
              <b>{r.category}</b> · <span style={{ color: "#94a3b8" }}>{r.at}</span>
              <div>{r.text}</div>
            </div>
          ))}
        </div>
      )}
      {tab === "news" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {ANNOUNCEMENTS.map((a) => (
            <div key={a.id} className="card-box">
              <div style={{ fontSize: 11, color: "#38bdf8", fontWeight: 800 }}>{a.tag} · {a.date}</div>
              <div style={{ fontWeight: 800 }}>{a.title}</div>
              <div style={{ fontSize: 13, color: "#cbd5e1" }}>{a.body}</div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

// ---------------- Studio PC Music Creator ----------------

export function StudioModal({
  initial,
  onClose,
  onSave,
  onSaveAndPlay
}: {
  initial?: StudioTrack;
  onClose: () => void;
  onSave: (t: StudioTrack) => void;
  onSaveAndPlay: (t: StudioTrack) => void;
}) {
  const [packId, setPackId] = useState<MusicPackId>(initial?.packId ?? "rap-hiphop");
  const pack = MUSIC_PACKS.find((p) => p.id === packId)!;
  const [patterns, setPatterns] = useState<Record<string, boolean[][]>>(() => {
    const o: Record<string, boolean[][]> = {};
    MUSIC_PACKS.forEach((p) => { o[p.id] = p.presetPattern.map((r) => [...r]); });
    if (initial) o[initial.packId] = initial.pattern.map((r) => [...r]);
    return o;
  });
  const [bpm, setBpm] = useState(initial?.bpm ?? pack.defaultBpm);
  const [duration, setDuration] = useState(initial?.durationSec ?? 30);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);
  const [elapsed, setElapsed] = useState(0);
  const pattern = patterns[packId];

  useEffect(() => () => musicEngine.stop(), []);

  const choosePack = (id: MusicPackId) => {
    musicEngine.stop();
    setPlaying(false);
    setStep(-1);
    setPackId(id);
    setBpm(MUSIC_PACKS.find((p) => p.id === id)!.defaultBpm);
  };

  const toggle = (lane: number, s: number) => {
    setPatterns((prev) => {
      const next = { ...prev, [packId]: prev[packId].map((r) => [...r]) };
      next[packId][lane][s] = !next[packId][lane][s];
      return next;
    });
  };

  const preview = () => {
    if (playing) {
      musicEngine.stop();
      setPlaying(false);
      setStep(-1);
      return;
    }
    setPlaying(true);
    musicEngine.play(packId, bpm, pattern, duration, {
      onStep: (s) => setStep(s),
      onProgress: (e) => setElapsed(e),
      onEnd: () => { setPlaying(false); setStep(-1); setElapsed(0); }
    });
  };

  const build = (): StudioTrack => ({
    id: initial?.id ?? `trk-${Date.now()}`,
    title: title.trim() || `${pack.shortName} Beat`,
    authorName: "You",
    packId,
    bpm,
    durationSec: Math.min(TRACK_MAX_SECONDS, duration),
    pattern: pattern.map((r) => [...r]),
    createdAt: Date.now()
  });

  return (
    <Modal title="🖥 Studio PC Music Creator" onClose={() => { musicEngine.stop(); onClose(); }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {MUSIC_PACKS.map((p) => (
          <button key={p.id} className={"tab-btn" + (packId === p.id ? " active" : "")} onClick={() => choosePack(p.id)}>{p.name}</button>
        ))}
      </div>
      <div style={{ fontSize: 12.5, color: "#94a3b8", marginBottom: 10 }}>{pack.description}</div>

      <div className="seq-grid">
        {pack.lanes.map((lane, li) => (
          <div key={lane.id} className="seq-row">
            <div className="seq-label" style={{ color: lane.color }}>{lane.label}</div>
            <div className="seq-steps">
              {pattern[li].map((on, s) => (
                <button
                  key={s}
                  className={"seq-step" + (s % 4 === 0 ? " beat-mark" : "") + (playing && step === s ? " current" : "")}
                  style={{ background: on ? lane.color : undefined, opacity: on ? 0.95 : 1 }}
                  onClick={() => toggle(li, s)}
                  aria-label={`${lane.label} step ${s + 1}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginTop: 14 }}>
        <label style={{ fontSize: 12.5 }}>Tempo: <b>{bpm} BPM</b>
          <input type="range" min={pack.minBpm} max={pack.maxBpm} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} style={{ width: "100%" }} />
        </label>
        <label style={{ fontSize: 12.5 }}>Length: <b>{duration}s</b> (max {TRACK_MAX_SECONDS}s)
          <input type="range" min={5} max={TRACK_MAX_SECONDS} value={duration} onChange={(e) => setDuration(Math.min(TRACK_MAX_SECONDS, Number(e.target.value)))} style={{ width: "100%" }} />
        </label>
        <input className="field-input" placeholder="Track title" value={title} maxLength={32} onChange={(e) => setTitle(e.target.value)} />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
        <button className="btn-secondary" onClick={preview}>{playing ? `⏹ Stop (${Math.max(0, duration - elapsed).toFixed(0)}s)` : "▶ Preview"}</button>
        <button className="btn-secondary" onClick={() => setPatterns((p) => ({ ...p, [packId]: pack.presetPattern.map((r) => [...r]) }))}>Reset Preset</button>
        <button className="btn-secondary" onClick={() => setPatterns((p) => ({ ...p, [packId]: p[packId].map((r) => r.map(() => false)) }))}>Clear</button>
        <div style={{ flex: 1 }} />
        <button className="btn-primary" onClick={() => { musicEngine.stop(); onSave(build()); }}>💾 Save to Phone</button>
        <button className="btn-primary" onClick={() => { musicEngine.stop(); onSaveAndPlay(build()); }}>🎧 Save & Play in Room</button>
      </div>
    </Modal>
  );
}
