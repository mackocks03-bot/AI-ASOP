import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { get, onValue, ref, set } from "firebase/database";
import { db } from "@/firebase";
import { useAuth } from "@/context/AuthContext";
import { Shell } from "@/components/Shell";
import { PremiumSpinner } from "@/components/PremiumSpinner";

interface ReferralMember {
  uid: string;
  displayName?: string;
  phone?: string;
  createdAt?: number;
  status?: string;
  level?: number;
}

interface EarningRecord {
  key: string;
  amount: number;
  currency: string;
  level: number;
  percentage: number;
  fromPhone?: string;
  depositAmount?: number;
  createdAt: number;
}

const glassCard: React.CSSProperties = {
  borderRadius: 20,
  background: "linear-gradient(155deg, rgba(20, 22, 30, 0.94) 0%, rgba(11, 13, 19, 0.96) 100%)",
  border: "1px solid rgba(251, 191, 36, 0.22)",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55), 0 0 28px rgba(217, 119, 6, 0.10)",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
};

function formatDate(ts?: number): string {
  if (!ts) return "Recently";
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Recently";
  }
}

function formatDateTime(ts: number): string {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function maskContact(val?: string, fallbackUid?: string): string {
  const s = (val || "").trim();
  if (!s) return fallbackUid ? `Member #${fallbackUid.slice(-5).toUpperCase()}` : "Partner";
  if (s.length >= 8) return `${s.slice(0, 4)}••••${s.slice(-3)}`;
  return s;
}

export default function Affiliate() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [affiliateCode, setAffiliateCode] = useState<string | null>(null);
  const [level1, setLevel1] = useState<ReferralMember[]>([]);
  const [level2, setLevel2] = useState<ReferralMember[]>([]);
  const [level3, setLevel3] = useState<ReferralMember[]>([]);
  const [earnings, setEarnings] = useState<EarningRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeTab, setActiveTab] = useState<"l1" | "l2" | "l3" | "earnings">("l1");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubRefs: (() => void)[] = [];
    let cancelled = false;

    async function loadAffiliateData() {
      try {
        // 1. Get or create 6-digit numeric-only affiliate code & sync index
        const userRef = ref(db, `users/${user!.uid}`);
        const userSnap = await get(userRef);

        let code = "";
        if (
          userSnap.exists() &&
          userSnap.val().affiliateCode &&
          /^\d+$/.test(String(userSnap.val().affiliateCode))
        ) {
          code = String(userSnap.val().affiliateCode);
        } else {
          code = String(Math.floor(100000 + Math.random() * 900000));
          await set(ref(db, `users/${user!.uid}/affiliateCode`), code);
        }

        await set(ref(db, `affiliateCodes/${code}`), user!.uid);
        if (!cancelled) setAffiliateCode(code);

        // 2. Listen for Level 1 Referrals (userReferrals + legacy referrals)
        const l1Ref = ref(db, `userReferrals/${user!.uid}/level1`);
        const unsubL1 = onValue(l1Ref, (snap) => {
          const map: Record<string, ReferralMember> = {};
          if (snap.exists()) {
            const data = snap.val();
            Object.entries(data).forEach(([uId, val]: [string, any]) => {
              map[uId] = { uid: uId, level: 1, ...val };
            });
          }
          if (code) {
            get(ref(db, `referrals/${code}`))
              .then((legSnap) => {
                if (legSnap.exists()) {
                  Object.entries(legSnap.val()).forEach(([uId, val]: [string, any]) => {
                    if (!map[uId]) map[uId] = { uid: uId, level: 1, ...val };
                  });
                }
                const list = Object.values(map).sort(
                  (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
                );
                if (!cancelled) setLevel1(list);
              })
              .catch(() => {
                const list = Object.values(map).sort(
                  (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
                );
                if (!cancelled) setLevel1(list);
              });
          } else {
            const list = Object.values(map).sort(
              (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
            );
            if (!cancelled) setLevel1(list);
          }
        });
        unsubRefs.push(unsubL1);

        // 3. Level 2 Referrals
        const unsubL2 = onValue(ref(db, `userReferrals/${user!.uid}/level2`), (snap) => {
          if (snap.exists()) {
            const list: ReferralMember[] = Object.entries(snap.val())
              .map(([uId, val]: [string, any]) => ({ uid: uId, level: 2, ...val }))
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            if (!cancelled) setLevel2(list);
          } else if (!cancelled) {
            setLevel2([]);
          }
        });
        unsubRefs.push(unsubL2);

        // 4. Level 3 Referrals
        const unsubL3 = onValue(ref(db, `userReferrals/${user!.uid}/level3`), (snap) => {
          if (snap.exists()) {
            const list: ReferralMember[] = Object.entries(snap.val())
              .map(([uId, val]: [string, any]) => ({ uid: uId, level: 3, ...val }))
              .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            if (!cancelled) setLevel3(list);
          } else if (!cancelled) {
            setLevel3([]);
          }
        });
        unsubRefs.push(unsubL3);

        // 5. Commission Earnings
        const unsubEarn = onValue(
          ref(db, `referralEarnings/${user!.uid}`),
          (snap) => {
            if (snap.exists()) {
              const list: EarningRecord[] = Object.entries(snap.val())
                .map(([key, val]: [string, any]) => ({
                  key,
                  amount: Number(val.amount || 0),
                  currency: val.currency || "USD",
                  level: Number(val.level || 1),
                  percentage: Number(val.percentage || 10),
                  fromPhone: val.fromPhone,
                  depositAmount: Number(val.depositAmount || 0),
                  createdAt: Number(val.createdAt || 0),
                }))
                .sort((a, b) => b.createdAt - a.createdAt);
              if (!cancelled) setEarnings(list);
            } else if (!cancelled) {
              setEarnings([]);
            }
            if (!cancelled) setLoading(false);
          },
          () => {
            if (!cancelled) setLoading(false);
          }
        );
        unsubRefs.push(unsubEarn);
      } catch (err) {
        console.error("Error loading affiliate data", err);
        if (!cancelled) setLoading(false);
      }
    }

    loadAffiliateData();

    return () => {
      cancelled = true;
      unsubRefs.forEach((unsub) => unsub());
    };
  }, [user]);

  const referralLink = affiliateCode
    ? `${window.location.origin}/register?ref=${affiliateCode}`
    : "";

  const stats = useMemo(() => {
    const totalEarned = earnings.reduce((sum, e) => sum + e.amount, 0);
    const l1Earned = earnings.filter((e) => e.level === 1).reduce((s, e) => s + e.amount, 0);
    const l2Earned = earnings.filter((e) => e.level === 2).reduce((s, e) => s + e.amount, 0);
    const l3Earned = earnings.filter((e) => e.level === 3).reduce((s, e) => s + e.amount, 0);
    const totalTeam = level1.length + level2.length + level3.length;
    return { totalEarned, l1Earned, l2Earned, l3Earned, totalTeam };
  }, [earnings, level1.length, level2.length, level3.length]);

  const copyLink = () => {
    if (!referralLink) return;
    navigator.clipboard.writeText(referralLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const copyCode = () => {
    if (!affiliateCode) return;
    navigator.clipboard.writeText(affiliateCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const shareNative = async () => {
    if (!referralLink || !affiliateCode) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join AI-ASOP Partner Network",
          text: `Join AI-ASOP using my referral code ${affiliateCode} and earn daily rewards!`,
          url: referralLink,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    copyLink();
  };

  const shareWhatsApp = () => {
    if (!affiliateCode) return;
    const text = encodeURIComponent(
      `Join AI-ASOP using my referral code *${affiliateCode}* and start earning today! Direct 10% commission + 3-tier rewards. Register here: ${referralLink}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  };

  const shareTelegram = () => {
    if (!affiliateCode) return;
    const text = encodeURIComponent(
      `Join AI-ASOP with my referral code ${affiliateCode}! Sign up here:`
    );
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${text}`,
      "_blank"
    );
  };

  const shareTwitter = () => {
    if (!affiliateCode) return;
    const text = encodeURIComponent(
      `Join AI-ASOP using referral code ${affiliateCode}! Earn 10% · 2% · 1% 3-tier affiliate rewards: ${referralLink}`
    );
    window.open(`https://twitter.com/intent/tweet?text=${text}`, "_blank");
  };

  const activeMembers = activeTab === "l1" ? level1 : activeTab === "l2" ? level2 : level3;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredMembers = useMemo(() => {
    if (!normalizedQuery) return activeMembers;
    return activeMembers.filter(
      (m) =>
        (m.phone || "").toLowerCase().includes(normalizedQuery) ||
        (m.displayName || "").toLowerCase().includes(normalizedQuery) ||
        m.uid.toLowerCase().includes(normalizedQuery)
    );
  }, [activeMembers, normalizedQuery]);

  const filteredEarnings = useMemo(() => {
    if (!normalizedQuery) return earnings;
    return earnings.filter(
      (e) =>
        (e.fromPhone || "").toLowerCase().includes(normalizedQuery) ||
        `level ${e.level}`.includes(normalizedQuery)
    );
  }, [earnings, normalizedQuery]);

  if (!user) {
    return (
      <Shell>
        <div style={{ paddingBottom: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
            <button
              type="button"
              onClick={() => navigate(-1)}
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                border: "1px solid rgba(251, 191, 36, 0.25)",
                background: "rgba(255,255,255,0.04)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              ←
            </button>
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "#fbbf24", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                AI-ASOP Partner Hub
              </div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#fff" }}>Affiliate Program</div>
            </div>
          </div>

          <div style={{ ...glassCard, padding: "28px 20px", textAlign: "center" }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                margin: "0 auto 14px",
                background: "linear-gradient(135deg, rgba(251,191,36,0.22), rgba(217,119,6,0.12))",
                border: "1px solid rgba(251,191,36,0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
              }}
            >
              👑
            </div>
            <h2 style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 900, color: "#fff" }}>
              Earn 10% · 2% · 1% Commissions
            </h2>
            <p style={{ margin: "0 0 20px", fontSize: 13, color: "rgba(255,255,255,0.68)", lineHeight: 1.55 }}>
              Sign in to unlock your personal 6-digit referral code and earn instant multi-tier rewards on every approved deposit your team makes.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <Link
                to="/login"
                style={{
                  padding: "11px 22px",
                  borderRadius: 12,
                  background: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
                  color: "#090b10",
                  fontWeight: 900,
                  fontSize: 13,
                  textDecoration: "none",
                }}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                style={{
                  padding: "11px 22px",
                  borderRadius: 12,
                  border: "1px solid rgba(251,191,36,0.35)",
                  background: "rgba(255,255,255,0.04)",
                  color: "#fbbf24",
                  fontWeight: 800,
                  fontSize: 13,
                  textDecoration: "none",
                }}
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </Shell>
    );
  }

  if (loading) {
    return (
      <Shell>
        <div style={{ minHeight: "65vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <PremiumSpinner
            label="Loading Partner Hub"
            sublabel="Syncing your 3-tier referral network & commissions"
          />
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div style={{ paddingBottom: 28, display: "flex", flexDirection: "column", gap: 14 }}>
        {/* ── Top Header ── */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                border: "1px solid rgba(251, 191, 36, 0.25)",
                background: "rgba(255,255,255,0.04)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontWeight: 800,
              }}
            >
              ←
            </button>
            <div>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  color: "#fbbf24",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                AI-ASOP Partner Program
              </div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "#fff", letterSpacing: "-0.02em" }}>
                Affiliate Hub
              </h1>
            </div>
          </div>

          <div
            style={{
              padding: "6px 11px",
              borderRadius: 999,
              background: "linear-gradient(135deg, rgba(251,191,36,0.18), rgba(217,119,6,0.10))",
              border: "1px solid rgba(251,191,36,0.35)",
              fontSize: 11,
              fontWeight: 900,
              color: "#fbbf24",
              whiteSpace: "nowrap",
            }}
          >
            10% · 2% · 1%
          </div>
        </div>

        {/* ── Hero Commission Vault ── */}
        <div
          style={{
            ...glassCard,
            padding: "18px 16px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: -45,
              right: -35,
              width: 150,
              height: 150,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(251,191,36,0.22) 0%, transparent 70%)",
              pointerEvents: "none",
            }}
          />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.62)", textTransform: "uppercase", letterSpacing: "0.07em" }}>
                Total Commission Earned
              </div>
              <div
                style={{
                  fontSize: 30,
                  fontWeight: 900,
                  letterSpacing: "-0.03em",
                  marginTop: 2,
                  background: "linear-gradient(90deg, #fff 0%, #fde68a 55%, #fbbf24 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                ${stats.totalEarned.toFixed(2)}
              </div>
            </div>

            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.62)", textTransform: "uppercase", letterSpacing: "0.07em" }}>
                Total Team
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: "#34d399", marginTop: 2 }}>
                {stats.totalTeam}
              </div>
            </div>
          </div>

          {/* 3-Tier Live Commission Cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 8,
              marginTop: 14,
            }}
          >
            {[
              { label: "Level 1", rate: "10%", count: level1.length, earned: stats.l1Earned, color: "#fbbf24", bg: "rgba(251,191,36,0.10)", border: "rgba(251,191,36,0.28)" },
              { label: "Level 2", rate: "2%", count: level2.length, earned: stats.l2Earned, color: "#34d399", bg: "rgba(52,211,153,0.10)", border: "rgba(52,211,153,0.28)" },
              { label: "Level 3", rate: "1%", count: level3.length, earned: stats.l3Earned, color: "#60a5fa", bg: "rgba(96,165,250,0.10)", border: "rgba(96,165,250,0.28)" },
            ].map((t) => (
              <div
                key={t.label}
                style={{
                  padding: "10px 8px",
                  borderRadius: 13,
                  background: t.bg,
                  border: `1px solid ${t.border}`,
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: 10, fontWeight: 800, color: "rgba(255,255,255,0.7)", textTransform: "uppercase" }}>
                  {t.label}
                </div>
                <div style={{ fontSize: 18, fontWeight: 900, color: t.color, margin: "2px 0" }}>
                  {t.rate}
                </div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: "#fff" }}>
                  ${t.earned.toFixed(2)}
                </div>
                <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.55)", marginTop: 1 }}>
                  {t.count} {t.count === 1 ? "member" : "members"}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              marginTop: 12,
              padding: "8px 10px",
              borderRadius: 10,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
              fontSize: 11,
              color: "rgba(255,255,255,0.72)",
              lineHeight: 1.45,
            }}
          >
            Commissions are credited automatically on <strong style={{ color: "#fbbf24" }}>every approved deposit</strong> made across all 3 levels (13% total payout).
          </div>
        </div>

        {/* ── Invite & Share Hub ── */}
        <div style={{ ...glassCard, padding: "16px" }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#fbbf24", letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 10 }}>
            Your Invitation Credentials
          </div>

          {/* Code + Copy */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "10px 12px",
              borderRadius: 13,
              background: "rgba(0,0,0,0.32)",
              border: "1px solid rgba(251,191,36,0.28)",
              marginBottom: 10,
            }}
          >
            <div>
              <div style={{ fontSize: 9.5, fontWeight: 700, color: "rgba(255,255,255,0.55)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                6-Digit Referral Code
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: "0.14em", color: "#fbbf24", fontFamily: "monospace", marginTop: 1 }}>
                {affiliateCode || "------"}
              </div>
            </div>
            <button
              type="button"
              onClick={copyCode}
              style={{
                padding: "8px 14px",
                borderRadius: 10,
                border: "none",
                background: copiedCode ? "#10b981" : "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
                color: copiedCode ? "#fff" : "#090b10",
                fontSize: 11.5,
                fontWeight: 900,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              {copiedCode ? "Copied!" : "Copy Code"}
            </button>
          </div>

          {/* Link + Copy */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 10px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.12)",
              marginBottom: 12,
            }}
          >
            <div
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: 11.5,
                color: "rgba(255,255,255,0.8)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                fontFamily: "monospace",
              }}
            >
              {referralLink}
            </div>
            <button
              type="button"
              onClick={copyLink}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                border: "1px solid rgba(251,191,36,0.35)",
                background: copiedLink ? "rgba(16,185,129,0.22)" : "rgba(251,191,36,0.14)",
                color: copiedLink ? "#34d399" : "#fbbf24",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              {copiedLink ? "Link Copied" : "Copy Link"}
            </button>
          </div>

          {/* Quick Share Actions */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7 }}>
            <button
              type="button"
              onClick={shareNative}
              style={{
                padding: "9px 6px",
                borderRadius: 10,
                border: "1px solid rgba(251,191,36,0.32)",
                background: "rgba(251,191,36,0.12)",
                color: "#fbbf24",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Share
            </button>
            <button
              type="button"
              onClick={shareWhatsApp}
              style={{
                padding: "9px 6px",
                borderRadius: 10,
                border: "1px solid rgba(37,211,102,0.32)",
                background: "rgba(37,211,102,0.14)",
                color: "#4ade80",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={shareTelegram}
              style={{
                padding: "9px 6px",
                borderRadius: 10,
                border: "1px solid rgba(56,189,248,0.32)",
                background: "rgba(56,189,248,0.14)",
                color: "#38bdf8",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Telegram
            </button>
            <button
              type="button"
              onClick={shareTwitter}
              style={{
                padding: "9px 6px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.18)",
                background: "rgba(255,255,255,0.06)",
                color: "#e2e8f0",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              X / Post
            </button>
          </div>
        </div>

        {/* ── Network & Earnings Ledger ── */}
        <div style={{ ...glassCard, padding: "14px" }}>
          {/* Tabs */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 6,
              padding: 4,
              borderRadius: 13,
              background: "rgba(0,0,0,0.32)",
              border: "1px solid rgba(255,255,255,0.08)",
              marginBottom: 12,
            }}
          >
            {[
              { id: "l1" as const, label: "L1 · 10%", count: level1.length },
              { id: "l2" as const, label: "L2 · 2%", count: level2.length },
              { id: "l3" as const, label: "L3 · 1%", count: level3.length },
              { id: "earnings" as const, label: "Payouts", count: earnings.length },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    padding: "8px 4px",
                    borderRadius: 10,
                    border: "none",
                    background: active
                      ? "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)"
                      : "transparent",
                    color: active ? "#090b10" : "rgba(255,255,255,0.68)",
                    fontSize: 11,
                    fontWeight: 900,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          {/* Search filter */}
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === "earnings"
                ? "Search payouts by phone or level…"
                : "Search team members by phone or name…"
            }
            style={{
              width: "100%",
              padding: "9px 12px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(255,255,255,0.04)",
              color: "#fff",
              fontSize: 12.5,
              outline: "none",
              marginBottom: 12,
              boxSizing: "border-box",
            }}
          />

          {/* Tab Content */}
          {activeTab === "earnings" ? (
            filteredEarnings.length === 0 ? (
              <div style={{ textAlign: "center", padding: "28px 14px" }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>💎</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#fff", marginBottom: 4 }}>
                  No Commission Payouts Yet
                </div>
                <p style={{ margin: 0, fontSize: 12, color: "rgba(255,255,255,0.6)" }}>
                  Share your code to earn 10%, 2%, and 1% whenever your referrals deposit.
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {filteredEarnings.map((e) => {
                  const badgeColor =
                    e.level === 1 ? "#fbbf24" : e.level === 2 ? "#34d399" : "#60a5fa";
                  return (
                    <div
                      key={e.key}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "10px 12px",
                        borderRadius: 12,
                        background: "rgba(255,255,255,0.03)",
                        border: "1px solid rgba(255,255,255,0.08)",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span
                            style={{
                              fontSize: 9.5,
                              fontWeight: 900,
                              padding: "2px 7px",
                              borderRadius: 999,
                              background: "rgba(255,255,255,0.07)",
                              color: badgeColor,
                            }}
                          >
                            L{e.level} · {e.percentage}%
                          </span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>
                            {maskContact(e.fromPhone)}
                          </span>
                        </div>
                        <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.55)", marginTop: 3 }}>
                          {e.depositAmount > 0 ? `From $${e.depositAmount.toFixed(2)} deposit · ` : ""}
                          {formatDateTime(e.createdAt)}
                        </div>
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 900, color: "#34d399", flexShrink: 0 }}>
                        +${e.amount.toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredMembers.length === 0 ? (
            <div style={{ textAlign: "center", padding: "28px 14px" }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🤝</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#fff", marginBottom: 4 }}>
                No Level {activeTab === "l1" ? "1" : activeTab === "l2" ? "2" : "3"} Members Yet
              </div>
              <p style={{ margin: "0 0 14px", fontSize: 12, color: "rgba(255,255,255,0.6)" }}>
                {activeTab === "l1"
                  ? "Invite friends with your code to earn 10% on every approved deposit they make."
                  : activeTab === "l2"
                  ? "When your Level 1 referrals invite their friends, you earn 2% automatically."
                  : "When your Level 2 network grows, you earn 1% on every Level 3 deposit."}
              </p>
              <button
                type="button"
                onClick={copyLink}
                style={{
                  padding: "8px 18px",
                  borderRadius: 999,
                  border: "none",
                  background: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
                  color: "#090b10",
                  fontSize: 12,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                Copy Invitation Link
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {filteredMembers.map((m) => {
                const label = m.displayName?.trim() || maskContact(m.phone, m.uid);
                const initial = label.charAt(0).toUpperCase() || "P";
                return (
                  <div
                    key={m.uid}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 12,
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 10,
                          background: "linear-gradient(135deg, rgba(251,191,36,0.22), rgba(217,119,6,0.14))",
                          border: "1px solid rgba(251,191,36,0.35)",
                          color: "#fbbf24",
                          fontWeight: 900,
                          fontSize: 13,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {initial}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 800, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {label}
                        </div>
                        <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.55)", marginTop: 1 }}>
                          Joined {formatDate(m.createdAt)}
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        padding: "3px 9px",
                        borderRadius: 999,
                        background: "rgba(16,185,129,0.14)",
                        color: "#34d399",
                        fontSize: 10,
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      Level {m.level || 1}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── How It Works ── */}
        <div style={{ ...glassCard, padding: "14px 16px" }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "#fbbf24", letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 10 }}>
            How Partner Rewards Work
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            {[
              { step: "1", title: "Share Code", desc: "Send your 6-digit code or link to friends." },
              { step: "2", title: "Team Deposits", desc: "Earn 10% L1, 2% L2 & 1% L3 on every deposit." },
              { step: "3", title: "Instant Credit", desc: "Rewards hit your withdrawable balance." },
            ].map((item) => (
              <div
                key={item.step}
                style={{
                  padding: "10px 8px",
                  borderRadius: 12,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <div
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 999,
                    background: "rgba(251,191,36,0.2)",
                    color: "#fbbf24",
                    fontSize: 11,
                    fontWeight: 900,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 6,
                  }}
                >
                  {item.step}
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: "#fff", marginBottom: 2 }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", lineHeight: 1.4 }}>
                  {item.desc}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Shell>
  );
}
