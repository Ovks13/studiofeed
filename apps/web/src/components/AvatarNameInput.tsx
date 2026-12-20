import React, { useEffect, useState } from "react";
import { getCurrentSessionAccount, validateAvatarName } from "../auth/accountStore";

export function AvatarNameInput({
  value,
  onCommit,
  className = "field-input",
  style
}: {
  value: string;
  onCommit: (name: string) => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const acc = getCurrentSessionAccount();
  const err = draft.trim() === value.trim() ? null : validateAvatarName(draft, { excludeEmail: acc?.email, isFounder: acc?.isFounder });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%", alignItems: style?.textAlign === "center" ? "center" : undefined }}>
      <input
        className={className}
        style={style}
        value={draft}
        maxLength={24}
        data-testid="avatar-name-input"
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          const er = validateAvatarName(v, { excludeEmail: acc?.email, isFounder: acc?.isFounder });
          if (!er) onCommit(v.trim());
        }}
        onBlur={() => { if (err) setDraft(value); }}
      />
      {draft.trim() !== value.trim() || err ? (
        <span className="avatar-name-status" style={{ fontSize: 12, fontWeight: 700, color: err ? "#f87171" : "#4ade80" }}>
          {err ?? "Aura name available"}
        </span>
      ) : null}
    </div>
  );
}
