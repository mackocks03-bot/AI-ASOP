import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { get, onValue, push, ref, set, update } from "firebase/database";
import { db } from "@/firebase";
import { useAuth } from "@/context/AuthContext";
import { Shell } from "@/components/Shell";
import { PremiumSpinner } from "@/components/PremiumSpinner";
import { BrandLogo } from "@/components/BrandLogo";
import luckySpin3d from "@/assets/lucky-spin-3d.jpg";

interface DepositRecord {
  key: string;
  amount: number;
  createdAt: number;
  networkName?: string;
}

interface SpinHistoryItem {
  key: string;
  wonAmount: number;
  depositAmount: number;
  depositKey: string;
  createdAt: number;
}

const EXCLUDED_DEP_TYPES = [
  "referral_commission",
  "bot_reward",
  "admin_adjustment",
  "commission",
  "bot_activation",
  "admin_deduction",
  "spin_reward",
];

const SEGMENT_COUNT = 8;
const SEGMENT_DEG = 360 / SEGMENT_COUNT;

const SEGMENT_THEMES = [
  { fillA: "#f59e0b", fillB: "#92400e", text: "#090b10" },
  { fillA: "#1e293b", fillB: "#0f172a", text: "#fde68a" },
  { fillA: "#fbbf24", fillB: "#b45309", text: "#090b10" },
  { fillA: "#064e3b", fillB: "#022c22", text: "#a7f3d0" },
  { fillA: "#f59e0b", fillB: "#78350f", text: "#090b10" },
  { fillA: "#18181b", fillB: "#09090b", text: "#fbbf24" },
  { fillA: "#eab308", fillB: "#a16207", text: "#090b10" },
  { fillA: "#312e81", fillB: "#1e1b4b", text: "#fde68a" },
];

const glassCard: React.CSSProperties = {
  borderRadius: 20,
  background: "linear-gradient(155deg, rgba(20, 22, 30, 0.94) 0%, rgba(11, 13, 19, 0.96) 100%)",
  border: "1px solid rgba(251, 191, 36, 0.25)",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55), 0 0 28px rgba(217, 119, 6, 0.12)",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
};

/**
 * Builds the 8 wheel segments and the list of eligible winning indices:
 * - For deposits >= $500: wins are strictly between $20 and $30, while $100 and $500 appear on the wheel.
 * - For deposits < $500: wins are strictly < $15, scaled higher with deposit amount, while $100 and $500 appear as jackpot slices.
 */
function buildWheelConfig(depositAmount: number): {
  prizes: number[];
  eligibleIndices: number[];
  minWin: number;
  maxWin: number;
} {
  if (depositAmount >= 500) {
    const prizes = [20, 100, 24, 500, 22, 28, 25, 30];
    return {
      prizes,
      eligibleIndices: [0, 2, 4, 5, 6, 7],
      minWin: 20,
      maxWin: 30,
    };
  }

  const clamped = Math.max(4, depositAmount || 4);
  const ratio = Math.min(1, Math.log10(clamped / 4) / Math.log10(499 / 4));
  const minPrize = 0.2 + ratio * 3.8;   // $0.20 at $4 -> $4.00 near $500
  const maxPrize = 1.6 + ratio * 13.2;  // $1.60 at $4 -> $14.80 near $500 (strictly < $15)

  const factors = [0.15, 0.75, 0.35, 1.0, 0.55, 0.88];
  const winVals = factors.map((f) => {
    const raw = minPrize + (maxPrize - minPrize) * f;
    return parseFloat(Math.min(14.8, Math.max(0.15, raw)).toFixed(2));
  });

  // Put $100 and $500 on indices 1 and 3 as visual jackpot slices; eligible wins are indices 0, 2, 4, 5, 6, 7
  const prizes = [winVals[0], 100, winVals[1], 500, winVals[2], winVals[3], winVals[4], winVals[5]];
  return {
    prizes,
    eligibleIndices: [0, 2, 4, 5, 6, 7],
    minWin: Math.min(...winVals),
    maxWin: Math.max(...winVals),
  };
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export default function Spin() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [usedMap, setUsedMap] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<SpinHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winModal, setWinModal] = useState<{
    wonAmount: number;
    depositAmount: number;
  } | null>(null);
  const [spinError, setSpinError] = useState("");
  const spinLockRef = useRef(false);

  useEffect(() => {
    if (!user) {
      setDeposits([]);
      setUsedMap({});
      setHistory([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let payLoaded = false;
    let usedLoaded = false;

    const markReady = () => {
      if (payLoaded && usedLoaded) setLoading(false);
    };

    const unsubPay = onValue(
      ref(db, `userPayments/${user.uid}`),
      (snap) => {
        const list: DepositRecord[] = [];
        if (snap.exists()) {
          snap.forEach((child) => {
            const v = child.val() || {};
            const s = String(v.status || "").toLowerCase();
            const t = String(v.type || "deposit").toLowerCase();
            const amt = Number(v.amount || 0);
            if (
              ["completed", "success", "paid"].includes(s) &&
              !EXCLUDED_DEP_TYPES.includes(t) &&
              amt > 0
            ) {
              list.push({
                key: child.key || "",
                amount: amt,
                createdAt: Number(v.createdAt || 0),
                networkName: v.networkName || v.network,
              });
            }
          });
        }
        list.sort((a, b) => b.createdAt - a.createdAt);
        setDeposits(list);
        payLoaded = true;
        markReady();
      },
      () => {
        payLoaded = true;
        markReady();
      }
    );

    const unsubUsed = onValue(
      ref(db, `users/${user.uid}/spinUsedDeposits`),
      (snap) => {
        setUsedMap(snap.exists() ? (snap.val() as Record<string, boolean>) : {});
        usedLoaded = true;
        markReady();
      },
      () => {
        usedLoaded = true;
        markReady();
      }
    );

    const unsubHist = onValue(ref(db, `users/${user.uid}/spinHistory`), (snap) => {
      if (snap.exists()) {
        const list: SpinHistoryItem[] = [];
        snap.forEach((child) => {
          const v = child.val() || {};
          list.push({
            key: child.key || String(v.createdAt || Math.random()),
            wonAmount: Number(v.wonAmount || 0),
            depositAmount: Number(v.depositAmount || 0),
            depositKey: String(v.depositKey || ""),
            createdAt: Number(v.createdAt || 0),
          });
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setHistory(list);
      } else {
        setHistory([]);
      }
    });

    return () => {
      unsubPay();
      unsubUsed();
      unsubHist();
    };
  }, [user]);

  const availableDeposits = useMemo(
    () => deposits.filter((d) => d.key && !usedMap[d.key]),
    [deposits, usedMap]
  );

  const activeDeposit = availableDeposits[0] || null;
  const previewDepositAmount = activeDeposit?.amount || deposits[0]?.amount || 10;

  const wheelConfig = useMemo(
    () => buildWheelConfig(previewDepositAmount),
    [previewDepositAmount]
  );
  const wheelPrizes = wheelConfig.prizes;
  const minWheelPrize = wheelConfig.minWin;
  const maxWheelPrize = wheelConfig.maxWin;
  const totalSpinWinnings = useMemo(
    () => history.reduce((sum, item) => sum + item.wonAmount, 0),
    [history]
  );

  async function handleSpin() {
    if (!user) {
      navigate("/login");
      return;
    }
    if (spinning || spinLockRef.current) return;
    if (!activeDeposit) {
      setSpinError("Make an approved deposit to unlock a Lucky Wheel spin!");
      return;
    }

    setSpinError("");
    spinLockRef.current = true;
    setSpinning(true);

    // Pick random winning segment from eligible indices for this deposit tier
    const pool = wheelConfig.eligibleIndices;
    const winIndex = pool[Math.floor(Math.random() * pool.length)];
    const wonAmount = wheelPrizes[winIndex];

    // Segment center angle is (winIndex * 45 + 22.5) deg clockwise from top.
    // To align that segment with the top pointer (0 deg), wheel rotation mod 360 must equal (360 - centerAngle).
    const centerAngle = winIndex * SEGMENT_DEG + SEGMENT_DEG / 2;
    const jitter = (Math.random() - 0.5) * 14; // small natural offset inside slice
    const targetMod = (360 - centerAngle + jitter + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const extraTurns = 6 * 360;
    const nextRotation = rotation + extraTurns + delta;

    setRotation(nextRotation);

    setTimeout(async () => {
      try {
        const usedRef = ref(db, `users/${user.uid}/spinUsedDeposits/${activeDeposit.key}`);
        const checkSnap = await get(usedRef);
        if (checkSnap.exists() && checkSnap.val() === true) {
          setSpinError("This deposit's spin chance was already used.");
          setSpinning(false);
          spinLockRef.current = false;
          return;
        }

        const nowTs = Date.now();
        await set(usedRef, true);

        await push(ref(db, `users/${user.uid}/spinHistory`), {
          wonAmount,
          depositAmount: activeDeposit.amount,
          depositKey: activeDeposit.key,
          createdAt: nowTs,
        });

        await push(ref(db, `userPayments/${user.uid}`), {
          amount: wonAmount,
          currency: "USD",
          type: "spin_reward",
          status: "completed",
          description: `Lucky Wheel Win (From $${activeDeposit.amount.toFixed(2)} deposit)`,
          depositKey: activeDeposit.key,
          depositAmount: activeDeposit.amount,
          createdAt: nowTs,
        });

        const uRef = ref(db, `users/${user.uid}`);
        const uSnap = await get(uRef);
        if (uSnap.exists()) {
          const curBal = Number(uSnap.val().balance || 0);
          await update(uRef, {
            balance: parseFloat((curBal + wonAmount).toFixed(2)),
            updatedAt: nowTs,
          });
        }

        await push(ref(db, `userNotifications/${user.uid}`), {
          type: "bot_reward",
          title: "🎡 Lucky Wheel Win!",
          message: `Congratulations! You won +$${wonAmount.toFixed(2)} USD on the Lucky Wheel.`,
          createdAt: nowTs,
          read: false,
          meta: {
            amount: wonAmount,
            currency: "USD",
            depositAmount: activeDeposit.amount,
          },
        });

        setWinModal({ wonAmount, depositAmount: activeDeposit.amount });
      } catch (err) {
        console.error("Spin payout failed:", err);
        setSpinError("Could not credit spin reward. Please try again.");
      } finally {
        setSpinning(false);
        spinLockRef.current = false;
      }
    }, 4900);
  }

  if (loading) {
    return (
      <Shell>
        <div style={{ minHeight: "65vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <PremiumSpinner />
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <style>{`
        @keyframes spinFloat3d {
          0%, 100% { transform: translateY(0) rotateY(-4deg); }
          50% { transform: translateY(-6px) rotateY(4deg); }
        }
        @keyframes rimBlink {
          0%, 100% { opacity: 1; transform: scale(1.1); }
          50% { opacity: 0.35; transform: scale(0.85); }
        }
        @keyframes winPop {
          0% { opacity: 0; transform: scale(0.82) translateY(16px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>

      <div style={{ paddingBottom: 28, display: "flex", flexDirection: "column", gap: 14 }}>
        {/* ── Header ── */}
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
              <div style={{ fontSize: 10, fontWeight: 800, color: "#fbbf24", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Deposit Bonus Rewards
              </div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "#fff", letterSpacing: "-0.02em" }}>
                Lucky Wheel
              </h1>
            </div>
          </div>

          <div
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              background: availableDeposits.length > 0
                ? "linear-gradient(135deg, rgba(16,185,129,0.22), rgba(5,150,105,0.12))"
                : "rgba(251,191,36,0.12)",
              border: `1px solid ${availableDeposits.length > 0 ? "rgba(52,211,153,0.45)" : "rgba(251,191,36,0.3)"}`,
              fontSize: 11.5,
              fontWeight: 900,
              color: availableDeposits.length > 0 ? "#34d399" : "#fbbf24",
              whiteSpace: "nowrap",
            }}
          >
            {availableDeposits.length} {availableDeposits.length === 1 ? "Spin" : "Spins"} Left
          </div>
        </div>

        {/* ── 3D Hero Showcase Banner ── */}
        <div
          style={{
            ...glassCard,
            padding: "12px 14px",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <img
            src={luckySpin3d}
            alt="3D Lucky Wheel"
            style={{
              width: 58,
              height: 58,
              borderRadius: 14,
              objectFit: "cover",
              border: "1px solid rgba(251,191,36,0.4)",
              boxShadow: "0 8px 22px rgba(251,191,36,0.22)",
              animation: "spinFloat3d 4s ease-in-out infinite",
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 900, color: "#fff" }}>
              1 Deposit = 1 Lucky Spin
            </div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.68)", lineHeight: 1.45, marginTop: 2 }}>
              Every approved deposit gives you 1 spin. Spin the Lucky Wheel for instant cash rewards up to{" "}
              <strong style={{ color: "#fbbf24" }}>$500</strong>!
            </div>
          </div>
        </div>

        {/* ── Interactive 3D Lucky Wheel Card ── */}
        <div
          style={{
            ...glassCard,
            padding: "20px 14px 18px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* Ambient radial spotlight */}
          <div
            style={{
              position: "absolute",
              top: "42%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: 320,
              height: 320,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(251,191,36,0.18) 0%, rgba(16,185,129,0.06) 45%, transparent 72%)",
              pointerEvents: "none",
            }}
          />

          {/* Current Spin Status Pill */}
          <div
            style={{
              marginBottom: 14,
              padding: "5px 12px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(251,191,36,0.28)",
              fontSize: 11,
              fontWeight: 800,
              color: "#fde68a",
              zIndex: 2,
            }}
          >
            {activeDeposit
              ? `Ready to Spin · $${activeDeposit.amount.toFixed(2)} Deposit Bonus`
              : "Deposit to Unlock Your Next Lucky Spin"}
          </div>

          {/* 3D Wheel Container */}
          <div
            style={{
              position: "relative",
              width: "min(82vw, 310px)",
              height: "min(82vw, 310px)",
              perspective: "900px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 2,
            }}
          >
            {/* Top 3D Pointer */}
            <div
              style={{
                position: "absolute",
                top: -12,
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 20,
                filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.85))",
              }}
            >
              <svg width="34" height="38" viewBox="0 0 34 38">
                <defs>
                  <linearGradient id="ptrGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fef3c7" />
                    <stop offset="50%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                </defs>
                <path d="M17 37 L4 10 C2 5 6 1 11 1 L23 1 C28 1 32 5 30 10 Z" fill="url(#ptrGold)" stroke="#090b10" strokeWidth="2" />
                <circle cx="17" cy="11" r="4" fill="#10b981" />
              </svg>
            </div>

            {/* Outer Metallic 3D Bezel + Chasing Lights */}
            <div
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                borderRadius: "50%",
                padding: 13,
                background: "linear-gradient(145deg, #fde68a 0%, #d97706 45%, #78350f 100%)",
                boxShadow:
                  "0 18px 42px rgba(0,0,0,0.75), inset 0 2px 6px rgba(255,255,255,0.6), 0 0 32px rgba(251,191,36,0.28)",
                boxSizing: "border-box",
                transform: spinning ? "rotateX(8deg) scale(1.01)" : "rotateX(10deg)",
                transition: "transform 0.4s ease",
              }}
            >
              {/* 16 Rim LED Pegs */}
              {Array.from({ length: 16 }).map((_, i) => {
                const angle = (i * 360) / 16;
                const rad = (angle * Math.PI) / 180;
                const x = 50 + 47.5 * Math.cos(rad);
                const y = 50 + 47.5 * Math.sin(rad);
                return (
                  <span
                    key={i}
                    style={{
                      position: "absolute",
                      left: `${x}%`,
                      top: `${y}%`,
                      width: 6,
                      height: 6,
                      marginLeft: -3,
                      marginTop: -3,
                      borderRadius: "50%",
                      background: i % 2 === 0 ? "#fef3c7" : "#34d399",
                      boxShadow: i % 2 === 0 ? "0 0 8px #fbbf24" : "0 0 8px #34d399",
                      animationName: "rimBlink",
                      animationDuration: spinning ? "0.35s" : "1.4s",
                      animationTimingFunction: "ease-in-out",
                      animationIterationCount: "infinite",
                      animationDelay: `${(i % 2) * 0.25}s`,
                      pointerEvents: "none",
                      zIndex: 5,
                    }}
                  />
                );
              })}

              {/* Rotating SVG Wheel */}
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "3px solid #090b10",
                  boxShadow: "inset 0 0 20px rgba(0,0,0,0.65)",
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning
                    ? "transform 4.8s cubic-bezier(0.12, 0.88, 0.16, 1)"
                    : "none",
                }}
              >
                <svg viewBox="0 0 300 300" style={{ width: "100%", height: "100%", display: "block" }}>
                  <defs>
                    {SEGMENT_THEMES.map((t, i) => (
                      <radialGradient key={i} id={`segGrad-${i}`} cx="50%" cy="50%" r="65%">
                        <stop offset="0%" stopColor={t.fillA} />
                        <stop offset="100%" stopColor={t.fillB} />
                      </radialGradient>
                    ))}
                  </defs>
                  {wheelPrizes.map((prize, idx) => {
                    const startAngle = idx * SEGMENT_DEG;
                    const endAngle = startAngle + SEGMENT_DEG;
                    const midAngle = startAngle + SEGMENT_DEG / 2;
                    const labelPos = polarToCartesian(150, 150, 100, midAngle);
                    const theme = SEGMENT_THEMES[idx % SEGMENT_THEMES.length];

                    return (
                      <g key={idx}>
                        <path
                          d={describeSlice(150, 150, 148, startAngle, endAngle)}
                          fill={`url(#segGrad-${idx})`}
                          stroke="rgba(254, 243, 199, 0.35)"
                          strokeWidth="1.5"
                        />
                        <text
                          x={labelPos.x}
                          y={labelPos.y}
                          fill={theme.text}
                          fontSize="14.5"
                          fontWeight="900"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${midAngle}, ${labelPos.x}, ${labelPos.y})`}
                        >
                          ${prize.toFixed(2)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Center 3D Hub */}
              <button
                type="button"
                onClick={handleSpin}
                disabled={spinning}
                aria-label="Spin the wheel"
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  width: 66,
                  height: 66,
                  borderRadius: "50%",
                  border: "3px solid #fde68a",
                  background: "radial-gradient(circle at 30% 30%, #27272a 0%, #090b10 85%)",
                  boxShadow: "0 8px 20px rgba(0,0,0,0.8), 0 0 18px rgba(251,191,36,0.45)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: spinning ? "not-allowed" : "pointer",
                  zIndex: 12,
                  padding: 0,
                }}
              >
                <BrandLogo size={42} ringWidth={2} />
              </button>
            </div>
          </div>

          {spinError && (
            <div
              style={{
                marginTop: 14,
                width: "100%",
                padding: "8px 12px",
                borderRadius: 10,
                background: "rgba(246,70,93,0.12)",
                border: "1px solid rgba(246,70,93,0.3)",
                color: "#fca5a5",
                fontSize: 12,
                fontWeight: 700,
                textAlign: "center",
              }}
            >
              {spinError}
            </div>
          )}

          {/* Action CTA */}
          <div style={{ width: "100%", marginTop: 18 }}>
            {!user ? (
              <Link
                to="/login"
                style={{
                  display: "block",
                  width: "100%",
                  padding: "13px",
                  borderRadius: 13,
                  background: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
                  color: "#090b10",
                  fontSize: 14,
                  fontWeight: 900,
                  textAlign: "center",
                  textDecoration: "none",
                }}
              >
                Sign In to Spin
              </Link>
            ) : availableDeposits.length > 0 ? (
              <button
                type="button"
                disabled={spinning}
                onClick={handleSpin}
                style={{
                  width: "100%",
                  padding: "13px",
                  borderRadius: 13,
                  border: "none",
                  background: spinning
                    ? "rgba(251,191,36,0.4)"
                    : "linear-gradient(135deg, #f59e0b 0%, #fbbf24 50%, #fde68a 100%)",
                  color: "#090b10",
                  fontSize: 14.5,
                  fontWeight: 900,
                  letterSpacing: "0.03em",
                  cursor: spinning ? "not-allowed" : "pointer",
                  boxShadow: spinning ? "none" : "0 10px 26px rgba(245, 158, 11, 0.35)",
                }}
              >
                {spinning ? "Spinning Lucky Wheel…" : "🎡 SPIN NOW & WIN"}
              </button>
            ) : (
              <Link
                to="/deposit"
                style={{
                  display: "block",
                  width: "100%",
                  padding: "13px",
                  borderRadius: 13,
                  background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                  color: "#fff",
                  fontSize: 13.5,
                  fontWeight: 900,
                  textAlign: "center",
                  textDecoration: "none",
                  boxShadow: "0 10px 24px rgba(16,185,129,0.28)",
                }}
              >
                + Deposit to Unlock a Free Spin
              </Link>
            )}
          </div>
        </div>

        {/* ── Stats & Recent Spin Wins ── */}
        <div style={{ ...glassCard, padding: "14px 16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.6)", textTransform: "uppercase" }}>
                Total Spin Winnings
              </div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "#34d399" }}>
                +${totalSpinWinnings.toFixed(2)} USD
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.6)", textTransform: "uppercase" }}>
                Total Spins
              </div>
              <div style={{ fontSize: 18, fontWeight: 900, color: "#fbbf24" }}>
                {history.length}
              </div>
            </div>
          </div>

          {history.length === 0 ? (
            <div
              style={{
                padding: "16px 12px",
                borderRadius: 12,
                background: "rgba(255,255,255,0.03)",
                border: "1px dashed rgba(255,255,255,0.14)",
                textAlign: "center",
                fontSize: 12,
                color: "rgba(255,255,255,0.6)",
              }}
            >
              No spins completed yet. Every approved deposit grants 1 spin!
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {history.slice(0, 10).map((item) => (
                <div
                  key={item.key}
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
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: "#fff" }}>
                      Lucky Wheel Win
                    </div>
                    <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.58)", marginTop: 2 }}>
                      From ${item.depositAmount.toFixed(2)} deposit ·{" "}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: "#34d399" }}>
                    +${item.wonAmount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Win Celebration Modal ── */}
      {winModal && (
        <div
          onClick={() => setWinModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1100,
            background: "rgba(0,0,0,0.78)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 340,
              borderRadius: 24,
              background: "linear-gradient(160deg, #1b1824 0%, #090b10 100%)",
              border: "1px solid rgba(251, 191, 36, 0.45)",
              boxShadow: "0 24px 60px rgba(0,0,0,0.85), 0 0 40px rgba(251,191,36,0.28)",
              padding: "26px 20px 22px",
              textAlign: "center",
              animation: "winPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
            }}
          >
            <img
              src={luckySpin3d}
              alt="Lucky Win"
              style={{
                width: 92,
                height: 92,
                borderRadius: 20,
                objectFit: "cover",
                margin: "0 auto 14px",
                border: "2px solid rgba(251,191,36,0.5)",
                boxShadow: "0 12px 30px rgba(251,191,36,0.3)",
              }}
            />
            <div style={{ fontSize: 11, fontWeight: 800, color: "#fbbf24", letterSpacing: "0.08em", textTransform: "uppercase" }}>
              Congratulations!
            </div>
            <div
              style={{
                fontSize: 34,
                fontWeight: 900,
                color: "#34d399",
                margin: "6px 0 4px",
              }}
            >
              +${winModal.wonAmount.toFixed(2)}
            </div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.68)", marginBottom: 18 }}>
              Credited to your wallet from your ${winModal.depositAmount.toFixed(2)} deposit spin.
            </div>
            <button
              type="button"
              onClick={() => setWinModal(null)}
              style={{
                width: "100%",
                padding: "12px",
                borderRadius: 12,
                border: "none",
                background: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
                color: "#090b10",
                fontSize: 13.5,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              Awesome!
            </button>
          </div>
        </div>
      )}
    </Shell>
  );
}
