import React, { useEffect, useRef, useState } from "react";
import { Check, ExternalLink, Link2, Lock, ShieldCheck, Trash2, Users } from "lucide-react";
import {
  SOCIAL_PLATFORMS,
  socialHandleLabel,
  SocialLink,
  SocialPlatform,
  SocialSettings,
  SocialShareAudience,
  parseSocialInput,
  socialPlatformMeta
} from "@studiofeed/shared";
import { openSocialUrl } from "../utils/socials";
import { SOCIAL_ICON_BG, SocialGlyph } from "./SocialIcons";

const AUDIENCE_OPTIONS: { id: SocialShareAudience; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: "private", label: "Only Me", hint: "Nobody else can see or add your socials. Only you can open them from your phone.", icon: <Lock size={14} /> },
  { id: "friends", label: "Friends Only", hint: "Only your StudioFeed Friends can see and add/follow your linked socials.", icon: <Users size={14} /> },
  { id: "everyone", label: "Everyone", hint: "Any Aura viewing your profile can see and add/follow your shareable socials.", icon: <ShieldCheck size={14} /> }
];

export function SocialLinksApp({
  settings,
  focusPlatform,
  onSave,
  onToast
}: {
  settings: SocialSettings;
  focusPlatform: SocialPlatform | null;
  onSave: (next: SocialSettings) => void;
  onToast: (msg: string) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const focusRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (focusPlatform && focusRef.current) {
      focusRef.current.scrollIntoView({ block: "start", behavior: "smooth" });
      const input = focusRef.current.querySelector("input");
      if (input) (input as HTMLInputElement).focus({ preventScroll: true });
    }
  }, [focusPlatform]);

  const links = settings.socialLinks;
  const audience = settings.socialShareAudience;
  const linkFor = (p: SocialPlatform) => links.find((l) => l.platform === p);

  const saveLink = (platform: SocialPlatform) => {
    const meta = socialPlatformMeta(platform);
    const existing = linkFor(platform);
    const raw = drafts[platform] ?? "";
    const res = parseSocialInput(platform, raw, existing?.shareable ?? true);
    if (!res.ok) {
      setErrors((e) => ({ ...e, [platform]: res.error }));
      return;
    }
    const next = SOCIAL_PLATFORMS.map((p) => (p.id === platform ? res.link : linkFor(p.id))).filter((l): l is SocialLink => Boolean(l));
    onSave({ ...settings, socialLinks: next });
    setDrafts((d) => ({ ...d, [platform]: "" }));
    setErrors((e) => ({ ...e, [platform]: "" }));
    onToast(`${meta.name} linked as @${res.link.handle}`);
  };

  const unlink = (platform: SocialPlatform) => {
    onSave({ ...settings, socialLinks: links.filter((l) => l.platform !== platform) });
    onToast(socialPlatformMeta(platform).name + " unlinked");
  };

  const toggleShareable = (platform: SocialPlatform) => {
    onSave({ ...settings, socialLinks: links.map((l) => (l.platform === platform ? { ...l, shareable: !l.shareable } : l)) });
  };

  return (
    <div className="socials-manager">
      <div className="socials-manager-head">
        <div className="socials-manager-title"><Link2 size={16} color="#38bdf8" /> Social Links &amp; Privacy</div>
        <p className="muted small">Link your TikTok, Instagram, Apple Music, SoundCloud, Spotify, and Snapchat. You choose who in StudioFeed can see and add you.</p>
      </div>

      <div className="socials-privacy-card">
        <div className="socials-privacy-label">Who can see &amp; add my socials?</div>
        <div className="socials-audience-row" role="radiogroup" aria-label="Social sharing audience">
          {AUDIENCE_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={audience === o.id}
              className={"socials-audience-btn" + (audience === o.id ? " active" : "")}
              onClick={() => {
                onSave({ ...settings, socialShareAudience: o.id });
                onToast("Socials visibility: " + o.label);
              }}
            >
              {o.icon}<span>{o.label}</span>
            </button>
          ))}
        </div>
        <div className="muted small socials-audience-hint">{AUDIENCE_OPTIONS.find((o) => o.id === audience)?.hint}</div>
      </div>

      <div className="socials-platform-list">
        {SOCIAL_PLATFORMS.map((meta) => {
          const link = linkFor(meta.id);
          const focused = focusPlatform === meta.id;
          const draft = drafts[meta.id] ?? "";
          return (
            <div
              key={meta.id}
              ref={focused ? focusRef : undefined}
              className={"socials-platform-card" + (focused ? " focused" : "") + (link ? " linked" : "")}
              data-platform={meta.id}
            >
              <div className="socials-platform-top">
                <span className="socials-platform-icon" style={{ background: SOCIAL_ICON_BG[meta.id] }}>
                  <SocialGlyph platform={meta.id} size={22} />
                </span>
                <div className="socials-platform-meta">
                  <div className="socials-platform-name">{meta.inputLabel ?? meta.name}</div>
                  {link ? (
                    <a className="socials-platform-handle" href={link.url} target="_blank" rel="noopener noreferrer">{socialHandleLabel(link)}</a>
                  ) : (
                    <span className="muted small">Not linked yet</span>
                  )}
                </div>
                {link && (
                  <button type="button" className="socials-open-btn" onClick={() => { openSocialUrl(link.url); onToast("Opening your " + meta.name + "..."); }}>
                    <ExternalLink size={13} /> Open
                  </button>
                )}
              </div>

              <div className="socials-input-row">
                <input
                  type="text"
                  className="socials-input"
                  inputMode="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder={meta.placeholder ? (link ? "Change: " + meta.placeholder : meta.placeholder) : link ? "Change: " + meta.handleHint + " or profile URL" : meta.handleHint + " or profile URL"}
                  value={draft}
                  aria-label={meta.category === "gaming" ? (meta.inputLabel ?? meta.name) : meta.name + " handle or profile URL"}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDrafts((d) => ({ ...d, [meta.id]: v }));
                    if (errors[meta.id]) setErrors((er) => ({ ...er, [meta.id]: "" }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveLink(meta.id);
                  }}
                />
                <button type="button" className="btn-primary socials-link-btn" onClick={() => saveLink(meta.id)} disabled={!draft.trim()}>
                  <Check size={14} /> {link ? "Update" : "Link"}
                </button>
              </div>
              {errors[meta.id] && <div className="socials-error" role="alert">{errors[meta.id]}</div>}

              <div className="socials-platform-actions">
                {link ? (
                  <>
                    <label className="socials-share-toggle">
                      <input type="checkbox" checked={link.shareable} onChange={() => toggleShareable(meta.id)} />
                      <span>Allow others to add me</span>
                    </label>
                    <button type="button" className="socials-unlink-btn" onClick={() => unlink(meta.id)}>
                      <Trash2 size={13} /> Unlink
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="socials-open-btn"
                    onClick={() => {
                      openSocialUrl(meta.homeUrl);
                      onToast("Opening " + meta.name + "...");
                    }}
                  >
                    <ExternalLink size={13} /> Open {meta.name}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="muted small socials-footnote">Tip: tap a social app icon on your phone home screen to jump straight to your own profile in that app.</p>
    </div>
  );
}
