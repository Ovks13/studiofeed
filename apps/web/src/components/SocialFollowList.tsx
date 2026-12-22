import React from "react";
import { Check, Copy, Link2, Lock, Settings2, Users } from "lucide-react";
import { SocialLink, SocialPlatform, socialHandleLabel, socialPlatformMeta, visibleSocialLinks } from "@studiofeed/shared";
import type { PublicPlayerProfile } from "../data/PlayerProfiles";
import { SOCIAL_ICON_BG, SocialGlyph } from "./SocialIcons";

export function SocialFollowList({
  profile,
  follows,
  onFollow,
  onManage,
  compact
}: {
  profile: PublicPlayerProfile;
  follows: Record<string, number>;
  onFollow: (profile: PublicPlayerProfile, link: SocialLink) => void;
  onManage?: () => void;
  compact?: boolean;
}) {
  const { visibility, links } = visibleSocialLinks(
    { socialLinks: profile.socialLinks, socialShareAudience: profile.socialShareAudience },
    { isSelf: profile.isSelf, isFriend: profile.isFriend }
  );
  const [copied, setCopied] = React.useState<string | null>(null);
  const copyId = (l: SocialLink) => {
    const done = () => { setCopied(l.platform); window.setTimeout(() => setCopied((c) => (c === l.platform ? null : c)), 1800); };
    try {
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(l.handle).then(done, done);
      else done();
    } catch { done(); }
  };
  const keyFor = (p: SocialPlatform) => profile.displayName.trim().toLowerCase() + ":" + p;

  if (compact) {
    if (profile.isSelf) return null;
    if (visibility !== "visible" || links.length === 0) return null;
    return (
      <div className="social-follow-compact" aria-label={profile.displayName + "'s socials"}>
        {links.map((l) => {
          const meta = socialPlatformMeta(l.platform);
          const done = Boolean(follows[keyFor(l.platform)]);
          return (
            <button
              key={l.platform}
              type="button"
              className={"social-follow-chip" + (done ? " done" : "")}
              title={`${meta.verb} ${socialHandleLabel(l)} on ${meta.name}`}
              onClick={() => onFollow(profile, l)}
            >
              <span className="social-follow-chip-icon" style={{ background: SOCIAL_ICON_BG[l.platform] }}>
                <SocialGlyph platform={l.platform} size={12} />
              </span>
              <span>{done ? meta.doneLabel : `${meta.verb} on ${meta.name}`}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="profile-section profile-socials">
      <div className="profile-section-head">
        <span><Link2 size={14} color="#38bdf8" /> Socials &amp; Gaming</span>
        {profile.isSelf && onManage && (
          <button type="button" className="socials-manage-link" onClick={onManage}>
            <Settings2 size={13} /> Manage Socials
          </button>
        )}
      </div>
      {visibility === "private" ? (
        <div className="social-private-badge"><Lock size={13} /> Socials are private</div>
      ) : visibility === "friends-only" ? (
        <div className="social-private-badge friends"><Users size={13} /> Friends-only socials — Add as a StudioFeed Friend to connect</div>
      ) : links.length === 0 ? (
        <div className="muted small">{profile.isSelf ? "No socials linked yet. Open your Phone → Socials → Manage Socials to link them." : "No shareable socials linked."}</div>
      ) : (
        <div className="social-follow-list">
          {links.map((l) => {
            const meta = socialPlatformMeta(l.platform);
            const done = Boolean(follows[keyFor(l.platform)]);
            return (
              <div key={l.platform} className="social-follow-row">
                <span className="social-follow-icon" style={{ background: SOCIAL_ICON_BG[l.platform] }}>
                  <SocialGlyph platform={l.platform} size={18} />
                </span>
                <div className="social-follow-meta">
                  <div className="social-follow-name">{meta.name}</div>
                  <div className="social-follow-handle">{meta.inputLabel && meta.category === "gaming" ? meta.inputLabel + ": " : ""}{socialHandleLabel(l)}{profile.isSelf && !l.shareable ? " · hidden from others" : ""}</div>
                </div>
                {meta.copyable && (
                  <button
                    type="button"
                    className={"social-follow-btn copy" + (copied === l.platform ? " done" : "")}
                    onClick={() => copyId(l)}
                    aria-label={"Copy " + (meta.inputLabel ?? meta.name) + " " + l.handle}
                    data-copy-id={l.platform}
                  >
                    {copied === l.platform ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy ID</>}
                  </button>
                )}
                {profile.isSelf ? (
                  <button type="button" className="social-follow-btn self" onClick={() => onFollow(profile, l)}>
                    Open
                  </button>
                ) : (
                  <button type="button" className={"social-follow-btn" + (done ? " done" : "")} onClick={() => onFollow(profile, l)}>
                    {done ? meta.doneLabel : `${meta.verb} on ${meta.name}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
