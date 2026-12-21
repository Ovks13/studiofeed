import * as THREE from "three";
import { VenueId } from "@studiofeed/shared";

export interface VenueCultureSpec {
  id: VenueId;
  bgHex: string;
  wallHex: string;
  floorHex: string;
  danceHex: string;
  stageAccent: string;
  secondaryAccent: string;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  billboards: [string, string, string];
  screenSubtitle: string;
}

export const VENUE_CULTURE: Record<VenueId, VenueCultureSpec> = {
  "bangkok-nightlife": {
    id: "bangkok-nightlife",
    bgHex: "#120b1c",
    wallHex: "#261938",
    floorHex: "#5c3d28",
    danceHex: "#4a1d4a",
    stageAccent: "#f59e0b",
    secondaryAccent: "#ec4899",
    hemiSky: 0xffe8c2,
    hemiGround: 0x3b1f4a,
    hemiIntensity: 1.42,
    billboards: ["ตลาดกลางคืน • KHAO SAN NIGHTS", "SILOM SKY SOUND", "สงกรานต์ • SONGKRAN BEATS"],
    screenSubtitle: "กรุงเทพฯ • BANGKOK ROOFTOP"
  },
  "berlin-underground": {
    id: "berlin-underground",
    bgHex: "#080a0f",
    wallHex: "#1f242d",
    floorHex: "#2c313a",
    danceHex: "#171c26",
    stageAccent: "#38bdf8",
    secondaryAccent: "#ef4444",
    hemiSky: 0xcbd5e1,
    hemiGround: 0x1e293b,
    hemiIntensity: 1.25,
    billboards: ["NACHTSCHICHT • BERLIN", "KRAFTWERK KLANG", "TANZFLÄCHE • 04:00"],
    screenSubtitle: "BERLIN • UNTERGRUND"
  },
  "ibiza-superclub": {
    id: "ibiza-superclub",
    bgHex: "#1b1630",
    wallHex: "#f1efe9",
    floorHex: "#e7e2d5",
    danceHex: "#5b21b6",
    stageAccent: "#fb923c",
    secondaryAccent: "#38bdf8",
    hemiSky: 0xffedd5,
    hemiGround: 0x4c1d95,
    hemiIntensity: 1.5,
    billboards: ["ATARDECER IBIZA", "SONIDO MEDITERRÁNEO", "SESIÓN EN VIVO"],
    screenSubtitle: "IBIZA • PLAYA & SUNSET"
  },
  "rio-carnival": {
    id: "rio-carnival",
    bgHex: "#0b1e29",
    wallHex: "#134e4a",
    floorHex: "#e2e8f0",
    danceHex: "#047857",
    stageAccent: "#facc15",
    secondaryAccent: "#10b981",
    hemiSky: 0xfef9c3,
    hemiGround: 0x064e3b,
    hemiIntensity: 1.52,
    billboards: ["NOITE CARIOCA • BAILE FUNK", "RITMO DO RIO", "CARNAVAL AO VIVO"],
    screenSubtitle: "RIO DE JANEIRO • BRASIL"
  },
  "nyc-boroughs": {
    id: "nyc-boroughs",
    bgHex: "#110d12",
    wallHex: "#5c2c24",
    floorHex: "#6e472b",
    danceHex: "#3b2316",
    stageAccent: "#f59e0b",
    secondaryAccent: "#f43f5e",
    hemiSky: 0xfde68a,
    hemiGround: 0x3b1e16,
    hemiIntensity: 1.38,
    billboards: ["DOWNTOWN LISTENING ROOM", "SOHO LATE NIGHT • NYC", "24/7 VINYL & BEATS"],
    screenSubtitle: "NEW YORK CITY • LOFT"
  },
  "las-vegas-strip": {
    id: "las-vegas-strip",
    bgHex: "#11091f",
    wallHex: "#1e1633",
    floorHex: "#1e2236",
    danceHex: "#4c1d95",
    stageAccent: "#facc15",
    secondaryAccent: "#ec4899",
    hemiSky: 0xfef08a,
    hemiGround: 0x3b0764,
    hemiIntensity: 1.48,
    billboards: ["WELCOME TO THE STRIP STAGE", "HEADLINER RESIDENCY", "VIP POOL & CABANAS"],
    screenSubtitle: "LAS VEGAS • NEVADA"
  },
  "tokyo-shibuya-sky": {
    id: "tokyo-shibuya-sky",
    bgHex: "#08091a",
    wallHex: "#1e1b2e",
    floorHex: "#24283b",
    danceHex: "#1e1b4b",
    stageAccent: "#f43f5e",
    secondaryAccent: "#22d3ee",
    hemiSky: 0xfbcfe8,
    hemiGround: 0x1e1b4b,
    hemiIntensity: 1.48,
    billboards: ["渋谷ナイト • SHIBUYA NIGHTS", "東京サウンド • TOKYO SOUND", "ライブステージ • LIVE"],
    screenSubtitle: "TOKYO • 東京"
  },
  "miami-wynwood": {
    id: "miami-wynwood",
    bgHex: "#121029",
    wallHex: "#1f2242",
    floorHex: "#d8dce6",
    danceHex: "#831843",
    stageAccent: "#f472b6",
    secondaryAccent: "#22d3ee",
    hemiSky: 0xfce7f3,
    hemiGround: 0x164e63,
    hemiIntensity: 1.5,
    billboards: ["RITMO DE MIAMI • SOUTH BEACH", "WYNWOOD MURAL STAGE", "NOCHE TROPICAL"],
    screenSubtitle: "MIAMI • ART DECO & WYNWOOD"
  },
  "barcelona-mediterranean": {
    id: "barcelona-mediterranean",
    bgHex: "#13182b",
    wallHex: "#9a6b48",
    floorHex: "#c27852",
    danceHex: "#1d4ed8",
    stageAccent: "#38bdf8",
    secondaryAccent: "#f59e0b",
    hemiSky: 0xffedd5,
    hemiGround: 0x1e3a8a,
    hemiIntensity: 1.48,
    billboards: ["NIT DE BARCELONA", "MÚSICA A LA PLATJA", "FESTIVAL MEDITERRANI"],
    screenSubtitle: "BARCELONA • CATALUNYA"
  },
  "seoul-hongdae-night": {
    id: "seoul-hongdae-night",
    bgHex: "#0b0718",
    wallHex: "#2a1e38",
    floorHex: "#302b3d",
    danceHex: "#3b0764",
    stageAccent: "#d946ef",
    secondaryAccent: "#38bdf8",
    hemiSky: 0xe9d5ff,
    hemiGround: 0x1e1b4b,
    hemiIntensity: 1.48,
    billboards: ["홍대 사운드 • HONGDAE SOUND", "서울 나이트 • SEOUL NIGHTS", "라이브 스테이지 • LIVE"],
    screenSubtitle: "SEOUL • 서울"
  },
  "sydney-harbour-deck": {
    id: "sydney-harbour-deck",
    bgHex: "#0b2239",
    wallHex: "#f1f5f9",
    floorHex: "#cfa977",
    danceHex: "#0369a1",
    stageAccent: "#38bdf8",
    secondaryAccent: "#fbbf24",
    hemiSky: 0xffe4b5,
    hemiGround: 0x0c4a6e,
    hemiIntensity: 1.55,
    billboards: ["HARBOUR BEATS • SYDNEY", "BONDI SUNSET DECK", "LIVE ON THE BAY"],
    screenSubtitle: "SYDNEY • AUSTRALIA"
  },
  "london-soho-arches": {
    id: "london-soho-arches",
    bgHex: "#0a0b12",
    wallHex: "#6f2c24",
    floorHex: "#2e2726",
    danceHex: "#450a0a",
    stageAccent: "#ef4444",
    secondaryAccent: "#f59e0b",
    hemiSky: 0xfef3c7,
    hemiGround: 0x291818,
    hemiIntensity: 1.32,
    billboards: ["SOHO LATE NIGHT • LONDON", "EAST END ARCHES", "SOUND SYSTEM LIVE"],
    screenSubtitle: "LONDON • UNITED KINGDOM"
  },
  "iceland-aurora-lagoon": {
    id: "iceland-aurora-lagoon",
    bgHex: "#050b18",
    wallHex: "#1e293b",
    floorHex: "#2b303a",
    danceHex: "#064e3b",
    stageAccent: "#34d399",
    secondaryAccent: "#a855f7",
    hemiSky: 0x6ee7b7,
    hemiGround: 0x1e1b4b,
    hemiIntensity: 1.48,
    billboards: ["NORÐURLJÓS • REYKJAVÍK", "LÓN & TÓNLIST", "NÆTURKLÚBBUR ÍSLAND"],
    screenSubtitle: "REYKJAVÍK • ÍSLAND"
  }
};

/** Generate a culturally authentic procedural floor texture for each of the 10 cities! */
export function makeVenueFloorTexture(venueId: VenueId): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const spec = VENUE_CULTURE[venueId];
  ctx.fillStyle = spec.floorHex;
  ctx.fillRect(0, 0, 256, 256);

  if (venueId === "rio-carnival") {
    // Iconic Copacabana black-and-white wavy mosaic promenade!
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#18181b";
    for (let band = 0; band < 4; band++) {
      const yBase = band * 64;
      ctx.beginPath();
      ctx.moveTo(0, yBase);
      for (let x = 0; x <= 256; x += 16) {
        ctx.lineTo(x, yBase + Math.sin((x / 256) * Math.PI * 2) * 18 + 16);
      }
      for (let x = 256; x >= 0; x -= 16) {
        ctx.lineTo(x, yBase + Math.sin((x / 256) * Math.PI * 2) * 18 + 44);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (venueId === "bangkok-nightlife" || venueId === "nyc-boroughs") {
    // Warm teak rooftop / Manhattan loft hardwood planks
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
      ctx.fillRect(0, y, 256, 32);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const off = ((y / 32) % 2) * 80;
      ctx.beginPath();
      ctx.moveTo(off + 72, y);
      ctx.lineTo(off + 72, y + 32);
      ctx.stroke();
    }
  } else if (venueId === "berlin-underground") {
    // Raw industrial concrete slabs with dark expansion seams
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 124);
    ctx.strokeRect(130, 2, 124, 124);
    ctx.strokeRect(2, 130, 124, 124);
    ctx.strokeRect(130, 130, 124, 124);
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    for (let i = 0; i < 40; i++) {
      ctx.fillRect((i * 53) % 248, (i * 97) % 248, 8, 8);
    }
  } else if (venueId === "ibiza-superclub") {
    // Sun-bleached Balearic limestone flagstones
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        ctx.fillStyle = (x + y) % 128 === 0 ? "#ebe6da" : "#dfd8c8";
        ctx.fillRect(x + 2, y + 2, 60, 60);
      }
    }
  } else if (venueId === "las-vegas-strip") {
    // Dark marble with gold Art Deco diamond inlays
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 4);
        ctx.lineTo(x + 60, y + 32);
        ctx.lineTo(x + 32, y + 60);
        ctx.lineTo(x + 4, y + 32);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  } else if (venueId === "sydney-harbour-deck") {
    // Golden coastal timber harbour boardwalk planks
    ctx.strokeStyle = "rgba(68,40,12,0.42)";
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 28) {
      ctx.fillStyle = y % 56 === 0 ? "rgba(255,245,220,0.12)" : "rgba(0,0,0,0.06)";
      ctx.fillRect(0, y, 256, 28);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  } else if (venueId === "iceland-aurora-lagoon") {
    // Hexagonal volcanic dark basalt stone tiles with icy mineral sheen
    ctx.strokeStyle = "rgba(148,163,184,0.28)";
    ctx.lineWidth = 2;
    const r = 24;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const cx = col * 42 + (row % 2) * 21;
        const cy = row * 36;
        ctx.fillStyle = (row + col) % 2 === 0 ? "rgba(52,211,153,0.06)" : "rgba(15,23,42,0.18)";
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (venueId === "tokyo-shibuya-sky") {
    // Sleek dark Tokyo slate tiles with glowing diagonal Shibuya crosswalk neon stripes
    ctx.strokeStyle = "rgba(148,163,184,0.22)";
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        ctx.strokeRect(x, y, 32, 32);
      }
    }
    ctx.fillStyle = "rgba(248,250,252,0.16)";
    for (let i = -256; i < 512; i += 44) {
      ctx.save();
      ctx.translate(i, 0);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(0, 0, 14, 380);
      ctx.restore();
    }
  } else if (venueId === "seoul-hongdae-night") {
    // Warm illuminated Korean courtyard stone & geometric slate pavers
    ctx.strokeStyle = "rgba(217,70,239,0.22)";
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 42) {
      const off = ((y / 42) % 2) * 21;
      for (let x = -42; x < 298; x += 64) {
        ctx.fillStyle = (x + y) % 3 === 0 ? "rgba(255,255,255,0.07)" : "rgba(15,23,42,0.16)";
        ctx.fillRect(x + off + 2, y + 2, 60, 38);
        ctx.strokeRect(x + off + 1, y + 1, 62, 40);
      }
    }
  } else if (venueId === "london-soho-arches") {
    // Dutch courtyard cobbles / Budapest weathered Austro-Hungarian brick pavers
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 24) {
      const off = ((y / 24) % 2) * 24;
      for (let x = -24; x < 280; x += 48) {
        ctx.fillStyle = ((x + y) % 3 === 0) ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
        ctx.fillRect(x + off + 2, y + 2, 44, 20);
        ctx.strokeRect(x + off + 1, y + 1, 46, 22);
      }
    }
  } else if (venueId === "miami-wynwood") {
    // Pastel Art Deco terrazzo with pink & cyan speckles
    const specks = ["#f472b6", "#22d3ee", "#facc15", "#ffffff", "#94a3b8"];
    for (let i = 0; i < 85; i++) {
      ctx.fillStyle = specks[i % specks.length];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc((i * 71) % 256, (i * 113) % 256, 3 + (i % 6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (venueId === "barcelona-mediterranean") {
    // Warm terracotta plaza tiles with Gaudí trencadís mosaic border specks
    ctx.strokeStyle = "#8c4a2b";
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        ctx.strokeRect(x + 2, y + 2, 60, 60);
      }
    }
    const gaudi = ["#38bdf8", "#facc15", "#ef4444", "#f8fafc"];
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = gaudi[i % gaudi.length];
      ctx.fillRect(((i * 64) % 256) + 24, ((i * 37) % 256), 10, 10);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Generate a crisp glowing local-language billboard texture (supports Thai, German, Spanish, Portuguese, Dutch, Hungarian, etc.). */
function makeBillboardTexture(
  text: string,
  accentHex: string,
  secondaryHex: string,
  vertical = false
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = vertical ? 160 : 512;
  c.height = vertical ? 440 : 144;
  const ctx = c.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, "#0b0f1e");
  grad.addColorStop(0.5, "#17132e");
  grad.addColorStop(1, "#0b0f1e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Glowing neon double border
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, c.width - 12, c.height - 12);
  ctx.strokeStyle = secondaryHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, c.width - 32, c.height - 32);

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 18;

  if (vertical) {
    const words = text.split(" ");
    ctx.font = "800 22px system-ui, -apple-system, 'Noto Sans Thai', sans-serif";
    const step = (c.height - 60) / Math.max(1, words.length);
    words.forEach((w, idx) => {
      ctx.fillText(w, c.width / 2, 46 + idx * step + step * 0.35, c.width - 28);
    });
  } else {
    ctx.font = "800 32px system-ui, -apple-system, 'Noto Sans Thai', sans-serif";
    ctx.fillText(text, c.width / 2, c.height / 2, c.width - 44);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Generate a vibrant geometric Wynwood street-art mural texture for Miami. */
function makeWynwoodMuralTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, 512, 256);
  const colors = ["#f472b6", "#22d3ee", "#facc15", "#a855f7", "#fb7185", "#34d399"];
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(i * 42, 0);
    ctx.lineTo(i * 42 + 65, 130);
    ctx.lineTo(i * 42 - 20, 256);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(60 + i * 80, 128, 36, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBillboardStand(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  text: string,
  accent: string,
  secondary: string,
  vertical = false
) {
  const bg = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.35, metalness: 0.8 });
  const w = vertical ? 1.25 : 4.2;
  const h = vertical ? 3.2 : 1.2;

  if (vertical) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.0, 10), poleMat);
    pole.position.y = 2.0;
    bg.add(pole);
  } else {
    for (const s of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, y + 0.6, 10), poleMat);
      pole.position.set(s * (w * 0.42), (y + 0.6) / 2, 0);
      bg.add(pole);
    }
  }

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.18),
    new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.4, metalness: 0.6 })
  );
  frame.position.y = y;
  frame.castShadow = true;
  bg.add(frame);

  const tex = makeBillboardTexture(text, accent, secondary, vertical);
  const faceMat = new THREE.MeshBasicMaterial({ map: tex });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  front.position.set(0, y, 0.10);
  bg.add(front);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  back.rotation.y = Math.PI;
  back.position.set(0, y, -0.10);
  bg.add(back);

  bg.position.set(x, 0, z);
  bg.rotation.y = rotY;
  group.add(bg);
}

/** Build all bespoke 3D cultural architecture, landmarks & local-language billboards for a venue! */
export function buildVenueCultureLandmarks(venueId: VenueId): THREE.Group {
  const g = new THREE.Group();
  g.name = "venue-culture-" + venueId;
  const spec = VENUE_CULTURE[venueId];
  const accent = spec.stageAccent;
  const secondary = spec.secondaryAccent;

  // ==================== 1. PROMINENT LOCAL-LANGUAGE BILLBOARDS (ALL 10 CITIES!) ====================
  // Left & Right prominent billboards framing the stage/dancefloor so you see local language IMMEDIATELY!
  addBillboardStand(g, 14.5, 2.7, 3.8, 0.25, spec.billboards[0], accent, secondary, false);
  addBillboardStand(g, 35.8, 2.6, 5.2, -0.35, spec.billboards[1], secondary, accent, false);
  // Vertical glowing neon street signpost near the dancefloor flank
  addBillboardStand(g, 16.2, 2.4, 13.5, 0.55, spec.billboards[2], accent, secondary, true);

  // ==================== 2. BESPOKE LOCAL CULTURAL 3D LANDMARKS PER CITY ====================
  if (venueId === "bangkok-nightlife") {
    // Glowing Thai red/gold lantern strings crisscrossing overhead + red/gold night-market awning stalls!
    const lanternColors = ["#ef4444", "#f59e0b", "#ec4899", "#facc15"];
    for (let row = 0; row < 2; row++) {
      const zPos = row === 0 ? 7.5 : 13.5;
      for (let i = 0; i < 8; i++) {
        const lx = 17.5 + i * 2.0;
        const sag = Math.sin((i / 7) * Math.PI) * 0.55;
        const col = lanternColors[(i + row) % lanternColors.length];
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 10),
          new THREE.MeshStandardMaterial({ color: col, emissive: new THREE.Color(col), emissiveIntensity: 1.15 })
        );
        orb.scale.set(1, 1.35, 1);
        orb.position.set(lx, 4.1 - sag, zPos);
        g.add(orb);
      }
    }
    // Thai Night-Market Red & Gold Awning Stalls flanking the rooftop
    for (const [sx, sz, rot] of [[12.5, 12, Math.PI / 2], [37.5, 15, -Math.PI / 2]] as [number, number, number][]) {
      const stall = new THREE.Group();
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.9), new THREE.MeshStandardMaterial({ color: "#7f1d1d", roughness: 0.6 }));
      counter.position.y = 0.48;
      stall.add(counter);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.85, 4), new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.5 }));
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.45;
      stall.add(roof);
      const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 1.5), new THREE.MeshStandardMaterial({ color: "#f59e0b", emissive: "#d97706", emissiveIntensity: 0.5 }));
      goldTrim.position.y = 2.0;
      stall.add(goldTrim);
      for (const px of [-1.15, 1.15]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8), new THREE.MeshStandardMaterial({ color: "#f59e0b", metalness: 0.7 }));
        post.position.set(px, 1.0, 0.35);
        stall.add(post);
      }
      stall.position.set(sx, 0, sz);
      stall.rotation.y = rot;
      g.add(stall);
    }
  } else if (venueId === "berlin-underground") {
    // Massive industrial steel I-beam columns & overhead grating catwalk framing the concrete techno bunker!
    const steelMat = new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.4, metalness: 0.82 });
    const strobeMat = new THREE.MeshStandardMaterial({ color: "#ef4444", emissive: "#ef4444", emissiveIntensity: 1.4 });
    for (const [cx, cz] of [[16.5, 6.5], [32.5, 6.5], [16.5, 14.5], [32.5, 14.5]] as [number, number][]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 0.42), steelMat);
      beam.position.set(cx, 2.2, cz);
      beam.castShadow = true;
      g.add(beam);
      const cage = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), strobeMat);
      cage.position.set(cx, 3.6, cz);
      g.add(cage);
    }
    // Overhead steel catwalk bridge along the left flank
    const catwalk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 10), steelMat);
    catwalk.position.set(16.5, 3.9, 10.5);
    g.add(catwalk);
  } else if (venueId === "ibiza-superclub") {
    // Whitewashed Balearic Mediterranean arches & timber pergolas overlooking the turquoise infinity pool!
    const plasterMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.78 });
    for (const az of [7.5, 12.5]) {
      const arch = new THREE.Group();
      for (const s of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.8, 0.38), plasterMat);
        col.position.set(0, 1.4, s * 1.3);
        col.castShadow = true;
        arch.add(col);
      }
      const top = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.22, 10, 20, Math.PI), plasterMat);
      top.rotation.y = Math.PI / 2;
      top.position.set(0, 2.6, 0);
      arch.add(top);
      arch.position.set(13.5, 0, az);
      g.add(arch);
    }
  } else if (venueId === "rio-carnival") {
    // Vibrant green, gold & cyan Carnival festoon arches & Botafogo tropical beach kiosk!
    const carnColors = ["#10b981", "#facc15", "#06b6d4", "#f97316"];
    for (let a = 0; a < 2; a++) {
      const zPos = a === 0 ? 7.0 : 14.5;
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(6.8, 0.12, 10, 32, Math.PI),
        new THREE.MeshStandardMaterial({ color: "#facc15", emissive: "#eab308", emissiveIntensity: 0.65 })
      );
      arch.position.set(24.5, 0.6, zPos);
      g.add(arch);
      for (let i = 1; i < 10; i++) {
        const ang = (i / 10) * Math.PI;
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, 0.65, 5),
          new THREE.MeshStandardMaterial({
            color: carnColors[i % carnColors.length],
            emissive: new THREE.Color(carnColors[i % carnColors.length]),
            emissiveIntensity: 0.45
          })
        );
        flag.rotation.z = Math.PI;
        flag.position.set(24.5 + Math.cos(ang) * 6.8, 0.6 + Math.sin(ang) * 6.8 - 0.35, zPos);
        g.add(flag);
      }
    }
  } else if (venueId === "nyc-boroughs") {
    // Exposed brick loft arches & glowing wooden vinyl record shelves flanking the Manhattan listening floor!
    const woodMat = new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.6 });
    const sleeveColors = ["#ef4444", "#f59e0b", "#38bdf8", "#a855f7", "#22c55e"];
    for (const [vx, vz, rot] of [[15.2, 8.5, Math.PI / 2], [33.8, 11.5, -Math.PI / 2]] as [number, number, number][]) {
      const shelf = new THREE.Group();
      const unit = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.45), woodMat);
      unit.position.y = 1.1;
      unit.castShadow = true;
      shelf.add(unit);
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 6; i++) {
          const rec = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.34, 0.08),
            new THREE.MeshStandardMaterial({ color: sleeveColors[(row + i) % sleeveColors.length], roughness: 0.4 })
          );
          rec.position.set(-1.0 + i * 0.4, 0.48 + row * 0.62, 0.25);
          shelf.add(rec);
        }
      }
      shelf.position.set(vx, 0, vz);
      shelf.rotation.y = rot;
      g.add(shelf);
    }
  } else if (venueId === "las-vegas-strip") {
    // Gold Art Deco columns + multi-tier glowing neon Strip fountain centerpiece with illuminated water jets!
    const goldMat = new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.22, metalness: 0.88 });
    for (const [gx, gz] of [[17.5, 6.5], [31.5, 6.5], [17.5, 16.5], [31.5, 16.5]] as [number, number][]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.8, 12), goldMat);
      col.position.set(gx, 1.9, gz);
      col.castShadow = true;
      g.add(col);
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshStandardMaterial({ color: "#ec4899", emissive: "#ec4899", emissiveIntensity: 1.2 })
      );
      star.position.set(gx, 4.1, gz);
      g.add(star);
    }
    // Glowing neon fountain centerpiece in the Strip pool (x=24.5, z=15)
    const jetMat = new THREE.MeshStandardMaterial({
      color: "#38bdf8",
      emissive: "#0ea5e9",
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.78
    });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.7, 0.55, 20), goldMat);
    bowl.position.set(24.5, 0.35, 15.0);
    g.add(bowl);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.8, 10), jetMat);
      jet.position.set(24.5 + Math.cos(ang) * 0.65, 1.1, 15.0 + Math.sin(ang) * 0.65);
      jet.rotation.z = -Math.cos(ang) * 0.25;
      jet.rotation.x = Math.sin(ang) * 0.25;
      g.add(jet);
    }
  } else if (venueId === "tokyo-shibuya-sky") {
    // Tokyo: Sculpted sakura cherry-blossom trees, red/white chochin paper lantern strings, torii-inspired gateway arches & cyber neon bollards!
    const barkMat = new THREE.MeshStandardMaterial({ color: "#3b2314", roughness: 0.85 });
    const sakura1 = new THREE.MeshStandardMaterial({ color: "#f9a8d4", roughness: 0.55, emissive: "#ec4899", emissiveIntensity: 0.14 });
    const sakura2 = new THREE.MeshStandardMaterial({ color: "#fbcfe8", roughness: 0.5, emissive: "#f472b6", emissiveIntensity: 0.16 });
    for (const [tx, tz] of [[15.2, 8.2], [34.2, 7.8], [14.5, 17.5], [34.5, 18.2]] as [number, number][]) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.3, 10), barkMat);
      trunk.position.y = 1.15;
      trunk.castShadow = true;
      tree.add(trunk);
      for (const [bx, by, bz, r, idx] of [
        [0, 2.55, 0, 0.95, 0], [-0.55, 2.25, 0.35, 0.68, 1], [0.58, 2.3, -0.25, 0.72, 0], [0.15, 2.85, 0.35, 0.62, 1]
      ] as [number, number, number, number, number][]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), idx === 0 ? sakura1 : sakura2);
        puff.scale.set(1.15, 0.78, 1.15);
        puff.position.set(bx, by, bz);
        puff.castShadow = true;
        tree.add(puff);
      }
      tree.position.set(tx, 0, tz);
      g.add(tree);
    }

    // Minimalist torii-inspired vermilion & black gateway arches flanking the stage approach
    const toriiRed = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.35 });
    const toriiBlk = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.45 });
    for (const [ax, az] of [[17.2, 11.5], [32.2, 11.5]] as [number, number][]) {
      const torii = new THREE.Group();
      for (const s of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.0, 12), toriiRed);
        col.position.set(s * 1.1, 1.5, 0);
        col.castShadow = true;
        torii.add(col);
      }
      const lowerBar = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.18, 0.22), toriiRed);
      lowerBar.position.set(0, 2.55, 0);
      torii.add(lowerBar);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.24, 0.32), toriiBlk);
      topBar.position.set(0, 3.02, 0);
      torii.add(topBar);
      torii.position.set(ax, 0, az);
      g.add(torii);
    }

    // Glowing red & white Japanese chochin paper lantern strings arching overhead
    const redLantern = new THREE.MeshStandardMaterial({ color: "#fb7185", emissive: "#e11d48", emissiveIntensity: 1.35 });
    const whiteLantern = new THREE.MeshStandardMaterial({ color: "#fff1f2", emissive: "#fda4af", emissiveIntensity: 1.1 });
    for (let i = 0; i < 8; i++) {
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 12), i % 2 === 0 ? redLantern : whiteLantern);
      lan.position.set(17.5 + i * 2.0, 3.6 - Math.sin((i / 7) * Math.PI) * 0.45, 7.6);
      g.add(lan);
    }

    // Sleek cyber-alley cyan neon bollards along the koi reflection pool edge
    const cyanBollard = new THREE.MeshStandardMaterial({ color: "#22d3ee", emissive: "#06b6d4", emissiveIntensity: 1.4 });
    for (let z = 8; z <= 16; z += 2.6) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 10), toriiBlk);
      post.position.set(34.2, 0.36, z);
      g.add(post);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 10), cyanBollard);
      tip.position.set(34.2, 0.76, z);
      g.add(tip);
    }
  } else if (venueId === "miami-wynwood") {
    // Giant colorful Wynwood geometric street-art mural walls + pastel Art Deco fluted pilasters!
    const muralTex = makeWynwoodMuralTexture();
    const muralMat = new THREE.MeshBasicMaterial({ map: muralTex });
    for (const [mx, mz, rot] of [[15.5, 16.5, 0.3], [35.5, 13.5, -0.5]] as [number, number, number][]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.6, 0.22), new THREE.MeshStandardMaterial({ color: "#1e1b4b" }));
      wall.position.set(mx, 1.3, mz);
      wall.rotation.y = rot;
      wall.castShadow = true;
      g.add(wall);
      const art = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 2.3), muralMat);
      art.position.set(mx + Math.sin(rot) * 0.13, 1.3, mz + Math.cos(rot) * 0.13);
      art.rotation.y = rot;
      g.add(art);
    }
    const pinkMat = new THREE.MeshStandardMaterial({ color: "#f472b6", emissive: "#ec4899", emissiveIntensity: 0.75 });
    const cyanMat = new THREE.MeshStandardMaterial({ color: "#22d3ee", emissive: "#06b6d4", emissiveIntensity: 0.75 });
    for (const [px, pz, i] of [[17, 5, 0], [32, 5, 1], [17, 14, 1], [32, 14, 0]] as [number, number, number][]) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.4, 10), i === 0 ? pinkMat : cyanMat);
      pil.position.set(px, 1.7, pz);
      g.add(pil);
    }
  } else if (venueId === "barcelona-mediterranean") {
    // Gaudí-inspired trencadís broken-tile mosaic planters & warm sandstone Mediterranean arches!
    const sandstone = new THREE.MeshStandardMaterial({ color: "#d6a77a", roughness: 0.75 });
    const mosaicColors = ["#38bdf8", "#facc15", "#ef4444", "#10b981"];
    for (const [bx, bz] of [[17.5, 6.5], [31.5, 6.5], [17.5, 15.5], [31.5, 15.5]] as [number, number][]) {
      const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 0.75, 14), sandstone);
      planter.position.set(bx, 0.375, bz);
      planter.castShadow = true;
      g.add(planter);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.22, 0.06),
          new THREE.MeshStandardMaterial({ color: mosaicColors[i % mosaicColors.length], roughness: 0.25 })
        );
        tile.position.set(bx + Math.cos(ang) * 0.65, 0.45, bz + Math.sin(ang) * 0.65);
        tile.rotation.y = -ang + Math.PI / 2;
        g.add(tile);
      }
    }
  } else if (venueId === "seoul-hongdae-night") {
    // Seoul: Modern curved hanok timber roof pavilions, electric-violet & magenta K-club LED arches & warm glowing hanji floor lanterns!
    const hanokWood = new THREE.MeshStandardMaterial({ color: "#5c3a21", roughness: 0.65 });
    const hanokRoof = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.5, metalness: 0.2 });
    const dancheongTeal = new THREE.MeshStandardMaterial({ color: "#14b8a6", roughness: 0.45 });
    const kViolet = new THREE.MeshStandardMaterial({ color: "#e879f9", emissive: "#d946ef", emissiveIntensity: 1.45 });
    const kCyan = new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#0284c7", emissiveIntensity: 1.35 });

    // Modern curved hanok timber roof pavilions flanking the courtyard
    for (const [px, pz] of [[15.2, 10.2], [34.5, 10.2]] as [number, number][]) {
      const pav = new THREE.Group();
      for (const [cx, cz] of [[-1.0, -0.8], [1.0, -0.8], [-1.0, 0.8], [1.0, 0.8]]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.55, 10), hanokWood);
        col.position.set(cx, 1.28, cz);
        col.castShadow = true;
        pav.add(col);
      }
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 2.15), dancheongTeal);
      trim.position.y = 2.58;
      pav.add(trim);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 0.85, 4), hanokRoof);
      roof.position.y = 3.08;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      pav.add(roof);
      pav.position.set(px, 0, pz);
      g.add(pav);
    }

    // Sweeping electric-violet & cyan K-club LED light arches over the Hongdae center dancefloor
    for (let i = 0; i < 2; i++) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(4.6, 0.12, 10, 28, Math.PI),
        i === 0 ? kViolet : kCyan
      );
      arch.position.set(24.5, 0.35, 8.5 + i * 3.8);
      g.add(arch);
    }

    // Warm Korean hanji paper-screen glowing floor lanterns around the courtyard
    const hanjiGlow = new THREE.MeshStandardMaterial({ color: "#fef3c7", emissive: "#f59e0b", emissiveIntensity: 1.05, roughness: 0.4 });
    for (const [lx, lz] of [[18.2, 14.5], [30.8, 14.5], [18.2, 18.2], [30.8, 18.2]] as [number, number][]) {
      const lantern = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.42), hanokWood);
      frame.position.y = 0.36;
      lantern.add(frame);
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.44), hanjiGlow);
      paper.position.y = 0.36;
      lantern.add(paper);
      const paper2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.34), hanjiGlow);
      paper2.position.y = 0.36;
      lantern.add(paper2);
      lantern.position.set(lx, 0, lz);
      g.add(lantern);
    }
  } else if (venueId === "sydney-harbour-deck") {
    // Sculpted iconic white sail-inspired canopies flanking the harbour terrace + coastal pier lamps!
    const sailMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.25, metalness: 0.08, side: THREE.DoubleSide });
    const baseMat = new THREE.MeshStandardMaterial({ color: "#d6b88d", roughness: 0.65 });
    for (const [sx, sz, mirror] of [[15.5, 9.5, 1], [34.5, 9.5, -1], [15.5, 16.5, 1]] as [number, number, number][]) {
      const sailGroup = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const h = 2.6 + i * 0.75;
        const shell = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 12, 0, Math.PI * 0.68, 0, Math.PI * 0.55), sailMat);
        shell.scale.set(0.85, h / 1.35, 1.15);
        shell.position.set(mirror * (i - 1) * 0.65, 0.2, (i - 1) * 0.45);
        shell.rotation.y = mirror > 0 ? 0.35 : -0.35;
        shell.castShadow = true;
        sailGroup.add(shell);
      }
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.26, 2.2), baseMat);
      plinth.position.y = 0.13;
      sailGroup.add(plinth);
      sailGroup.position.set(sx, 0, sz);
      g.add(sailGroup);
    }
  } else if (venueId === "london-soho-arches") {
    // Victorian red-brick railway arches + dark industrial iron trusses + iconic red British phone-box-inspired corner booth!
    const vicBrick = new THREE.MeshStandardMaterial({ color: "#7f2d24", roughness: 0.85 });
    const ironMat = new THREE.MeshStandardMaterial({ color: "#1f2937", metalness: 0.75, roughness: 0.32 });
    for (const [ax, az] of [[15.5, 10.5], [34.5, 10.5], [15.5, 18.5], [34.5, 18.5]] as [number, number][]) {
      const arch = new THREE.Group();
      for (const s of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.8, 0.45), vicBrick);
        pier.position.set(s * 1.25, 1.4, 0);
        pier.castShadow = true;
        arch.add(pier);
      }
      const curve = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.24, 10, 18, Math.PI), vicBrick);
      curve.position.set(0, 2.65, 0);
      arch.add(curve);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.16), ironMat);
      beam.position.set(0, 3.85, 0);
      arch.add(beam);
      arch.position.set(ax, 0, az);
      g.add(arch);
    }
    // Iconic red London phone-box-inspired corner booth accent!
    const boxGroup = new THREE.Group();
    const redMat = new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.32, metalness: 0.2 });
    const glassMat = new THREE.MeshStandardMaterial({ color: "#fef3c7", emissive: "#fbbf24", emissiveIntensity: 0.45, roughness: 0.15 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.95), redMat);
    body.position.y = 1.12;
    body.castShadow = true;
    boxGroup.add(body);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), redMat);
    dome.position.y = 2.22;
    boxGroup.add(dome);
    for (let s = 0; s < 4; s++) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.35), glassMat);
      const a = (s * Math.PI) / 2;
      pane.position.set(Math.sin(a) * 0.485, 1.32, Math.cos(a) * 0.485);
      pane.rotation.y = a;
      boxGroup.add(pane);
    }
    boxGroup.position.set(17.5, 0, 6.5);
    g.add(boxGroup);
  } else if (venueId === "iceland-aurora-lagoon") {
    // Volcanic hexagonal basalt rock columns + rising milky-ice-blue geothermal steam puffs + glowing overhead Aurora Borealis ribbons!
    const basaltMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.82, metalness: 0.12 });
    for (const [bx, bz, h] of [
      [17.5, 12.2, 2.2], [18.3, 12.6, 1.5], [17.8, 17.5, 2.5], [18.5, 17.9, 1.6],
      [31.5, 12.2, 2.4], [30.8, 12.6, 1.4], [31.5, 17.5, 2.1], [30.9, 18.0, 1.5]
    ] as [number, number, number][]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, h, 6), basaltMat);
      col.position.set(bx, h / 2, bz);
      col.castShadow = true;
      g.add(col);
    }
    // Rising milky-ice-blue geothermal steam puffs over the lagoon (x=20..29, z=13..18)
    const iceSteam = new THREE.MeshBasicMaterial({ color: "#bae6fd", transparent: true, opacity: 0.28, depthWrite: false });
    for (let i = 0; i < 10; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.6 + (i % 3) * 0.25, 12, 10), iceSteam);
      puff.scale.set(1.65, 0.52, 1.65);
      puff.position.set(20.8 + (i % 4) * 2.5, 0.42 + (i % 2) * 0.35, 13.8 + Math.floor(i / 4) * 1.8);
      g.add(puff);
    }
    // Shimmering green & violet Aurora Borealis ribbons curving overhead!
    const auroraColors = ["#34d399", "#22d3ee", "#a855f7"];
    for (let r = 0; r < 3; r++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        pts.push(new THREE.Vector3(14 + t * 22, 5.2 + r * 0.65 + Math.sin(t * Math.PI * 2 + r) * 0.45, 5.5 + r * 3.4 + Math.cos(t * Math.PI * 2) * 1.2));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 32, 0.22, 8, false),
        new THREE.MeshBasicMaterial({ color: auroraColors[r], transparent: true, opacity: 0.55, depthWrite: false })
      );
      g.add(tube);
    }
  }

  return g;
}

const fabricTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Procedural local-culture upholstery / fabric pattern generator for public venue furniture.
 * Mixes & matches colors and weaves authentic local cultural motifs for each of the 13 cities!
 */
export function makeLocalFabricTexture(venueId: VenueId | null, variantIdx: number): THREE.CanvasTexture {
  const key = (venueId ?? "default") + ":" + (variantIdx % 5);
  const existing = fabricTexCache.get(key);
  if (existing) return existing;

  const palettes: Record<string, [string, string, string][]> = {
    "bangkok-nightlife": [["#0f766e", "#f59e0b", "#fef3c7"], ["#9d174d", "#fbbf24", "#fbcfe8"], ["#4338ca", "#f59e0b", "#e0e7ff"], ["#b45309", "#14b8a6", "#fef9c3"], ["#6d28d9", "#f472b6", "#fde68a"]],
    "berlin-underground": [["#334155", "#22d3ee", "#94a3b8"], ["#3f3f46", "#f59e0b", "#d4d4d8"], ["#1e293b", "#38bdf8", "#64748b"], ["#44403c", "#fb7185", "#a8a29e"], ["#27272a", "#a78bfa", "#cbd5e1"]],
    "ibiza-superclub": [["#0284c7", "#fef3c7", "#38bdf8"], ["#ea580c", "#fff7ed", "#fdba74"], ["#0d9488", "#f8fafc", "#5eead4"], ["#e11d48", "#fef2f2", "#fda4af"], ["#2563eb", "#eff6ff", "#93c5fd"]],
    "rio-carnival": [["#059669", "#facc15", "#a7f3d0"], ["#0284c7", "#fbbf24", "#bae6fd"], ["#db2777", "#fde047", "#fbcfe8"], ["#ea580c", "#22d3ee", "#fed7aa"], ["#7c3aed", "#34d399", "#ddd6fe"]],
    "nyc-boroughs": [["#7f1d1d", "#f59e0b", "#fecaca"], ["#1e3a8a", "#fbbf24", "#bfdbfe"], ["#14532d", "#d97706", "#bbf7d0"], ["#4c1d95", "#f59e0b", "#ddd6fe"], ["#78350f", "#38bdf8", "#fde68a"]],
    "las-vegas-strip": [["#581c87", "#fbbf24", "#f0abfc"], ["#0e7490", "#fde047", "#a5f3fc"], ["#9d174d", "#f59e0b", "#fbcfe8"], ["#1e1b4b", "#22d3ee", "#c7d2fe"], ["#854d0e", "#f472b6", "#fef08a"]],
    "tokyo-shibuya-sky": [["#1e3a8a", "#f8fafc", "#93c5fd"], ["#9f1239", "#fbcfe8", "#fbbf24"], ["#312e81", "#22d3ee", "#e0e7ff"], ["#881337", "#f472b6", "#fef3c7"], ["#0f172a", "#f43f5e", "#38bdf8"]],
    "miami-wynwood": [["#ec4899", "#22d3ee", "#fdf2f8"], ["#06b6d4", "#f472b6", "#ecfeff"], ["#f59e0b", "#ec4899", "#fef3c7"], ["#8b5cf6", "#34d399", "#f5f3ff"], ["#fb7185", "#38bdf8", "#fff1f2"]],
    "barcelona-mediterranean": [["#c2410c", "#38bdf8", "#fde047"], ["#0369a1", "#fb923c", "#fef08a"], ["#0f766e", "#f97316", "#fed7aa"], ["#b91c1c", "#facc15", "#7dd3fc"], ["#1d4ed8", "#f59e0b", "#fed7aa"]],
    "seoul-hongdae-night": [["#6b21a8", "#e879f9", "#fae8ff"], ["#0f766e", "#f43f5e", "#ccfbf1"], ["#1e3a8a", "#d946ef", "#bfdbfe"], ["#9d174d", "#38bdf8", "#fce7f3"], ["#3b0764", "#fbbf24", "#e9d5ff"]],
    "sydney-harbour-deck": [["#0284c7", "#f8fafc", "#fbbf24"], ["#0d9488", "#fffbeb", "#38bdf8"], ["#f59e0b", "#f8fafc", "#0284c7"], ["#2563eb", "#fef3c7", "#7dd3fc"], ["#0369a1", "#fde68a", "#e0f2fe"]],
    "london-soho-arches": [["#991b1b", "#f59e0b", "#1e293b"], ["#1e3a5f", "#dc2626", "#fef3c7"], ["#14532d", "#b91c1c", "#fde68a"], ["#4c1d95", "#ef4444", "#e2e8f0"], ["#78350f", "#dc2626", "#fef3c7"]],
    "iceland-aurora-lagoon": [["#0f766e", "#e2e8f0", "#34d399"], ["#312e81", "#a855f7", "#e0e7ff"], ["#1e3a5f", "#38bdf8", "#f1f5f9"], ["#134e4a", "#6ee7b7", "#cbd5e1"], ["#3b0764", "#34d399", "#f3e8ff"]],
    default: [["#0f766e", "#f59e0b", "#fef3c7"], ["#4338ca", "#f472b6", "#e0e7ff"], ["#b45309", "#38bdf8", "#fef9c3"], ["#9d174d", "#fbbf24", "#fbcfe8"], ["#0284c7", "#34d399", "#e0f2fe"]]
  };

  const set = palettes[venueId ?? "default"] ?? palettes.default;
  const [base, accent, hi] = set[Math.abs(variantIdx) % set.length];

  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 128);

  // Local cultural textile motif by city!
  if (venueId === "london-soho-arches" || venueId === "nyc-boroughs") {
    // Classic tartan plaid / Soho woven checks
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 128; i += 32) {
      ctx.fillRect(i, 0, 10, 128);
      ctx.fillRect(0, i, 128, 10);
    }
    ctx.strokeStyle = hi;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    for (let i = 16; i < 128; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
  } else if (venueId === "sydney-harbour-deck" || venueId === "ibiza-superclub" || venueId === "rio-carnival") {
    // Coastal stripes & wave motifs
    ctx.fillStyle = hi;
    ctx.globalAlpha = 0.32;
    for (let y = 0; y < 128; y += 24) ctx.fillRect(0, y, 128, 8);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 4;
    for (let y = 16; y < 128; y += 32) {
      ctx.beginPath();
      for (let x = 0; x <= 128; x += 8) {
        const wy = y + Math.sin((x / 128) * Math.PI * 4) * 5;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  } else if (venueId === "miami-wynwood" || venueId === "las-vegas-strip") {
    // Art Deco geometric chevrons
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.55;
    for (let y = 0; y < 144; y += 24) {
      ctx.beginPath();
      for (let x = 0; x <= 128; x += 32) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + 16, y - 12);
        ctx.lineTo(x + 32, y);
      }
      ctx.stroke();
    }
  } else if (venueId === "barcelona-mediterranean") {
    // Gaudí trencadís colorful mosaic shards
    const cols = [accent, hi, "#38bdf8", "#facc15", "#fb923c"];
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.58;
      ctx.fillRect((i * 37) % 116, (i * 53) % 116, 12 + (i % 8), 10 + (i % 6));
    }
  } else if (venueId === "iceland-aurora-lagoon") {
    // Nordic Lopapeysa knit diamonds & stars
    ctx.strokeStyle = hi;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    for (let y = 16; y < 128; y += 32) {
      for (let x = 16; x < 128; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, y - 10); ctx.lineTo(x + 10, y); ctx.lineTo(x, y + 10); ctx.lineTo(x - 10, y);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.fillRect(x - 3, y - 3, 6, 6);
      }
    }
  } else {
    // Thai silk / Dutch tile / Hungarian tapestry woven medallions
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.48;
    for (let y = 16; y < 128; y += 32) {
      for (let x = 16; x < 128; x += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = hi;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.5);
  fabricTexCache.set(key, tex);
  return tex;
}
