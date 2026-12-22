import React, { useEffect, useRef, useState } from "react";
import {
  Award,
  Ban,
  Crown,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Music,
  ShieldAlert,
  ThumbsDown,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X
} from "lucide-react";
import { drawAvatarPreview } from "../engine/IsoRenderer";
import type { PublicPlayerProfile } from "../data/PlayerProfiles";
import type { SocialLink } from "@studiofeed/shared";
import { SocialFollowList } from "./SocialFollowList";

const REPORT_REASONS = ["Spam", "Harassment", "Inappropriate Name", "Other"] as const;

interface PlayerProfileModalProps {
  profile: PublicPlayerProfile;
  onClose: () => void;
  onMessage?: () => void;
  onAddFriend?: () => void;
  inOwnPrivateRoom?: boolean;
  onEditAvatar?: () => void;
  onGoToOwnRoom?: () => void;
  socialFollows?: Record<string, number>;
  onSocialFollow?: (profile: PublicPlayerProfile, link: SocialLink) => void;
  onManageSocials?: () => void;
  /** Local moderation */
  isMuted?: boolean;
  isBlocked?: boolean;
  onToggleMute?: (profile: PublicPlayerProfile) => void;
  onToggleBlock?: (profile: PublicPlayerProfile) => void;
  onReport?: (profile: PublicPlayerProfile, reason: string, details: string) => void;
  /** Founder-only public venue moderation (STRICTLY Ovks) */
  viewerIsFounder?: boolean;
  inPublicVenue?: boolean;
  isVenueMuted?: boolean;
  onFounderVenueMute?: (profile: PublicPlayerProfile) => void;
  onFounderRemoveFromVenue?: (profile: PublicPlayerProfile) => void;
}

function MiniAvatar({ profile }: { profile: PublicPlayerProfile }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawAvatarPreview(ref.current, profile.avatar, "S");
  }, [profile.avatar]);
  return <canvas ref={ref} width={112} height={140} className="profile-avatar-canvas" />;
}

export function PlayerProfileModal({
  profile,
  onClose,
  onMessage,
  onAddFriend,
  inOwnPrivateRoom = false,
  onEditAvatar,
  onGoToOwnRoom,
  socialFollows,
  onSocialFollow,
  onManageSocials,
  isMuted = false,
  isBlocked = false,
  onToggleMute,
  onToggleBlock,
  onReport,
  viewerIsFounder = false,
  inPublicVenue = false,
  isVenueMuted = false,
  onFounderVenueMute,
  onFounderRemoveFromVenue
}: PlayerProfileModalProps) {
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [reported, setReported] = useState(false);

  const submitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onReport) return;
    onReport(profile, reportReason, reportDetails.trim());
    setReported(true);
    setReportOpen(false);
    setReportDetails("");
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal profile-card-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title">
            <Users size={18} color="#38bdf8" />
            <h3>Player Profile</h3>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="profile-hero">
            <div className="profile-avatar-frame">
              <MiniAvatar profile={profile} />
            </div>
            <div className="profile-hero-info">
              <div className="profile-name-row">
                <h4>{profile.displayName}</h4>
                {profile.isFounder && (
                  <span className="founder-badge">
                    <Crown size={12} /> FOUNDER
                  </span>
                )}
                {profile.isSelf && <span className="self-badge">You</span>}
              </div>
              <div className="profile-where">
                <MapPin size={13} color="#38bdf8" />
                <span>{profile.where}</span>
              </div>

              <div className="profile-stats-grid">
                <div className="profile-stat-box">
                  <div className="profile-stat-label">
                    <Users size={13} color="#38bdf8" /> Friends
                  </div>
                  <div className="profile-stat-value">
                    {profile.friendsCount.toLocaleString()}
                  </div>
                </div>
                <div className="profile-stat-box">
                  <div className="profile-stat-label">
                    <Heart size={13} fill="#f43f5e" color="#f43f5e" /> All Track Likes
                  </div>
                  <div className="profile-stat-value">
                    {profile.totalTrackLikes.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="profile-action-row">
                {profile.isSelf && inOwnPrivateRoom && onEditAvatar && (
                  <button type="button" className="btn-primary" onClick={onEditAvatar} data-testid="profile-open-closet-btn">
                    Open Closet
                  </button>
                )}
                {profile.isSelf && !inOwnPrivateRoom && onGoToOwnRoom && (
                  <button type="button" className="btn-secondary" onClick={onGoToOwnRoom} data-testid="profile-go-room-closet-btn">
                    Go to My Room to Open Closet
                  </button>
                )}
                {!profile.isSelf && profile.isFriend && onMessage && (
                  <button type="button" className="btn-primary" onClick={onMessage}>
                    <MessageCircle size={14} /> Send Text DM
                  </button>
                )}
                {!profile.isSelf && !profile.isFriend && onAddFriend && (
                  <button type="button" className="btn-primary" onClick={onAddFriend}>
                    <UserPlus size={14} /> Add Friend
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Safety & Moderation actions for other Auras */}
          {!profile.isSelf && (onToggleMute || onReport || onToggleBlock) && (
            <div className="profile-mod-section">
              <div className="profile-mod-row">
                {onToggleMute && (
                  <button
                    type="button"
                    className={"profile-mod-btn" + (isMuted ? " active" : "")}
                    onClick={() => onToggleMute(profile)}
                  >
                    {isMuted ? <Volume2 size={13} /> : <VolumeX size={13} />}
                    <span>{isMuted ? "Unmute" : "Mute"}</span>
                  </button>
                )}
                {onReport && (
                  <button
                    type="button"
                    className={"profile-mod-btn" + (reportOpen || reported ? " warn" : "")}
                    onClick={() => setReportOpen((v) => !v)}
                  >
                    <Flag size={13} />
                    <span>{reported ? "Reported ✓" : "Report"}</span>
                  </button>
                )}
                {onToggleBlock && (
                  <button
                    type="button"
                    className={"profile-mod-btn" + (isBlocked ? " danger" : "")}
                    onClick={() => onToggleBlock(profile)}
                  >
                    <Ban size={13} />
                    <span>{isBlocked ? "Unblock" : "Block"}</span>
                  </button>
                )}
              </div>

              {reportOpen && (
                <form className="profile-report-panel" onSubmit={submitReport}>
                  <div className="profile-report-title">Report {profile.displayName}</div>
                  <div className="profile-report-reasons">
                    {REPORT_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={"profile-reason-chip" + (reportReason === r ? " active" : "")}
                        onClick={() => setReportReason(r)}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    className="field-input"
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    maxLength={160}
                    placeholder="Optional note (e.g. chat spam)..."
                  />
                  <div className="profile-report-actions">
                    <button type="button" className="btn-secondary" onClick={() => setReportOpen(false)}>Cancel</button>
                    <button type="submit" className="btn-primary">Submit Report</button>
                  </div>
                </form>
              )}

              {/* Founder-Only Public Venue Moderation (strictly Ovks) */}
              {viewerIsFounder && inPublicVenue && (onFounderVenueMute || onFounderRemoveFromVenue) && (
                <div className="profile-founder-mod">
                  <div className="profile-founder-mod-head">
                    <Crown size={12} color="#fbbf24" /> Founder Venue Controls
                  </div>
                  <div className="profile-mod-row">
                    {onFounderVenueMute && (
                      <button
                        type="button"
                        className={"profile-mod-btn founder" + (isVenueMuted ? " active" : "")}
                        onClick={() => onFounderVenueMute(profile)}
                      >
                        <ShieldAlert size={13} />
                        <span>{isVenueMuted ? "Unmute in Venue" : "Venue Mute"}</span>
                      </button>
                    )}
                    {onFounderRemoveFromVenue && (
                      <button
                        type="button"
                        className="profile-mod-btn danger"
                        onClick={() => onFounderRemoveFromVenue(profile)}
                      >
                        <UserMinus size={13} />
                        <span>Remove from Venue</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {onSocialFollow && (
            <SocialFollowList
              profile={profile}
              follows={socialFollows ?? {}}
              onFollow={onSocialFollow}
              onManage={onManageSocials}
            />
          )}

          <div className="profile-section">
            <div className="profile-section-head">
              <span><Award size={14} color="#fbbf24" /> Unlocked Plaques</span>
              <span className="muted small">{profile.unlockedPlaques.length}/12</span>
            </div>
            {profile.unlockedPlaques.length === 0 ? (
              <div className="muted small">No wall plaques unlocked yet.</div>
            ) : (
              <div className="profile-plaque-chips">
                {profile.unlockedPlaques.map((pl) => (
                  <span
                    key={pl.id}
                    className="profile-plaque-chip"
                    style={{ borderColor: pl.frameColor, color: pl.secondaryColor }}
                    title={pl.description}
                  >
                    <span className="plaque-dot" style={{ background: pl.primaryColor }} />
                    {pl.shortName}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="profile-section">
            <div className="profile-section-head">
              <span><Music size={14} color="#a855f7" /> Tracks ({profile.tracks.length})</span>
              <span className="muted small">Combined Likes: {profile.totalTrackLikes.toLocaleString()}</span>
            </div>
            {profile.tracks.length === 0 ? (
              <div className="muted small">No tracks published yet.</div>
            ) : (
              <div className="profile-track-list">
                {profile.tracks.map((trk) => (
                  <div key={trk.id} className="profile-track-row">
                    <div>
                      <div className="profile-track-title">{trk.title}</div>
                      <div className="muted small">{trk.genre}</div>
                    </div>
                    <div className="profile-track-votes">
                      <span className="track-likes-pill">
                        <Heart size={12} fill="#f43f5e" color="#f43f5e" /> {trk.likes.toLocaleString()}
                      </span>
                      {trk.downvotes > 0 && (
                        <span className="track-dislikes-pill" title="Dislikes deducted from likes">
                          <ThumbsDown size={11} /> {trk.downvotes}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
