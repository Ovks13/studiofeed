import React, { useEffect, useState } from "react";
import { Award, Crown, Mail, Music, ShieldCheck, Sparkles, UserPlus, LogIn, ArrowLeft } from "lucide-react";
import {
  AccountRecord,
  AuthProvider,
  listSavedAccounts,
  registerAccount,
  validateAvatarName,
  signInAccount,
  verifyFounderAccess
} from "../auth/accountStore";

interface LoginGateProps {
  onAuthenticated: (account: AccountRecord) => void;
}

export function LoginGate({ onAuthenticated }: LoginGateProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [provider, setProvider] = useState<AuthProvider | null>(null);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  // Founder verification is hidden: only reachable via the #founder URL fragment and requires the Founder key.
  const [founderGate, setFounderGate] = useState(() => typeof window !== "undefined" && window.location.hash.toLowerCase() === "#founder");
  const [founderKey, setFounderKey] = useState("");
  const [founderBusy, setFounderBusy] = useState(false);
  useEffect(() => {
    const onHash = () => setFounderGate(window.location.hash.toLowerCase() === "#founder");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [duplicateEmail, setDuplicateEmail] = useState(false);
  const [notFoundEmail, setNotFoundEmail] = useState(false);

  const savedAccounts = listSavedAccounts();

  const nameError = displayName.trim() ? validateAvatarName(displayName, { isFounder: false }) : null;

  const resetFeedback = () => {
    setError(null);
    setDuplicateEmail(false);
    setNotFoundEmail(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    resetFeedback();

    if (provider === "gmail" && !email.trim().toLowerCase().endsWith("@gmail.com") && !email.trim().toLowerCase().endsWith("@googlemail.com")) {
      setError("Please enter a @gmail.com address for Gmail sign-in, or switch to Continue with Email.");
      return;
    }

    if (mode === "signup") {
      if (nameError) {
        setError(nameError);
        return;
      }
      const res = registerAccount({
        email,
        displayName,
        provider: provider ?? "email"
      });
      if (!res.ok) {
        setError(res.error);
        setDuplicateEmail(Boolean(res.duplicate));
        return;
      }
      onAuthenticated(res.account);
    } else {
      const res = signInAccount({ email });
      if (!res.ok) {
        setError(res.error);
        setNotFoundEmail(Boolean(res.notFound));
        return;
      }
      onAuthenticated(res.account);
    }
  };

  const openProvider = (p: AuthProvider) => {
    resetFeedback();
    setProvider(p);
    if (p === "gmail" && !email) setEmail("");
  };

  const providerTitle =
    provider === "apple"
      ? "Continue with Apple"
      : provider === "gmail"
      ? "Continue with Gmail"
      : "Continue with Email";

  return (
    <div className="login-gate-backdrop">
      <div className="login-gate-glow login-gate-glow-1" />
      <div className="login-gate-glow login-gate-glow-2" />

      <div className="login-gate-card">
        <div className="login-brand">
          <div className="login-brand-icon">
            <Music size={22} />
          </div>
          <div>
            <h1 className="login-brand-title">StudioFeed</h1>
            <p className="login-brand-sub">Global Nightlife · Live Beats · Private Studios</p>
          </div>
        </div>

        <div className="login-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={"login-mode-tab" + (mode === "signup" ? " active" : "")}
            onClick={() => {
              setMode("signup");
              resetFeedback();
            }}
          >
            <UserPlus size={14} /> Create Account
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className={"login-mode-tab" + (mode === "signin" ? " active" : "")}
            onClick={() => {
              setMode("signin");
              resetFeedback();
            }}
          >
            <LogIn size={14} /> Sign In
          </button>
        </div>

        {founderGate ? (
          <form
            className="login-form founder-verify-form"
            data-testid="founder-verify-form"
            onSubmit={async (e) => {
              e.preventDefault();
              resetFeedback();
              setFounderBusy(true);
              const res = await verifyFounderAccess({ email, founderKey });
              setFounderBusy(false);
              if (!res.ok) {
                setError(res.error);
                return;
              }
              try {
                history.replaceState(null, "", window.location.pathname + window.location.search);
              } catch {
                // ignore
              }
              onAuthenticated(res.account);
            }}
          >
            <div className="login-form-header">
              <button
                type="button"
                className="login-back-btn"
                onClick={() => {
                  setFounderGate(false);
                  setFounderKey("");
                  resetFeedback();
                  try {
                    history.replaceState(null, "", window.location.pathname + window.location.search);
                  } catch {
                    // ignore
                  }
                }}
              >
                <ArrowLeft size={14} /> Back
              </button>
              <span className="login-provider-pill"><Crown size={12} color="#fbbf24" /> Founder Verification</span>
            </div>
            <label className="field-label">
              Founder Email
              <input type="email" required autoFocus className="field-input" placeholder="Founder account email" value={email} onChange={(e) => { setEmail(e.target.value); resetFeedback(); }} />
            </label>
            <label className="field-label">
              Founder Key
              <input type="password" required className="field-input" placeholder="Founder key" value={founderKey} onChange={(e) => { setFounderKey(e.target.value); resetFeedback(); }} />
            </label>
            {error && (
              <div className="login-error-box" role="alert"><span>{error}</span></div>
            )}
            <button type="submit" className="btn-primary login-submit" disabled={founderBusy}>
              <ShieldCheck size={15} /> {founderBusy ? "Verifying…" : "Verify Founder Access"}
            </button>
          </form>
        ) : !provider ? (
          <div className="login-provider-stack">
            <p className="login-intro">
              {mode === "signup"
                ? "Create your StudioFeed account and design your Aura. Strictly 1 account per email address."
                : "Sign back in to load your Aura, private studios, tracks, friends, and plaques."}
            </p>

            <button
              type="button"
              className="oauth-btn oauth-apple"
              onClick={() => openProvider("apple")}
            >
              <svg className="oauth-apple-svg" width="16" height="18" viewBox="0 0 170 170" fill="currentColor" aria-hidden="true"><path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.13-1.9-14.34-6.08-3.69-3.03-7.61-7.82-11.77-14.37-5.93-9.19-10.72-19.86-14.37-32.02-3.65-12.16-5.48-23.82-5.48-34.97 0-13.06 3.29-24.11 9.86-33.15 6.57-9.04 15.27-13.71 26.1-14.01 4.69 0 10.22 1.38 16.59 4.14 6.37 2.76 10.46 4.18 12.28 4.26 1.45 0 5.95-1.64 13.5-4.91 7.55-3.27 13.94-4.63 19.16-4.08 14.18 1.14 24.84 6.73 31.97 16.77-12.69 7.7-18.92 18.48-18.7 32.34.22 10.79 4.15 19.77 11.78 26.94 5.44 5.15 11.98 8.33 19.63 9.54-1.57 4.63-3.32 9.04-5.25 13.24zM119.22 31.01c0 8.43-3.08 16.31-9.23 23.62-7.43 8.69-16.4 13.7-26.13 12.91-.13-1.02-.2-2.1-.2-3.23 0-8.11 3.53-16.78 10.58-24.75 3.36-3.85 7.63-7.05 12.82-9.6 5.18-2.54 10.08-3.95 14.69-4.22.17 1.79.25 3.55.25 5.27z"/></svg>
              <span>Continue with Apple</span>
            </button>

            <button
              type="button"
              className="oauth-btn oauth-gmail"
              onClick={() => openProvider("gmail")}
            >
              <span className="oauth-logo oauth-g" aria-hidden="true">G</span>
              <span>Continue with Gmail</span>
            </button>

            <button
              type="button"
              className="oauth-btn oauth-email"
              onClick={() => openProvider("email")}
            >
              <Mail size={17} />
              <span>Continue with Email</span>
            </button>

            <div className="login-policy-note">
              <ShieldCheck size={14} color="#38bdf8" />
              <span>1 account per email enforced · Apple &amp; Google OAuth hooks ready</span>
            </div>

            {savedAccounts.length > 0 && (
              <div className="saved-accounts-box">
                <div className="saved-accounts-label">Saved accounts on this device</div>
                <div className="saved-accounts-list">
                  {savedAccounts.slice(0, 4).map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      className="saved-account-chip"
                      onClick={() => {
                        const res = signInAccount({ email: acc.email });
                        if (res.ok) onAuthenticated(res.account);
                      }}
                    >
                      <span>{acc.displayName}</span>
                      {acc.isFounder && <Crown size={12} color="#fbbf24" />}
                      <span className="saved-account-email">{acc.email}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-form-header">
              <button
                type="button"
                className="login-back-btn"
                onClick={() => {
                  setProvider(null);
                  resetFeedback();
                }}
              >
                <ArrowLeft size={14} /> Back
              </button>
              <span className="login-provider-pill">{providerTitle}</span>
            </div>

            <label className="field-label">
              {provider === "apple"
                ? "Apple ID Email"
                : provider === "gmail"
                ? "Gmail Address"
                : "Email Address"}
              <input
                type="email"
                required
                autoFocus
                className="field-input"
                placeholder={
                  provider === "gmail"
                    ? "you@gmail.com"
                    : provider === "apple"
                    ? "you@icloud.com"
                    : "you@example.com"
                }
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  resetFeedback();
                }}
              />
            </label>

            {mode === "signup" && (
              <>
                <label className="field-label">
                  Unique Aura Name
                  <input
                    type="text"
                    required
                    maxLength={24}
                    minLength={2}
                    className="field-input"
                    placeholder="e.g. NeonBeats"
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      resetFeedback();
                    }}
                  />
                  {displayName.trim() && (
                    <span className="avatar-name-status" data-testid="avatar-name-status" style={{ fontSize: 12, fontWeight: 700, color: nameError ? "#f87171" : "#4ade80" }}>
                      {nameError === "That Aura name is already taken." ? "That Aura name is already taken." : nameError ?? "Aura name available"}
                    </span>
                  )}
                </label>


              </>
            )}

            {error && (
              <div className="login-error-box" role="alert">
                <span>{error}</span>
                {duplicateEmail && (
                  <button
                    type="button"
                    className="login-inline-switch"
                    onClick={() => {
                      setMode("signin");
                      resetFeedback();
                    }}
                  >
                    Switch to Sign In
                  </button>
                )}
                {notFoundEmail && (
                  <button
                    type="button"
                    className="login-inline-switch"
                    onClick={() => {
                      setMode("signup");
                      resetFeedback();
                    }}
                  >
                    Create Account
                  </button>
                )}
              </div>
            )}

            <button type="submit" className="btn-primary login-submit-btn">
              {mode === "signup" ? (
                <>
                  <Sparkles size={15} /> Create Account &amp; Design Aura
                </>
              ) : (
                <>
                  <LogIn size={15} /> Sign In to StudioFeed
                </>
              )}
            </button>

            <div className="login-oauth-hint">
              {provider === "apple" && "Static preview confirmation · Ready for /api/auth/oauth/apple"}
              {provider === "gmail" && "Static preview confirmation · Ready for /api/auth/oauth/google"}
              {provider === "email" && "Strictly 1 account per email address · Ready for /api/auth/register"}
            </div>
          </form>
        )}

        <div className="login-feature-strip">
          <span><Award size={12} color="#fbbf24" /> 12 Wall Plaques</span>
          <span>·</span>
          <span>13 Nightlife Cities</span>
          <span>·</span>
          <span>Live Track Voting</span>
        </div>
      </div>
    </div>
  );
}
