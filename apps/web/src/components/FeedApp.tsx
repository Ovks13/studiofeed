import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AvatarConfig,
  DOWNVOTE_CUTOFF,
  MUSIC_PACKS,
  MusicPackId,
  StudioTrack,
  VENUES,
  VenueId
} from "@studiofeed/shared";
import { Disc3, Heart, MapPin, Pause, Play, ThumbsDown, ThumbsUp, Volume2 } from "lucide-react";
import { musicEngine } from "../audio/MusicEngine";
import { drawAvatarPreview } from "../engine/IsoRenderer";

export interface FeedTrackEntry {
  id: string;
  title: string;
  artistName: string;
  packId: MusicPackId;
  bpm: number;
  durationSec: number;
  pattern: boolean[][];
  avatar: AvatarConfig;
  likes: number;
  downvotes: number;
  isOwn?: boolean;
  venueId?: VenueId;
  venueLabel: string;
  accent: string;
}

const SHOWCASE_TRACKS: Omit<FeedTrackEntry, "pattern">[] = [
  {
    id: "feed-maya-silom",
    title: "Silom Lantern Bounce",
    artistName: "Maya",
    packId: "rap-hiphop",
    bpm: 96,
    durationSec: 30,
    avatar: {
      displayName: "Maya",
      gender: "female",
      clothingId: "f-cropped-neon",
      topStyle: "cropped",
      topColor: "#ec4899",
      bottomStyle: "wideleg",
      bottomColor: "#1e293b",
      shoeStyle: "platform",
      shoeColor: "#f8fafc",
      hairStyle: "wavy",
      hairColor: "#241914",
      bodySize: "athletic",
      faceStyle: "friendly",
      skinTone: "#d89b6a"
    },
    likes: 3124,
    downvotes: 2,
    venueId: "bangkok-nightlife",
    venueLabel: "Bangkok Sky Market",
    accent: "#ec4899"
  },
  {
    id: "feed-devon-concrete",
    title: "48H Concrete Sub",
    artistName: "Devon",
    packId: "electronic",
    bpm: 130,
    durationSec: 30,
    avatar: {
      displayName: "Devon",
      gender: "male",
      clothingId: "m-street-hoodie",
      topStyle: "hoodie",
      topColor: "#0f172a",
      bottomStyle: "cargo",
      bottomColor: "#334155",
      shoeStyle: "hightops",
      shoeColor: "#22d3ee",
      hairStyle: "fade",
      hairColor: "#18181b",
      bodySize: "broad",
      faceStyle: "cool",
      skinTone: "#8d5524"
    },
    likes: 6840,
    downvotes: 4,
    venueId: "berlin-underground",
    venueLabel: "Berlin Concrete Basement",
    accent: "#22d3ee"
  },
  {
    id: "feed-sora-sunset",
    title: "Balearic Sunset Drift",
    artistName: "Sora",
    packId: "electronic",
    bpm: 122,
    durationSec: 30,
    avatar: {
      displayName: "Sora",
      gender: "female",
      clothingId: "f-oversized-jacket",
      topStyle: "bomber",
      topColor: "#f97316",
      bottomStyle: "skirt",
      bottomColor: "#1e293b",
      shoeStyle: "sneakers",
      shoeColor: "#ffffff",
      hairStyle: "bob",
      hairColor: "#1e1b4b",
      bodySize: "slim",
      faceStyle: "dreamy",
      skinTone: "#f1c27d"
    },
    likes: 4920,
    downvotes: 1,
    venueId: "ibiza-superclub",
    venueLabel: "Ibiza Sunset Terrace",
    accent: "#fb923c"
  },
  {
    id: "feed-leo-overdrive",
    title: "Brooklyn Overdrive",
    artistName: "Leo",
    packId: "rock",
    bpm: 118,
    durationSec: 30,
    avatar: {
      displayName: "Leo",
      gender: "male",
      clothingId: "m-leather-rocker",
      topStyle: "bomber",
      topColor: "#18181b",
      bottomStyle: "jeans",
      bottomColor: "#1e3a5f",
      shoeStyle: "chelsea",
      shoeColor: "#111827",
      hairStyle: "slick",
      hairColor: "#3b2314",
      bodySize: "athletic",
      faceStyle: "fierce",
      skinTone: "#e0ac69"
    },
    likes: 2785,
    downvotes: 3,
    venueId: "nyc-boroughs",
    venueLabel: "NYC Rooftop Loft",
    accent: "#f43f5e"
  },
  {
    id: "feed-priya-banjo",
    title: "Thermal Midnight Strings",
    artistName: "Priya",
    packId: "country-bluegrass",
    bpm: 108,
    durationSec: 30,
    avatar: {
      displayName: "Priya",
      gender: "female",
      clothingId: "f-studio-sweater",
      topStyle: "sweater",
      topColor: "#a855f7",
      bottomStyle: "jeans",
      bottomColor: "#334155",
      shoeStyle: "sneakers",
      shoeColor: "#e2e8f0",
      hairStyle: "long",
      hairColor: "#1c1917",
      bodySize: "athletic",
      faceStyle: "friendly",
      skinTone: "#c68642"
    },
    likes: 1940,
    downvotes: 0,
    venueId: "budapest-ruin-sparty",
    venueLabel: "Budapest Ruin & Sparty",
    accent: "#a855f7"
  }
];

function FeedAvatar({ avatar }: { avatar: AvatarConfig }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawAvatarPreview(ref.current, avatar, "S");
  }, [avatar]);
  return <canvas ref={ref} width={64} height={80} className="feed-artist-canvas" />;
}

export function FeedApp({
  playerTracks,
  playerAvatar,
  playerStudioName,
  onVoteTrack,
  onVisitStudio,
  onVisitVenue
}: {
  playerTracks: StudioTrack[];
  playerAvatar: AvatarConfig;
  playerStudioName: string;
  onVoteTrack: (trackId: string, dir: "up" | "down", isOwn: boolean) => void;
  onVisitStudio: () => void;
  onVisitVenue: (venueId: VenueId) => void;
}) {
  const feedItems: FeedTrackEntry[] = useMemo(() => {
    const packMap = new Map(MUSIC_PACKS.map((p) => [p.id, p]));
    const own: FeedTrackEntry[] = playerTracks.map((t) => ({
      id: t.id,
      title: t.title,
      artistName: t.authorName || playerAvatar.displayName,
      packId: t.packId,
      bpm: t.bpm,
      durationSec: t.durationSec,
      pattern: t.pattern,
      avatar: playerAvatar,
      likes: t.likes ?? 0,
      downvotes: t.downvotes ?? 0,
      isOwn: true,
      venueLabel: playerStudioName,
      accent: packMap.get(t.packId)?.lanes[0]?.color ?? "#38bdf8"
    }));
    const showcase: FeedTrackEntry[] = SHOWCASE_TRACKS.map((s) => ({
      ...s,
      pattern: packMap.get(s.packId)?.presetPattern ?? MUSIC_PACKS[0].presetPattern
    }));
    return [...own, ...showcase];
  }, [playerTracks, playerAvatar, playerStudioName]);

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState(-1);
  const [pulse, setPulse] = useState(0);
  const [votes, setVotes] = useState<Record<string, "up" | "down">>({});
  const [localDelta, setLocalDelta] = useState<Record<string, { up: number; down: number }>>({});
  const [skippedIds, setSkippedIds] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      musicEngine.stop();
    };
  }, []);

  const togglePlay = (entry: FeedTrackEntry) => {
    if (playingId === entry.id) {
      musicEngine.stop();
      setPlayingId(null);
      setStep(-1);
      setProgress(0);
      setPulse(0);
      return;
    }
    setPlayingId(entry.id);
    setProgress(0);
    musicEngine.play(entry.packId, entry.bpm, entry.pattern, entry.durationSec, {
      onStep: (st, p) => {
        setStep(st);
        setPulse(p);
      },
      onProgress: (el, dur) => {
        setProgress(Math.min(1, el / Math.max(1, dur)));
      },
      onEnd: () => {
        setPlayingId(null);
        setStep(-1);
        setProgress(0);
        setPulse(0);
      }
    });
  };

  const handleVote = (entry: FeedTrackEntry, dir: "up" | "down", idx: number) => {
    const prev = votes[entry.id];
    if (prev === dir) return;
    setVotes((v) => ({ ...v, [entry.id]: dir }));
    const curDelta = localDelta[entry.id] ?? { up: 0, down: 0 };
    const nextUp = curDelta.up + (dir === "up" ? 1 : prev === "up" ? -1 : 0);
    const nextDown = curDelta.down + (dir === "down" ? 1 : prev === "down" ? -1 : 0);
    setLocalDelta((d) => ({ ...d, [entry.id]: { up: nextUp, down: nextDown } }));
    onVoteTrack(entry.id, dir, Boolean(entry.isOwn));

    const totalDown = entry.downvotes + nextDown;
    if (totalDown > DOWNVOTE_CUTOFF) {
      if (playingId === entry.id) {
        musicEngine.stop();
        setPlayingId(null);
        setStep(-1);
        setProgress(0);
      }
      setSkippedIds((s) => ({ ...s, [entry.id]: true }));
      const nextEl = scrollRef.current?.children[idx + 1] as HTMLElement | undefined;
      if (nextEl) nextEl.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="feed-app" aria-label="StudioFeed 30-Second Music Feed">
      <div className="feed-snap-list" ref={scrollRef}>
        {feedItems.map((entry, idx) => {
          const isPlaying = playingId === entry.id;
          const pack = MUSIC_PACKS.find((p) => p.id === entry.packId);
          const myVote = votes[entry.id] ?? null;
          const delta = localDelta[entry.id] ?? { up: 0, down: 0 };
          const totalLikes = Math.max(0, entry.likes + delta.up);
          const totalDowns = Math.max(0, entry.downvotes + delta.down);
          const skipped = Boolean(skippedIds[entry.id]);
          const venueObj = entry.venueId ? VENUES.find((v) => v.id === entry.venueId) : null;

          return (
            <article
              key={entry.id}
              className={"feed-card" + (isPlaying ? " playing" : "") + (skipped ? " skipped" : "")}
              style={{ ["--feed-accent" as string]: entry.accent } as React.CSSProperties}
            >
              <div className="feed-card-top">
                <span className="feed-genre-pill" style={{ borderColor: entry.accent + "88", color: entry.accent }}>
                  {pack?.shortName ?? entry.packId} · {entry.bpm} BPM
                </span>
                <span className="feed-dur-pill">
                  <Volume2 size={11} /> {entry.durationSec}s
                </span>
              </div>

              {/* Animated Vinyl & Waveform Centerpiece */}
              <div className="feed-stage">
                <button
                  type="button"
                  className={"feed-vinyl-btn" + (isPlaying ? " spinning" : "")}
                  onClick={() => togglePlay(entry)}
                  aria-label={isPlaying ? `Pause ${entry.title}` : `Play ${entry.title}`}
                  style={{
                    transform: isPlaying ? `scale(${1 + pulse * 0.06})` : undefined
                  }}
                >
                  <span className="feed-vinyl-disc">
                    <Disc3 size={38} className="feed-vinyl-icon" />
                  </span>
                  <span className="feed-play-overlay">
                    {isPlaying ? <Pause size={22} fill="#fff" /> : <Play size={22} fill="#fff" />}
                  </span>
                </button>

                {/* Live 16-bar beat visualizer */}
                <div className="feed-waveform" aria-hidden="true">
                  {Array.from({ length: 16 }, (_, barIdx) => {
                    const activeCol = entry.pattern.some((row) => row[barIdx]);
                    const isNow = isPlaying && step === barIdx;
                    const h = isNow ? 26 : activeCol ? 12 + ((barIdx * 7) % 10) : 5;
                    return (
                      <span
                        key={barIdx}
                        className={"feed-wave-bar" + (isNow ? " now" : activeCol ? " lit" : "")}
                        style={{ height: h }}
                      />
                    );
                  })}
                </div>

                {isPlaying && (
                  <div className="feed-progress-bar">
                    <div className="feed-progress-fill" style={{ width: progress * 100 + "%" }} />
                  </div>
                )}
              </div>

              {/* Artist & Track Meta */}
              <div className="feed-meta-row">
                <div className="feed-artist-badge">
                  <FeedAvatar avatar={entry.avatar} />
                </div>
                <div className="feed-meta-text">
                  <div className="feed-track-title">{entry.title}</div>
                  <div className="feed-artist-line">
                    <strong>{entry.artistName}</strong>
                    {entry.isOwn && <span className="feed-you-tag">Your Track</span>}
                  </div>
                  <div className="feed-venue-line">
                    <MapPin size={11} /> {venueObj ? venueObj.name : entry.venueLabel}
                  </div>
                </div>
              </div>

              {skipped && (
                <div className="feed-skipped-note">Ended after &gt;{DOWNVOTE_CUTOFF} downvotes</div>
              )}

              {/* Actions: Upvote, Downvote, Visit Studio / Venue */}
              <div className="feed-actions">
                <button
                  type="button"
                  className={"feed-vote-btn up" + (myVote === "up" ? " active" : "")}
                  onClick={() => handleVote(entry, "up", idx)}
                  aria-label="Upvote track"
                >
                  <ThumbsUp size={13} />
                  <span>{totalLikes.toLocaleString()}</span>
                </button>
                <button
                  type="button"
                  className={"feed-vote-btn down" + (myVote === "down" ? " active" : "")}
                  onClick={() => handleVote(entry, "down", idx)}
                  aria-label="Downvote track"
                >
                  <ThumbsDown size={13} />
                  <span>{totalDowns}</span>
                </button>
                <button
                  type="button"
                  className="feed-visit-btn"
                  onClick={() => {
                    musicEngine.stop();
                    if (entry.isOwn || !entry.venueId) onVisitStudio();
                    else onVisitVenue(entry.venueId);
                  }}
                >
                  <Heart size={12} fill="currentColor" />
                  <span>{entry.isOwn ? "Visit Studio" : "Go to Venue"}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
