import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, CheckCheck, MessageCirclePlus, Send, X } from "lucide-react";
import type { PhoneStyle } from "./PhoneFrameModal";

export interface MessengerFriend {
  id: string;
  name: string;
  online: boolean;
  where: string;
}

export interface DmMessage {
  id: string;
  from: "me" | "them";
  text: string;
  at: number;
  status?: "sent" | "read";
}

export type DmThreads = Record<string, DmMessage[]>;

export const DM_STORAGE_KEY = "studiofeed.dms.v1";

const FRIEND_COLORS = ["#f472b6", "#38bdf8", "#a78bfa", "#fbbf24", "#34d399", "#fb7185", "#22d3ee", "#f97316"];

export function friendColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return FRIEND_COLORS[h % FRIEND_COLORS.length];
}

const HOUR = 3600_000;

/** Seed a few friendly starter conversations so the inbox looks alive on first open. */
export function seedThreads(friends: MessengerFriend[], now = Date.now()): DmThreads {
  const openers: Record<string, string[]> = {
    maya: ["Hey! The Bangkok night market set was unreal tonight 🌃", "You coming by later?"],
    devon: ["Berghain-style basement vibes in Berlin rn. Bring a new beat!"],
    sora: ["Sunset terrace in Ibiza is packed 😎 Save me a spot on the dance floor?"],
    priya: ["Ruin bar in Budapest tonight! The courtyard DJ is amazing."]
  };
  const out: DmThreads = {};
  friends.forEach((f, i) => {
    const lines = openers[f.id];
    if (!lines) return;
    out[f.id] = lines.map((text, j) => ({
      id: "seed-" + f.id + "-" + j,
      from: "them" as const,
      text,
      at: now - (i + 1) * 2.3 * HOUR + j * 4 * 60_000
    }));
  });
  return out;
}

export function loadThreads(friends: MessengerFriend[]): { threads: DmThreads; unread: Record<string, number>; seeded: boolean } {
  try {
    const raw = localStorage.getItem(DM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { threads?: DmThreads; unread?: Record<string, number> };
      return { threads: parsed.threads ?? {}, unread: parsed.unread ?? {}, seeded: true };
    }
  } catch {
    /* ignore corrupt storage */
  }
  const threads = seedThreads(friends);
  const unread: Record<string, number> = {};
  for (const id of Object.keys(threads)) unread[id] = threads[id].length;
  return { threads, unread, seeded: false };
}

export function saveThreads(threads: DmThreads, unread: Record<string, number>) {
  try {
    localStorage.setItem(DM_STORAGE_KEY, JSON.stringify({ threads, unread }));
  } catch {
    /* storage unavailable */
  }
}

function fmtTime(at: number): string {
  const d = new Date(at);
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, "0");
  return (h % 12 === 0 ? 12 : h % 12) + ":" + m + (h >= 12 ? " PM" : " AM");
}

function fmtListTime(at: number): string {
  const diff = Date.now() - at;
  if (diff < 60_000) return "now";
  if (diff < HOUR) return Math.floor(diff / 60_000) + "m";
  const d = new Date(at);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return fmtTime(at);
  if (diff < 6 * 24 * HOUR) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "numeric", day: "numeric" });
}

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

/** Context-aware, in-character replies. */
export function npcReply(friend: MessengerFriend, userText: string, turn: number): string {
  const t = userText.toLowerCase();
  const name = friend.name;
  const seed = userText.length * 7 + turn * 13 + name.length;
  const place = friend.online ? friend.where : "home studio";
  if (/\b(hi|hey|hello|yo|sup|hola)\b/.test(t)) {
    return pick([
      "Hey hey! Great to hear from you 😄",
      "Yo! What's up? " + (friend.online ? "I'm at " + place + " right now." : "Just chilling offline for a bit."),
      "Hiii! Perfect timing, I was just thinking about your last track."
    ], seed);
  }
  if (/(beat|track|song|music|mix|drop|bass|bpm)/.test(t)) {
    return pick([
      "Ooh send it over! I want to hear that track on the big speakers 🔊",
      "That sounds fire. Play it live on stage next time, I'll vote ❤️",
      "Love it. We should collab on a beat — you on drums, me on synths?"
    ], seed);
  }
  if (/(where|come|meet|join|hang|party|club|tonight)/.test(t)) {
    return friend.online
      ? pick(["I'm at " + place + " — tap Join on my name in Friends and come through!", "Come meet me at " + place + "! The dance floor is heating up 💃"], seed)
      : "I'm offline right now, but let's link up at a venue later tonight!";
  }
  if (/(like|likes|❤️|heart)/.test(t)) {
    return pick(["I'll drop some Likes on your next track for sure ❤️", "Your room deserves more Likes honestly, the furniture is so good."], seed);
  }
  if (/(room|furniture|decor|sofa|couch|chair|divider)/.test(t)) {
    return pick([
      "Ooh, redecorating? Check the Furniture Store on your phone — the velvet booth is gorgeous.",
      "I just grabbed a mid-century lamp for my room. Highly recommend ✨"
    ], seed);
  }
  if (/(lol|haha|😂|lmao)/.test(t)) return pick(["Hahaha right?! 😂", "Lol you're too funny."], seed);
  if (/\?/.test(t)) {
    return pick([
      "Hmm good question! I'd say yes — what do you think?",
      "Honestly not sure, but let's figure it out together when we hang.",
      "Definitely! Let me know when and I'm in."
    ], seed);
  }
  if (/(bye|later|gtg|gn|night)/.test(t)) return pick(["See you later! 👋", "Catch you on the dance floor!"], seed);
  if (/(thanks|thank you|ty)/.test(t)) return "Anytime! That's what friends are for 😊";
  return pick([
    "Totally agree! Tell me more.",
    "Haha nice. " + (friend.online ? "Wish you were here at " + place + "." : "I'll be back online soon."),
    "Ooh okay okay, I'm listening 👀",
    "Love that for you! Anything new in your studio?"
  ], seed);
}

function Avatar({ friend, size = 40, showDot = true }: { friend: MessengerFriend; size?: number; showDot?: boolean }) {
  return (
    <span className="dm-avatar" style={{ width: size, height: size, background: friendColor(friend.id), fontSize: Math.round(size * 0.42) }}>
      {friend.name.slice(0, 1).toUpperCase()}
      {showDot && <span className={"dm-avatar-dot" + (friend.online ? " on" : "")} />}
    </span>
  );
}

export function MessengerApp({
  phoneStyle,
  friends,
  blockedIds,
  threads,
  unread,
  activeFriendId,
  onOpenThread,
  onCloseThread,
  onSend,
  onDeleteThread
}: {
  phoneStyle: PhoneStyle;
  friends: MessengerFriend[];
  blockedIds: string[];
  threads: DmThreads;
  unread: Record<string, number>;
  activeFriendId: string | null;
  onOpenThread: (id: string) => void;
  onCloseThread: () => void;
  onSend: (friendId: string, text: string) => void;
  onDeleteThread: (friendId: string) => void;
}) {
  const isIos = phoneStyle === "iphone";
  const [draft, setDraft] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const available = useMemo(
    () => friends.filter((f) => !blockedIds.includes(f.id) && !blockedIds.includes(f.name.toLowerCase())),
    [friends, blockedIds]
  );

  const active = activeFriendId ? available.find((f) => f.id === activeFriendId) ?? null : null;
  const activeMsgs = active ? threads[active.id] ?? [] : [];
  const lastThemTyping = activeMsgs.length > 0 && activeMsgs[activeMsgs.length - 1].from === "me";
  const [typing, setTyping] = useState(false);

  // Show "typing…" indicator while we wait for the friend reply.
  useEffect(() => {
    if (!active || !lastThemTyping) {
      setTyping(false);
      return;
    }
    const last = activeMsgs[activeMsgs.length - 1];
    if (Date.now() - last.at > 4000) {
      setTyping(false);
      return;
    }
    const t1 = window.setTimeout(() => setTyping(true), 250);
    return () => window.clearTimeout(t1);
  }, [active?.id, activeMsgs.length, lastThemTyping]);

  useEffect(() => {
    setDraft("");
  }, [activeFriendId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeMsgs.length, typing, activeFriendId]);

  const conversations = available
    .filter((f) => (threads[f.id] ?? []).length > 0)
    .map((f) => {
      const msgs = threads[f.id];
      return { f, last: msgs[msgs.length - 1], unread: unread[f.id] ?? 0 };
    })
    .sort((a, b) => b.last.at - a.last.at);

  const submit = () => {
    const text = draft.trim();
    if (!text || !active) return;
    onSend(active.id, text);
    setDraft("");
  };

  const cls = isIos ? "ios" : "android";

  if (active) {
    return (
      <div className={"dm-app dm-thread " + cls}>
        <div className="dm-thread-header">
          <button type="button" className="dm-back-btn" onClick={onCloseThread} aria-label="Back to conversations">
            <ArrowLeft size={18} />
            {isIos && conversations.length > 0 && <span className="dm-back-label">Chats</span>}
          </button>
          <Avatar friend={active} size={32} />
          <div className="dm-thread-title">
            <b>{active.name}</b>
            <span className="muted small">{typing ? "typing…" : active.online ? "Active now · " + active.where : "Offline"}</span>
          </div>
        </div>

        <div className="dm-messages" ref={scrollRef}>
          {activeMsgs.length === 0 && (
            <div className="dm-empty-thread">
              <Avatar friend={active} size={56} showDot={false} />
              <b>{active.name}</b>
              <span className="muted small">{active.online ? active.where : "Offline"}</span>
              <span className="muted small">Say hi to start the conversation!</span>
            </div>
          )}
          {activeMsgs.map((m, i) => {
            const prev = activeMsgs[i - 1];
            const showTime = !prev || m.at - prev.at > 15 * 60_000;
            const mine = m.from === "me";
            const isLastMine = mine && !activeMsgs.slice(i + 1).some((x) => x.from === "me");
            return (
              <React.Fragment key={m.id}>
                {showTime && <div className="dm-time-sep">{(() => { const lt = fmtListTime(m.at); const ft = fmtTime(m.at); return lt === "now" || lt === ft ? ft : lt + " · " + ft; })()}</div>}
                <div className={"dm-row " + (mine ? "me" : "them")}>
                  {!mine && <Avatar friend={active} size={24} showDot={false} />}
                  <div className="dm-bubble-wrap">
                    <div className={"dm-bubble " + (mine ? "me" : "them")}>{m.text}</div>
                    {isLastMine && (
                      <div className="dm-receipt">
                        {m.status === "read" ? <><CheckCheck size={11} /> Read · {fmtTime(m.at)}</> : <><Check size={11} /> Sent · {fmtTime(m.at)}</>}
                      </div>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
          {typing && (
            <div className="dm-row them">
              <Avatar friend={active} size={24} showDot={false} />
              <div className="dm-bubble them dm-typing" aria-label={active.name + " is typing"}>
                <i /><i /><i />
              </div>
            </div>
          )}
        </div>

        <form
          className="dm-compose"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            className="dm-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={isIos ? "iMessage" : "Message " + active.name}
            aria-label={"Message " + active.name}
            maxLength={400}
          />
          <button type="submit" className="dm-send-btn" disabled={!draft.trim()} aria-label="Send">
            <Send size={15} />
          </button>
        </form>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const filtered = conversations.filter((c) => !q || c.f.name.toLowerCase().includes(q));
  const unreadTotal = conversations.reduce((a, c) => a + c.unread, 0);

  return (
    <div className={"dm-app dm-list " + cls}>
      <div className="dm-list-header">
        <div>
          <h3 className="dm-title">{isIos ? "Messages" : "Chats"}</h3>
          <span className="muted small">
            {conversations.length} conversation{conversations.length === 1 ? "" : "s"}{unreadTotal > 0 ? " · " + unreadTotal + " unread" : ""}
          </span>
        </div>
        <button
          type="button"
          className={"dm-new-btn" + (pickerOpen ? " open" : "")}
          onClick={() => setPickerOpen((v) => !v)}
          aria-label={pickerOpen ? "Close new message" : "New message"}
          title="New message"
        >
          {pickerOpen ? <X size={16} /> : <MessageCirclePlus size={17} />}
        </button>
      </div>

      {pickerOpen ? (
        <div className="dm-picker">
          <div className="dm-picker-label">New message to…</div>
          {available.length === 0 && <p className="muted small">No friends available to message.</p>}
          <div className="dm-picker-grid">
            {available.map((f) => (
              <button
                key={f.id}
                type="button"
                className="dm-picker-item"
                onClick={() => {
                  setPickerOpen(false);
                  onOpenThread(f.id);
                }}
              >
                <Avatar friend={f} size={34} />
                <span>{f.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <input
            className="dm-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search conversations"
          />
          {filtered.length === 0 ? (
            <div className="card-box dm-empty">
              <p className="muted small">{conversations.length === 0 ? "No conversations yet. Tap the new message button to chat with a friend." : "No conversations match your search."}</p>
            </div>
          ) : (
            <div className="dm-conv-list">
              {filtered.map(({ f, last, unread: u }) => (
                <div key={f.id} className={"dm-conv-row" + (u > 0 ? " unread" : "")}>
                  <button type="button" className="dm-conv-main" onClick={() => onOpenThread(f.id)}>
                    <Avatar friend={f} size={44} />
                    <span className="dm-conv-text">
                      <span className="dm-conv-top">
                        <b>{f.name}</b>
                        <span className="dm-conv-time">{fmtListTime(last.at)}</span>
                      </span>
                      <span className="dm-conv-preview">
                        {last.from === "me" ? "You: " : ""}
                        {last.text}
                      </span>
                    </span>
                    {u > 0 && <span className="dm-unread-badge">{u}</span>}
                  </button>
                  <button
                    type="button"
                    className="dm-conv-del"
                    aria-label={"Delete conversation with " + f.name}
                    title="Delete conversation"
                    onClick={() => onDeleteThread(f.id)}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
