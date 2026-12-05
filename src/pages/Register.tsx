import { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { ref, set, get } from "firebase/database";
import { auth, db } from "@/firebase";
import { triggerErrorFeedback } from "@/utils/haptics";
import { COUNTRIES, DEFAULT_COUNTRY, getFlagUrl, type Country } from "@/lib/countries";
import { SlidingMovieBackdrop } from "@/components/SlidingMovieBackdrop";
import { BrandLogo } from "@/components/BrandLogo";

const css = `
@keyframes sheetIn  { from { transform: translateY(100%) } to { transform: translateY(0) } }
@keyframes sheetOut { from { transform: translateY(0) }    to { transform: translateY(100%) } }
@keyframes maskIn   { from { opacity: 0 } to { opacity: 1 } }
@keyframes maskOut  { from { opacity: 1 } to { opacity: 0 } }
@keyframes shake    { 0%,100%{transform:translateX(0)} 20%,60%{transform:translateX(-8px)} 40%,80%{transform:translateX(8px)} }
.reg-shake { animation: shake .4s ease; }
.auth-input::placeholder { color: rgba(255, 255, 255, 0.42); }
.auth-input:focus { border-color: rgba(251, 191, 36, 0.7) !important; box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.16) !important; }
`;

function genAffiliateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function CountrySheet({
  open,
  onClose,
  selected,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  selected: Country;
  onSelect: (c: Country) => void;
}) {
  const [q, setQ] = useState("");
  const [closing, setClosing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setClosing(false);
      setTimeout(() => inputRef.current?.focus(), 220);
    }
  }, [open]);

  function handleClose() {
    setClosing(true);
    setTimeout(onClose, 240);
  }

  if (!open) return null;

  const filtered = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q.toLowerCase()) ||
      c.dialCode.includes(q.replace("+", "")) ||
      c.code.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <>
      <div
        onClick={handleClose}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 9998,
          background: "rgba(0, 0, 0, 0.72)",
          backdropFilter: "blur(6px)",
          animation: `${closing ? "maskOut" : "maskIn"} .24s ease forwards`,
        }}
      />
      <div
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 9999,
          background: "linear-gradient(180deg, #18181b 0%, #09090b 100%)",
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderTop: "1px solid rgba(251, 191, 36, 0.35)",
          maxHeight: "75vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 -12px 40px rgba(0, 0, 0, 0.65)",
          animation: `${closing ? "sheetOut" : "sheetIn"} .26s cubic-bezier(.32,.72,0,1) forwards`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", padding: "10px 0 4px" }}>
          <div style={{ width: 38, height: 4, borderRadius: 99, background: "rgba(251, 191, 36, 0.4)" }} />
        </div>
        <div style={{ padding: "8px 16px 12px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: "#fde68a", marginBottom: 10 }}>
            Select Country
          </div>
          <input
            ref={inputRef}
            className="auth-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search country or dial code…"
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: 12,
              border: "1px solid rgba(251, 191, 36, 0.25)",
              background: "rgba(255, 255, 255, 0.06)",
              color: "#ffffff",
              fontSize: 14,
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>
        <div style={{ overflowY: "auto", padding: "6px 8px 24px" }}>
          {filtered.map((c) => {
            const active = c.code === selected.code;
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => {
                  onSelect(c);
                  handleClose();
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "11px 12px",
                  borderRadius: 12,
                  border: "none",
                  cursor: "pointer",
                  background: active ? "rgba(251, 191, 36, 0.14)" : "transparent",
                  color: "#ffffff",
                  textAlign: "left",
                }}
              >
                <img
                  src={getFlagUrl(c.code)}
                  alt={c.name}
                  style={{ width: 24, height: 16, objectFit: "cover", borderRadius: 3 }}
                />
                <span style={{ flex: 1, fontSize: 14, fontWeight: active ? 700 : 500 }}>{c.name}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#fbbf24" }}>+{c.dialCode}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

export default function Register() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  function triggerShake() {
    setShake(true);
    triggerErrorFeedback();
    setTimeout(() => setShake(false), 450);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (!digits) {
      setError("Please enter your phone number.");
      triggerShake();
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      triggerShake();
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      triggerShake();
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const formattedPhone = `+${country.dialCode}${digits}`;
      const emailLocal = `u${country.dialCode}${digits}`;
      const email = `${emailLocal}@aiasop.com`;
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(user, { displayName: formattedPhone });

      const affiliateCode = genAffiliateCode();
      await set(ref(db, `affiliateCodes/${affiliateCode}`), user.uid);

      const refCode = (params.get("ref") || "").trim().toUpperCase();
      let level1Uid: string | null = null;
      let level2Uid: string | null = null;
      let level3Uid: string | null = null;

      if (refCode) {
        try {
          const codeSnap = await get(ref(db, `affiliateCodes/${refCode}`));
          if (codeSnap.exists()) {
            level1Uid = String(codeSnap.val());
          } else {
            const usersSnap = await get(ref(db, "users"));
            if (usersSnap.exists()) {
              const allUsers = usersSnap.val() as Record<string, any>;
              for (const [uId, uData] of Object.entries(allUsers)) {
                if (uData?.affiliateCode && String(uData.affiliateCode).toUpperCase() === refCode) {
                  level1Uid = uId;
                  await set(ref(db, `affiliateCodes/${refCode}`), uId);
                  break;
                }
              }
            }
          }

          if (level1Uid && level1Uid !== user.uid) {
            const l1Snap = await get(ref(db, `users/${level1Uid}`));
            if (l1Snap.exists()) {
              const l1Data = l1Snap.val();
              level2Uid = l1Data.referredBy || null;

              if (level2Uid && level2Uid !== user.uid) {
                const l2Snap = await get(ref(db, `users/${level2Uid}`));
                if (l2Snap.exists()) {
                  const l2Data = l2Snap.val();
                  level3Uid = l2Data.referredBy || null;
                  if (level3Uid === user.uid) level3Uid = null;
                }
              }
            }
          }
        } catch (lookupErr) {
          console.warn("Referral resolution warning:", lookupErr);
        }
      }

      await set(ref(db, `users/${user.uid}`), {
        displayName: formattedPhone,
        phone: formattedPhone,
        email,
        affiliateCode,
        balance: 0,
        createdAt: Date.now(),
        referredBy: level1Uid || null,
        referredByL2: level2Uid || null,
        referredByL3: level3Uid || null,
        referralCodeUsed: refCode || null,
      });

      if (refCode) {
        await set(ref(db, `referrals/${refCode}/${user.uid}`), {
          displayName: formattedPhone,
          phone: formattedPhone,
          createdAt: Date.now(),
          status: "active",
        });
      }

      if (level1Uid) {
        await set(ref(db, `userReferrals/${level1Uid}/level1/${user.uid}`), {
          displayName: formattedPhone,
          phone: formattedPhone,
          createdAt: Date.now(),
          status: "active",
        });
      }

      if (level2Uid) {
        await set(ref(db, `userReferrals/${level2Uid}/level2/${user.uid}`), {
          displayName: formattedPhone,
          phone: formattedPhone,
          createdAt: Date.now(),
          status: "active",
        });
      }

      if (level3Uid) {
        await set(ref(db, `userReferrals/${level3Uid}/level3/${user.uid}`), {
          displayName: formattedPhone,
          phone: formattedPhone,
          createdAt: Date.now(),
          status: "active",
        });
      }

      nav("/");
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      const msg = err instanceof Error ? err.message : String(err);
      if (code === "auth/email-already-in-use" || msg.includes("email-already-in-use")) {
        setError("Phone number is already registered.");
      } else if (code === "auth/weak-password" || msg.includes("weak-password")) {
        setError("Password is too weak. Use at least 6 characters.");
      } else if (code === "auth/invalid-email" || msg.includes("invalid-email")) {
        setError("Please enter a valid phone number.");
      } else if (code === "auth/network-request-failed" || msg.includes("network-request-failed")) {
        setError("Network error. Check your internet connection.");
      } else {
        setError("Registration failed. Please try again.");
      }
      triggerShake();
    } finally {
      setBusy(false);
    }
  }

  const fieldStyle: React.CSSProperties = {
    width: "100%",
    padding: "0 14px",
    height: 48,
    background: "rgba(255, 255, 255, 0.06)",
    border: "1px solid rgba(251, 191, 36, 0.25)",
    borderRadius: 12,
    fontSize: 15.5,
    color: "#ffffff",
    outline: "none",
    boxSizing: "border-box",
  };

  return (
    <>
      <style>{css}</style>
      <CountrySheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        selected={country}
        onSelect={setCountry}
      />

      <div
        style={{
          minHeight: "100vh",
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px 16px",
          fontFamily: "'DM Sans', sans-serif",
          background: "#09090b",
        }}
      >
        <SlidingMovieBackdrop variant="dark" />

        <div
          className={shake ? "reg-shake" : ""}
          style={{
            position: "relative",
            zIndex: 1,
            width: "100%",
            maxWidth: 420,
            background: "linear-gradient(160deg, rgba(18, 18, 22, 0.90) 0%, rgba(28, 22, 16, 0.88) 55%, rgba(45, 22, 4, 0.88) 100%)",
            backdropFilter: "blur(18px)",
            border: "1px solid rgba(251, 191, 36, 0.35)",
            borderRadius: 26,
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.65), 0 0 36px rgba(217, 119, 6, 0.16)",
            padding: "34px 26px 28px",
            color: "#ffffff",
          }}
        >
          {/* Brand Header */}
          <div style={{ textAlign: "center", marginBottom: 26 }}>
            <div style={{ marginBottom: 14, display: "inline-flex" }}>
              <BrandLogo size={76} ringWidth={3.5} />
            </div>
            <div
              style={{
                fontSize: 23,
                fontWeight: 900,
                letterSpacing: "-0.02em",
                background: "linear-gradient(90deg, #fef3c7, #fbbf24, #d97706)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Create Account
            </div>
            <div style={{ fontSize: 13, color: "rgba(255, 255, 255, 0.68)", marginTop: 4 }}>
              Join AI-ASOP today
            </div>
          </div>

          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 15 }}>
            {/* Phone */}
            <div>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: "#fde68a", display: "block", marginBottom: 7 }}>
                Phone Number
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "0 12px",
                    background: "rgba(255, 255, 255, 0.06)",
                    border: "1px solid rgba(251, 191, 36, 0.25)",
                    borderRadius: 12,
                    cursor: "pointer",
                    fontSize: 14.5,
                    color: "#ffffff",
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    minHeight: 48,
                  }}
                >
                  <img
                    src={getFlagUrl(country.code)}
                    alt={country.name}
                    style={{ width: 22, height: 15, objectFit: "cover", borderRadius: 3 }}
                  />
                  <span>+{country.dialCode}</span>
                  <svg width="12" height="12" fill="none" stroke="#fde68a" strokeWidth="2" viewBox="0 0 24 24">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                <input
                  className="auth-input"
                  type="tel"
                  inputMode="numeric"
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  style={{ ...fieldStyle, flex: 1 }}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: "#fde68a", display: "block", marginBottom: 7 }}>
                Password
              </label>
              <div style={{ position: "relative" }}>
                <input
                  className="auth-input"
                  type={showPw ? "text" : "password"}
                  placeholder="Min. 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ ...fieldStyle, paddingRight: 46 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  style={{
                    position: "absolute",
                    right: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: 4,
                  }}
                >
                  {showPw ? (
                    <svg width="19" height="19" fill="none" stroke="#fde68a" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="19" height="19" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: "#fde68a", display: "block", marginBottom: 7 }}>
                Confirm Password
              </label>
              <div style={{ position: "relative" }}>
                <input
                  className="auth-input"
                  type={showConfirm ? "text" : "password"}
                  placeholder="Repeat password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  style={{
                    ...fieldStyle,
                    paddingRight: 46,
                    borderColor:
                      confirm && confirm !== password
                        ? "rgba(248, 113, 113, 0.7)"
                        : confirm && confirm === password
                        ? "rgba(251, 191, 36, 0.7)"
                        : "rgba(251, 191, 36, 0.25)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((p) => !p)}
                  style={{
                    position: "absolute",
                    right: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: 4,
                  }}
                >
                  {showConfirm ? (
                    <svg width="19" height="19" fill="none" stroke="#fde68a" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="19" height="19" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2" viewBox="0 0 24 24">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div
                style={{
                  background: "rgba(239, 68, 68, 0.14)",
                  border: "1px solid rgba(248, 113, 113, 0.4)",
                  borderRadius: 12,
                  padding: "10px 14px",
                  fontSize: 13,
                  color: "#fca5a5",
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={busy}
              style={{
                height: 50,
                borderRadius: 14,
                border: "none",
                cursor: busy ? "not-allowed" : "pointer",
                background: busy
                  ? "rgba(255, 255, 255, 0.14)"
                  : "linear-gradient(135deg, #fde68a 0%, #f59e0b 50%, #b45309 100%)",
                color: busy ? "rgba(255,255,255,0.5)" : "#18181b",
                fontSize: 15.5,
                fontWeight: 900,
                boxShadow: busy ? "none" : "0 8px 22px rgba(245, 158, 11, 0.35)",
                transition: "all .2s",
                marginTop: 4,
              }}
            >
              {busy ? "Creating account…" : "Create Account"}
            </button>

            <div style={{ textAlign: "center", fontSize: 13.5, color: "rgba(255, 255, 255, 0.68)", marginTop: 4 }}>
              Already have an account?{" "}
              <Link to="/login" style={{ color: "#fbbf24", fontWeight: 800, textDecoration: "none" }}>
                Log In
              </Link>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
