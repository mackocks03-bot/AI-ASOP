import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/context/AuthContext";
import { Link } from "react-router-dom";
import { ref, onValue, update } from "firebase/database";
import { db } from "@/firebase";
import { CINEMA_MOVIES } from "@/lib/cinema";
import luckySpin3d from "@/assets/lucky-spin-3d.jpg";

// ─── Glass Card Token ─────────────────────────────────────────────────────────
const glassCard: React.CSSProperties = {
  borderRadius: 22,
  background: "linear-gradient(155deg, rgba(18, 18, 22, 0.88) 0%, rgba(28, 24, 20, 0.86) 60%, rgba(45, 22, 4, 0.86) 100%)",
  backdropFilter: "blur(16px)",
  border: "1px solid rgba(251, 191, 36, 0.28)",
  boxShadow: "0 18px 40px rgba(0, 0, 0, 0.38), 0 4px 16px rgba(217, 119, 6, 0.12)",
  color: "#ffffff",
};

// ─── Gold Vault Balance Card ──────────────────────────────────────────────────
function GoldVaultCard({
  balance,
  hideBalance,
  toggleHide,
}: {
  balance: number | null;
  hideBalance: boolean;
  toggleHide: () => void;
}) {
  return (
    <div
      style={{
        ...glassCard,
        padding: "20px",
        marginBottom: 20,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -60,
          right: -40,
          width: 180,
          height: 180,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(251, 191, 36, 0.22) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, position: "relative", zIndex: 1 }}>
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: "#fde68a", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            Gold Vault
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: "rgba(255,255,255,0.85)", marginTop: 1 }}>
            Available USD Balance
          </div>
        </div>

        <button
          type="button"
          onClick={toggleHide}
          style={{
            border: "1px solid rgba(251, 191, 36, 0.3)",
            background: "rgba(255, 255, 255, 0.06)",
            color: "#fde68a",
            cursor: "pointer",
            padding: "6px 12px",
            borderRadius: 999,
            fontSize: 11.5,
            fontWeight: 700,
          }}
        >
          {hideBalance ? "Show" : "Hide"}
        </button>
      </div>

      <div
        style={{
          padding: "14px 16px",
          borderRadius: 16,
          background: "rgba(255, 255, 255, 0.05)",
          border: "1px solid rgba(251, 191, 36, 0.18)",
          marginBottom: 16,
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          position: "relative",
          zIndex: 1,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <span style={{ fontSize: 20, fontWeight: 900, color: "#fbbf24" }}>$</span>
          <span style={{ fontSize: 32, fontWeight: 900, color: "#ffffff", letterSpacing: "-0.03em" }}>
            {hideBalance ? "••••••" : balance !== null ? balance.toFixed(2) : "0.00"}
          </span>
        </div>
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 900,
            color: "#18181b",
            background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
            padding: "3px 10px",
            borderRadius: 999,
            letterSpacing: "0.06em",
          }}
        >
          USD
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, position: "relative", zIndex: 1 }}>
        <Link
          to="/deposit"
          style={{
            padding: "11px 14px",
            borderRadius: 14,
            background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #b45309 100%)",
            color: "#18181b",
            fontWeight: 900,
            fontSize: 13,
            textAlign: "center",
            textDecoration: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            boxShadow: "0 6px 18px rgba(245, 158, 11, 0.35)",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
            <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
          <span>Deposit</span>
        </Link>
        <Link
          to="/withdraw"
          style={{
            padding: "11px 14px",
            borderRadius: 14,
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            color: "#ffffff",
            fontWeight: 700,
            fontSize: 13,
            textAlign: "center",
            textDecoration: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 15V3m0 0l-4 4m4-4l4 4" />
            <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
          <span>Withdraw</span>
        </Link>
      </div>
    </div>
  );
}

// ─── Live User Activity Ticker (Zimbabwean + Real DB Mix) ─────────────────────
interface ActivityItem {
  phone: string;
  type: "deposit" | "commission";
  amount: string;
  time: string;
}

const DEMO_ZIM_ACTIVITY: ActivityItem[] = [
  { phone: "+263 77****319", type: "deposit",    amount: "$150.00", time: "Just now" },
  { phone: "+263 71****842", type: "commission", amount: "+$24.00", time: "1m ago" },
  { phone: "+263 78****508", type: "deposit",    amount: "$500.00", time: "2m ago" },
  { phone: "+263 73****614", type: "commission", amount: "+$18.50", time: "3m ago" },
  { phone: "+263 77****275", type: "deposit",    amount: "$80.00",  time: "4m ago" },
  { phone: "+263 71****491", type: "commission", amount: "+$42.00", time: "5m ago" },
  { phone: "+263 78****903", type: "deposit",    amount: "$200.00", time: "6m ago" },
  { phone: "+263 77****167", type: "commission", amount: "+$15.00", time: "7m ago" },
];

function maskZimPhone(raw?: string | null): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  // Handle synthetic email like u263771234567@aiasop.com
  if (digits.startsWith("263")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("0") && digits.length >= 9) {
    digits = digits.slice(1);
  } else {
    return null; // Only show Zimbabwean numbers
  }
  if (digits.length < 7) return null;
  const prefix = digits.slice(0, 2);
  const suffix = digits.slice(-3);
  return `+263 ${prefix}****${suffix}`;
}

function formatAgo(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function LiveActivityTicker({ userId, userPhone }: { userId?: string; userPhone?: string | null }) {
  const [realItems, setRealItems] = useState<ActivityItem[]>([]);

  useEffect(() => {
    if (!userId) {
      setRealItems([]);
      return;
    }

    let manualList: ActivityItem[] = [];
    let myPayList: ActivityItem[] = [];
    let myCommList: ActivityItem[] = [];

    const sync = () => {
      const combined = [...myPayList, ...myCommList, ...manualList].slice(0, 10);
      setRealItems(combined);
    };

    const unsubManual = onValue(
      ref(db, "manualPayments"),
      (snap) => {
        const next: ActivityItem[] = [];
        if (snap.exists()) {
          snap.forEach((c) => {
            const v = c.val();
            const status = String(v?.status || "").toLowerCase();
            const masked = maskZimPhone(v?.phone || v?.accountNo || v?.senderPhone);
            const amt = Number(v?.amount) || 0;
            if (masked && amt > 0 && ["approved", "completed", "success", "paid"].includes(status)) {
              next.push({
                phone: masked,
                type: "deposit",
                amount: `$${amt.toFixed(2)}`,
                time: v?.createdAt ? formatAgo(Number(v.createdAt)) : "Recent",
              });
            }
          });
        }
        manualList = next.reverse().slice(0, 6);
        sync();
      },
      () => {}
    );

    const selfMasked = maskZimPhone(userPhone) || "+263 77****" + String(userId).slice(-3).replace(/\W/g, "8").padStart(3, "8");

    const unsubMyPay = onValue(
      ref(db, `userPayments/${userId}`),
      (snap) => {
        const next: ActivityItem[] = [];
        if (snap.exists()) {
          snap.forEach((c) => {
            const v = c.val();
            const status = String(v?.status || "").toLowerCase();
            const amt = Number(v?.amount) || 0;
            if (amt > 0 && ["completed", "success", "paid"].includes(status)) {
              const isReward = v?.type === "bot_reward" || v?.type === "commission";
              const p = maskZimPhone(v?.phone) || selfMasked;
              next.push({
                phone: p,
                type: isReward ? "commission" : "deposit",
                amount: isReward ? `+$${amt.toFixed(2)}` : `$${amt.toFixed(2)}`,
                time: v?.createdAt ? formatAgo(Number(v.createdAt)) : "Recent",
              });
            }
          });
        }
        myPayList = next.reverse().slice(0, 4);
        sync();
      },
      () => {}
    );

    const unsubComm = onValue(
      ref(db, `commissions/${userId}`),
      (snap) => {
        const next: ActivityItem[] = [];
        if (snap.exists()) {
          snap.forEach((c) => {
            const v = c.val();
            const amt = Number(v?.amount || v?.commissionAmount) || 0;
            if (amt > 0) {
              const p = maskZimPhone(v?.fromPhone || v?.phone) || selfMasked;
              next.push({
                phone: p,
                type: "commission",
                amount: `+$${amt.toFixed(2)}`,
                time: v?.createdAt ? formatAgo(Number(v.createdAt)) : "Recent",
              });
            }
          });
        }
        myCommList = next.reverse().slice(0, 4);
        sync();
      },
      () => {}
    );

    return () => {
      unsubManual();
      unsubMyPay();
      unsubComm();
    };
  }, [userId, userPhone]);

  // Mix real database activities with Zimbabwean demo activities
  const mixedFeed: ActivityItem[] = [];
  const maxLen = Math.max(realItems.length, DEMO_ZIM_ACTIVITY.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < realItems.length) mixedFeed.push(realItems[i]);
    if (i < DEMO_ZIM_ACTIVITY.length) mixedFeed.push(DEMO_ZIM_ACTIVITY[i]);
  }

  const doubled = [...mixedFeed, ...mixedFeed];

  return (
    <div
      style={{
        ...glassCard,
        width: "calc(100% + 12px)",
        marginLeft: -6,
        marginRight: -6,
        padding: "10px 14px",
        marginBottom: 18,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes tickerScrollUp {
          0%   { transform: translateY(0%); }
          100% { transform: translateY(-50%); }
        }
        .live-ticker-track {
          animation: tickerScrollUp 18s linear infinite;
          will-change: transform;
        }
        .live-ticker-track:hover {
          animation-play-state: paused;
        }
      `}</style>

      {/* Compact Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: "#10b981",
              boxShadow: "0 0 8px rgba(16, 185, 129, 0.85)",
              display: "inline-block",
            }}
          />
          <span style={{ fontSize: 10.5, fontWeight: 800, color: "#fde68a", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            Live Activity
          </span>
        </div>
        <span style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.55)" }}>
          Deposits & Commissions
        </span>
      </div>

      {/* Clipped Vertical Scrolling Viewport */}
      <div
        style={{
          height: 68,
          overflow: "hidden",
          position: "relative",
          maskImage: "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
        }}
      >
        <div className="live-ticker-track">
          {doubled.map((item, idx) => {
            const isComm = item.type === "commission";
            return (
              <div
                key={`${item.phone}-${idx}`}
                style={{
                  height: 34,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "0 6px",
                  borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: 9.5,
                      fontWeight: 800,
                      padding: "2px 7px",
                      borderRadius: 999,
                      background: isComm ? "rgba(16, 185, 129, 0.16)" : "rgba(251, 191, 36, 0.16)",
                      color: isComm ? "#34d399" : "#fbbf24",
                      border: isComm ? "1px solid rgba(16, 185, 129, 0.3)" : "1px solid rgba(251, 191, 36, 0.3)",
                      flexShrink: 0,
                    }}
                  >
                    {isComm ? "Commission" : "Deposit"}
                  </span>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: "#ffffff", fontFamily: "monospace", letterSpacing: "0.02em" }}>
                    {item.phone}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 900, color: isComm ? "#34d399" : "#fde68a" }}>
                    {item.amount}
                  </span>
                  <span style={{ fontSize: 10, color: "rgba(255,255,255,0.45)", fontWeight: 600 }}>
                    {item.time}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Home Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const { user } = useAuth();
  const [movieTab, setMovieTab] = useState<"all" | "top" | "recent">("all");
  const [balance, setBalance] = useState<number | null>(null);
  const [hideBalance, setHideBalance] = useState<boolean>(() => {
    return localStorage.getItem("binance_hide_balance") === "true";
  });

  const toggleHideBalance = () => {
    setHideBalance((prev) => {
      const next = !prev;
      localStorage.setItem("binance_hide_balance", String(next));
      return next;
    });
  };

  useEffect(() => {
    if (!user) {
      setBalance(0);
      return;
    }

    const pRef = ref(db, `userPayments/${user.uid}`);
    const wRef = ref(db, `withdrawRequests/${user.uid}`);

    let totalDeposits = 0;
    let totalWithdraws = 0;

    const unsubP = onValue(pRef, (snap) => {
      totalDeposits = 0;
      if (snap.exists()) {
        snap.forEach((child) => {
          const v = child.val();
          const s = String(v.status || "").toLowerCase();
          if (["completed", "success", "paid"].includes(s)) {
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
          const s = String(v.status || "").toLowerCase();
          if (!["failed", "rejected", "cancelled"].includes(s)) {
            totalWithdraws += Number(v.amount) || 0;
          }
        });
      }
      const bal = Math.max(0, totalDeposits - totalWithdraws);
      setBalance(bal);
      update(ref(db, `users/${user.uid}`), { balance: bal }).catch(() => {});
    });

    return () => {
      unsubP();
      unsubW();
    };
  }, [user]);

  const sortedMovies = [...CINEMA_MOVIES].sort((a, b) => {
    if (movieTab === "top") return b.rating - a.rating;
    if (movieTab === "recent") return b.year - a.year;
    return 0;
  });

  return (
    <Shell>
      <style>{`
        @keyframes homeWheelSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes homeSpinGlow {
          0%, 100% { box-shadow: 0 14px 32px rgba(0, 0, 0, 0.5), 0 0 18px rgba(251, 191, 36, 0.20); }
          50% { box-shadow: 0 14px 36px rgba(0, 0, 0, 0.6), 0 0 28px rgba(251, 191, 36, 0.42); }
        }
      `}</style>

      {/* ── Gold Vault Card ── */}
      {user && (
        <GoldVaultCard
          balance={balance}
          hideBalance={hideBalance}
          toggleHide={toggleHideBalance}
        />
      )}

      {/* ── Prominent Animated Lucky Wheel Spin Section ── */}
      <Link
        to="/spin"
        style={{
          borderRadius: 20,
          background: "linear-gradient(155deg, rgba(24, 24, 32, 0.96) 0%, rgba(56, 26, 4, 0.94) 100%)",
          border: "1.5px solid rgba(251, 191, 36, 0.45)",
          padding: "14px 16px",
          marginBottom: 18,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          textDecoration: "none",
          color: "#fff",
          animation: "homeSpinGlow 3s ease-in-out infinite",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: "50%",
              padding: 2.5,
              background: "linear-gradient(135deg, #fef3c7 0%, #fbbf24 55%, #b45309 100%)",
              boxShadow: "0 0 18px rgba(251, 191, 36, 0.45)",
              flexShrink: 0,
            }}
          >
            <img
              src={luckySpin3d}
              alt="Lucky Wheel"
              style={{
                width: "100%",
                height: "100%",
                borderRadius: "50%",
                objectFit: "cover",
                animation: "homeWheelSpin 7s linear infinite",
                display: "block",
              }}
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontWeight: 900, fontSize: 15, color: "#fbbf24" }}>
                Lucky Wheel Spin
              </span>
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 900,
                  padding: "2px 7px",
                  borderRadius: 999,
                  background: "rgba(16, 185, 129, 0.18)",
                  border: "1px solid rgba(52, 211, 153, 0.4)",
                  color: "#34d399",
                  textTransform: "uppercase",
                }}
              >
                Hot
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.75)", marginTop: 2 }}>
              1 free spin per deposit · Win up to $500
            </div>
          </div>
        </div>
        <span
          style={{
            padding: "8px 13px 8px 9px",
            borderRadius: 999,
            background: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 55%, #fde68a 100%)",
            color: "#090b10",
            fontWeight: 900,
            fontSize: 12,
            whiteSpace: "nowrap",
            flexShrink: 0,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            boxShadow: "0 6px 16px rgba(245, 158, 11, 0.38)",
          }}
        >
          <img
            src={luckySpin3d}
            alt=""
            style={{
              width: 22,
              height: 22,
              borderRadius: "50%",
              objectFit: "cover",
              border: "1.5px solid #090b10",
              animation: "homeWheelSpin 2.5s linear infinite",
            }}
          />
          <span>Spin &amp; Win</span>
        </span>
      </Link>

      {/* ── Live User Activity Ticker ── */}
      <LiveActivityTicker userId={user?.uid} userPhone={user?.displayName || user?.email} />

      {/* ── Brushed Gold Cinema Pass Banner ── */}
      <div
        style={{
          borderRadius: 20,
          background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 48%, #b45309 100%)",
          padding: "16px 18px",
          marginBottom: 22,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          boxShadow: "0 14px 30px rgba(217, 119, 6, 0.3)",
          color: "#18181b",
        }}
      >
        <div>
          <div style={{ fontWeight: 900, fontSize: 15 }}>Stream 4K Action Cinema</div>
          <div style={{ fontSize: 12, fontWeight: 600, opacity: 0.85, marginTop: 2 }}>
            Activate a Cinema Pass & earn daily dividends
          </div>
        </div>
        <Link
          to="/wealth"
          style={{
            padding: "9px 15px",
            borderRadius: 999,
            background: "#18181b",
            color: "#fde68a",
            fontWeight: 800,
            fontSize: 12,
            textDecoration: "none",
            whiteSpace: "nowrap",
          }}
        >
          Wealth →
        </Link>
      </div>

      {/* ── Action Movie Poster Grid ── */}
      <div style={{ ...glassCard, padding: "18px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 900, fontSize: 16 }}>Action Movies</span>
          <div style={{ display: "flex", gap: 5 }}>
            {([
              { id: "all", label: "All" },
              { id: "top", label: "Top Rated" },
              { id: "recent", label: "Newest" },
            ] as const).map((tab) => {
              const active = movieTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMovieTab(tab.id)}
                  style={{
                    padding: "5px 12px",
                    borderRadius: 999,
                    border: active ? "none" : "1px solid rgba(255,255,255,0.14)",
                    cursor: "pointer",
                    fontSize: 11.5,
                    fontWeight: 800,
                    background: active ? "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)" : "transparent",
                    color: active ? "#18181b" : "rgba(255,255,255,0.7)",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
          {sortedMovies.map((movie) => (
            <Link
              key={movie.id}
              to="/tasks"
              style={{
                borderRadius: 16,
                overflow: "hidden",
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(251, 191, 36, 0.22)",
                textDecoration: "none",
                color: "#ffffff",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div style={{ position: "relative", height: 185, background: "#09090b" }}>
                <img
                  src={movie.img}
                  alt={movie.title}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
                <span
                  style={{
                    position: "absolute",
                    top: 8,
                    left: 8,
                    padding: "2px 7px",
                    borderRadius: 999,
                    background: "rgba(9, 9, 11, 0.85)",
                    border: "1px solid rgba(251, 191, 36, 0.45)",
                    color: "#fbbf24",
                    fontSize: 10,
                    fontWeight: 800,
                  }}
                >
                  ★ {movie.rating.toFixed(1)}
                </span>
                <span
                  style={{
                    position: "absolute",
                    bottom: 8,
                    right: 8,
                    padding: "2px 7px",
                    borderRadius: 999,
                    background: "rgba(245, 158, 11, 0.9)",
                    color: "#18181b",
                    fontSize: 9.5,
                    fontWeight: 900,
                  }}
                >
                  {movie.quality}
                </span>
              </div>
              <div style={{ padding: "10px 11px" }}>
                <div style={{ fontWeight: 800, fontSize: 13.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {movie.title}
                </div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.65)", marginTop: 2 }}>
                  {movie.year} • {movie.duration}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </Shell>
  );
}
