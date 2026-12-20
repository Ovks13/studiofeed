import React, { useEffect, useRef } from "react";
import { Award, Crown, Heart, MapPin, MessageCircle, Music, ThumbsDown, UserPlus, Users, X } from "lucide-react";
import { drawAvatarPreview } from "../engine/IsoRenderer";
import type { PublicPlayerProfile } from "../data/PlayerProfiles";
import type { SocialLink } from "@studiofeed/shared";
import { SocialFollowList } from "./SocialFollowList";

interface PlayerProfileModalProps {
  profile: PublicPlayerProfile;
  onClose: () => void;
  onMessage?: () => void;
  onAddFriend?: () => void;
  onEditAvatar?: () => void;
  socialFollows?: Record<string, number>;
  onSocialFollow?: (profile: PublicPlayerProfile, link: SocialLink) => void;
  onManageSocials?: () => void;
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
  onEditAvatar,
  socialFollows,
  onSocialFollow,
  onManageSocials
}: PlayerProfileModalProps) {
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
                {profile.isSelf && onEditAvatar && (
                  <button type="button" className="btn-primary" onClick={onEditAvatar}>
                    Customize Character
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
