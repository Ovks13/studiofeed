import { useEffect, useState } from "react";

export type WalkthroughTarget = "backpack" | "closet" | "phone" | "map" | null;

const STEPS: { title: string; body: string; target: WalkthroughTarget; emoji: string }[] = [
  { emoji: "🏠", target: null, title: "Welcome to Your Private Studio", body: "You start in your own private room! Tap anywhere to walk, click your Studio PC desk to create 30-second tracks, and click any wall to customize your room's walls and floor." },
  { emoji: "🎒", target: "backpack", title: "Backpack — Rearrange Your Room", body: "The Backpack holds all your owned furniture (50 slots) with custom colors. Click any placed piece in your room to Move, Rotate, or Pick Up with one click." },
  { emoji: "👕", target: "closet", title: "Closet — Change Your Appearance", body: "The Closet sits right next to Backpack (only in your own Private Rooms). Open it anytime to change your Aura's hair, face, clothes, and accessories." },
  { emoji: "📱", target: "phone", title: "Phone — Shop, Music & Links", body: "Buy outfits and accessories in Clothes or new decor in Furniture using Likes (your earned and track Likes stay safe), browse the 30-second Music Feed, message Friends, and link your Social Media, Music, and Gaming accounts." },
  { emoji: "🗺️", target: "map", title: "Map & Controls — Explore 13 Live Venues", body: "Visit 13 unique venues around the world. Click chairs to sit, click the door to exit, use emotes, and chat with Auras within 1–2 units." }
];

export function RoomWalkthroughOverlay({ onFinish, onStepTarget }: { onFinish: (skipped: boolean) => void; onStepTarget: (t: WalkthroughTarget) => void }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  useEffect(() => { onStepTarget(s.target); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onStepTarget(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="walkthrough-layer" data-testid="room-walkthrough" data-step={step + 1}>
      <div className="walkthrough-card" role="dialog" aria-modal="false" aria-label="Quick Walkthrough">
        <div className="walkthrough-top">
          <span className="walkthrough-kicker">Quick Walkthrough · {step + 1} / {STEPS.length}</span>
          <button className="walkthrough-skip" data-testid="walkthrough-skip" onClick={() => onFinish(true)}>Skip</button>
        </div>
        <div className="walkthrough-title"><span className="walkthrough-emoji" aria-hidden>{s.emoji}</span>{s.title}</div>
        <p className="walkthrough-body">{s.body}</p>
        <div className="walkthrough-foot">
          <div className="walkthrough-dots">
            {STEPS.map((_, i) => <span key={i} className={"walkthrough-dot" + (i === step ? " on" : i < step ? " done" : "")} />)}
          </div>
          <div className="walkthrough-actions">
            <button className="btn-secondary" disabled={step === 0} onClick={() => setStep((n) => Math.max(0, n - 1))}>Back</button>
            <button className="btn-primary" data-testid="walkthrough-next" onClick={() => (last ? onFinish(false) : setStep((n) => n + 1))}>
              {last ? "Got it, Let's Go!" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
