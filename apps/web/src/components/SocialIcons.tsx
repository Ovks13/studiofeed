import React from "react";
import type { SocialPlatform } from "@studiofeed/shared";

/** Crisp, recognizable platform emblems for phone app tiles and Aura profile cards. */
export function SocialGlyph({ platform, size = 22 }: { platform: SocialPlatform; size?: number }) {
  const s: React.CSSProperties = { width: size, height: size, display: "block" };
  switch (platform) {
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M15.8 4.4c1 1.3 2.4 2.1 4 2.2v3.1c-1.5 0-2.9-.5-4-1.3v6.5a5.6 5.6 0 1 1-4.8-5.5v3.1a2.6 2.6 0 1 0 1.8 2.5V4.4h3z" fill="#25f4ee" transform="translate(-0.8 -0.6)" />
          <path d="M15.8 4.4c1 1.3 2.4 2.1 4 2.2v3.1c-1.5 0-2.9-.5-4-1.3v6.5a5.6 5.6 0 1 1-4.8-5.5v3.1a2.6 2.6 0 1 0 1.8 2.5V4.4h3z" fill="#fe2c55" transform="translate(0.8 0.6)" />
          <path d="M15.8 4.4c1 1.3 2.4 2.1 4 2.2v3.1c-1.5 0-2.9-.5-4-1.3v6.5a5.6 5.6 0 1 1-4.8-5.5v3.1a2.6 2.6 0 1 0 1.8 2.5V4.4h3z" fill="#ffffff" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true" fill="none" stroke="#fff" strokeWidth="2.1">
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.3" cy="6.7" r="1.15" fill="#fff" stroke="none" />
        </svg>
      );
    case "appleMusic":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path
            d="M17.8 4.2L9.4 6.1c-.6.14-1 .67-1 1.3v8.45a2.85 2.85 0 0 0-1.6-.47c-1.55 0-2.8 1.07-2.8 2.38 0 1.32 1.25 2.39 2.8 2.39 1.54 0 2.78-1.05 2.8-2.36V9.7l7.1-1.6v5.95a2.85 2.85 0 0 0-1.6-.47c-1.55 0-2.8 1.07-2.8 2.38 0 1.32 1.25 2.39 2.8 2.39 1.55 0 2.8-1.07 2.8-2.39V5.48c0-.8-.74-1.45-1.5-1.28h.4z"
            fill="#ffffff"
          />
        </svg>
      );
    case "soundcloud":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true" fill="#fff">
          <rect x="2" y="12.5" width="1.3" height="4.5" rx=".6" />
          <rect x="4.2" y="10.5" width="1.3" height="6.5" rx=".6" />
          <rect x="6.4" y="9" width="1.3" height="8" rx=".6" />
          <rect x="8.6" y="10" width="1.3" height="7" rx=".6" />
          <path d="M11 17V8.2c.8-.7 1.8-1.1 3-1.1 2.3 0 4.2 1.7 4.5 3.9.3-.1.7-.2 1-.2a2.6 2.6 0 0 1 .2 5.2H11z" />
        </svg>
      );
    case "spotify":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true" fill="none">
          <circle cx="12" cy="12" r="9.6" fill="#0b1f12" fillOpacity="0.18" />
          <path d="M6.4 9.5c3.5-1.1 7.9-.9 11.1.9" stroke="#ffffff" strokeWidth="2.15" strokeLinecap="round" />
          <path d="M7.4 13.1c2.9-.8 6.4-.6 9 .8" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M8.5 16.4c2.3-.6 5-.4 7 .7" stroke="#ffffff" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case "snapchat":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 3.2c2.6 0 4.3 1.9 4.3 4.4 0 .7-.1 1.4-.1 1.9.2.1.5.1.8 0 .5-.2 1 .1 1 .6 0 .6-.9.9-1.4 1.2-.3.2-.3.5-.1.9.6 1.3 1.8 2.3 3.2 2.6.3.1.4.3.3.6-.3.6-1.5.9-2.3 1-.1.2-.1.7-.3.9-.2.1-.6.1-1-.1-.5-.1-1-.2-1.6 0-.9.2-1.6 1.2-2.8 1.2s-1.9-1-2.8-1.2c-.6-.2-1.1-.1-1.6 0-.4.1-.8.2-1 .1-.2-.2-.2-.7-.3-.9-.8-.1-2-.4-2.3-1-.1-.3 0-.5.3-.6 1.4-.3 2.6-1.3 3.2-2.6.2-.4.2-.7-.1-.9-.5-.3-1.4-.6-1.4-1.2 0-.5.5-.8 1-.6.3.1.6.1.8 0 0-.5-.1-1.2-.1-1.9 0-2.5 1.7-4.4 4.3-4.4z" fill="#fff" stroke="rgba(0,0,0,.28)" strokeWidth=".7" />
        </svg>
      );
  }
}

export const SOCIAL_ICON_BG: Record<SocialPlatform, string> = {
  tiktok: "linear-gradient(145deg, #1c1c22, #050507)",
  instagram: "linear-gradient(145deg, #f9ce34 0%, #ee2a7b 48%, #6228d7 100%)",
  appleMusic: "linear-gradient(145deg, #fa586a 0%, #fc3c44 52%, #d81b60 100%)",
  soundcloud: "linear-gradient(145deg, #ff8a3d, #f04e0a)",
  spotify: "linear-gradient(145deg, #1ed760 0%, #1db954 55%, #15803d 100%)",
  snapchat: "linear-gradient(145deg, #fff36b, #ffea00)"
};
