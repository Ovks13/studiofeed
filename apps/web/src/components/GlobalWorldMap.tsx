import React, { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_VENUE_ID, VENUES, VenueId, VenueInfo } from "@studiofeed/shared";
import { buildVenueLayout } from "../data/WorldLayouts";
import { renderScene, RenderCharacter } from "../engine/IsoRenderer";
import { MapPin, Users, Heart, Link2 } from "lucide-react";
import { drawAvatarPreview } from "../engine/IsoRenderer";
import type { AvatarConfig } from "@studiofeed/shared";

// Equirectangular projection matching 1000 x 480 viewBox (lon -180..180, lat 78..-58)
function project(lon: number, lat: number): [number, number] {
  const x = ((lon + 180) / 360) * 1000;
  const y = ((78 - lat) / 136) * 480;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function polyPath(coords: [number, number][]): string {
  return (
    coords
      .map(([lon, lat], idx) => {
        const [x, y] = project(lon, lat);
        return (idx === 0 ? "M" : "L") + x + "," + y;
      })
      .join(" ") + " Z"
  );
}

// Clean original vector continent silhouettes in (lon, lat)
const CONTINENT_PATHS: string[] = [
  // North America + Central America
  polyPath([
    [-166, 65], [-156, 71], [-140, 70], [-126, 70], [-110, 68], [-94, 68],
    [-82, 63], [-78, 53], [-66, 59], [-55, 52], [-60, 45], [-67, 45],
    [-70, 41], [-75, 39], [-76, 35], [-81, 31], [-80, 25], [-82, 26],
    [-84, 30], [-90, 29], [-97, 26], [-97, 20], [-90, 21], [-87, 21],
    [-88, 16], [-83, 15], [-83, 10], [-78, 8], [-82, 8], [-86, 11],
    [-92, 15], [-105, 20], [-110, 24], [-114, 31], [-117, 32], [-121, 35],
    [-124, 40], [-124, 48], [-130, 54], [-138, 59], [-151, 60], [-162, 55],
    [-166, 60]
  ]),
  // Greenland
  polyPath([
    [-52, 60], [-42, 60], [-32, 68], [-20, 75], [-30, 78], [-55, 77],
    [-68, 76], [-56, 68]
  ]),
  // South America
  polyPath([
    [-78, 9], [-72, 12], [-62, 10], [-50, 2], [-35, -6], [-38, -14],
    [-41, -22], [-48, -26], [-53, -34], [-60, -38], [-65, -43], [-67, -54],
    [-73, -53], [-75, -46], [-72, -35], [-71, -18], [-81, -5], [-79, 2]
  ]),
  // Europe (mainland)
  polyPath([
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [10, 57],
    [14, 54], [20, 55], [24, 59], [30, 60], [32, 68], [42, 67], [56, 68],
    [60, 58], [50, 48], [40, 47], [38, 44], [30, 46], [28, 41], [24, 38],
    [20, 39], [18, 41], [14, 45], [16, 40], [12, 42], [9, 44], [5, 43],
    [3, 42], [-1, 37], [-6, 36]
  ]),
  // Scandinavia
  polyPath([
    [5, 59], [8, 62], [15, 68], [25, 71], [31, 70], [28, 65], [21, 61],
    [19, 59], [14, 56], [11, 58]
  ]),
  // UK & Ireland
  polyPath([
    [-6, 50], [-5, 55], [-4, 58], [-2, 58], [1, 53], [1, 51], [-3, 50]
  ]),
  // Africa
  polyPath([
    [-17, 15], [-16, 21], [-10, 31], [-6, 36], [3, 37], [11, 37], [12, 33],
    [20, 32], [25, 31], [33, 31], [35, 25], [43, 12], [51, 11], [45, 2],
    [40, -10], [35, -24], [28, -33], [18, -34], [14, -22], [12, -6],
    [9, 4], [2, 6], [-8, 5], [-15, 11]
  ]),
  // Madagascar
  polyPath([
    [44, -25], [47, -25], [50, -15], [49, -12], [44, -18]
  ]),
  // Asia + Middle East + India + SE Asia
  polyPath([
    [27, 41], [36, 42], [42, 41], [49, 46], [58, 55], [64, 68], [82, 73],
    [108, 74], [135, 72], [162, 69], [176, 66], [166, 60], [158, 52],
    [142, 54], [136, 44], [130, 42], [129, 35], [126, 35], [126, 38],
    [122, 40], [118, 39], [122, 36], [121, 31], [120, 24], [114, 22],
    [108, 21], [109, 12], [104, 10], [100, 13], [103, 2], [100, 5],
    [97, 16], [90, 22], [85, 20], [80, 13], [77, 8], [73, 18], [68, 24],
    [60, 25], [56, 27], [50, 30], [56, 23], [59, 22], [53, 16], [44, 13],
    [35, 29], [36, 36], [30, 37]
  ]),
  // Japan (Honshu / Hokkaido / Kyushu silhouette)
  polyPath([
    [130, 31], [134, 34], [139, 35], [141, 38], [142, 41], [145, 44],
    [141, 45], [139, 40], [136, 37], [131, 34]
  ]),
  // Indonesia / Borneo / Sumatra
  polyPath([
    [96, 5], [104, -1], [106, -6], [102, -5], [95, 2]
  ]),
  polyPath([
    [109, 1], [117, 5], [119, 1], [116, -3], [110, -3]
  ]),
  // Australia
  polyPath([
    [114, -22], [122, -17], [130, -12], [136, -12], [142, -11], [146, -18],
    [153, -26], [151, -34], [146, -38], [138, -35], [128, -32], [115, -34],
    [113, -26]
  ]),
  // New Zealand
  polyPath([
    [167, -46], [172, -43], [178, -37], [175, -36], [170, -42], [166, -45]
  ])
];

interface VenuePinMeta {
  id: VenueId;
  lon: number;
  lat: number;
  shortLabel: string;
  region: string;
  labelDx: number;
  labelDy: number;
  anchor: "start" | "middle" | "end";
}

const VENUE_PINS: VenuePinMeta[] = [
  { id: "the-hub", lon: -38.0, lat: 42.0, shortLabel: "The Hub", region: "International Terminal", labelDx: 12, labelDy: -6, anchor: "start" },
  { id: "bangkok-nightlife", lon: 100.50, lat: 13.75, shortLabel: "Bangkok", region: "Southeast Asia", labelDx: 12, labelDy: 4, anchor: "start" },
  { id: "berlin-underground", lon: 13.40, lat: 52.52, shortLabel: "Berlin", region: "Central Europe", labelDx: 12, labelDy: -10, anchor: "start" },
  { id: "ibiza-superclub", lon: 1.43, lat: 38.91, shortLabel: "Ibiza", region: "Balearic Islands", labelDx: -12, labelDy: 16, anchor: "end" },
  { id: "rio-carnival", lon: -43.17, lat: -22.91, shortLabel: "Rio de Janeiro", region: "South America", labelDx: 12, labelDy: 4, anchor: "start" },
  { id: "nyc-boroughs", lon: -74.01, lat: 40.71, shortLabel: "New York City", region: "East Coast, USA", labelDx: 12, labelDy: -6, anchor: "start" },
  { id: "las-vegas-strip", lon: -115.14, lat: 36.17, shortLabel: "Las Vegas", region: "Southwest, USA", labelDx: -12, labelDy: 4, anchor: "end" },
  { id: "tokyo-shibuya-sky", lon: 139.69, lat: 35.68, shortLabel: "Tokyo", region: "East Asia", labelDx: 12, labelDy: 6, anchor: "start" },
  { id: "miami-wynwood", lon: -80.19, lat: 25.76, shortLabel: "Miami", region: "South Florida, USA", labelDx: 12, labelDy: 12, anchor: "start" },
  { id: "mexico-city-roma-plaza", lon: -99.13, lat: 19.43, shortLabel: "Mexico City", region: "Central Mexico", labelDx: 12, labelDy: 6, anchor: "start" },
  { id: "seoul-hongdae-night", lon: 126.98, lat: 37.57, shortLabel: "Seoul", region: "East Asia", labelDx: -12, labelDy: -8, anchor: "end" },
  { id: "sydney-harbour-deck", lon: 151.21, lat: -33.87, shortLabel: "Sydney", region: "Australia & Oceania", labelDx: -12, labelDy: -6, anchor: "end" },
  { id: "london-soho-arches", lon: -0.13, lat: 51.51, shortLabel: "London", region: "United Kingdom", labelDx: -12, labelDy: -2, anchor: "end" },
  { id: "iceland-aurora-lagoon", lon: -21.94, lat: 64.15, shortLabel: "Reykjavík", region: "Iceland", labelDx: 12, labelDy: -6, anchor: "start" }
];

const VIBE_LABELS: Record<VenueInfo["vibe"], string> = {
  rooftop: "Open-Air Rooftop",
  beach: "Beachfront Stage",
  outdoor: "Open-Air Outdoor",
  underground: "Underground Club",
  lounge: "Music Lounge"
};

function VenueLivePreview({ venue }: { venue: VenueInfo }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layout = useMemo(() => buildVenueLayout(venue.id), [venue.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const chars: RenderCharacter[] = layout.npcs.map((n) => ({
      id: n.id,
      x: n.x,
      y: n.y,
      facing: n.facing,
      avatar: n.avatar,
      isPlayer: false,
      moving: false,
      walkPhase: 0,
      action: n.sitting ? "sit" : "idle",
      actionStartedAt: 0
    }));

    let raf = 0;
    const drawFrame = (nowMs: number) => {
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(240, Math.round(rect.width || 360));
      const cssH = Math.max(150, Math.round(rect.height || 200));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = nowMs / 1000;
      const zoom = Math.min(cssW / 1160, cssH / 620);
      renderScene(ctx, cssW, cssH, {
        layout,
        scene: { type: "venue", venue },
        furniture: [],
        characters: chars,
        camera: { x: 8.6, y: 6.4 },
        zoom,
        time: t,
        audioPulse: 0.16 + 0.1 * Math.sin(t * 2.6),
        currentStep: -1,
        showProximityCircle: false,
        proximityRadius: 2,
        targetMarker: null,
        placementGhost: null,
        selectedFurnitureId: null,
        highlightDesk: false,
        doorHover: false,
        liveTrackTitle: null
      });
      raf = requestAnimationFrame(drawFrame);
    };
    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, [layout, venue]);

  return (
    <div className="venue-preview-canvas-wrap">
      <canvas ref={canvasRef} className="venue-preview-canvas" />
      <span className="venue-preview-live-pill">
        <span className="live-dot" /> LIVE PREVIEW
      </span>
    </div>
  );
}

export type NavTab = "public" | "studios" | "auras";

export interface NavAuraEntry {
  key: string;
  name: string;
  where: string;
  venueId: VenueId | null;
  roomId: string | null;
  friendsCount: number;
  trackLikes: number;
  isFriend: boolean;
  isSelf?: boolean;
  avatar: AvatarConfig;
}

function CrowdMeter({ filled }: { filled: number }) {
  return (
    <span className="sfn-meter" aria-label={"Crowd level " + filled + " of 6"} title={"Crowd " + filled + "/6"}>
      {Array.from({ length: 6 }, (_, i) => (
        <i key={i} className={i < filled ? "on" : ""} />
      ))}
    </span>
  );
}

function AuraAvatar({ avatar }: { avatar: AvatarConfig }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawAvatarPreview(ref.current, avatar, "S");
  }, [avatar]);
  return <canvas ref={ref} width={84} height={104} className="sfn-aura-avatar" />;
}

const MAX_CROWD = Math.max(...VENUES.map((v) => v.baseCrowd));
function crowdDots(v: VenueInfo): number {
  return Math.max(1, Math.min(6, Math.round((v.baseCrowd / MAX_CROWD) * 6)));
}

export function GlobalWorldMap({
  currentVenueId,
  currentRoomId,
  onTravel,
  onCopyVenueLink,
  onClose,
  initialTab = "public",
  studios,
  studiosCount,
  auras,
  onOpenProfile
}: {
  currentVenueId: VenueId | null;
  currentRoomId: string | null;
  onTravel: (venueId: VenueId) => void;
  onCopyVenueLink?: (venueId: VenueId) => void;
  onClose: () => void;
  initialTab?: NavTab;
  studios: React.ReactNode;
  studiosCount: string;
  auras: NavAuraEntry[];
  onOpenProfile: (key: string) => void;
}) {
  const [tab, setTab] = useState<NavTab>(initialTab);
  const [selectedId, setSelectedId] = useState<VenueId>(currentVenueId ?? DEFAULT_VENUE_ID);
  const [hoverId, setHoverId] = useState<VenueId | null>(null);
  const [liveTick, setLiveTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setLiveTick((n) => n + 1), 6500);
    return () => window.clearInterval(id);
  }, []);

  const liveVisitorCount = (v: VenueInfo, idx: number): number => {
    const base = Math.max(5, Math.min(18, Math.round((v.baseCrowd / 100) * 18)));
    const delta = Math.round(Math.sin(liveTick * 0.9 + idx * 1.7));
    return Math.max(4, Math.min(19, base + delta));
  };
  const [bottomTab, setBottomTab] = useState<"preview" | "help">(currentVenueId ? "preview" : "help");
  const [selectedAura, setSelectedAura] = useState<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const selectedVenue = useMemo(() => VENUES.find((v) => v.id === selectedId) ?? VENUES[0], [selectedId]);

  const selectVenue = (id: VenueId, scroll = false) => {
    setSelectedId(id);
    setBottomTab("preview");
    if (scroll) rowRefs.current[id]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const aura = auras.find((a) => a.key === selectedAura) ?? null;

  return (
    <div className="sfn-card" role="dialog" aria-modal="true" aria-label="StudioFeed Navigation">
      <div className="sfn-header">
        <span className="sfn-title">StudioFeed Navigation</span>
        <button type="button" className="sfn-close" onClick={onClose} aria-label="Close navigation">
          ×
        </button>
      </div>

      <div className="sfn-tabs" role="tablist" aria-label="Navigation sections">
        {(
          [
            ["public", "Public View"],
            ["studios", "My Room"],
            ["auras", "Auras"]
          ] as [NavTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={"sfn-tab" + (tab === id ? " active" : "")}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="sfn-panel">
        {tab === "public" && (
          <>
            <div className="sfn-map">
              <svg className="sfn-map-svg" viewBox="0 0 1000 480" preserveAspectRatio="xMidYMid meet" role="img" aria-label="StudioFeed world map with The Hub and 13 global cities">
                <defs>
                  <radialGradient id="sfnOcean" cx="50%" cy="45%" r="70%">
                    <stop offset="0%" stopColor="#132744" />
                    <stop offset="100%" stopColor="#070d1a" />
                  </radialGradient>
                  <linearGradient id="sfnLand" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#334a6e" />
                    <stop offset="100%" stopColor="#1d2f4c" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="1000" height="480" fill="url(#sfnOcean)" />
                <g stroke="rgba(125, 211, 252, 0.08)" strokeWidth="1">
                  {[-120, -60, 0, 60, 120].map((lon) => {
                    const [x] = project(lon, 0);
                    return <line key={"lon" + lon} x1={x} y1={0} x2={x} y2={480} />;
                  })}
                  {[60, 0, -30].map((lat) => {
                    const [, y] = project(0, lat);
                    return <line key={"lat" + lat} x1={0} y1={y} x2={1000} y2={y} />;
                  })}
                </g>
                <g fill="url(#sfnLand)" stroke="rgba(148, 197, 255, 0.45)" strokeWidth="1.4" strokeLinejoin="round">
                  {CONTINENT_PATHS.map((d, i) => (
                    <path key={i} d={d} />
                  ))}
                </g>
                {VENUE_PINS.map((pin) => {
                  const v = VENUES.find((vv) => vv.id === pin.id);
                  if (!v) return null;
                  const [x, y] = project(pin.lon, pin.lat);
                  const active = selectedVenue.id === pin.id && bottomTab === "preview";
                  const hovered = hoverId === pin.id;
                  const here = currentVenueId === pin.id;
                  return (
                    <g
                      key={pin.id}
                      className={"sfn-pin" + (active ? " active" : "") + (hovered ? " hovered" : "")}
                      transform={"translate(" + x + ", " + y + ")"}
                      onClick={() => selectVenue(pin.id, true)}
                      onMouseEnter={() => setHoverId(pin.id)}
                      onMouseLeave={() => setHoverId(null)}
                      role="button"
                      tabIndex={0}
                      aria-label={v.name + ", " + v.city}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          selectVenue(pin.id, true);
                        }
                      }}
                    >
                      <title>{v.name + " · " + v.city}</title>
                      <circle r="22" fill="transparent" />
                      {(active || hovered) && <circle r="17" fill={v.accentColor} opacity="0.3" className="map-pin-pulse" />}
                      {here && <circle r="12" fill="none" stroke="#f8fafc" strokeWidth="2" strokeDasharray="3 3" opacity="0.9" />}
                      <circle r={active || hovered ? 8 : 6.5} fill={v.accentColor} stroke="#050b18" strokeWidth="2.2" />
                      <circle r="2.4" fill="#ffffff" />
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="sfn-list" role="list" aria-label="Public venues">
              {VENUE_PINS.map((pin, pinIdx) => {
                const v = VENUES.find((vv) => vv.id === pin.id)!;
                const active = selectedVenue.id === pin.id && bottomTab === "preview";
                const hovered = hoverId === pin.id;
                const here = currentVenueId === pin.id;
                return (
                  <div
                    key={pin.id}
                    role="listitem"
                    ref={(el) => {
                      rowRefs.current[pin.id] = el;
                    }}
                    className={"sfn-row" + (active ? " active" : "") + (hovered ? " hovered" : "") + (here ? " here" : "")}
                    onMouseEnter={() => setHoverId(pin.id)}
                    onMouseLeave={() => setHoverId(null)}
                  >
                    <CrowdMeter filled={crowdDots(v)} />
                    <button type="button" className="sfn-row-name" onClick={() => selectVenue(pin.id)} title={v.city}>
                      <span className="sfn-row-dot" style={{ background: v.accentColor }} />
                      {v.name}
                      {here && <span className="sfn-here-tag">Here</span>}
                    </button>
                    <span className="sfn-visitor-count" title="Live visitors in venue">
                      {liveVisitorCount(v, pinIdx)}/20 Auras
                    </span>
                    {onCopyVenueLink && (
                      <button
                        type="button"
                        className="sfn-share-btn"
                        onClick={() => onCopyVenueLink(pin.id)}
                        aria-label={"Copy invite link for " + v.name}
                        title={"Copy invite link for " + v.name}
                      >
                        <Link2 size={12} />
                      </button>
                    )}
                    <button type="button" className="sfn-go" onClick={() => onTravel(pin.id)} aria-label={"Go to " + v.name}>
                      Go!
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="sfn-bottom">
              <div className="sfn-subtabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={bottomTab === "preview"}
                  className={"sfn-subtab" + (bottomTab === "preview" ? " active" : "")}
                  onClick={() => setBottomTab("preview")}
                >
                  Preview
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={bottomTab === "help"}
                  className={"sfn-subtab" + (bottomTab === "help" ? " active" : "")}
                  onClick={() => setBottomTab("help")}
                >
                  Help
                </button>
              </div>
              <div className="sfn-bottom-body">
                {bottomTab === "preview" ? (
                  <div className="sfn-preview">
                    <VenueLivePreview venue={selectedVenue} />
                    <div className="sfn-preview-info">
                      <div className="sfn-preview-name">{selectedVenue.name}</div>
                      <div className="sfn-preview-city">
                        <MapPin size={12} /> {selectedVenue.city}
                      </div>
                      <p className="sfn-preview-tag">{selectedVenue.tagline}</p>
                      <div className="sfn-preview-meta">
                        <CrowdMeter filled={crowdDots(selectedVenue)} />
                        <span>{selectedVenue.baseCrowd} online</span>
                      </div>
                      {currentVenueId === selectedVenue.id ? (
                        <span className="sfn-here-badge">Currently Here</span>
                      ) : (
                        <button type="button" className="sfn-go-btn" onClick={() => onTravel(selectedVenue.id)}>
                          Go!
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="sfn-help">
                    <b>Welcome to StudioFeed!</b>
                    <p>
                      Select one of the destinations above to explore global nightlife venues, or navigate into User Studios
                      and Auras by clicking the tabs above.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {tab === "studios" && (
          <div className="sfn-studios">
            <div className="sfn-section-head">
              <span>User Studios</span>
              <span className="sfn-section-sub">{studiosCount}</span>
            </div>
            <div className="sfn-studios-body">{studios}</div>
          </div>
        )}

        {tab === "auras" && (
          <div className="sfn-auras">
            <div className="sfn-section-head">
              <span>Online Auras</span>
              <span className="sfn-section-sub">{auras.length} across venues &amp; studios</span>
            </div>
            <div className="sfn-aura-list" role="list">
              {auras.map((a) => {
                const here =
                  (a.venueId && a.venueId === currentVenueId) || (a.roomId && a.roomId === currentRoomId);
                return (
                  <div
                    key={a.key}
                    role="listitem"
                    className={"sfn-aura-row" + (selectedAura === a.key ? " active" : "")}
                    onClick={() => setSelectedAura(a.key)}
                  >
                    <AuraAvatar avatar={a.avatar} />
                    <div className="sfn-aura-info">
                      <div className="sfn-aura-name">
                        {a.name}
                        {a.isSelf && <span className="sfn-aura-tag self">You</span>}
                        {a.isFriend && !a.isSelf && <span className="sfn-aura-tag">Friend</span>}
                      </div>
                      <div className="sfn-aura-where">
                        <MapPin size={11} /> {a.where}
                      </div>
                      <div className="sfn-aura-stats">
                        <span>
                          <Users size={11} /> {a.friendsCount.toLocaleString()} friends
                        </span>
                        <span>
                          <Heart size={11} fill="#fb7185" color="#fb7185" /> {a.trackLikes.toLocaleString()} likes
                        </span>
                      </div>
                    </div>
                    <div className="sfn-aura-actions">
                      <button
                        type="button"
                        className="sfn-profile-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedAura(a.key);
                          onOpenProfile(a.key);
                        }}
                      >
                        Profile
                      </button>
                      {a.isSelf || here ? (
                        <span className="sfn-go disabled">{a.isSelf ? "You" : "Here"}</span>
                      ) : (
                        <button
                          type="button"
                          className="sfn-go"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (a.venueId) onTravel(a.venueId);
                          }}
                          disabled={!a.venueId}
                        >
                          Go!
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="sfn-bottom sfn-aura-bottom">
              <div className="sfn-bottom-body">
                {aura ? (
                  <div className="sfn-help">
                    <b>{aura.name}</b>
                    <p>
                      Currently at {aura.where}. {aura.friendsCount.toLocaleString()} friends ·{" "}
                      {aura.trackLikes.toLocaleString()} track likes. Tap Profile to open their full Player Profile
                      {aura.venueId && !aura.isSelf ? ", or Go! to join their venue." : "."}
                    </p>
                  </div>
                ) : (
                  <div className="sfn-help">
                    <b>Auras online right now</b>
                    <p>Select an Aura to see where they are, or use Profile and Go! to inspect them or join their venue.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
