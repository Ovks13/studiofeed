import React, { useEffect, useState } from "react";
import {
  Armchair,
  ChevronLeft,
  Disc3,
  Heart,
  MessageCircle,
  Music,
  Settings2,
  Shirt,
  UserRound,
  Wifi,
  X
} from "lucide-react";
import { SOCIAL_PLATFORMS, SocialLink, SocialPlatform } from "@studiofeed/shared";
import { SOCIAL_ICON_BG, SocialGlyph } from "./SocialIcons";

export type PhoneStyle = "iphone" | "android";
export type PhoneAppId = "home" | "feed" | "contacts" | "text" | "chair" | "shirt" | "music" | "socials";

function formatLocalTime(): string {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes().toString().padStart(2, "0");
  const hr12 = h % 12 === 0 ? 12 : h % 12;
  return `${hr12}:${m}`;
}

function formatLocalDate(): string {
  const now = new Date();
  return now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

interface AppMeta {
  id: Exclude<PhoneAppId, "home">;
  label: string;
  subtitle: string;
  accent: string;
  icon: React.ReactNode;
}

const PHONE_APPS: AppMeta[] = [
  {
    id: "feed",
    label: "Feed",
    subtitle: "30s Music Feed",
    accent: "feed",
    icon: <Disc3 size={26} strokeWidth={2.2} />
  },
  {
    id: "contacts",
    label: "Friends",
    subtitle: "Friends & Profiles",
    accent: "contacts",
    icon: <UserRound size={26} strokeWidth={2.2} />
  },
  {
    id: "text",
    label: "Messenger",
    subtitle: "Direct Messages",
    accent: "text",
    icon: <MessageCircle size={26} strokeWidth={2.2} />
  },
  {
    id: "chair",
    label: "Furniture",
    subtitle: "Furniture Store",
    accent: "chair",
    icon: <Armchair size={26} strokeWidth={2.2} />
  },
  {
    id: "shirt",
    label: "Clothes",
    subtitle: "Clothes & Accessories",
    accent: "shirt",
    icon: <Shirt size={26} strokeWidth={2.2} />
  },
  {
    id: "music",
    label: "Music",
    subtitle: "Tunes",
    accent: "music",
    icon: <Music size={26} strokeWidth={2.2} />
  }
];

const APP_TITLES: Record<Exclude<PhoneAppId, "home">, string> = {
  feed: "Music Feed",
  contacts: "Friends",
  text: "Messenger",
  chair: "Furniture",
  shirt: "Clothes",
  music: "Music",
  socials: "Social Links & Privacy"
};

export function PhoneFrameModal({
  phoneStyle,
  onChangeStyle,
  phoneApp,
  onChangeApp,
  likes,
  unreadDms,
  onlineFriendsCount,
  onClose,
  socialLinks,
  onSocialApp,
  onManageSocials,
  children
}: {
  phoneStyle: PhoneStyle;
  onChangeStyle: (style: PhoneStyle) => void;
  phoneApp: PhoneAppId;
  onChangeApp: (app: PhoneAppId) => void;
  likes: number;
  unreadDms: number;
  onlineFriendsCount: number;
  onClose: () => void;
  socialLinks: SocialLink[];
  /** Tapping a social app icon on the home screen (direct launch if linked, otherwise link/open screen). */
  onSocialApp: (platform: SocialPlatform) => void;
  onManageSocials: () => void;
  children: React.ReactNode;
}) {
  const [clock, setClock] = useState(formatLocalTime);
  const [dateStr, setDateStr] = useState(formatLocalDate);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatLocalTime());
      setDateStr(formatLocalDate());
    }, 15000);
    return () => clearInterval(id);
  }, []);

  const isIos = phoneStyle === "iphone";
  const isHome = phoneApp === "home";

  const handleHomeAction = () => {
    if (!isHome) {
      onChangeApp("home");
    } else {
      onClose();
    }
  };

  const handleAndroidBack = () => {
    if (!isHome) {
      onChangeApp("home");
    } else {
      onClose();
    }
  };

  const handleAndroidRecents = () => {
    const order: PhoneAppId[] = ["home", "feed", "contacts", "text", "chair", "shirt", "music", "socials"];
    const next = order[(order.indexOf(phoneApp) + 1) % order.length];
    onChangeApp(next);
  };

  const dockApps: Exclude<PhoneAppId, "home">[] = ["feed", "contacts", "text", "chair"];

  return (
    <div
      className="modal-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={"phone-chassis " + (isIos ? "ios" : "android")}
        role="dialog"
        aria-modal="true"
        aria-label="StudioFeed Smartphone"
      >
        {/* Side hardware buttons */}
        <span className="phone-hw-btn vol-up" aria-hidden="true" />
        <span className="phone-hw-btn vol-down" aria-hidden="true" />
        <span className="phone-hw-btn power" aria-hidden="true" />

        {/* Inner Display Screen */}
        <div className={"phone-screen" + (isHome ? " is-home" : "")}>
          {/* Status Bar */}
          <div className="phone-status-bar">
            <span className="phone-clock">{clock}</span>

            {/* Center Cutout: Dynamic Island (iOS) vs Punch-Hole Camera (Android) */}
            {isIos ? (
              <div className="phone-dynamic-island" aria-hidden="true">
                <span className="phone-island-sensor" />
                <span className="phone-island-lens" />
              </div>
            ) : (
              <div className="phone-punch-hole" aria-hidden="true">
                <span className="phone-punch-lens" />
              </div>
            )}

            <div className="phone-status-icons" aria-hidden="true">
              {/* Signal bars */}
              <svg width="15" height="11" viewBox="0 0 15 11" fill="currentColor">
                <rect x="0" y="7.5" width="2.4" height="3.5" rx="0.8" />
                <rect x="3.8" y="5.2" width="2.4" height="5.8" rx="0.8" />
                <rect x="7.6" y="2.8" width="2.4" height="8.2" rx="0.8" />
                <rect x="11.4" y="0.5" width="2.4" height="10.5" rx="0.8" />
              </svg>
              <Wifi size={12} strokeWidth={2.4} />
              {/* Battery */}
              <span className="phone-battery">
                <span className="phone-battery-fill" />
              </span>
            </div>
          </div>

          {/* Phone Top Controls Row */}
          <div className="phone-app-header">
            <div className="phone-brand-row">
              {isHome ? (
                <div className="phone-brand-title">
                  <span>StudioFeed</span>
                  <span className="likes-inline">
                    <Heart size={12} fill="#f43f5e" color="#f43f5e" /> {likes.toLocaleString()}
                  </span>
                </div>
              ) : (
                <div className="phone-open-app-bar">
                  <button
                    type="button"
                    className="phone-home-back-btn"
                    onClick={() => onChangeApp("home")}
                    aria-label="Back to Home Screen"
                  >
                    <ChevronLeft size={16} />
                    <span>Home</span>
                  </button>
                  <span className="phone-open-app-title">{APP_TITLES[phoneApp]}</span>
                </div>
              )}

              <div className="phone-header-controls">
                {!isHome && (
                  <span className="likes-inline compact" title="Spendable Likes">
                    <Heart size={11} fill="#f43f5e" color="#f43f5e" /> {likes.toLocaleString()}
                  </span>
                )}
                <div className="phone-style-switcher" role="group" aria-label="Phone Style">
                  <button
                    type="button"
                    className={"phone-style-btn" + (isIos ? " active" : "")}
                    onClick={() => onChangeStyle("iphone")}
                  >
                    iPhone
                  </button>
                  <button
                    type="button"
                    className={"phone-style-btn" + (!isIos ? " active" : "")}
                    onClick={() => onChangeStyle("android")}
                  >
                    Android
                  </button>
                </div>
                <button type="button" className="phone-close-btn" onClick={onClose} aria-label="Close Phone">
                  <X size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Main Screen Body: Smartphone Home Screen OR Active App */}
          {isHome ? (
            <div className={"phone-home-screen " + (isIos ? "ios" : "android")}>
              {/* Clock & Likes Widget */}
              <div className="phone-home-widget">
                <div className="phone-home-date">{dateStr}</div>
                <div className="phone-home-big-clock">{clock}</div>
                <div className="phone-home-widget-pills">
                  <span className="phone-widget-pill">
                    <Heart size={12} fill="#f43f5e" color="#f43f5e" /> {likes.toLocaleString()} Likes
                  </span>
                  <span className="phone-widget-pill">
                    <span className="status-dot on" /> {onlineFriendsCount} Friends Online
                  </span>
                </div>
              </div>

              {/* App Icon Grid */}
              <div className="phone-app-grid" role="navigation" aria-label="Phone Apps">
                {PHONE_APPS.map((app) => {
                  const badge = app.id === "text" && unreadDms > 0 ? unreadDms : 0;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      className="phone-app-tile"
                      onClick={() => onChangeApp(app.id)}
                      aria-label={app.label + " — " + app.subtitle}
                    >
                      <span className={"phone-app-icon " + app.accent + (isIos ? " ios" : " android")}>
                        {app.icon}
                        {badge > 0 && (
                          <span className="phone-app-badge">{badge > 99 ? "99+" : badge}</span>
                        )}
                      </span>
                      <span className="phone-app-label">{app.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Socials section: direct-launch social media apps + privacy manager */}
              <div className="phone-socials-section" aria-label="Social Media">
                <div className="phone-socials-head">
                  <span className="phone-socials-title">Social Media</span>
                  <button type="button" className="phone-socials-manage" onClick={onManageSocials} aria-label="Manage Socials and Privacy">
                    <Settings2 size={13} /> Manage Links
                  </button>
                </div>
                <div className="phone-socials-grid">
                  {SOCIAL_PLATFORMS.filter((m) => m.category !== "gaming" && m.category !== "music").map((meta) => {
                    const linked = socialLinks.some((l) => l.platform === meta.id);
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        className={"phone-app-tile phone-social-tile" + (linked ? " linked" : "")}
                        onClick={() => onSocialApp(meta.id)}
                        aria-label={linked ? `Open your ${meta.name} profile` : `${meta.name} — link your account or open ${meta.name}`}
                        title={linked ? `Open your ${meta.name}` : `Link ${meta.name}`}
                        data-social-app={meta.id}
                      >
                        <span className={"phone-app-icon phone-social-icon " + meta.id + (isIos ? " ios" : " android")} style={{ background: SOCIAL_ICON_BG[meta.id] }}>
                          <SocialGlyph platform={meta.id} size={24} />
                          {linked && <span className="phone-social-linked-dot" aria-hidden="true" />}
                        </span>
                        <span className="phone-app-label">{meta.name}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="phone-socials-head phone-gaming-head phone-music-head">
                  <span className="phone-socials-title">Music</span>
                </div>
                <div className="phone-socials-grid phone-gaming-grid phone-music-grid" aria-label="Music accounts">
                  {SOCIAL_PLATFORMS.filter((m) => m.category === "music").map((meta) => {
                    const linked = socialLinks.some((l) => l.platform === meta.id);
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        className={"phone-app-tile phone-social-tile" + (linked ? " linked" : "")}
                        onClick={() => onSocialApp(meta.id)}
                        aria-label={linked ? `Open your ${meta.name} profile` : `${meta.name} — link your account or open ${meta.name}`}
                        title={linked ? `Open your ${meta.name}` : `Link ${meta.name}`}
                        data-social-app={meta.id}
                      >
                        <span className={"phone-app-icon phone-social-icon " + meta.id + (isIos ? " ios" : " android")} style={{ background: SOCIAL_ICON_BG[meta.id] }}>
                          <SocialGlyph platform={meta.id} size={24} />
                          {linked && <span className="phone-social-linked-dot" aria-hidden="true" />}
                        </span>
                        <span className="phone-app-label">{meta.name}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="phone-socials-head phone-gaming-head">
                  <span className="phone-socials-title">Gaming</span>
                </div>
                <div className="phone-socials-grid phone-gaming-grid" aria-label="Gaming accounts">
                  {SOCIAL_PLATFORMS.filter((m) => m.category === "gaming").map((meta) => {
                    const linked = socialLinks.some((l) => l.platform === meta.id);
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        className={"phone-app-tile phone-social-tile" + (linked ? " linked" : "")}
                        onClick={() => onSocialApp(meta.id)}
                        aria-label={linked ? `Open your ${meta.name} profile` : `${meta.name} — link your account or open ${meta.name}`}
                        title={linked ? `Open your ${meta.name}` : `Link ${meta.name}`}
                        data-social-app={meta.id}
                      >
                        <span className={"phone-app-icon phone-social-icon " + meta.id + (isIos ? " ios" : " android")} style={{ background: SOCIAL_ICON_BG[meta.id] }}>
                          <SocialGlyph platform={meta.id} size={24} />
                          {linked && <span className="phone-social-linked-dot" aria-hidden="true" />}
                        </span>
                        <span className="phone-app-label">{meta.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Page Dots */}
              <div className="phone-page-dots" aria-hidden="true">
                <span className="active" />
                <span />
              </div>

              {/* Smartphone Bottom Dock */}
              <div className={"phone-dock " + (isIos ? "ios" : "android")}>
                {dockApps.map((id) => {
                  const app = PHONE_APPS.find((a) => a.id === id)!;
                  const badge = id === "text" && unreadDms > 0 ? unreadDms : 0;
                  return (
                    <button
                      key={id}
                      type="button"
                      className="phone-dock-btn"
                      onClick={() => onChangeApp(id)}
                      aria-label={"Open " + app.label}
                      title={app.label}
                    >
                      <span className={"phone-app-icon sm " + app.accent + (isIos ? " ios" : " android")}>
                        {app.icon}
                        {badge > 0 && (
                          <span className="phone-app-badge">{badge > 99 ? "99+" : badge}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="phone-screen-body">{children}</div>
          )}

          {/* Bottom Hardware / System Nav */}
          {isIos ? (
            <div
              className="phone-ios-home-area"
              onClick={handleHomeAction}
              title={isHome ? "Close Phone" : "Return to Home Screen"}
            >
              <span className="phone-ios-home-pill" />
            </div>
          ) : (
            <div className="phone-android-nav" role="navigation" aria-label="Android Navigation">
              <button
                type="button"
                className="android-nav-btn"
                onClick={handleAndroidBack}
                aria-label="Back"
                title={isHome ? "Close" : "Back to Home"}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M11.5 2.5L4.5 8L11.5 13.5V2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                className="android-nav-btn"
                onClick={handleHomeAction}
                aria-label="Home"
                title={isHome ? "Close Phone" : "Home Screen"}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.7" />
                </svg>
              </button>
              <button
                type="button"
                className="android-nav-btn"
                onClick={handleAndroidRecents}
                aria-label="Switch App"
                title="Switch App"
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <rect x="3" y="3" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.7" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
