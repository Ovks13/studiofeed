export const PROXIMITY_MIN_UNITS = 1;
export const PROXIMITY_MAX_UNITS = 2;
export const TRACK_MAX_SECONDS = 30;
export const DOWNVOTE_CUTOFF = 10; // More than 10 downvotes (>10) ends track immediately
export const DEFAULT_ROOM_LIMIT = 2;
export const EXTRA_ROOM_SLOT_COST = 40;
export const PENTHOUSE_UNLOCK_COST = 500;
export const STARTER_LIKES = 100;
export const FOUNDER_STARTER_LIKES = 1_000_000;
export const FOUNDER_EARNED_LIKES = 10_000_000;

export type Direction8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
export type CharacterAction = 'idle' | 'dance' | 'sit' | 'wave' | 'hop';
export type EmoteId = 'heart' | 'heartbreak' | 'laugh' | 'wave' | 'dance' | 'hop' | 'shocked' | 'angry' | 'smirk' | 'sweat';
export type VoteBadge = 'up' | 'down';
export type UiTheme = 'light' | 'dark';
export interface UserSettings {
  controlMode: 'tap' | 'joystick';
  showProximity: boolean;
  muted: boolean;
  phoneStyle?: 'iphone' | 'galaxy' | 'pixel';
  uiTheme?: UiTheme;
}

export type VenueId =
  | 'the-hub'
  | 'bangkok-nightlife'
  | 'berlin-underground'
  | 'ibiza-superclub'
  | 'rio-carnival'
  | 'nyc-boroughs'
  | 'las-vegas-strip'
  | 'tokyo-shibuya-sky'
  | 'miami-wynwood'
  | 'mexico-city-roma-plaza'
  | 'seoul-hongdae-night'
  | 'sydney-harbour-deck'
  | 'london-soho-arches'
  | 'iceland-aurora-lagoon';

export const DEFAULT_VENUE_ID: VenueId = 'bangkok-nightlife';

export interface VenueInfo {
  id: VenueId;
  name: string;
  city: string;
  country: string;
  tagline: string;
  vibe: 'rooftop' | 'beach' | 'outdoor' | 'underground' | 'lounge';
  accentColor: string;
  secondaryColor: string;
  skyTop: string;
  skyBottom: string;
  floorPrimary: string;
  floorSecondary: string;
  stageAccent: string;
  baseCrowd: number;
  signage: [string, string];
  themeTags: string[];
}

export const VENUES: VenueInfo[] = [
  {
    id: 'the-hub',
    name: 'The Hub',
    city: 'StudioFeed International Terminal',
    country: 'International',
    tagline: 'Bright glass-walled international airport terminal with gate benches, 1–4 person café tables, live departures board, atrium stage & commercial airliners outside.',
    vibe: 'lounge',
    accentColor: '#0ea5e9',
    secondaryColor: '#f59e0b',
    skyTop: '#1d4ed8',
    skyBottom: '#bae6fd',
    floorPrimary: '#f1ece1',
    floorSecondary: '#e5dfd2',
    stageAccent: '#0ea5e9',
    baseCrowd: 96,
    signage: ['STUDIOFEED INTERNATIONAL TERMINAL', 'GATE A1 · BOARDING NOW'],
    themeTags: ['Main Hub', 'Airport Terminal', 'Gate Benches & Cafés']
  },
  {
    id: 'bangkok-nightlife',
    name: 'Bangkok Riverside Night Terrace',
    city: 'Bangkok, Thailand',
    country: 'Thailand',
    tagline: 'Open-air Chao Phraya riverside night terrace with Thai sala canopies, golden lantern strings, long-tail boats & night-market stalls.',
    vibe: 'outdoor',
    accentColor: '#f59e0b',
    secondaryColor: '#ec4899',
    skyTop: '#0d0921',
    skyBottom: '#3b1544',
    floorPrimary: '#2c2438',
    floorSecondary: '#241d30',
    stageAccent: '#fbbf24',
    baseCrowd: 74,
    signage: ['SILOM SKYLINE · THONGLOR NIGHTS', 'NIGHT MARKET BEATS'],
    themeTags: ['Outdoor', 'Riverside Terrace', 'Thai Sala & Lanterns']
  },
  {
    id: 'berlin-underground',
    name: 'Berlin Underground U-Bahn Club',
    city: 'Berlin, Germany',
    country: 'Germany',
    tagline: 'Underground U-Bahn station platform club with checkered ceramic tiles, sunken tracks, brutalist concrete columns, transit signs & red/amber industrial strobes.',
    vibe: 'underground',
    accentColor: '#22d3ee',
    secondaryColor: '#f59e0b',
    skyTop: '#05070b',
    skyBottom: '#111622',
    floorPrimary: '#1d2129',
    floorSecondary: '#171a21',
    stageAccent: '#22d3ee',
    baseCrowd: 68,
    signage: ['KRAFTWERK BASEMENT · 48H MARATHON', 'BERLIN RAW SOUND'],
    themeTags: ['Underground', 'U-Bahn Platform', 'Brutalist Concrete']
  },
  {
    id: 'ibiza-superclub',
    name: 'Ibiza White Beach Club',
    city: 'Ibiza, Spain',
    country: 'Spain',
    tagline: 'Mediterranean white-and-azure beach club on warm sand beside the foaming shoreline, with a thatched stage canopy, striped umbrellas, cabanas & palms.',
    vibe: 'beach',
    accentColor: '#fb923c',
    secondaryColor: '#38bdf8',
    skyTop: '#172554',
    skyBottom: '#c2410c',
    floorPrimary: '#e8dfd1',
    floorSecondary: '#ddd3c2',
    stageAccent: '#fb923c',
    baseCrowd: 65,
    signage: ['SUNSET RESIDENCY · IBIZA TERRACE', 'HOUSE & TECHNO ALL NIGHT'],
    themeTags: ['Beach', 'Mediterranean White & Azure', 'Striped Umbrellas']
  },
  {
    id: 'rio-carnival',
    name: 'Rio Botafogo Baile',
    city: 'Rio de Janeiro, Brazil',
    country: 'Brazil',
    tagline: 'Open-air beachfront mosaic promenade overlooking Sugarloaf bay with Carnival banners & baile funk sound system.',
    vibe: 'beach',
    accentColor: '#10b981',
    secondaryColor: '#facc15',
    skyTop: '#0b2545',
    skyBottom: '#1e5b70',
    floorPrimary: '#dfd7c8',
    floorSecondary: '#2d3138',
    stageAccent: '#34d399',
    baseCrowd: 71,
    signage: ['BOTAFOGO BAILE · RIO NIGHTS', 'CARNIVAL SOUND SYSTEM'],
    themeTags: ['Carnival Energy', 'Baile Funk', 'Bay Promenade']
  },
  {
    id: 'nyc-boroughs',
    name: 'NYC Manhattan Rooftop',
    city: 'New York City, USA',
    country: 'USA',
    tagline: 'Elevated Manhattan rooftop deck under the open night sky, ringed by stone parapets & railings, with brick neighbors and water towers below and a glowing Midtown skyline.',
    vibe: 'rooftop',
    accentColor: '#f59e0b',
    secondaryColor: '#38bdf8',
    skyTop: '#0b132b',
    skyBottom: '#1e2948',
    floorPrimary: '#3a2c24',
    floorSecondary: '#31251e',
    stageAccent: '#fbbf24',
    baseCrowd: 62,
    signage: ['BOROUGH LISTENING ROOM', 'ALL-NIGHT VINYL & LIVE'],
    themeTags: ['Rooftop', 'Manhattan Skyline', 'Water Towers']
  },
  {
    id: 'las-vegas-strip',
    name: 'Las Vegas Strip Mega-Club',
    city: 'Las Vegas, USA',
    country: 'USA',
    tagline: 'High-production Strip rooftop mega-club with glowing turquoise pool centerpiece, LED pillars & VIP bottle-service booths.',
    vibe: 'rooftop',
    accentColor: '#06b6d4',
    secondaryColor: '#d946ef',
    skyTop: '#0f0826',
    skyBottom: '#3b0764',
    floorPrimary: '#24293d',
    floorSecondary: '#1c2033',
    stageAccent: '#22d3ee',
    baseCrowd: 76,
    signage: ['STRIP RESIDENCY · MAIN STAGE', 'VIP POOL & MEGA-CLUB'],
    themeTags: ['Mega-Club', 'Pool Party', 'VIP Bottle Service']
  },
  {
    id: 'tokyo-shibuya-sky',
    name: 'Shibuya Neon Sky',
    city: 'Tokyo, Japan',
    country: 'Japan',
    tagline: 'Elevated Shibuya rooftop deck high above the neon Tokyo skyline, with concrete parapet ledges, sakura trees, chochin lanterns & a crosswalk dancefloor.',
    vibe: 'rooftop',
    accentColor: '#f43f5e',
    secondaryColor: '#22d3ee',
    skyTop: '#08091a',
    skyBottom: '#2b123f',
    floorPrimary: '#24283b',
    floorSecondary: '#1c1f30',
    stageAccent: '#f43f5e',
    baseCrowd: 78,
    signage: ['渋谷ナイト · SHIBUYA NIGHTS', '東京サウンド · TOKYO SOUND'],
    themeTags: ['Rooftop', 'Shibuya Neon Skyline', 'Sakura & Lanterns']
  },
  {
    id: 'miami-wynwood',
    name: 'Miami Beach Art Deco Club',
    city: 'Miami Beach, USA',
    country: 'USA',
    tagline: 'Pastel Art Deco neon Miami Beach club on warm sand by the ocean surf, with a stepped pastel stage canopy, pink-striped umbrellas, beach cabanas, palms & a lifeguard tower.',
    vibe: 'beach',
    accentColor: '#ec4899',
    secondaryColor: '#06b6d4',
    skyTop: '#161b40',
    skyBottom: '#0e7490',
    floorPrimary: '#d8cfc4',
    floorSecondary: '#cabfb2',
    stageAccent: '#f472b6',
    baseCrowd: 67,
    signage: ['WYNWOOD OPEN-AIR · SOUTH BEACH', 'LATIN RHYTHMS & POOL CLUB'],
    themeTags: ['Beach', 'Miami Beach', 'Pastel Art Deco Neon']
  },
  {
    id: 'mexico-city-roma-plaza',
    name: 'CDMX Roma Rooftop',
    city: 'Mexico City, Mexico',
    country: 'Mexico',
    tagline: 'Elevated Roma rooftop terrace under a starry night sky with papel picado banners, talavera ceramic accents, terracotta colonnade arches & a distant CDMX skyline.',
    vibe: 'rooftop',
    accentColor: '#f59e0b',
    secondaryColor: '#14b8a6',
    skyTop: '#070a1f',
    skyBottom: '#1e1b4b',
    floorPrimary: '#c2703f',
    floorSecondary: '#b5653a',
    stageAccent: '#f59e0b',
    baseCrowd: 63,
    signage: ['CDMX · NOCHES DE ROMA', 'MÉXICO SONIDO · EN VIVO'],
    themeTags: ['Rooftop', 'Papel Picado', 'Talavera & Terracotta']
  },
  {
    id: 'seoul-hongdae-night',
    name: 'Hongdae Aurora Club',
    city: 'Seoul, South Korea',
    country: 'South Korea',
    tagline: 'Hongdae K-club & modern hanok courtyard rooftop with electric-violet LED arches, hanji lanterns & curved center dancefloor.',
    vibe: 'rooftop',
    accentColor: '#d946ef',
    secondaryColor: '#38bdf8',
    skyTop: '#0b0718',
    skyBottom: '#2e1065',
    floorPrimary: '#302b3d',
    floorSecondary: '#252030',
    stageAccent: '#d946ef',
    baseCrowd: 75,
    signage: ['홍대 사운드 · HONGDAE SOUND', '서울 나이트 · SEOUL NIGHTS'],
    themeTags: ['Hongdae K-Club', 'Modern Hanok', 'Neon Courtyard']
  },
  {
    id: 'sydney-harbour-deck',
    name: 'Sydney Harbour & Bondi Deck',
    city: 'Sydney, Australia',
    country: 'Australia',
    tagline: 'Open-air Harbour Deck with coastal timber boardwalk, white shade sails, sandstone planters & balustrades overlooking the harbour water.',
    vibe: 'outdoor',
    accentColor: '#38bdf8',
    secondaryColor: '#fbbf24',
    skyTop: '#0b2239',
    skyBottom: '#1d5b79',
    floorPrimary: '#d7c3a1',
    floorSecondary: '#c7b08a',
    stageAccent: '#38bdf8',
    baseCrowd: 69,
    signage: ['HARBOUR BEATS · SYDNEY', 'BONDI SUNSET DECK'],
    themeTags: ['Outdoor', 'Harbour Deck', 'Shade Sails']
  },
  {
    id: 'london-soho-arches',
    name: 'London Underground Arches Club',
    city: 'London, England',
    country: 'United Kingdom',
    tagline: 'Underground London station platform & vaulted Victorian brick railway arches with checkered tiles, sunken tracks, transit signs, turnstiles & street-art murals.',
    vibe: 'underground',
    accentColor: '#ef4444',
    secondaryColor: '#f59e0b',
    skyTop: '#0a0b12',
    skyBottom: '#1e1b29',
    floorPrimary: '#2c2524',
    floorSecondary: '#241e1d',
    stageAccent: '#ef4444',
    baseCrowd: 72,
    signage: ['SOHO LATE NIGHT · LONDON', 'EAST END ARCHES'],
    themeTags: ['Underground', 'Station Platform', 'Victorian Brick Arches']
  },
  {
    id: 'iceland-aurora-lagoon',
    name: 'Reykjavík Aurora Lagoon',
    city: 'Reykjavík, Iceland',
    country: 'Iceland',
    tagline: 'Geothermal basalt-rock Northern Lights lagoon club with steaming milky-blue hot springs, aurora ribbons & heated Nordic decks.',
    vibe: 'rooftop',
    accentColor: '#34d399',
    secondaryColor: '#a855f7',
    skyTop: '#050b18',
    skyBottom: '#0f293d',
    floorPrimary: '#262b33',
    floorSecondary: '#1f242c',
    stageAccent: '#34d399',
    baseCrowd: 66,
    signage: ['NORÐURLJÓS · REYKJAVÍK', 'LÓN & TÓNLIST'],
    themeTags: ['Aurora Borealis', 'Geothermal Lagoon', 'Nordic Deck']
  }
];

export const VENUE_IDS = new Set<string>(VENUES.map((v) => v.id));

export function resolveVenueId(id: string | null | undefined): VenueId {
  if (id === 'amsterdam-canals') return 'tokyo-shibuya-sky';
  if (id === 'budapest-ruin-sparty') return 'seoul-hongdae-night';
  if (id === 'barcelona-mediterranean') return 'mexico-city-roma-plaza';
  if (id && VENUE_IDS.has(id)) return id as VenueId;
  return DEFAULT_VENUE_ID;
}

export type RoomShapeId = 'square' | 'medium-rect' | 'large-v' | 'penthouse';

export interface RoomShapeInfo {
  id: RoomShapeId;
  name: string;
  dimensionsLabel: string;
  description: string;
  tileCount: number;
}

export const ROOM_SHAPES: RoomShapeInfo[] = [
  {
    id: 'square',
    name: 'Square Studio',
    dimensionsLabel: '10 × 10',
    description: 'Compact square studio loft with clean sightlines and cozy acoustics.',
    tileCount: 100
  },
  {
    id: 'medium-rect',
    name: 'Medium Rectangle',
    dimensionsLabel: '10 × 15',
    description: 'Spacious rectangular suite ideal for a separate lounge and DJ corner.',
    tileCount: 150
  },
  {
    id: 'large-v',
    name: 'Large V-Shape',
    dimensionsLabel: 'Two Connected Wings (V-Shape)',
    description: 'Architectural dual-wing V-shaped studio with two connected halls.',
    tileCount: 175
  },
  {
    id: 'penthouse',
    name: 'Penthouse Suite',
    dimensionsLabel: '12 × 12 Panoramic',
    description: 'Luxury 12 × 12 skyline loft with panoramic floor-to-ceiling windows and extra floor space (500 Likes unlock).',
    tileCount: 144
  }
];

export type RoomAccessMode = 'open' | 'friends' | 'passcode' | 'doorbell' | 'vip';

export interface RoomAccessSettings {
  mode: RoomAccessMode;
  passcode: string;
  vipGuestList: string[];
  capacityLimit: number;
}

export const ROOM_ACCESS_LABELS: Record<RoomAccessMode, { label: string; description: string }> = {
  open: { label: 'Open', description: 'Anyone in StudioFeed can walk right in.' },
  friends: { label: 'Friends Only', description: 'Only people on your Friends list can enter.' },
  passcode: { label: 'Passcode', description: 'Visitors must enter your room passcode.' },
  doorbell: { label: 'Doorbell / Approval', description: 'Guests ring the doorbell; you approve entry.' },
  vip: { label: 'VIP Guest List', description: 'Only named VIPs on your guest list can enter.' }
};


export type WallPatternId = 'matte' | 'wood-slats' | 'stripes' | 'brick' | 'wainscot' | 'geometric';
export type FloorPatternId = 'hardwood' | 'herringbone' | 'concrete' | 'checkerboard' | 'terrazzo' | 'marble';

export interface RoomStyle {
  wallColor: string;
  wallPattern: WallPatternId;
  floorColor: string;
  floorPattern: FloorPatternId;
}

export const DEFAULT_ROOM_STYLE: RoomStyle = {
  wallColor: '#3b4256',
  wallPattern: 'matte',
  floorColor: '#5c4636',
  floorPattern: 'hardwood'
};

export const WALL_PATTERNS: { id: WallPatternId; label: string }[] = [
  { id: 'matte', label: 'Matte Plaster' },
  { id: 'wood-slats', label: 'Acoustic Slats' },
  { id: 'stripes', label: 'Vertical Stripes' },
  { id: 'brick', label: 'Exposed Brick' },
  { id: 'wainscot', label: 'Wainscot Panels' },
  { id: 'geometric', label: 'Art-Deco Geo' }
];

export const FLOOR_PATTERNS: { id: FloorPatternId; label: string }[] = [
  { id: 'hardwood', label: 'Hardwood' },
  { id: 'herringbone', label: 'Herringbone' },
  { id: 'concrete', label: 'Polished Concrete' },
  { id: 'checkerboard', label: 'Checkerboard' },
  { id: 'terrazzo', label: 'Terrazzo' },
  { id: 'marble', label: 'Veined Marble' }
];

export const ROOM_WALL_SWATCHES = [
  { id: 'studio-slate', label: 'Studio Slate', hex: '#3b4256' },
  { id: 'warm-plaster', label: 'Warm Plaster', hex: '#c8bfb0' },
  { id: 'sage-mist', label: 'Sage Mist', hex: '#4f6659' },
  { id: 'terracotta', label: 'Terracotta', hex: '#94513d' },
  { id: 'midnight-navy', label: 'Midnight Navy', hex: '#243452' },
  { id: 'velvet-plum', label: 'Velvet Plum', hex: '#4e395e' },
  { id: 'charcoal', label: 'Charcoal', hex: '#272b35' },
  { id: 'cream-linen', label: 'Cream Linen', hex: '#dfd7c8' }
];

export const ROOM_FLOOR_SWATCHES = [
  { id: 'walnut', label: 'Warm Walnut', hex: '#5c4636' },
  { id: 'honey-oak', label: 'Honey Oak', hex: '#8b6844' },
  { id: 'ash-grey', label: 'Ash Wood', hex: '#736c63' },
  { id: 'polished-slate', label: 'Polished Slate', hex: '#353c4a' },
  { id: 'travertine', label: 'Travertine', hex: '#bfb4a2' },
  { id: 'espresso', label: 'Dark Espresso', hex: '#3a2b22' },
  { id: 'terracotta-tile', label: 'Clay Tile', hex: '#8c4c3a' },
  { id: 'ivory-marble', label: 'Ivory Marble', hex: '#d7d3cb' }
];

export type PlaqueCategory = 'likes' | 'friends';
export type PlaqueId =
  | 'plaque-gold'
  | 'plaque-platinum'
  | 'plaque-multi-platinum'
  | 'plaque-diamond'
  | 'add-plaque-silver'
  | 'add-plaque-gold'
  | 'add-plaque-diamond'
  | 'add-plaque-ruby'
  | 'add-plaque-red-diamond'
  | 'add-plaque-amber'
  | 'add-plaque-emerald'
  | 'add-plaque-sapphire';

export interface PlaqueMilestone {
  id: PlaqueId;
  name: string;
  shortName: string;
  category: PlaqueCategory;
  threshold: number;
  primaryColor: string;
  secondaryColor: string;
  frameColor: string;
  description: string;
}

export const PLAQUE_MILESTONES: PlaqueMilestone[] = [
  // Earned Track Likes Plaques
  { id: 'plaque-gold', name: 'Gold Plaque', shortName: 'Gold', category: 'likes', threshold: 500_000, primaryColor: '#f59e0b', secondaryColor: '#fef08a', frameColor: '#b45309', description: '500,000 earned track Likes' },
  { id: 'plaque-platinum', name: 'Platinum Plaque', shortName: 'Platinum', category: 'likes', threshold: 1_000_000, primaryColor: '#cbd5e1', secondaryColor: '#f8fafc', frameColor: '#64748b', description: '1,000,000 earned track Likes' },
  { id: 'plaque-multi-platinum', name: 'Multi-Platinum Plaque', shortName: 'Multi-Plat', category: 'likes', threshold: 2_000_000, primaryColor: '#e2e8f0', secondaryColor: '#38bdf8', frameColor: '#94a3b8', description: '2,000,000 earned track Likes' },
  { id: 'plaque-diamond', name: 'Diamond Plaque', shortName: 'Diamond', category: 'likes', threshold: 10_000_000, primaryColor: '#67e8f9', secondaryColor: '#ffffff', frameColor: '#0ea5e9', description: '10,000,000 earned track Likes' },

  // Friends Count Add Plaques
  { id: 'add-plaque-silver', name: 'Silver Add Plaque', shortName: 'Silver Add', category: 'friends', threshold: 100, primaryColor: '#94a3b8', secondaryColor: '#e2e8f0', frameColor: '#475569', description: '100 non-blocked friends' },
  { id: 'add-plaque-gold', name: 'Gold Add Plaque', shortName: 'Gold Add', category: 'friends', threshold: 250, primaryColor: '#eab308', secondaryColor: '#fef08a', frameColor: '#a16207', description: '250 non-blocked friends' },
  { id: 'add-plaque-diamond', name: 'Diamond Add Plaque', shortName: 'Diamond Add', category: 'friends', threshold: 500, primaryColor: '#7dd3fc', secondaryColor: '#f0f9ff', frameColor: '#0284c7', description: '500 non-blocked friends' },
  { id: 'add-plaque-ruby', name: 'Ruby Add Plaque', shortName: 'Ruby Add', category: 'friends', threshold: 1_000, primaryColor: '#e11d48', secondaryColor: '#fda4af', frameColor: '#881337', description: '1,000 non-blocked friends' },
  { id: 'add-plaque-red-diamond', name: 'Red Diamond Add Plaque', shortName: 'Red Diamond', category: 'friends', threshold: 2_500, primaryColor: '#ef4444', secondaryColor: '#fecaca', frameColor: '#991b1b', description: '2,500 non-blocked friends' },
  { id: 'add-plaque-amber', name: 'Amber Add Plaque', shortName: 'Amber Add', category: 'friends', threshold: 3_000, primaryColor: '#d97706', secondaryColor: '#fde68a', frameColor: '#78350f', description: '3,000+ non-blocked friends' },
  { id: 'add-plaque-emerald', name: 'Emerald Add Plaque', shortName: 'Emerald Add', category: 'friends', threshold: 3_000, primaryColor: '#10b981', secondaryColor: '#a7f3d0', frameColor: '#065f46', description: '3,000+ non-blocked friends' },
  { id: 'add-plaque-sapphire', name: 'Sapphire Add Plaque', shortName: 'Sapphire Add', category: 'friends', threshold: 3_000, primaryColor: '#2563eb', secondaryColor: '#bfdbfe', frameColor: '#1e3a8a', description: '3,000+ non-blocked friends' }
];

export function getUnlockedPlaques(
  earnedLikes: number,
  activeFriendCount: number,
  founderAllPlaques?: boolean
): PlaqueMilestone[] {
  if (founderAllPlaques) return [...PLAQUE_MILESTONES];
  return PLAQUE_MILESTONES.filter((p) =>
    p.category === 'likes' ? earnedLikes >= p.threshold : activeFriendCount >= p.threshold
  );
}

export type FurnitureStyle = 'retro' | 'mid-century' | 'modern';
export type FurnitureCategory =
  | 'desk-pc'
  | 'chair'
  | 'couch'
  | 'speaker'
  | 'divider'
  | 'full-fridge'
  | 'mini-fridge'
  | 'rug'
  | 'poster'
  | 'lamp'
  | 'plant'
  | 'stool'
  | 'side-table'
  | 'coffee-table'
  | 'arcade'
  | 'cooler'
  | 'vinyl-shelf'
  | 'neon-art'
  | 'dance-tile';

export interface FurnitureItem {
  id: string;
  name: string;
  style: FurnitureStyle;
  category: FurnitureCategory;
  priceLikes: number;
  primaryColor: string;
  accentColor: string;
  isFloorDecal?: boolean; // rugs can be walked on
  isWallMount?: boolean;  // posters sit cleanly along walls or edges
  isSittable?: boolean;   // chairs & couches can be sat on
  seatCapacity?: number;  // 1 for chairs/stools, 2-3 for sofas/booths
  isTabletopProp?: boolean; // small props that can stack on top of coffee & side tables
  description: string;
}

export const FURNITURE_CATALOG: FurnitureItem[] = [
  // Studio Workstation (Moveable & Rotatable)
  { id: 'studio-desk-pc', name: 'Studio PC Desk', style: 'modern', category: 'desk-pc', priceLikes: 35, primaryColor: '#9c6334', accentColor: '#38bdf8', description: 'Personal music production desk with DAW monitor & MIDI controller. Moveable & rotatable.' },

  // Chairs (strictly 1 seat)
  { id: 'chair-retro', name: '70s Velvet Lounge Chair', style: 'retro', category: 'chair', priceLikes: 8, primaryColor: '#d97706', accentColor: '#fef3c7', isSittable: true, seatCapacity: 1, description: 'Warm amber ribbed velvet swivel chair (1 seat).' },
  { id: 'chair-mid', name: 'Walnut Shell Armchair', style: 'mid-century', category: 'chair', priceLikes: 12, primaryColor: '#78350f', accentColor: '#334155', isSittable: true, seatCapacity: 1, description: 'Molded walnut shell with supple slate leather (1 seat).' },
  { id: 'chair-modern', name: 'Aero Chrome Accent Chair', style: 'modern', category: 'chair', priceLikes: 15, primaryColor: '#e2e8f0', accentColor: '#38bdf8', isSittable: true, seatCapacity: 1, description: 'Sculpted matte-white shell with cyan LED rim (1 seat).' },

  // Couches & Lounge Booths (multi-seat: 2-3 people)
  { id: 'couch-retro', name: 'Groove Corduroy Sofa', style: 'retro', category: 'couch', priceLikes: 18, primaryColor: '#b45309', accentColor: '#fde68a', isSittable: true, seatCapacity: 3, description: 'Plush mustard-ochre corduroy 3-seater.' },
  { id: 'couch-mid', name: 'Mid-Century Tufted Couch', style: 'mid-century', category: 'couch', priceLikes: 22, primaryColor: '#0f766e', accentColor: '#92400e', isSittable: true, seatCapacity: 2, description: 'Teal button-tufted 2-seat loveseat on tapered teak legs.' },
  { id: 'couch-booth', name: 'Mid-Century Walnut Frame Sofa', style: 'mid-century', category: 'couch', priceLikes: 26, primaryColor: '#1e3a5f', accentColor: '#fbbf24', isSittable: true, seatCapacity: 3, description: 'Curved studio lounge booth with brass trim (3 seats).' },
  { id: 'couch-modern', name: 'Modern Modular Couch', style: 'modern', category: 'couch', priceLikes: 28, primaryColor: '#334155', accentColor: '#a855f7', isSittable: true, seatCapacity: 3, description: 'Low-profile slate sectional with violet underglow (3 seats).' },

  // ---- Complete themed matching sets: Couch / Sofa / Stool / Side Table / Coffee Table (LUM-18) ----
  // Retro
  { id: 'couch-retro-velvet', name: 'Retro Velvet Shag Couch', style: 'retro', category: 'couch', priceLikes: 21, primaryColor: '#c2410c', accentColor: '#fbbf24', isSittable: true, seatCapacity: 3, description: 'Deep burnt-orange shag velvet 3-seater with rolled arms & walnut plinth.' },
  { id: 'stool-retro', name: 'Retro Chrome Diner Stool', style: 'retro', category: 'stool', priceLikes: 7, primaryColor: '#dc2626', accentColor: '#e2e8f0', isSittable: true, seatCapacity: 1, description: 'Cherry-red vinyl swivel seat on a polished chrome pedestal with footring (1 seat).' },
  { id: 'sidetable-retro', name: 'Retro Record Side Table', style: 'retro', category: 'side-table', priceLikes: 9, primaryColor: '#92400e', accentColor: '#f59e0b', description: 'Walnut record-cabinet side table with stacked vinyl and a tiny globe lamp.' },
  { id: 'coffeetable-retro', name: 'Retro Kidney Coffee Table', style: 'retro', category: 'coffee-table', priceLikes: 12, primaryColor: '#b45309', accentColor: '#fde68a', description: 'Boomerang kidney-shaped teak coffee table on splayed peg legs.' },
  // Mid-Century
  { id: 'stool-mid', name: 'Mid-Century Walnut Counter Stool', style: 'mid-century', category: 'stool', priceLikes: 9, primaryColor: '#78350f', accentColor: '#d4a359', isSittable: true, seatCapacity: 1, description: 'Round walnut seat on splayed tapered legs with a brass footrest (1 seat).' },
  { id: 'sidetable-mid', name: 'Mid-Century Tapered Side Table', style: 'mid-century', category: 'side-table', priceLikes: 10, primaryColor: '#92400e', accentColor: '#0f766e', description: 'Round teak side table on three splayed tapered legs.' },
  { id: 'coffeetable-mid', name: 'Mid-Century Walnut Slab Coffee Table', style: 'mid-century', category: 'coffee-table', priceLikes: 14, primaryColor: '#6b3e1e', accentColor: '#d4a359', description: 'Low solid walnut slab coffee table with angled tapered legs.' },
  // Modern
  { id: 'sofa-modern', name: 'Modern Low-Profile Sectional Sofa', style: 'modern', category: 'couch', priceLikes: 26, primaryColor: '#64748b', accentColor: '#22d3ee', isSittable: true, seatCapacity: 3, description: 'Low-slung slate-grey sectional sofa with slim chrome sled base (3 seats).' },
  { id: 'stool-modern', name: 'Modern Minimalist Studio Stool', style: 'modern', category: 'stool', priceLikes: 10, primaryColor: '#1e293b', accentColor: '#38bdf8', isSittable: true, seatCapacity: 1, description: 'Matte-black round studio stool on a slim steel column with cyan LED base ring (1 seat).' },
  { id: 'sidetable-modern', name: 'Modern Glass & Chrome Side Table', style: 'modern', category: 'side-table', priceLikes: 12, primaryColor: '#334155', accentColor: '#cbd5e1', description: 'Smoked-glass round top on a polished chrome pedestal.' },
  { id: 'coffeetable-modern', name: 'Modern Matte-Slate Coffee Table', style: 'modern', category: 'coffee-table', priceLikes: 16, primaryColor: '#1f2937', accentColor: '#38bdf8', description: 'Low matte-slate rectangular coffee table with a cyan edge light.' },

  // Architectural Room Dividers (Moveable & Rotatable)
  { id: 'divider-half', name: 'Half-Height Room Divider', style: 'modern', category: 'divider', priceLikes: 14, primaryColor: '#7a563b', accentColor: '#94a3b8', description: 'Waist-high architectural wood-slat & frosted glass partition. Rotatable.' },
  { id: 'divider-full', name: 'Full-Height Room Divider', style: 'modern', category: 'divider', priceLikes: 22, primaryColor: '#2d3748', accentColor: '#cbd5e1', description: 'Full-height architectural studio partition with acoustic slats & steel frame.' },

  // Speakers & Studio Gear
  { id: 'speaker-retro', name: 'Retro Wood-Grain Hi-Fi Speaker', style: 'retro', category: 'speaker', priceLikes: 16, primaryColor: '#92400e', accentColor: '#fbbf24', description: 'Warm oak studio monitor mounted on an acoustic pedestal.' },
  { id: 'speaker-mid', name: 'Mid-Century Woven-Grille Floor Speaker', style: 'mid-century', category: 'speaker', priceLikes: 20, primaryColor: '#d4a359', accentColor: '#1e293b', description: 'Sculptural spherical pod speaker on tapered stand.' },
  { id: 'speaker-rack', name: 'Turntable & Amp Rack', style: 'modern', category: 'speaker', priceLikes: 26, primaryColor: '#1e293b', accentColor: '#22d3ee', description: 'Stacked studio amp & vinyl turntable tower with live EQ.' },
  { id: 'speaker-modern', name: 'Modern Monolith Studio Monitor', style: 'modern', category: 'speaker', priceLikes: 25, primaryColor: '#0f172a', accentColor: '#06b6d4', description: 'Dual-driver active tower with beat-synced cyan ring.' },

  // Full Fridges
  { id: 'fridge-retro', name: 'Mint Chrome Full Fridge', style: 'retro', category: 'full-fridge', priceLikes: 20, primaryColor: '#34d399', accentColor: '#f8fafc', description: 'Rounded pastel mint refrigerator with brushed chrome handle.' },
  { id: 'fridge-mid', name: 'Walnut & Brass Full Fridge', style: 'mid-century', category: 'full-fridge', priceLikes: 24, primaryColor: '#d6d3d1', accentColor: '#b45309', description: 'Warm cream enamel with walnut-and-brass trim.' },
  { id: 'fridge-modern', name: 'Obsidian Smart Fridge', style: 'modern', category: 'full-fridge', priceLikes: 30, primaryColor: '#1e293b', accentColor: '#38bdf8', description: 'Obsidian French-door fridge with glowing cyan display.' },

  // Mini Fridges
  { id: 'minifridge-retro', name: 'Turquoise Studio Mini Fridge', style: 'retro', category: 'mini-fridge', priceLikes: 10, primaryColor: '#0d9488', accentColor: '#f0fdfa', description: 'Compact glossy turquoise studio drink chiller.' },
  { id: 'minifridge-mid', name: 'Olive Studio Mini Fridge', style: 'mid-century', category: 'mini-fridge', priceLikes: 12, primaryColor: '#4d7c0f', accentColor: '#fef08a', description: 'Avocado-green compact chiller on wooden legs.' },
  { id: 'minifridge-modern', name: 'LED Glass Mini Fridge', style: 'modern', category: 'mini-fridge', priceLikes: 14, primaryColor: '#0f172a', accentColor: '#22d3ee', description: 'Clear-front beverage cooler with cool cyan glow.' },

  // Rugs
  { id: 'rug-retro', name: 'Woven Sunburst Rug', style: 'retro', category: 'rug', priceLikes: 8, primaryColor: '#d97706', accentColor: '#fde047', isFloorDecal: true, description: 'Cozy geometric sunset weave.' },
  { id: 'rug-mid', name: 'Bauhaus Geo Rug', style: 'mid-century', category: 'rug', priceLikes: 11, primaryColor: '#0d9488', accentColor: '#f59e0b', isFloorDecal: true, description: 'Clean mid-century blocks in teal, cream & ochre.' },
  { id: 'rug-modern', name: 'Plush Velvet Grid Rug', style: 'modern', category: 'rug', priceLikes: 14, primaryColor: '#312e81', accentColor: '#38bdf8', isFloorDecal: true, description: 'Deep indigo studio rug with cyan-violet border.' },

  // Posters & Record Plaques
  { id: 'poster-retro', name: 'Retro Vinyl Wave Print', style: 'retro', category: 'poster', priceLikes: 9, primaryColor: '#1e293b', accentColor: '#fbbf24', isWallMount: true, description: 'Framed vintage soundwave studio art print.' },
  { id: 'poster-mid', name: 'Jazz Quartet Print', style: 'mid-century', category: 'poster', priceLikes: 9, primaryColor: '#0284c7', accentColor: '#f8fafc', isWallMount: true, description: 'Minimalist Swiss-grid jazz poster in walnut frame.' },
  { id: 'poster-modern', name: 'Holo Synth Tour Poster', style: 'modern', category: 'poster', priceLikes: 12, primaryColor: '#7c3aed', accentColor: '#22d3ee', isWallMount: true, description: 'Backlit holographic concert art display.' },

  // Studio Lamps
  { id: 'lamp-cube', name: 'Glowing Cube Lamp', style: 'retro', category: 'lamp', priceLikes: 10, primaryColor: '#fef08a', accentColor: '#64748b', description: 'Warm frosted cube table & floor lamp with soft golden aura.' },
  { id: 'lamp-mid', name: 'Warm Brass Arch Lamp', style: 'mid-century', category: 'lamp', priceLikes: 13, primaryColor: '#b45309', accentColor: '#fde68a', description: 'Curved brass mid-century studio spotlight lamp.' },
  { id: 'lamp-uplight', name: 'Tall Studio Uplight', style: 'modern', category: 'lamp', priceLikes: 15, primaryColor: '#cbd5e1', accentColor: '#38bdf8', description: 'Chrome architectural torchère casting warm ambient glow.' },

  // Studio Essentials (original StudioFeed gear for the Online Catalogue)
  { id: 'gear-rack-tech', name: 'Tech Gear Rack', style: 'modern', category: 'speaker', priceLikes: 28, primaryColor: '#1f2937', accentColor: '#38bdf8', description: 'A rack full of the latest studio tech gear with glowing meters.' },
  { id: 'sampler-vinyl-rack', name: 'Vintage Vinyl Sampler Rack', style: 'retro', category: 'speaker', priceLikes: 24, primaryColor: '#7c4a26', accentColor: '#f59e0b', description: 'A vintage vinyl sampler rack stacked with classic records.' },
  { id: 'monitor-speakers', name: 'Studio Monitor Speakers', style: 'modern', category: 'speaker', priceLikes: 18, primaryColor: '#334155', accentColor: '#facc15', description: 'A pair of near-field studio monitor speakers on stands.' },
  { id: 'mic-stand-studio', name: 'Studio Mic Stand', style: 'modern', category: 'lamp', priceLikes: 9, primaryColor: '#475569', accentColor: '#e2e8f0', description: 'Everybody needs a mic to hold - boom stand with studio microphone.' },
  { id: 'cables-wires', name: 'Studio Cables & Wires', style: 'retro', category: 'plant', priceLikes: 5, primaryColor: '#16a34a', accentColor: '#f97316', isFloorDecal: true, description: 'Coiled cables and wires for your messy studio floor.' },
  { id: 'oscilloscope-monitor', name: 'Oscilloscope Monitor', style: 'retro', category: 'speaker', priceLikes: 22, primaryColor: '#0f766e', accentColor: '#4ade80', description: 'A TV-style monitor with a glowing oscilloscope waveform.' },
  { id: 'lamp-studio-desk', name: 'Studio Lamp', style: 'mid-century', category: 'lamp', priceLikes: 12, primaryColor: '#b45309', accentColor: '#fde68a', description: 'A premium adjustable studio lamp with a warm glow.' },
  { id: 'cd-stack-blank', name: 'Blank CD Stack', style: 'modern', category: 'side-table', priceLikes: 6, primaryColor: '#cbd5e1', accentColor: '#a78bfa', description: 'A stack of blank CDs for your masterpieces.' },

  // Potted Studio Plants
  { id: 'plant-retro', name: 'Terracotta Studio Palm', style: 'retro', category: 'plant', priceLikes: 7, primaryColor: '#16a34a', accentColor: '#c2410c', description: 'Lush indoor palm in a warm hand-thrown terracotta pot.' },
  { id: 'plant-mid', name: 'Potted Monstera Plant', style: 'mid-century', category: 'plant', priceLikes: 10, primaryColor: '#15803d', accentColor: '#92400e', description: 'Broad-leaf monstera on a walnut mid-century planter stand.' },
  { id: 'plant-modern', name: 'Sculpted Ficus Planter', style: 'modern', category: 'plant', priceLikes: 12, primaryColor: '#10b981', accentColor: '#334155', description: 'Tall studio ficus in a matte slate ceramic vessel.' },

  // Chibi Illustrated Potted Plants & Blooming Flowers
  { id: 'plant-monstera-pot', name: 'Monstera Pot', style: 'mid-century', category: 'plant', priceLikes: 9, primaryColor: '#f5e6d3', accentColor: '#4c9450', description: 'Chibi split-leaf monstera in a cozy rounded ceramic pot.' },
  { id: 'plant-fiddle-fig', name: 'Fiddle-Leaf Fig', style: 'modern', category: 'plant', priceLikes: 11, primaryColor: '#d9b99b', accentColor: '#377341', description: 'Broad-leaved fiddle-leaf fig in a warm tapered terracotta planter.' },
  { id: 'plant-trailing-ivy', name: 'Trailing Ivy Pot', style: 'retro', category: 'plant', priceLikes: 9, primaryColor: '#d5e0be', accentColor: '#5c9c4a', description: 'Cascading heart-leaf ivy spilling over a footed sage ceramic pot.' },
  { id: 'plant-aloe-succulent', name: 'Aloe & Succulent Duo', style: 'mid-century', category: 'plant', priceLikes: 8, primaryColor: '#d69f7e', accentColor: '#6cb36f', description: 'Spiky aloe vera paired with a rosy echeveria succulent in terracotta.' },
  { id: 'plant-string-pearls', name: 'String of Pearls', style: 'retro', category: 'plant', priceLikes: 10, primaryColor: '#f6e4d0', accentColor: '#72b858', description: 'Trailing beaded string-of-pearls draping over a cream bulb pot.' },
  { id: 'plant-tulips-pot', name: 'Blooming Tulips Pot', style: 'retro', category: 'plant', priceLikes: 9, primaryColor: '#e8a87c', accentColor: '#fb7185', description: 'Cheerful coral and blush tulips blooming in a glazed peach pot.' },
  { id: 'plant-daisy-planter', name: 'Sunny Daisy Planter', style: 'mid-century', category: 'plant', priceLikes: 8, primaryColor: '#b7dfd1', accentColor: '#fffbeb', description: 'Crisp white daisies with golden centers in a pastel sage ceramic pot.' },
  { id: 'plant-coral-blossom', name: 'Coral Blossom Pot', style: 'modern', category: 'plant', priceLikes: 10, primaryColor: '#f4d9c6', accentColor: '#fb923c', isTabletopProp: true, description: 'Clusters of five-petal coral blossoms in a blush terracotta pot. Stackable on tables.' },

  // Retro-Modern Chibi Diorama Lounge Props
  { id: 'couch-plush-modular', name: 'Plush Modular Lounge Sofa', style: 'modern', category: 'couch', priceLikes: 28, primaryColor: '#e05a6d', accentColor: '#fde68a', isSittable: true, seatCapacity: 3, description: 'Chunky oversized marshmallow modular lounge sofa with glossy piping (3 seats).' },
  { id: 'arcade-retro', name: 'Glowing Retro Arcade Cabinet', style: 'retro', category: 'arcade', priceLikes: 32, primaryColor: '#6366f1', accentColor: '#22d3ee', description: 'Chunky retro arcade machine with animated glowing screen, joystick & marquee.' },
  { id: 'cooler-custom', name: 'Customizable Drink Cooler', style: 'retro', category: 'cooler', priceLikes: 18, primaryColor: '#14b8a6', accentColor: '#fef08a', description: 'Chibi lounge drink cooler stocked with chilled cans & customizable color shell.' },
  { id: 'lamp-lava', name: 'Glowing Lava Lamp', style: 'retro', category: 'lamp', priceLikes: 14, primaryColor: '#f43f5e', accentColor: '#fbbf24', isTabletopProp: true, description: 'Animated glowing lava lamp with floating wax blobs. Stackable on tables!' },
  { id: 'vinyl-shelf', name: 'Vinyl Record Shelf', style: 'mid-century', category: 'vinyl-shelf', priceLikes: 22, primaryColor: '#92400e', accentColor: '#f59e0b', description: 'Chunky walnut record shelf packed with colorful vinyl sleeves and a top deck.' },
  { id: 'neon-music-art', name: 'Neon Music-Note & EQ Wall Art', style: 'modern', category: 'neon-art', priceLikes: 20, primaryColor: '#ec4899', accentColor: '#22d3ee', isWallMount: true, description: 'Chunky dark-outlined wall plaque with glowing neon music note & pulsing equalizer bars.' },
  { id: 'dance-tile-led', name: 'Light-Up Pulsing Dance Tile', style: 'modern', category: 'dance-tile', priceLikes: 12, primaryColor: '#a855f7', accentColor: '#38bdf8', isFloorDecal: true, description: 'Walkable isometric LED dance floor tile that pulses in sync with the music beat.' }
];

export type BodySize = 'slim' | 'athletic' | 'curvy' | 'broad';
export type ClothingGender = 'male' | 'female';
export type HeadShape = 'oval' | 'round' | 'square' | 'heart' | 'diamond' | 'long' | 'broad';
export type FaceStyle =
  | 'friendly'
  | 'wink'
  | 'cat-smile'
  | 'tongue-out'
  | 'happy'
  | 'cheerful'
  | 'surprised'
  | 'sleepy'
  | 'smirk'
  | 'pout'
  | 'starry'
  | 'heart-eyes'
  | 'crying'
  | 'angry'
  | 'shocked'
  | 'confused'
  | 'dizzy'
  | 'fierce'
  // Legacy saved face IDs (kept for backward compatibility)
  | 'cool'
  | 'expressive'
  | 'classic'
  | 'dreamy';
export type HairStyle =
  | 'fade' | 'wavy' | 'long' | 'afro' | 'buns' | 'bob' | 'ponytail' | 'slick'
  // Sculpted men's styles (reference cuts Hair01-Hair08 + braids & dreads)
  | 'side-swept' | 'wavy-curtains' | 'messy-fringe' | 'textured-crop' | 'layered-mop' | 'medium-flow'
  | 'slick-undercut' | 'french-crop' | 'slicked-wave' | 'braids' | 'dreads'
  // Sculpted women's styles
  | 'space-buns' | 'twin-pigtails' | 'top-bun' | 'twin-braids' | 'big-curls' | 'blunt-bob' | 'high-ponytail'
  | 'wavy-layers' | 'shoulder-waves' | 'flipped-lob' | 'rounded-bob' | 'choppy-pixie'
  // Shared styles
  | 'half-shaven' | 'mohawk' | 'buzz' | 'bald';

export type TopStyle =
  | 'tee'
  | 'hoodie'
  | 'bomber'
  | 'linen'
  | 'sweater'
  | 'moto'
  | 'cropped'
  | 'blazer'
  | 'tech'
  | 'tank'
  | 'buttondown'
  | 'overshirt'
  // Cozy chibi streetwear additions
  | 'zip-hoodie'
  | 'puffer'
  | 'turtleneck'
  | 'vest'
  | 'rugby'
  | 'windbreaker'
  | 'jersey'
  | 'graphic-tee';

export type BottomStyle =
  | 'jeans'
  | 'cargo'
  | 'joggers'
  | 'trousers'
  | 'skirt'
  | 'shorts'
  | 'wideleg'
  | 'baggy'
  | 'overall-skirt';

export type ShoeStyle =
  | 'sneakers'
  | 'hightops'
  | 'chelsea'
  | 'platform'
  | 'loafers'
  | 'runners'
  | 'slides'
  | 'skate';

export type FacialHairId =
  | 'none'
  | 'stubble'
  | 'goatee'
  | 'full-beard'
  | 'mustache'
  | 'van-dyke';

export type JewelryId =
  | 'none'
  | 'gold-chain'
  | 'silver-chain'
  | 'gold-bracelet'
  | 'silver-bracelet'
  | 'gold-watch'
  | 'silver-watch'
  | 'black-sports-watch'
  | 'white-sports-watch'
  | 'gold-earrings'
  | 'silver-earrings'
  | 'pearl-necklace'
  | 'hoop-earrings'
  | 'gold-studs'
  | 'chain-watch'
  | 'watch'
  | 'layered-chain'
  | 'crossbody-bag'
  | 'cozy-scarf';

export type GlassesId =
  | 'none'
  | 'wayfarer'
  | 'round'
  | 'aviator'
  | 'oversized'
  | 'slim-rect'
  | 'pantos'
  | 'cat-eye'
  | 'navigator'
  | 'sport-wrap'
  | 'flat-top'
  // Legacy aliases kept for saved accounts & NPC backward compatibility
  | 'aviators'
  | 'wayfarers'
  | 'round-wire'
  | 'rimless';

export type HatId =
  | 'none'
  | 'snapback'
  | 'beanie'
  | 'baseball-cap'
  | 'backwards-snapback'
  | 'bucket-hat'
  | 'cadet-cap'
  | 'ivy-cap'
  | 'fedora'
  // Legacy aliases kept for saved accounts & NPC backward compatibility
  | 'headphones'
  | 'cap'
  | 'beret'
  | 'cowboy'
  | 'cadet'
  | 'top-hat'
  | 'headband';

export interface ClothingPieceOption<T extends string = string> {
  id: T;
  name: string;
  gender: ClothingGender | 'unisex';
  defaultColor: string;
  priceLikes: number; // 0 = free starter
  styleTag?: string;
}

export interface AccessoryCatalogOption<T extends string = string> {
  id: T;
  label: string;
  priceLikes: number; // 0 = free starter
  styleTag: string;
  previewColor: string;
}

export interface ClothingOption {
  id: string;
  name: string;
  gender: ClothingGender;
  topColor: string;
  bottomColor: string;
  accentColor: string;
  shoeColor?: string;
  topStyle?: TopStyle;
  bottomStyle?: BottomStyle;
  shoeStyle?: ShoeStyle;
  priceLikes: number; // 0 = free starter
}

export interface AvatarConfig {
  displayName: string;
  gender: ClothingGender;
  clothingId: string;
  topStyle?: TopStyle;
  topColor?: string;
  bottomStyle?: BottomStyle;
  bottomColor?: string;
  shoeStyle?: ShoeStyle;
  shoeColor?: string;
  hairStyle: HairStyle;
  hairColor: string;
  bodySize: BodySize;
  faceStyle: FaceStyle;
  skinTone: string;
  facialHair?: FacialHairId;
  jewelry?: JewelryId;
  glasses?: GlassesId;
  hat?: HatId;
  hatColor?: string;
  /** Face / head shape. Optional: defaults to 'oval' for existing saved Auras. */
  headShape?: HeadShape;
  /** Iris color hex. Optional: defaults to warm dark brown '#4a2a18'. */
  eyeColor?: string;
}

export const SKIN_TONES = [
  { id: 'porcelain', label: 'Porcelain', hex: '#fde2cf' },
  { id: 'warm-ivory', label: 'Warm Ivory', hex: '#f3c6a5' },
  { id: 'golden-tan', label: 'Golden Tan', hex: '#d89b6a' },
  { id: 'caramel', label: 'Caramel', hex: '#b57445' },
  { id: 'chestnut', label: 'Chestnut', hex: '#864e2c' },
  { id: 'espresso', label: 'Espresso', hex: '#522e1a' }
];

export const HAIR_COLORS = [
  { id: 'jet', label: 'Jet Black', hex: '#18181b' },
  { id: 'espresso', label: 'Dark Brown', hex: '#452414' },
  { id: 'auburn', label: 'Auburn', hex: '#9a3412' },
  { id: 'honey', label: 'Honey Blonde', hex: '#eab308' },
  { id: 'platinum', label: 'Platinum', hex: '#e2e8f0' },
  { id: 'crimson', label: 'Neon Rose', hex: '#f43f5e' },
  { id: 'cyan', label: 'Electric Cyan', hex: '#06b6d4' },
  { id: 'violet', label: 'Ultraviolet', hex: '#8b5cf6' }
];

export const EYE_COLORS = [
  { id: 'dark-brown', label: 'Dark Brown', hex: '#4a2a18' },
  { id: 'charcoal', label: 'Charcoal', hex: '#27272a' },
  { id: 'amber-gold', label: 'Amber Gold', hex: '#e5a01d' },
  { id: 'sky-blue', label: 'Sky Blue', hex: '#2b95d6' },
  { id: 'ice-cyan', label: 'Ice Cyan', hex: '#22c7d6' },
  { id: 'emerald', label: 'Emerald Green', hex: '#1ea672' },
  { id: 'violet', label: 'Violet', hex: '#7c4dff' },
  { id: 'crimson', label: 'Crimson Red', hex: '#dc2626' }
];

export const CLOTHING_COLOR_SWATCHES = [
  { id: 'cream-ivory', label: 'Cream Ivory', hex: '#f4efe6' },
  { id: 'butter-yellow', label: 'Butter Yellow', hex: '#f6e58d' },
  { id: 'baby-sky', label: 'Baby Sky Blue', hex: '#8ecae6' },
  { id: 'mint-pastel', label: 'Mint Pastel', hex: '#a8e6cf' },
  { id: 'soft-lavender', label: 'Soft Lavender', hex: '#d4b8f0' },
  { id: 'blush-coral', label: 'Blush Coral', hex: '#f497a9' },
  { id: 'heather-grey', label: 'Heather Grey', hex: '#b8bec8' },
  { id: 'warm-camel', label: 'Warm Camel', hex: '#d2a679' },
  { id: 'denim-blue', label: 'Denim Blue', hex: '#5b84b1' },
  { id: 'burgundy', label: 'Burgundy', hex: '#7c2d3e' },
  { id: 'plum', label: 'Muted Plum', hex: '#5a4678' },
  { id: 'charcoal-black', label: 'Charcoal Black', hex: '#23262d' },
  { id: 'obsidian', label: 'Obsidian', hex: '#181a20' },
  { id: 'charcoal', label: 'Charcoal', hex: '#343a46' },
  { id: 'slate', label: 'Slate Blue', hex: '#334e68' },
  { id: 'navy', label: 'Midnight Navy', hex: '#1e3354' },
  { id: 'sky', label: 'Studio Sky', hex: '#3482b8' },
  { id: 'forest', label: 'Deep Forest', hex: '#264a3b' },
  { id: 'olive', label: 'Olive Drab', hex: '#525c3e' },
  { id: 'cream', label: 'Warm Cream', hex: '#ebe6dc' },
  { id: 'sand', label: 'Sandstone', hex: '#cbbba2' },
  { id: 'mustard', label: 'Ochre Gold', hex: '#c4923a' },
  { id: 'terracotta', label: 'Terracotta', hex: '#b5583a' },
  { id: 'rose', label: 'Dusty Rose', hex: '#a84a62' }
];

export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'fade', label: 'Crisp Fade' },
  { id: 'wavy', label: 'Wavy Crop' },
  { id: 'long', label: 'Long Sleek' },
  { id: 'afro', label: 'Curly Halo' },
  { id: 'buns', label: 'Twin Buns' },
  { id: 'bob', label: 'Studio Bob' },
  { id: 'ponytail', label: 'High Ponytail' },
  { id: 'slick', label: 'Slick Back' },
  // Sculpted men's styles
  { id: 'side-swept', label: 'Side-Swept Part' },
  { id: 'wavy-curtains', label: 'Wavy Curtains' },
  { id: 'messy-fringe', label: 'Messy Fringe' },
  { id: 'textured-crop', label: 'Textured Crop' },
  { id: 'layered-mop', label: 'Layered Mop' },
  { id: 'medium-flow', label: 'Medium Flow' },
  { id: 'slick-undercut', label: 'Slick Undercut' },
  { id: 'french-crop', label: 'French Crop' },
  { id: 'braids', label: 'Braids' },
  { id: 'dreads', label: 'Dreads' },
  // Sculpted women's styles
  { id: 'space-buns', label: 'Space Buns' },
  { id: 'twin-pigtails', label: 'Twin Pigtails' },
  { id: 'top-bun', label: 'Top Bun & Bangs' },
  { id: 'twin-braids', label: 'Twin Braids' },
  { id: 'big-curls', label: 'Big Curls' },
  { id: 'blunt-bob', label: 'Blunt Bob' },
  { id: 'high-ponytail', label: 'High Ponytail' },
  { id: 'slicked-wave', label: 'Slicked Wave' },
  { id: 'wavy-layers', label: 'Long Waves' },
  { id: 'shoulder-waves', label: 'Shoulder Waves' },
  { id: 'flipped-lob', label: 'Flipped Lob' },
  { id: 'rounded-bob', label: 'Rounded Bob' },
  { id: 'choppy-pixie', label: 'Choppy Pixie' },
  // Shared styles
  { id: 'half-shaven', label: 'Half Shaven' },
  { id: 'mohawk', label: 'Mohawk' },
  { id: 'buzz', label: 'Completely Shaven' },
  { id: 'bald', label: 'Clean Bald' }
];

const HAIR_LABELS = new Map<HairStyle, string>(HAIR_STYLES.map((h) => [h.id, h.label]));
const hairOpt = (id: HairStyle, label?: string) => ({ id, label: label ?? HAIR_LABELS.get(id) ?? id });

/** Men's hair roster: exact 9 compact chibi cuts from Chris's reference sheet. */
export const MENS_HAIR_STYLES: { id: HairStyle; label: string }[] = [
  hairOpt('french-crop', 'Cropped Fringe'),
  hairOpt('slick-undercut', 'Swept Quiff'),
  hairOpt('wavy-curtains', 'Center Comma'),
  hairOpt('medium-flow', 'Soft Parted'),
  hairOpt('textured-crop', 'Spiky Brush'),
  hairOpt('side-swept', 'Side Fringe'),
  hairOpt('slicked-wave', 'Slicked Wave'),
  hairOpt('messy-fringe', 'Messy Layered'),
  hairOpt('layered-mop', 'Bowl Cut')
];

/** Women's hair roster: exact 9 compact chibi cuts from Chris's reference sheet. */
export const WOMENS_HAIR_STYLES: { id: HairStyle; label: string }[] = [
  hairOpt('top-bun', 'Top Bun'),
  hairOpt('space-buns', 'Twin Buns'),
  hairOpt('twin-braids', 'Twin Braids'),
  hairOpt('high-ponytail', 'High Ponytail'),
  hairOpt('blunt-bob', 'Chin Bob'),
  hairOpt('shoulder-waves', 'Shoulder Waves'),
  hairOpt('flipped-lob', 'Flipped Lob'),
  hairOpt('wavy-layers', 'Long Waves'),
  hairOpt('rounded-bob', 'Rounded Bob')
];

/**
 * Hair options for an Aura's gender. Legacy saved styles (fade, wavy, long, buns, bob, ponytail, slick...)
 * stay valid and render unchanged; if the current style isn't in the gender roster it is shown first so
 * the stepper label stays accurate and the next step moves into the new roster.
 */
export function getHairStylesForGender(
  gender: ClothingGender | undefined,
  current?: HairStyle
): { id: HairStyle; label: string }[] {
  const roster = gender === 'female' ? WOMENS_HAIR_STYLES : MENS_HAIR_STYLES;
  if (current && !roster.some((h) => h.id === current)) {
    return [hairOpt(current), ...roster];
  }
  return roster;
}

export const HEAD_SHAPES: { id: HeadShape; label: string }[] = [
  { id: 'oval', label: 'Oval' },
  { id: 'round', label: 'Round' },
  { id: 'square', label: 'Square' },
  { id: 'heart', label: 'Heart' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'long', label: 'Long' },
  { id: 'broad', label: 'Broad' }
];

export const BODY_SIZES: { id: BodySize; label: string }[] = [
  { id: 'slim', label: 'Slim' },
  { id: 'athletic', label: 'Athletic' },
  { id: 'curvy', label: 'Curvy' },
  { id: 'broad', label: 'Broad' }
];

export const FACE_STYLES: { id: FaceStyle; label: string }[] = [
  { id: 'friendly', label: 'Bright' },
  { id: 'wink', label: 'Wink' },
  { id: 'cat-smile', label: 'Cat Smile' },
  { id: 'tongue-out', label: 'Excited ><' },
  { id: 'happy', label: 'Happy ^^' },
  { id: 'cheerful', label: 'Open Smile' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'smirk', label: 'Smug' },
  { id: 'pout', label: 'Pout' },
  { id: 'starry', label: 'Starry Wow' },
  { id: 'heart-eyes', label: 'Heart Eyes' },
  { id: 'crying', label: 'Teary' },
  { id: 'angry', label: 'Angry' },
  { id: 'shocked', label: 'Shocked' },
  { id: 'confused', label: 'Swirl' },
  { id: 'dizzy', label: 'Dizzy XX' },
  { id: 'fierce', label: 'Fierce' }
];

export const FACIAL_HAIR_STYLES: { id: FacialHairId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'mustache', label: 'Mustache' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'van-dyke', label: 'Van Dyke' },
  { id: 'full-beard', label: 'Full Beard' }
];

export const JEWELRY_CATALOG: AccessoryCatalogOption<JewelryId>[] = [
  { id: 'none', label: 'None', priceLikes: 0, styleTag: 'Minimal', previewColor: '#94a3b8' },
  { id: 'gold-chain', label: 'Gold Chain', priceLikes: 45, styleTag: 'Necklace', previewColor: '#e6b44a' },
  { id: 'silver-chain', label: 'Silver Chain', priceLikes: 35, styleTag: 'Necklace', previewColor: '#d8e0ea' },
  { id: 'gold-bracelet', label: 'Gold Bracelet', priceLikes: 30, styleTag: 'Bracelet', previewColor: '#e6b44a' },
  { id: 'silver-bracelet', label: 'Silver Bracelet', priceLikes: 25, styleTag: 'Bracelet', previewColor: '#d8e0ea' },
  { id: 'gold-watch', label: 'Gold Watch', priceLikes: 55, styleTag: 'Watch', previewColor: '#e6b44a' },
  { id: 'silver-watch', label: 'Silver Watch', priceLikes: 45, styleTag: 'Watch', previewColor: '#d8e0ea' },
  { id: 'black-sports-watch', label: 'Black Sports Watch', priceLikes: 30, styleTag: 'Sports Watch', previewColor: '#23262d' },
  { id: 'white-sports-watch', label: 'White Sports Watch', priceLikes: 30, styleTag: 'Sports Watch', previewColor: '#f4f2ec' },
  { id: 'gold-earrings', label: 'Gold Earrings', priceLikes: 35, styleTag: 'Earrings', previewColor: '#e6b44a' },
  { id: 'silver-earrings', label: 'Silver Earrings', priceLikes: 30, styleTag: 'Earrings', previewColor: '#d8e0ea' },
  { id: 'gold-studs', label: 'Gold Studs', priceLikes: 0, styleTag: 'Starter', previewColor: '#f59e0b' },
  { id: 'watch', label: 'Wrist Watch', priceLikes: 0, styleTag: 'Starter', previewColor: '#cbd5e1' },
  { id: 'hoop-earrings', label: 'Hoop Earrings', priceLikes: 35, styleTag: 'Classic', previewColor: '#fbbf24' },
  { id: 'crossbody-bag', label: 'Crossbody Sling Bag', priceLikes: 45, styleTag: 'Streetwear', previewColor: '#8a5a3b' },
  { id: 'cozy-scarf', label: 'Cozy Scarf', priceLikes: 40, styleTag: 'Cozy', previewColor: '#c9705a' },
  { id: 'pearl-necklace', label: 'Pearl Necklace', priceLikes: 70, styleTag: 'Runway', previewColor: '#fef3c7' },
  { id: 'chain-watch', label: 'Chain & Watch', priceLikes: 90, styleTag: 'VIP Set', previewColor: '#eab308' },
  { id: 'layered-chain', label: 'Layered Chains', priceLikes: 120, styleTag: 'Headliner', previewColor: '#fbbf24' }
];

export const GLASSES_CATALOG: AccessoryCatalogOption<GlassesId>[] = [
  { id: 'none', label: 'None', priceLikes: 0, styleTag: 'Minimal', previewColor: '#94a3b8' },
  { id: 'wayfarer', label: 'Wayfarer', priceLikes: 0, styleTag: 'Starter', previewColor: '#1f1c24' },
  { id: 'round', label: 'Round Wire', priceLikes: 0, styleTag: 'Starter', previewColor: '#3b2a22' },
  { id: 'aviator', label: 'Aviator', priceLikes: 0, styleTag: 'Starter', previewColor: '#9c6a2b' },
  { id: 'oversized', label: 'Oversized Retro', priceLikes: 0, styleTag: 'Starter', previewColor: '#4b3b32' },
  { id: 'slim-rect', label: 'Slim Readers', priceLikes: 0, styleTag: 'Starter', previewColor: '#64748b' },
  { id: 'pantos', label: 'Keyhole Pantos', priceLikes: 25, styleTag: 'Classic', previewColor: '#593a24' },
  { id: 'cat-eye', label: 'Retro Cat-Eye', priceLikes: 35, styleTag: 'Editorial', previewColor: '#8f1d3d' },
  { id: 'navigator', label: 'Double-Bridge Navigator', priceLikes: 45, styleTag: 'Tour Icon', previewColor: '#2b3d4f' },
  { id: 'sport-wrap', label: 'Sport Wrap', priceLikes: 50, styleTag: 'Active', previewColor: '#1a2433' },
  { id: 'flat-top', label: 'Flat-Top Square', priceLikes: 60, styleTag: 'Runway', previewColor: '#18181b' }
];

export const HAT_CATALOG: AccessoryCatalogOption<HatId>[] = [
  { id: 'none', label: 'None', priceLikes: 0, styleTag: 'Minimal', previewColor: '#94a3b8' },
  { id: 'snapback', label: 'Snapback Cap', priceLikes: 0, styleTag: 'Starter', previewColor: '#2f4a6b' },
  { id: 'beanie', label: 'Cuffed Beanie', priceLikes: 0, styleTag: 'Starter', previewColor: '#9c4352' },
  { id: 'baseball-cap', label: 'Baseball Cap', priceLikes: 0, styleTag: 'Starter', previewColor: '#3b526b' },
  { id: 'backwards-snapback', label: 'Backwards Snapback', priceLikes: 30, styleTag: 'Studio Vibe', previewColor: '#485280' },
  { id: 'bucket-hat', label: 'Bucket Hat', priceLikes: 40, styleTag: 'Festival', previewColor: '#5a7243' },
  { id: 'cadet-cap', label: 'Cadet Cap', priceLikes: 50, styleTag: 'Captain', previewColor: '#384152' },
  { id: 'ivy-cap', label: 'Flat Ivy Cap', priceLikes: 55, styleTag: 'Classic', previewColor: '#6e5a47' },
  { id: 'fedora', label: 'Fedora', priceLikes: 70, styleTag: 'Stage Icon', previewColor: '#8a5a34' }
];

/** Studio headphones are only rendered while an Aura is at the Studio PC (never wearable). */
export function sanitizeWearableHat(hat: string | undefined): HatId | undefined {
  if (!hat) return undefined;
  if (hat === 'headphones' || hat === 'studio_headphones' || hat === 'studio-headphones') return 'none';
  return hat as HatId;
}

export const TOP_CATALOG: ClothingPieceOption<TopStyle>[] = [
  { id: 'tee', name: 'Classic Crew Tee', gender: 'unisex', defaultColor: '#ebe6dc', priceLikes: 0, styleTag: 'Starter' },
  { id: 'hoodie', name: 'Oversized Hoodie', gender: 'unisex', defaultColor: '#334e68', priceLikes: 0, styleTag: 'Starter' },
  { id: 'cropped', name: 'Cropped Top', gender: 'unisex', defaultColor: '#9e475c', priceLikes: 0, styleTag: 'Starter' },
  { id: 'sweater', name: 'Cropped Knit over Collar', gender: 'unisex', defaultColor: '#b39be0', priceLikes: 30, styleTag: 'Cozy Knit' },
  { id: 'bomber', name: 'Varsity Letterman Jacket', gender: 'unisex', defaultColor: '#b83530', priceLikes: 35, styleTag: 'Varsity Street' },
  { id: 'buttondown', name: 'Collared Button-Down', gender: 'unisex', defaultColor: '#3482b8', priceLikes: 20, styleTag: 'Smart Casual' },
  { id: 'rugby', name: 'Striped Rugby Shirt', gender: 'unisex', defaultColor: '#2f5d50', priceLikes: 35, styleTag: 'Preppy Street' },
  { id: 'turtleneck', name: 'Cozy Turtleneck', gender: 'unisex', defaultColor: '#c8b6a0', priceLikes: 35, styleTag: 'Cozy Knit' },
  { id: 'zip-hoodie', name: 'Open Zip Hoodie', gender: 'unisex', defaultColor: '#6b7280', priceLikes: 45, styleTag: 'Layered Cozy' },
  { id: 'puffer', name: 'Open Puffer Jacket', gender: 'unisex', defaultColor: '#6cc79f', priceLikes: 60, styleTag: 'Puffy Layer' },
  { id: 'graphic-tee', name: 'Graphic Tee', gender: 'unisex', defaultColor: '#f4f1ea', priceLikes: 25, styleTag: 'Streetwear' },
  { id: 'jersey', name: 'Sport Jersey', gender: 'unisex', defaultColor: '#b8404f', priceLikes: 40, styleTag: 'Sporty' },
  { id: 'vest', name: 'Argyle Preppy Vest', gender: 'unisex', defaultColor: '#3f4a6b', priceLikes: 50, styleTag: 'Preppy' },
  { id: 'windbreaker', name: 'Windbreaker', gender: 'unisex', defaultColor: '#3b6ea5', priceLikes: 55, styleTag: 'Streetwear' },
  { id: 'tank', name: 'Sleeveless Tank', gender: 'unisex', defaultColor: '#f1f5f9', priceLikes: 15, styleTag: 'Summer' },
  { id: 'overshirt', name: 'Denim Streetwear Jacket', gender: 'unisex', defaultColor: '#3b4c63', priceLikes: 45, styleTag: 'Layered Denim' },
  { id: 'linen', name: 'Open Resort Shirt', gender: 'unisex', defaultColor: '#3b7a8c', priceLikes: 40, styleTag: 'Riviera' },
  { id: 'moto', name: 'Moto Jacket', gender: 'unisex', defaultColor: '#24252a', priceLikes: 65, styleTag: 'Stage Edge' },
  { id: 'blazer', name: 'Tailored Blazer', gender: 'unisex', defaultColor: '#ebe6dc', priceLikes: 85, styleTag: 'VIP Lounge' },
  { id: 'tech', name: 'Tech Pullover', gender: 'unisex', defaultColor: '#1c212b', priceLikes: 95, styleTag: 'Underground' }
];

export const BOTTOM_CATALOG: ClothingPieceOption<BottomStyle>[] = [
  { id: 'baggy', name: 'Baggy Relaxed Jeans', gender: 'unisex', defaultColor: '#3b5578', priceLikes: 0, styleTag: 'Starter' },
  { id: 'joggers', name: 'Track Striped Joggers', gender: 'unisex', defaultColor: '#252c38', priceLikes: 0, styleTag: 'Starter' },
  { id: 'jeans', name: 'Cuffed Jeans', gender: 'unisex', defaultColor: '#2b3e58', priceLikes: 0, styleTag: 'Starter' },
  { id: 'skirt', name: 'Pleated Plaid Skirt', gender: 'unisex', defaultColor: '#594854', priceLikes: 0, styleTag: 'Starter' },
  { id: 'shorts', name: 'High-Waisted Shorts', gender: 'unisex', defaultColor: '#39557a', priceLikes: 15, styleTag: 'Summer' },
  { id: 'cargo', name: 'Baggy Belted Cargo Pants', gender: 'unisex', defaultColor: '#48523d', priceLikes: 30, styleTag: 'Utility' },
  { id: 'trousers', name: 'Tailored Pants', gender: 'unisex', defaultColor: '#243552', priceLikes: 45, styleTag: 'Tailored' },
  { id: 'overall-skirt', name: 'Suspender Overall Skirt', gender: 'unisex', defaultColor: '#6b7f99', priceLikes: 40, styleTag: 'Cozy' },
  { id: 'wideleg', name: 'Wide-Leg Pants', gender: 'unisex', defaultColor: '#343a46', priceLikes: 60, styleTag: 'Runway' }
];

export const SHOE_CATALOG: ClothingPieceOption<ShoeStyle>[] = [
  { id: 'runners', name: 'Chunky Street Sneakers', gender: 'unisex', defaultColor: '#d9dde4', priceLikes: 0, styleTag: 'Starter' },
  { id: 'sneakers', name: 'Low-Top Sneakers', gender: 'unisex', defaultColor: '#ece9e2', priceLikes: 0, styleTag: 'Starter' },
  { id: 'slides', name: 'Slides', gender: 'unisex', defaultColor: '#cbbba2', priceLikes: 0, styleTag: 'Starter' },
  { id: 'skate', name: 'Skate Shoes', gender: 'unisex', defaultColor: '#181a20', priceLikes: 20, styleTag: 'Streetwear' },
  { id: 'hightops', name: 'High-Top Kicks', gender: 'unisex', defaultColor: '#1f242d', priceLikes: 35, styleTag: 'Court Classic' },
  { id: 'loafers', name: 'Loafers', gender: 'unisex', defaultColor: '#4a2e1f', priceLikes: 45, styleTag: 'Smart Casual' },
  { id: 'chelsea', name: 'Casual Boots', gender: 'unisex', defaultColor: '#3d281c', priceLikes: 60, styleTag: 'Tour Boots' },
  { id: 'platform', name: 'Platform Boots', gender: 'unisex', defaultColor: '#181a20', priceLikes: 80, styleTag: 'Headliner' }
];

export type WardrobeCategory = 'top' | 'bottom' | 'shoe' | 'hat' | 'glasses' | 'jewelry' | 'hair' | 'face';

export function clothingItemKey(category: WardrobeCategory, id: string): string {
  return category + ':' + id;
}

/**
 * Starter (free) wardrobe: 5 options per category for each gender.
 * Everything else is unlocked with spendable Likes in Phone -> Clothes.
 * Accessories stay tight: "None" plus a few starter basics.
 */
export const STARTER_TOPS: Record<ClothingGender, TopStyle[]> = {
  male: ['tee', 'hoodie', 'bomber', 'buttondown', 'rugby'],
  female: ['tee', 'hoodie', 'cropped', 'sweater', 'turtleneck']
};
export const STARTER_BOTTOMS: Record<ClothingGender, BottomStyle[]> = {
  male: ['jeans', 'joggers', 'cargo', 'baggy', 'trousers'],
  female: ['skirt', 'shorts', 'jeans', 'joggers', 'overall-skirt']
};
export const STARTER_SHOES: Record<ClothingGender, ShoeStyle[]> = {
  male: ['sneakers', 'hightops', 'skate', 'chelsea', 'runners'],
  female: ['runners', 'slides', 'sneakers', 'loafers', 'platform']
};
export const STARTER_HATS: HatId[] = ['snapback', 'beanie', 'baseball-cap'];
export const STARTER_GLASSES: GlassesId[] = ['wayfarer', 'round', 'aviator', 'oversized', 'slim-rect'];
export const STARTER_JEWELRY: JewelryId[] = ['gold-studs', 'watch'];

/** Men's starter cuts: first 5 of the 9-cut sheet. The other 4 are purchasable. */
export const MENS_STARTER_HAIR: HairStyle[] = ['french-crop', 'slick-undercut', 'wavy-curtains', 'medium-flow', 'textured-crop'];
/** Women's starter cuts: first 5 of the 9-cut sheet. The other 4 are purchasable. */
export const WOMENS_STARTER_HAIR: HairStyle[] = ['top-bun', 'space-buns', 'twin-braids', 'high-ponytail', 'blunt-bob'];

export const MENS_STARTER_FACES: FaceStyle[] = ['friendly', 'happy', 'smirk', 'surprised', 'sleepy'];
export const WOMENS_STARTER_FACES: FaceStyle[] = ['cheerful', 'wink', 'cat-smile', 'heart-eyes', 'tongue-out'];

export const HAIR_UNLOCK_PRICES: Partial<Record<HairStyle, number>> = {
  'side-swept': 40,
  'slicked-wave': 45,
  'messy-fringe': 50,
  'layered-mop': 55,
  'shoulder-waves': 40,
  'flipped-lob': 45,
  'wavy-layers': 50,
  'rounded-bob': 55
};

export const FACE_UNLOCK_PRICES: Partial<Record<FaceStyle, number>> = {
  pout: 20,
  starry: 25,
  crying: 25,
  angry: 25,
  shocked: 25,
  confused: 30,
  dizzy: 30,
  fierce: 30,
  friendly: 20,
  happy: 20,
  smirk: 20,
  surprised: 20,
  sleepy: 20,
  cheerful: 20,
  wink: 20,
  'cat-smile': 20,
  'heart-eyes': 25,
  'tongue-out': 20
};

function genderOf(avatar: Pick<AvatarConfig, 'gender'> | ClothingGender | undefined): ClothingGender {
  const g = typeof avatar === 'string' ? avatar : avatar?.gender;
  return g === 'female' ? 'female' : 'male';
}

export function starterHairForGender(gender: ClothingGender | undefined): HairStyle[] {
  return gender === 'female' ? WOMENS_STARTER_HAIR : MENS_STARTER_HAIR;
}

export function starterFacesForGender(gender: ClothingGender | undefined): FaceStyle[] {
  return gender === 'female' ? WOMENS_STARTER_FACES : MENS_STARTER_FACES;
}

/** Likes price for a hair cut when it is not a starter for this gender (0 = starter). */
export function hairUnlockPrice(id: HairStyle, gender: ClothingGender | undefined): number {
  if (starterHairForGender(gender).includes(id)) return 0;
  return HAIR_UNLOCK_PRICES[id] ?? 45;
}

export function faceUnlockPrice(id: FaceStyle, gender: ClothingGender | undefined): number {
  if (starterFacesForGender(gender).includes(id)) return 0;
  return FACE_UNLOCK_PRICES[id] ?? 25;
}

export function starterItemKeysForGender(gender: ClothingGender | undefined): string[] {
  const g = genderOf(gender);
  return [
    ...STARTER_TOPS[g].map((id) => clothingItemKey('top', id)),
    ...STARTER_BOTTOMS[g].map((id) => clothingItemKey('bottom', id)),
    ...STARTER_SHOES[g].map((id) => clothingItemKey('shoe', id)),
    ...STARTER_HATS.map((id) => clothingItemKey('hat', id)),
    ...STARTER_GLASSES.map((id) => clothingItemKey('glasses', id)),
    ...STARTER_JEWELRY.map((id) => clothingItemKey('jewelry', id)),
    ...starterHairForGender(g).map((id) => clothingItemKey('hair', id)),
    ...starterFacesForGender(g).map((id) => clothingItemKey('face', id))
  ];
}

export const STARTER_OWNED_CLOTHING_ITEMS: string[] = starterItemKeysForGender('male');

export function getEquippedClothingItemKeys(avatar: AvatarConfig): string[] {
  const keys: string[] = [];
  const outfit = resolveAvatarOutfit(avatar);
  if (outfit.topStyle) keys.push(clothingItemKey('top', outfit.topStyle));
  if (outfit.bottomStyle) keys.push(clothingItemKey('bottom', outfit.bottomStyle));
  if (outfit.shoeStyle) keys.push(clothingItemKey('shoe', outfit.shoeStyle));
  const safeHat = sanitizeWearableHat(avatar.hat);
  if (safeHat && safeHat !== 'none') keys.push(clothingItemKey('hat', safeHat));
  if (avatar.glasses && avatar.glasses !== 'none') keys.push(clothingItemKey('glasses', avatar.glasses));
  if (avatar.jewelry && avatar.jewelry !== 'none') keys.push(clothingItemKey('jewelry', avatar.jewelry));
  if (avatar.hairStyle) keys.push(clothingItemKey('hair', avatar.hairStyle));
  if (avatar.faceStyle) keys.push(clothingItemKey('face', avatar.faceStyle));
  return keys;
}

/** Free outfit presets granted to every new account (their pieces stay wearable for backward compatibility). */
const FREE_STARTER_PRESET_IDS = new Set(['m-street-hoodie', 'm-bomber-gold', 'f-cropped-neon', 'f-sunset-dress']);

export function ensureOwnedClothingItems(
  owned: string[] | undefined,
  avatar: AvatarConfig,
  ownedPresets?: string[]
): string[] {
  const set = new Set<string>(starterItemKeysForGender(avatar?.gender));
  if (Array.isArray(owned)) {
    for (const k of owned) {
      if (typeof k === 'string' && k.includes(':')) set.add(k);
    }
  }
  // Saved players keep whatever they are already wearing.
  for (const k of getEquippedClothingItemKeys(avatar)) set.add(k);
  if (Array.isArray(ownedPresets)) {
    for (const pid of ownedPresets) {
      if (FREE_STARTER_PRESET_IDS.has(pid)) continue;
      const preset = CLOTHING_CATALOG.find((c) => c.id === pid);
      if (preset) {
        if (preset.topStyle) set.add(clothingItemKey('top', preset.topStyle));
        if (preset.bottomStyle) set.add(clothingItemKey('bottom', preset.bottomStyle));
        if (preset.shoeStyle) set.add(clothingItemKey('shoe', preset.shoeStyle));
      }
    }
  }
  return Array.from(set);
}

export const CLOTHING_CATALOG: ClothingOption[] = [
  // Male clothing presets
  { id: 'm-street-hoodie', name: 'Midnight Street Hoodie', gender: 'male', topStyle: 'hoodie', bottomStyle: 'joggers', shoeStyle: 'sneakers', topColor: '#334e68', bottomColor: '#1f2937', shoeColor: '#ece9e2', accentColor: '#9fb3c8', priceLikes: 0 },
  { id: 'm-bomber-gold', name: 'Manhattan Bomber Jacket', gender: 'male', topStyle: 'bomber', bottomStyle: 'jeans', shoeStyle: 'hightops', topColor: '#23262d', bottomColor: '#374151', shoeColor: '#20242c', accentColor: '#c99752', priceLikes: 0 },
  { id: 'm-miami-linen', name: 'Miami Linen Shirt', gender: 'male', topStyle: 'linen', bottomStyle: 'trousers', shoeStyle: 'loafers', topColor: '#3b7a8c', bottomColor: '#e8e2d5', shoeColor: '#5c3b28', accentColor: '#c9a67d', priceLikes: 10 },
  { id: 'm-berlin-tech', name: 'Berlin Techwear Coat', gender: 'male', topStyle: 'tech', bottomStyle: 'cargo', shoeStyle: 'platform', topColor: '#1c212b', bottomColor: '#151820', shoeColor: '#181a20', accentColor: '#5fa3b3', priceLikes: 16 },
  { id: 'm-monaco-blazer', name: 'Monaco Riviera Blazer', gender: 'male', topStyle: 'blazer', bottomStyle: 'trousers', shoeStyle: 'loafers', topColor: '#ebe6dc', bottomColor: '#243552', shoeColor: '#3b2418', accentColor: '#c2a15e', priceLikes: 22 },

  // Female clothing presets
  { id: 'f-cropped-neon', name: 'Studio Crop & Joggers', gender: 'female', topStyle: 'cropped', bottomStyle: 'joggers', shoeStyle: 'runners', topColor: '#9e475c', bottomColor: '#252c38', shoeColor: '#ece9e2', accentColor: '#d9b5be', priceLikes: 0 },
  { id: 'f-sunset-dress', name: 'Sunset Rooftop Fit', gender: 'female', topStyle: 'cropped', bottomStyle: 'skirt', shoeStyle: 'slides', topColor: '#b5603f', bottomColor: '#5e3120', shoeColor: '#cbbba2', accentColor: '#e2c596', priceLikes: 0 },
  { id: 'f-riviera-chic', name: 'Monaco Satin Set', gender: 'female', topStyle: 'linen', bottomStyle: 'wideleg', shoeStyle: 'loafers', topColor: '#c5a265', bottomColor: '#ece7dc', shoeColor: '#4a2e1f', accentColor: '#6992ad', priceLikes: 12 },
  { id: 'f-seattle-leather', name: 'Seattle Moto Jacket', gender: 'female', topStyle: 'moto', bottomStyle: 'cargo', shoeStyle: 'chelsea', topColor: '#24252a', bottomColor: '#3a4d3f', shoeColor: '#1f1c1a', accentColor: '#8ea894', priceLikes: 16 },
  { id: 'f-cyber-glam', name: 'Ultraviolet Stage Fit', gender: 'female', topStyle: 'sweater', bottomStyle: 'wideleg', shoeStyle: 'platform', topColor: '#544270', bottomColor: '#1a1f2e', shoeColor: '#1b1e28', accentColor: '#68a4b5', priceLikes: 22 }
];

export interface ResolvedOutfit {
  topStyle: TopStyle;
  topColor: string;
  bottomStyle: BottomStyle;
  bottomColor: string;
  shoeStyle: ShoeStyle;
  shoeColor: string;
  accentColor: string;
}

const REMOVED_TOP_STYLES = new Set<string>(['bear-hoodie', 'cat-hoodie', 'frog-hoodie']);

export function resolveAvatarOutfit(avatar: AvatarConfig): ResolvedOutfit {
  const preset = CLOTHING_CATALOG.find((c) => c.id === avatar.clothingId) ?? CLOTHING_CATALOG[0];
  const rawTop = avatar.topStyle ?? preset.topStyle ?? 'hoodie';
  const topStyle: TopStyle = REMOVED_TOP_STYLES.has(rawTop as string) ? 'hoodie' : rawTop;
  return {
    topStyle,
    topColor: avatar.topColor || preset.topColor,
    bottomStyle: avatar.bottomStyle ?? preset.bottomStyle ?? 'joggers',
    bottomColor: avatar.bottomColor || preset.bottomColor,
    shoeStyle: avatar.shoeStyle ?? preset.shoeStyle ?? 'sneakers',
    shoeColor: avatar.shoeColor || preset.shoeColor || '#ece9e2',
    accentColor: preset.accentColor
  };
}

export type MusicPackId = 'rap-hiphop' | 'electronic' | 'rock' | 'country-bluegrass';

export interface MusicLane {
  id: string;
  label: string;
  color: string;
}

export interface MusicPack {
  id: MusicPackId;
  name: string;
  shortName: string;
  defaultBpm: number;
  minBpm: number;
  maxBpm: number;
  accentColor: string;
  description: string;
  lanes: MusicLane[];
  presetPattern: boolean[][]; // 4 lanes x 16 steps
}

export const MUSIC_PACKS: MusicPack[] = [
  {
    id: 'rap-hiphop',
    name: 'Rap & Hip-Hop Beats',
    shortName: 'Rap / Hip-Hop',
    defaultBpm: 94,
    minBpm: 75,
    maxBpm: 140,
    accentColor: '#f59e0b',
    description: 'Deep 808 subs, crisp trap hats, punchy snares & moody Rhodes chords.',
    lanes: [
      { id: 'chords', label: 'Moody Chords', color: '#f59e0b' },
      { id: 'hihat', label: 'Trap Hi-Hats', color: '#fbbf24' },
      { id: 'snare', label: 'Crisp Snare', color: '#fb7185' },
      { id: 'kick808', label: '808 Sub Kick', color: '#a855f7' }
    ],
    presetPattern: [
      [true, false, false, false, false, false, true, false, false, false, false, false, true, false, false, false],
      [true, false, true, true, true, false, true, false, true, false, true, true, true, false, true, true],
      [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      [true, false, false, true, false, false, false, false, true, false, true, false, false, false, false, true]
    ]
  },
  {
    id: 'electronic',
    name: 'Electronic Beats & Samples',
    shortName: 'Electronic',
    defaultBpm: 124,
    minBpm: 105,
    maxBpm: 150,
    accentColor: '#06b6d4',
    description: 'Four-on-the-floor club kicks, shimmering synth arps, claps & acid bass.',
    lanes: [
      { id: 'synth', label: 'Synth Arp', color: '#22d3ee' },
      { id: 'hat', label: 'Offbeat Hat', color: '#818cf8' },
      { id: 'clap', label: 'Club Clap', color: '#f472b6' },
      { id: 'kick', label: '4/4 Kick', color: '#38bdf8' }
    ],
    presetPattern: [
      [true, false, true, false, false, true, false, true, true, false, true, false, false, true, true, false],
      [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false],
      [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false]
    ]
  },
  {
    id: 'rock',
    name: 'Rock Samples',
    shortName: 'Rock',
    defaultBpm: 118,
    minBpm: 90,
    maxBpm: 155,
    accentColor: '#ef4444',
    description: 'Overdriven power chords, driving bass riffs, punchy acoustic kit & crash.',
    lanes: [
      { id: 'guitar', label: 'Power Guitar', color: '#ef4444' },
      { id: 'bass', label: 'Driving Bass', color: '#f97316' },
      { id: 'snare', label: 'Acoustic Snare', color: '#facc15' },
      { id: 'kick', label: 'Rock Kick', color: '#fb7185' }
    ],
    presetPattern: [
      [true, false, true, false, false, false, true, false, true, false, false, true, false, false, true, false],
      [true, true, false, true, true, false, true, false, true, true, false, true, true, false, true, false],
      [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, true],
      [true, false, false, false, false, false, true, true, true, false, false, false, false, false, true, false]
    ]
  },
  {
    id: 'country-bluegrass',
    name: 'Country & Bluegrass Samples',
    shortName: 'Country / Bluegrass',
    defaultBpm: 108,
    minBpm: 80,
    maxBpm: 145,
    accentColor: '#10b981',
    description: 'Snappy banjo rolls, warm acoustic strums, upright bass & train-beat brush.',
    lanes: [
      { id: 'banjo', label: 'Banjo Roll', color: '#10b981' },
      { id: 'acoustic', label: 'Acoustic Strum', color: '#f59e0b' },
      { id: 'brush', label: 'Train Brush', color: '#a3e635' },
      { id: 'upright', label: 'Upright Bass', color: '#34d399' }
    ],
    presetPattern: [
      [true, false, true, true, false, true, true, false, true, false, true, true, false, true, false, true],
      [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false],
      [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
      [true, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false]
    ]
  }
];

export interface StudioTrack {
  id: string;
  title: string;
  authorName: string;
  packId: MusicPackId;
  bpm: number;
  durationSec: number; // 5..30 max
  pattern: boolean[][]; // 4 x 16
  createdAt: number;
  likes?: number;
  downvotes?: number;
}

export interface PlacedFurniture {
  instanceId: string;
  itemId: string;
  x: number;
  y: number;
  rotation: 0 | 1 | 2 | 3;
  /** Optional custom hex color chosen in Backpack, Catalogue, or in-room Color menu. */
  customColor?: string;
}

export interface PrivateRoom {
  id: string;
  name: string;
  shape: RoomShapeId;
  access: RoomAccessSettings;
  furniture: PlacedFurniture[];
  style?: RoomStyle;
  ownerEmail?: string;
  ownerName?: string;
  createdAt: number;
}

const TWO_TILE_CATEGORIES = new Set(["desk-pc", "couch", "coffee-table", "divider"]);

/**
 * Standardized furniture floor-square footprint length (strictly 1x1 or 2x1).
 * - 1x1 (1 floor square): chairs, armchairs, stools, side tables, speakers, fridges, mini-fridges, lamps/plants/props.
 * - 2x1 (2 floor squares): studio-desk-pc, couches, sofas, booths, coffee tables, room dividers.
 */
export function getFurnitureFootprintSize(itemId: string): 1 | 2 {
  if (
    itemId === "studio-desk-pc" ||
    itemId.startsWith("couch-") ||
    itemId.startsWith("sofa-") ||
    itemId.startsWith("coffeetable-") ||
    itemId.startsWith("divider-")
  ) {
    return 2;
  }
  const item = FURNITURE_CATALOG.find((f) => f.id === itemId);
  if (item && TWO_TILE_CATEGORIES.has(item.category)) return 2;
  return 1;
}

/**
 * All floor squares occupied by a furniture piece placed at anchor (x, y) with rotation (0..3).
 * Rotation 0 (S) & 2 (N) extend along +x: (x, y) and (x + 1, y).
 * Rotation 1 (W) & 3 (E) extend along +y: (x, y) and (x, y + 1).
 */
export function getFurnitureFootprintTiles(
  itemId: string,
  x: number,
  y: number,
  rotation: number
): { x: number; y: number }[] {
  if (getFurnitureFootprintSize(itemId) === 1) {
    return [{ x, y }];
  }
  const rot = ((Math.round(rotation) % 4) + 4) % 4;
  if (rot === 1 || rot === 3) {
    return [{ x, y }, { x, y: y + 1 }];
  }
  return [{ x, y }, { x: x + 1, y }];
}

/** Offset from anchor (x, y) to the geometric midpoint of the piece's 1x1 or 2x1 footprint. */
export function getFurnitureCenterOffset(itemId: string, rotation: number): { dx: number; dy: number } {
  if (getFurnitureFootprintSize(itemId) === 1) return { dx: 0, dy: 0 };
  const rot = ((Math.round(rotation) % 4) + 4) % 4;
  return rot === 1 || rot === 3 ? { dx: 0, dy: 0.5 } : { dx: 0.5, dy: 0 };
}

const TABLE_SURFACE_CATEGORIES = new Set<FurnitureCategory>(["coffee-table", "side-table"]);
const TABLETOP_PROP_IDS = new Set<string>([
  "lamp-lava",
  "lamp-cube",
  "lamp-studio-desk",
  "monitor-speakers",
  "cd-stack-blank",
  "plant-monstera-pot",
  "plant-trailing-ivy",
  "plant-aloe-succulent",
  "plant-string-pearls",
  "plant-tulips-pot",
  "plant-daisy-planter",
  "plant-coral-blossom"
]);

/** True if this furniture item is a coffee table or side table that can hold small tabletop props. */
export function isTableSurfaceItem(itemId: string): boolean {
  const item = FURNITURE_CATALOG.find((f) => f.id === itemId);
  return Boolean(item && TABLE_SURFACE_CATEGORIES.has(item.category));
}

/** True if this small prop can be stacked directly on top of a coffee table or side table. */
export function isTabletopPropItem(itemId: string): boolean {
  if (TABLETOP_PROP_IDS.has(itemId)) return true;
  const item = FURNITURE_CATALOG.find((f) => f.id === itemId);
  return Boolean(item?.isTabletopProp);
}

/** Surface height (in Three.js world units) for stacking tabletop props on a given table item. */
export function getTableSurfaceHeight(tableItemId: string): number {
  const item = FURNITURE_CATALOG.find((f) => f.id === tableItemId);
  if (!item) return 0.56;
  if (item.category === "side-table") return 0.56;
  return 0.34;
}

export function createStarterRoomFurniture(): PlacedFurniture[] {
  return [
    // Desk (2x1) centered at x=4.5; chair on its own square directly in front, centered on the desk,
    // facing the camera (rotation 0) so a seated Aura is fully visible; speakers one clear square away.
    { instanceId: 'starter-desk-pc', itemId: 'studio-desk-pc', x: 4, y: 1, rotation: 0 },
    { instanceId: 'starter-chair-1', itemId: 'chair-mid', x: 4, y: 3, rotation: 0 },
    { instanceId: 'starter-spk-1', itemId: 'speaker-retro', x: 2, y: 1, rotation: 0 },
    { instanceId: 'starter-spk-2', itemId: 'speaker-retro', x: 7, y: 1, rotation: 0 }
  ];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  heardByCount?: number;
  isSystem?: boolean;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  date: string;
  tag: 'Update' | 'Event' | 'Community';
  body: string;
}

export const ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Welcome to StudioFeed v0.1 Live Prototype',
    date: 'Dec 2026',
    tag: 'Update',
    body: 'Explore all 8 global venues (including Tokyo & Korea!), customize your chibi avatar, use Dance/Sit/Wave/Hop & Emotes, build private rooms, and drop 30-second live beats.'
  },
  {
    id: 'ann-2',
    title: 'Rooftop & Underground Stage Battles',
    date: 'Dec 2026',
    tag: 'Event',
    body: 'Play your custom tracks live at New York Rooftop or Germany Underground! Every upvote earns +1 Like — keep the crowd hyped so you stay under 10 downvotes.'
  },
  {
    id: 'ann-3',
    title: 'New Mid-Century & Modern Furniture Drop',
    date: 'Dec 2026',
    tag: 'Community',
    body: 'Spend your Likes in the Phone Shop to unlock Neo-Pulse Speakers, Smart Glass Fridges, and extra Private Room slots.'
  }
];

export function gridDistance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function isWithinProximity(ax: number, ay: number, bx: number, by: number): boolean {
  return gridDistance(ax, ay, bx, by) <= PROXIMITY_MAX_UNITS + 0.05;
}

export function vectorToDirection8(dx: number, dy: number): Direction8 {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return 'S';
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  // Grid: +x is SE on iso, +y is SW on iso; map 8 sectors cleanly
  if (angle >= -22.5 && angle < 22.5) return 'E';
  if (angle >= 22.5 && angle < 67.5) return 'SE';
  if (angle >= 67.5 && angle < 112.5) return 'S';
  if (angle >= 112.5 && angle < 157.5) return 'SW';
  if (angle >= 157.5 || angle < -157.5) return 'W';
  if (angle >= -157.5 && angle < -112.5) return 'NW';
  if (angle >= -112.5 && angle < -67.5) return 'N';
  return 'NE';
}

export * from './socials';
