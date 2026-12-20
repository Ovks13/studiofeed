import React, { useEffect, useState } from "react";
import { Heart, Music, Settings, ShoppingBag, Users, Wifi, X } from "lucide-react";

export type PhoneStyle = "iphone" | "android";
export type PhoneTab = "friends" | "music" | "shop" | "avatar";

function formatLocalTime(): string {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes().toString().padStart(2, "0");
  const hr12 = h % 12 === 0 ? 12 : h % 12;
  return `${hr12}:${m}`;
}

export function PhoneFrameModal({
  phoneStyle,
  onChangeStyle,
  phoneTab,
  onChangeTab,
  likes,
  onClose,
  children
}: {
  phoneStyle: PhoneStyle;
  onChangeStyle: (style: PhoneStyle) => void;
  phoneTab: PhoneTab;
  onChangeTab: (tab: PhoneTab) => void;
  likes: number;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [clock, setClock] = useState(formatLocalTime);

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatLocalTime()), 15000);
    return () => clearInterval(id);
  }, []);

  const isIos = phoneStyle === "iphone";

  const handleAndroidBack = () => {
    if (phoneTab !== "friends") {
      onChangeTab("friends");
    } else {
      onClose();
    }
  };

  const handleAndroidRecents = () => {
    const order: PhoneTab[] = ["friends", "music", "shop", "avatar"];
    const next = order[(order.indexOf(phoneTab) + 1) % order.length];
    onChangeTab(next);
  };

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
        <div className="phone-screen">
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

          {/* Phone App Header + Style Switcher */}
          <div className="phone-app-header">
            <div className="phone-brand-row">
              <div className="phone-brand-title">
                <span>StudioFeed</span>
                <span className="likes-inline">
                  <Heart size={12} fill="#f43f5e" color="#f43f5e" /> {likes}
                </span>
              </div>

              <div className="phone-header-controls">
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
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* App Navigation Tabs */}
            <div className={"phone-tabs " + (isIos ? "ios" : "android")}>
              {([
                ["friends", "Friends", <Users size={14} key="u" />],
                ["music", "Music", <Music size={14} key="m" />],
                ["shop", "Shop", <ShoppingBag size={14} key="s" />],
                ["avatar", "Avatar", <Settings size={14} key="a" />]
              ] as const).map(([id, label, ic]) => (
                <button
                  key={id}
                  type="button"
                  className={"phone-tab-btn" + (phoneTab === id ? " active" : "")}
                  onClick={() => onChangeTab(id)}
                >
                  {ic}
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable App Content */}
          <div className="phone-screen-body">{children}</div>

          {/* Bottom Hardware / System Nav */}
          {isIos ? (
            <div className="phone-ios-home-area" onClick={onClose} title="Close Phone">
              <span className="phone-ios-home-pill" />
            </div>
          ) : (
            <div className="phone-android-nav" role="navigation" aria-label="Android Navigation">
              <button
                type="button"
                className="android-nav-btn"
                onClick={handleAndroidBack}
                aria-label="Back"
                title="Back"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <path d="M11.5 2.5L4.5 8L11.5 13.5V2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                </svg>
              </button>
              <button
                type="button"
                className="android-nav-btn"
                onClick={onClose}
                aria-label="Home"
                title="Home (Close)"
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
