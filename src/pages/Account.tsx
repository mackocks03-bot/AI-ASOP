import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ref, onValue, update } from "firebase/database";
import { db } from "@/firebase";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/context/AuthContext";
import { getCinemaPassById } from "@/lib/cinema";
import { BrandLogo } from "@/components/BrandLogo";

const glassCard: React.CSSProperties = {
  borderRadius: 22,
  background: "linear-gradient(160deg, rgba(18, 18, 22, 0.90) 0%, rgba(28, 22, 16, 0.88) 55%, rgba(45, 22, 4, 0.88) 100%)",
  backdropFilter: "blur(18px)",
  border: "1px solid rgba(251, 191, 36, 0.32)",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55), 0 0 28px rgba(217, 119, 6, 0.12)",
  color: "#ffffff",
};

export default function Account() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const [balance, setBalance] = useState<number | null>(null);
  const [hideBalance, setHideBalance] = useState<boolean>(() => {
    return localStorage.getItem("binance_hide_balance") === "true";
  });
  const [copiedUid, setCopiedUid] = useState(false);
  const [copiedAff, setCopiedAff] = useState(false);
  const [affiliateCode, setAffiliateCode] = useState<string | null>(null);
  const [currentLevelName, setCurrentLevelName] = useState<string>("No Active Level");
  const [videosPerDay, setVideosPerDay] = useState<number>(0);

  const toggleHideBalance = () => {
    setHideBalance((prev) => {
      const next = !prev;
      localStorage.setItem("binance_hide_balance", String(next));
      return next;
    });
  };

  const handleCopyUid = () => {
    if (!user) return;
    navigator.clipboard.writeText(user.uid);
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1800);
  };

  const handleCopyAff = () => {
    if (!affiliateCode) return;
    navigator.clipboard.writeText(affiliateCode);
    setCopiedAff(true);
    setTimeout(() => setCopiedAff(false), 1800);
  };

  useEffect(() => {
    if (!user) return;

    const botsSub = onValue(ref(db, `userBots/${user.uid}`), (snap) => {
      if (snap.exists()) {
        const vals = Object.values(snap.val() as Record<string, { bot: string; amount: number }>);
        vals.sort((a, b) => (b.amount || 0) - (a.amount || 0));
        if (vals[0]) {
          const pass = getCinemaPassById(vals[0].bot);
          setCurrentLevelName(pass.name);
          setVideosPerDay(pass.moviesUnlocked);
          return;
        }
      }
      setCurrentLevelName("No Active Level");
      setVideosPerDay(0);
    });

    const affSub = onValue(ref(db, `users/${user.uid}/affiliateCode`), (snap) => {
      if (snap.exists()) setAffiliateCode(String(snap.val()));
    });

    const pRef = ref(db, `userPayments/${user.uid}`);
    const wRef = ref(db, `withdrawRequests/${user.uid}`);
    let totalDeposits = 0;
    let totalWithdraws = 0;

    const unsubP = onValue(pRef, (snap) => {
      totalDeposits = 0;
      if (snap.exists()) {
        snap.forEach((child) => {
          const v = child.val();
          if (["completed", "success", "paid"].includes(String(v.status || "").toLowerCase())) {
            totalDeposits += Number(v.amount) || 0;
          }
        });
      }
      const bal = Math.max(0, totalDeposits - totalWithdraws);
      setBalance(bal);
      update(ref(db, `users/${user.uid}`), { balance: bal }).catch(() => {});
    });

    const unsubW = onValue(wRef, (snap) => {
      totalWithdraws = 0;
      if (snap.exists()) {
        snap.forEach((child) => {
          const v = child.val();
          if (!["failed", "rejected", "cancelled"].includes(String(v.status || "").toLowerCase())) {
            totalWithdraws += Number(v.amount) || 0;
          }
        });
      }
      const bal = Math.max(0, totalDeposits - totalWithdraws);
      setBalance(bal);
      update(ref(db, `users/${user.uid}`), { balance: bal }).catch(() => {});
    });

    return () => {
      botsSub();
      affSub();
      unsubP();
      unsubW();
    };
  }, [user]);

  if (!user) {
    return (
      <Shell>
        <div style={{ ...glassCard, padding: "42px 22px", textAlign: "center" }}>
          <div style={{ marginBottom: 14, display: "inline-flex" }}>
            <BrandLogo size={64} ringWidth={3} />
          </div>
          <h2 style={{ margin: "0 0 8px", fontSize: 19, fontWeight: 900 }}>Sign in to AI-ASOP</h2>
          <p style={{ margin: "0 0 20px", fontSize: 13, color: "rgba(255,255,255,0.7)" }}>
            Access your wallet, wealth level, and daily video tasks.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button
              type="button"
              onClick={() => navigate("/login")}
              style={{
                padding: "10px 24px",
                borderRadius: 999,
                border: "none",
                background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
                color: "#18181b",
                fontWeight: 900,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => navigate("/register")}
              style={{
                padding: "10px 24px",
                borderRadius: 999,
                border: "1px solid rgba(251, 191, 36, 0.35)",
                background: "rgba(255,255,255,0.06)",
                color: "#fde68a",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Register
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  const displayName = user.displayName || user.email?.split("@")[0] || "AI-ASOP User";

  return (
    <Shell>
      {/* ── Member Identity Hero ── */}
      <div style={{ ...glassCard, padding: "20px", marginBottom: 16, position: "relative", overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            top: -55,
            right: -45,
            width: 170,
            height: 170,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(251, 191, 36, 0.22) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 14, position: "relative", zIndex: 1 }}>
          <BrandLogo size={54} ringWidth={2.5} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 17, fontWeight: 900, letterSpacing: "-0.01em" }}>
                {displayName}
              </span>
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 900,
                  padding: "2px 8px",
                  borderRadius: 999,
                  background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
                  color: "#18181b",
                  letterSpacing: "0.05em",
                }}
              >
                {isAdmin ? "ADMIN" : "GOLD MEMBER"}
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.68)", marginTop: 3 }}>
              {currentLevelName}
              {videosPerDay > 0 ? ` • ${videosPerDay} Videos/day` : ""}
            </div>
          </div>
        </div>

        {/* UID & Referral Code Pills */}
        <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap", position: "relative", zIndex: 1 }}>
          <button
            type="button"
            onClick={handleCopyUid}
            style={{
              padding: "5px 11px",
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.14)",
              background: "rgba(255,255,255,0.06)",
              color: "rgba(255,255,255,0.78)",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {copiedUid ? "✓ UID Copied" : `UID: ${user.uid.slice(0, 8)}…`}
          </button>
          {affiliateCode && (
            <button
              type="button"
              onClick={handleCopyAff}
              style={{
                padding: "5px 11px",
                borderRadius: 999,
                border: "1px solid rgba(251, 191, 36, 0.3)",
                background: "rgba(251, 191, 36, 0.12)",
                color: "#fde68a",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {copiedAff ? "✓ Code Copied" : `Invite: ${affiliateCode}`}
            </button>
          )}
        </div>
      </div>

      {/* ── Wallet Summary Card ── */}
      <div style={{ ...glassCard, padding: "18px 20px", marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: "#fde68a", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Wallet Balance
          </span>
          <button
            type="button"
            onClick={toggleHideBalance}
            style={{
              border: "1px solid rgba(251, 191, 36, 0.25)",
              background: "rgba(255,255,255,0.06)",
              color: "#fde68a",
              borderRadius: 999,
              padding: "4px 10px",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {hideBalance ? "Show" : "Hide"}
          </button>
        </div>

        <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 14, letterSpacing: "-0.02em" }}>
          <span style={{ color: "#fbbf24", fontSize: 20 }}>$</span>{" "}
          {hideBalance ? "••••••" : balance !== null ? balance.toFixed(2) : "0.00"}{" "}
          <span style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", fontWeight: 700 }}>USD</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          <Link
            to="/deposit"
            style={{
              padding: "10px",
              borderRadius: 12,
              background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
              color: "#18181b",
              fontWeight: 900,
              fontSize: 12.5,
              textAlign: "center",
              textDecoration: "none",
            }}
          >
            Deposit
          </Link>
          <Link
            to="/withdraw"
            style={{
              padding: "10px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.16)",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: 12.5,
              textAlign: "center",
              textDecoration: "none",
            }}
          >
            Withdraw
          </Link>
          <Link
            to="/payments"
            style={{
              padding: "10px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.16)",
              color: "#fde68a",
              fontWeight: 700,
              fontSize: 12.5,
              textAlign: "center",
              textDecoration: "none",
            }}
          >
            History
          </Link>
        </div>
      </div>

      {/* ── Quick Access Grid ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12, marginBottom: 16 }}>
        {[
          { to: "/wealth", title: "Wealth", sub: "Levels & returns", color: "#fbbf24" },
          { to: "/tasks", title: "Video Tasks", sub: "Watch & auto-earn", color: "#34d399" },
          { to: "/earnings", title: "Today's Earnings", sub: "Tasks & commissions", color: "#38bdf8" },
          { to: "/spin", title: "Lucky Spin", sub: "1 spin per deposit", color: "#fbbf24" },
          { to: "/upgrade", title: "Upgrade", sub: "Unlock higher tier", color: "#fde68a" },
          { to: "/affiliate", title: "Affiliate", sub: "Invite & earn 10%", color: "#f59e0b" },
        ].map((item) => (
          <Link
            key={item.to}
            to={item.to}
            style={{
              ...glassCard,
              borderRadius: 18,
              padding: "15px 14px",
              textDecoration: "none",
              display: "block",
            }}
          >
            <div style={{ fontWeight: 900, fontSize: 14.5, color: item.color, marginBottom: 3 }}>
              {item.title}
            </div>
            <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.68)" }}>{item.sub}</div>
          </Link>
        ))}
      </div>

      {/* ── Account & Support Menu ── */}
      <div style={{ ...glassCard, padding: "6px 16px", marginBottom: 16 }}>
        {[
          { to: "/notifications", label: "Notifications" },
          { to: "/support", label: "Customer Support" },
          ...(isAdmin ? [{ to: "/admin", label: "Admin Dashboard" }] : []),
        ].map((row, idx, arr) => (
          <Link
            key={row.to}
            to={row.to}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "13px 0",
              borderBottom: idx < arr.length - 1 ? "1px solid rgba(255,255,255,0.08)" : "none",
              color: row.to === "/admin" ? "#fbbf24" : "#ffffff",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: 13.5,
            }}
          >
            <span>{row.label}</span>
            <span style={{ color: "rgba(255,255,255,0.5)", fontSize: 16 }}>›</span>
          </Link>
        ))}
      </div>

      {/* ── Log Out Button ── */}
      <button
        type="button"
        onClick={() => void logout()}
        style={{
          width: "100%",
          padding: "13px",
          borderRadius: 16,
          border: "1px solid rgba(248, 113, 113, 0.35)",
          background: "rgba(239, 68, 68, 0.12)",
          color: "#fca5a5",
          fontSize: 14,
          fontWeight: 800,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          marginBottom: 18,
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        <span>Log Out</span>
      </button>
    </Shell>
  );
}
