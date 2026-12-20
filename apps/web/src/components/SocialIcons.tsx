import React from "react";
import type { SocialPlatform } from "@studiofeed/shared";

/** Crisp brand-style glyphs for the six linkable social platforms. */
export function SocialGlyph({ platform, size = 24 }: { platform: SocialPlatform; size?: number }) {
  const s = { width: size, height: size, display: "block" } as React.CSSProperties;
  switch (platform) {
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M14.2 3h2.6c.2 1.6 1.1 3 2.5 3.8.6.3 1.2.5 1.9.6v2.7c-1.6 0-3.1-.5-4.4-1.4v6.1a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v2.8a2.9 2.9 0 1 0 2.1 2.7V3z" fill="#fff" />
          <path d="M13.4 3.6h1.2c.2 1.6 1.1 3 2.5 3.8v1.1c-1.6-.6-2.9-1.9-3.4-3.6l-.3-1.3z" fill="#25f4ee" opacity=".9" />
          <path d="M15.6 3h1.2c.2 1.6 1.1 3 2.5 3.8.6.3 1.2.5 1.9.6v1c-1.9-.1-3.6-1.1-4.7-2.6-.5-.8-.8-1.8-.9-2.8z" fill="#fe2c55" opacity=".85" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true" fill="none" stroke="#fff" strokeWidth="2">
          <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" />
          <circle cx="12" cy="12" r="4.1" />
          <circle cx="17.2" cy="6.8" r="1.2" fill="#fff" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M13.6 21v-7.4h2.5l.4-2.9h-2.9V8.9c0-.8.2-1.4 1.4-1.4h1.5V4.9c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.1H8.1v2.9h2.5V21h3z" fill="#fff" />
        </svg>
      );
    case "soundcloud":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true" fill="#fff">
          <rect x="2" y="12" width="1.3" height="5" rx=".6" />
          <rect x="4.2" y="10.5" width="1.3" height="6.5" rx=".6" />
          <rect x="6.4" y="9" width="1.3" height="8" rx=".6" />
          <rect x="8.6" y="10" width="1.3" height="7" rx=".6" />
          <path d="M11 17V8.2c.8-.7 1.8-1.1 3-1.1 2.3 0 4.2 1.7 4.5 3.9.3-.1.7-.2 1-.2a2.6 2.6 0 0 1 .2 5.2H11z" />
        </svg>
      );
    case "pinterest":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 3a9 9 0 0 0-3.3 17.4c-.1-.7-.2-1.9 0-2.7l1.1-4.6s-.3-.6-.3-1.4c0-1.3.8-2.3 1.7-2.3.8 0 1.2.6 1.2 1.3 0 .8-.5 2-.8 3.1-.2.9.5 1.7 1.4 1.7 1.7 0 2.9-2.2 2.9-4.7 0-1.9-1.3-3.4-3.7-3.4-2.7 0-4.4 2-4.4 4.3 0 .8.2 1.4.6 1.9.2.2.2.3.1.5l-.2.8c-.1.3-.3.4-.6.2-1.1-.5-1.6-1.7-1.6-3.1 0-2.3 1.9-5 5.8-5 3.1 0 5.1 2.2 5.1 4.6 0 3.2-1.8 5.5-4.4 5.5-.9 0-1.7-.5-2-.9l-.5 2.1c-.2.8-.7 1.7-1 2.2A9 9 0 1 0 12 3z" fill="#fff" />
        </svg>
      );
    case "snapchat":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 3.2c2.6 0 4.3 1.9 4.3 4.4 0 .7-.1 1.4-.1 1.9.2.1.5.1.8 0 .5-.2 1 .1 1 .6 0 .6-.9.9-1.4 1.2-.3.2-.3.5-.1.9.6 1.3 1.8 2.3 3.2 2.6.3.1.4.3.3.6-.3.6-1.5.9-2.3 1-.1.2-.1.7-.3.9-.2.1-.6.1-1-.1-.5-.1-1-.2-1.6 0-.9.2-1.6 1.2-2.8 1.2s-1.9-1-2.8-1.2c-.6-.2-1.1-.1-1.6 0-.4.1-.8.2-1 .1-.2-.2-.2-.7-.3-.9-.8-.1-2-.4-2.3-1-.1-.3 0-.5.3-.6 1.4-.3 2.6-1.3 3.2-2.6.2-.4.2-.7-.1-.9-.5-.3-1.4-.6-1.4-1.2 0-.5.5-.8 1-.6.3.1.6.1.8 0 0-.5-.1-1.2-.1-1.9 0-2.5 1.7-4.4 4.3-4.4z" fill="#fff" stroke="rgba(0,0,0,.25)" strokeWidth=".6" />
        </svg>
      );
  }
}

export const SOCIAL_ICON_BG: Record<SocialPlatform, string> = {
  tiktok: "linear-gradient(145deg, #1c1c22, #050507)",
  instagram: "linear-gradient(145deg, #f9ce34 0%, #ee2a7b 48%, #6228d7 100%)",
  facebook: "linear-gradient(145deg, #3b82f6, #1453c4)",
  soundcloud: "linear-gradient(145deg, #ff8a3d, #f04e0a)",
  pinterest: "linear-gradient(145deg, #ef4444, #b3001b)",
  snapchat: "linear-gradient(145deg, #fff36b, #ffea00)"
};
