import React, { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_VENUE_ID, VENUES, VenueId, VenueInfo } from "@studiofeed/shared";
import { buildVenueLayout } from "../data/WorldLayouts";
import { renderScene, RenderCharacter } from "../engine/IsoRenderer";
import { MapPin, Users, Compass, Navigation } from "lucide-react";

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
  { id: "bangkok-nightlife", lon: 100.50, lat: 13.75, shortLabel: "Bangkok", region: "Southeast Asia", labelDx: 12, labelDy: 4, anchor: "start" },
  { id: "berlin-underground", lon: 13.40, lat: 52.52, shortLabel: "Berlin", region: "Central Europe", labelDx: 12, labelDy: -10, anchor: "start" },
  { id: "ibiza-superclub", lon: 1.43, lat: 38.91, shortLabel: "Ibiza", region: "Balearic Islands", labelDx: -12, labelDy: 16, anchor: "end" },
  { id: "rio-carnival", lon: -43.17, lat: -22.91, shortLabel: "Rio de Janeiro", region: "South America", labelDx: 12, labelDy: 4, anchor: "start" },
  { id: "nyc-boroughs", lon: -74.01, lat: 40.71, shortLabel: "New York City", region: "East Coast, USA", labelDx: 12, labelDy: -6, anchor: "start" },
  { id: "las-vegas-strip", lon: -115.14, lat: 36.17, shortLabel: "Las Vegas", region: "Southwest, USA", labelDx: -12, labelDy: 4, anchor: "end" },
  { id: "amsterdam-canals", lon: 4.90, lat: 52.37, shortLabel: "Amsterdam", region: "Western Europe", labelDx: -12, labelDy: -10, anchor: "end" },
  { id: "miami-wynwood", lon: -80.19, lat: 25.76, shortLabel: "Miami", region: "South Florida, USA", labelDx: 12, labelDy: 12, anchor: "start" },
  { id: "barcelona-mediterranean", lon: 2.17, lat: 41.39, shortLabel: "Barcelona", region: "Mediterranean Coast", labelDx: -13, labelDy: 2, anchor: "end" },
  { id: "budapest-ruin-sparty", lon: 19.04, lat: 47.50, shortLabel: "Budapest", region: "Central Europe", labelDx: 13, labelDy: 9, anchor: "start" }
];

const VIBE_LABELS: Record<VenueInfo["vibe"], string> = {
  rooftop: "Open-Air Rooftop",
  beach: "Beachfront Stage",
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

export function GlobalWorldMap({
  currentVenueId,
  onTravel
}: {
  currentVenueId: VenueId | null;
  onTravel: (venueId: VenueId) => void;
}) {
  const [selectedId, setSelectedId] = useState<VenueId>(currentVenueId ?? DEFAULT_VENUE_ID);
  const selectedVenue = useMemo(
    () => VENUES.find((v) => v.id === selectedId) ?? VENUES[0],
    [selectedId]
  );
  const selectedPin = useMemo(
    () => VENUE_PINS.find((p) => p.id === selectedVenue.id) ?? VENUE_PINS[0],
    [selectedVenue.id]
  );
  const isHere = currentVenueId === selectedVenue.id;

  return (
    <div className="world-map-wrap">
      {/* Stylized Global Vector Map */}
      <div className="world-map-stage">
        <div className="world-map-hud-bar">
          <span className="world-map-hud-badge">
            <Compass size={13} /> GLOBAL NIGHTLIFE · 10 CITIES
          </span>
          <span className="world-map-hud-hint">Click any pin to preview</span>
        </div>

        <svg
          className="world-map-svg"
          viewBox="0 0 1000 480"
          role="img"
          aria-label="Global StudioFeed World Map"
        >
          <defs>
            <radialGradient id="sfOceanGrad" cx="50%" cy="45%" r="65%">
              <stop offset="0%" stopColor="#0f2547" />
              <stop offset="60%" stopColor="#09162e" />
              <stop offset="100%" stopColor="#050b18" />
            </radialGradient>
            <linearGradient id="sfLandGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#223b5e" />
              <stop offset="100%" stopColor="#14253e" />
            </linearGradient>
            <filter id="sfPinGlow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect x="0" y="0" width="1000" height="480" fill="url(#sfOceanGrad)" />

          {/* Subtle lat/lon graticule */}
          <g stroke="rgba(56, 189, 248, 0.1)" strokeWidth="1">
            {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((lon) => {
              const [x] = project(lon, 0);
              return <line key={"lon-" + lon} x1={x} y1={0} x2={x} y2={480} />;
            })}
            {[60, 30, 0, -30].map((lat) => {
              const [, y] = project(0, lat);
              return (
                <line
                  key={"lat-" + lat}
                  x1={0}
                  y1={y}
                  x2={1000}
                  y2={y}
                  strokeDasharray={lat === 0 ? "6 5" : undefined}
                  stroke={lat === 0 ? "rgba(56, 189, 248, 0.22)" : undefined}
                />
              );
            })}
          </g>

          {/* Continents */}
          <g fill="url(#sfLandGrad)" stroke="rgba(96, 165, 250, 0.36)" strokeWidth="1.25" strokeLinejoin="round">
            {CONTINENT_PATHS.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>

          {/* Subtle connecting flight arcs between selected venue and current venue */}
          {currentVenueId && currentVenueId !== selectedVenue.id && (() => {
            const fromMeta = VENUE_PINS.find((p) => p.id === currentVenueId);
            if (!fromMeta) return null;
            const [x1, y1] = project(fromMeta.lon, fromMeta.lat);
            const [x2, y2] = project(selectedPin.lon, selectedPin.lat);
            const mx = (x1 + x2) / 2;
            const my = Math.min(y1, y2) - Math.min(70, Math.abs(x2 - x1) * 0.16);
            return (
              <path
                d={`M${x1},${y1} Q${mx},${my} ${x2},${y2}`}
                fill="none"
                stroke={selectedVenue.accentColor}
                strokeWidth="2"
                strokeDasharray="5 5"
                opacity="0.7"
              />
            );
          })()}

          {/* Interactive Venue Pins */}
          {VENUE_PINS.map((pin) => {
            const v = VENUES.find((vv) => vv.id === pin.id);
            if (!v) return null;
            const [x, y] = project(pin.lon, pin.lat);
            const active = selectedVenue.id === pin.id;
            const here = currentVenueId === pin.id;
            return (
              <g
                key={pin.id}
                className={"map-pin-group" + (active ? " active" : "") + (here ? " here" : "")}
                transform={`translate(${x}, ${y})`}
                onClick={() => setSelectedId(pin.id)}
                role="button"
                tabIndex={0}
                aria-label={`Select ${v.name} in ${v.city}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedId(pin.id);
                  }
                }}
              >
                {/* Invisible generous hit area */}
                <circle r="18" fill="transparent" />
                {/* Pulse halo */}
                <circle
                  r={active ? 16 : 11}
                  fill={v.accentColor}
                  opacity={active ? 0.28 : 0.16}
                  className={active ? "map-pin-pulse" : undefined}
                />
                {active && (
                  <circle
                    r="11.5"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.8"
                    opacity="0.85"
                  />
                )}
                {/* Pin core */}
                <circle
                  r={active ? 7 : 5.5}
                  fill={v.accentColor}
                  stroke="#06101f"
                  strokeWidth="2"
                  filter="url(#sfPinGlow)"
                />
                <circle r={active ? 2.6 : 2} fill="#ffffff" />

                {/* City label pill */}
                <text
                  x={pin.labelDx}
                  y={pin.labelDy}
                  textAnchor={pin.anchor}
                  className={"map-pin-label" + (active ? " active" : "")}
                >
                  {pin.shortLabel}{here ? " ★" : ""}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compact Quick-Select City Pills */}
      <div className="world-venue-pills" role="tablist" aria-label="Public Venues">
        {VENUE_PINS.map((pin) => {
          const v = VENUES.find((vv) => vv.id === pin.id)!;
          const active = selectedVenue.id === pin.id;
          const here = currentVenueId === pin.id;
          return (
            <button
              key={pin.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={"world-venue-pill" + (active ? " active" : "")}
              style={active ? { borderColor: v.accentColor, boxShadow: `0 0 0 1px ${v.accentColor}55` } : undefined}
              onClick={() => setSelectedId(pin.id)}
            >
              <span className="world-pill-dot" style={{ background: v.accentColor }} />
              {pin.shortLabel}
              {here && <span className="world-pill-here">Here</span>}
            </button>
          );
        })}
      </div>

      {/* Selected Venue Live Preview Panel */}
      <div className="venue-preview-panel">
        <VenueLivePreview venue={selectedVenue} />
        <div className="venue-preview-details">
          <div className="venue-preview-badges">
            <span
              className="venue-vibe-badge"
              style={{
                background: selectedVenue.accentColor + "22",
                borderColor: selectedVenue.accentColor + "66",
                color: selectedVenue.accentColor
              }}
            >
              {VIBE_LABELS[selectedVenue.vibe]}
            </span>
            <span className="venue-crowd-badge">
              <Users size={12} /> {selectedVenue.baseCrowd} online
            </span>
          </div>
          <h3 className="venue-preview-title">{selectedVenue.name}</h3>
          <div className="venue-preview-city">
            <MapPin size={13} /> {selectedVenue.city} · {selectedPin.region}
          </div>
          <p className="venue-preview-desc">{selectedVenue.tagline}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px", marginBottom: "8px" }}>
            {selectedVenue.themeTags.map((tag) => (
              <span
                key={tag}
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "2px 8px",
                  borderRadius: "999px",
                  background: "rgba(148, 163, 184, 0.14)",
                  border: "1px solid rgba(148, 163, 184, 0.28)",
                  color: "#e2e8f0"
                }}
              >
                {tag}
              </span>
            ))}
          </div>
          <div className="venue-preview-actions">
            {isHere ? (
              <span className="venue-here-badge">
                <Navigation size={14} /> Currently Here
              </span>
            ) : (
              <button
                type="button"
                className="btn-primary venue-travel-btn"
                onClick={() => onTravel(selectedVenue.id)}
              >
                <Navigation size={14} /> Travel Here
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
