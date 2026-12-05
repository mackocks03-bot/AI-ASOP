import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/context/AuthContext";
import { Link } from "react-router-dom";
import { ref, onValue, push, set, update, get } from "firebase/database";
import { db } from "@/firebase";
import { CINEMA_PASSES, getCinemaPassById, type CinemaPass } from "@/lib/cinema";

interface ActiveInvestmentRecord {
  key: string;
  bot: string;
  botName: string;
  amount: number;
  dailyPct: number;
  dailyReturn: number;
  activatedAt: number;
  status: string;
  lastClaimedDate?: string;
  lastClaimedAt?: number;
  totalEarned?: number;
}

const glassCard: React.CSSProperties = {
  borderRadius: 22,
  background: "linear-gradient(160deg, rgba(18, 18, 22, 0.90) 0%, rgba(28, 22, 16, 0.88) 55%, rgba(45, 22, 4, 0.88) 100%)",
  backdropFilter: "blur(18px)",
  border: "1px solid rgba(251, 191, 36, 0.32)",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55), 0 0 28px rgba(217, 119, 6, 0.12)",
  color: "#ffffff",
};

export default function Wealth() {
  const { user } = useAuth();
  const [investments, setInvestments] = useState<ActiveInvestmentRecord[]>([]);
  const [balance, setBalance] = useState(0);
  const [selectedPass, setSelectedPass] = useState<CinemaPass | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [investDone, setInvestDone] = useState(false);
  const [investErr, setInvestErr] = useState("");

  useEffect(() => {
    if (!user) {
      setBalance(0);
      return;
    }
    const pRef = ref(db, `userPayments/${user.uid}`);
    const wRef = ref(db, `withdrawRequests/${user.uid}`);
    let dep = 0;
    let with_ = 0;

    const u1 = onValue(pRef, (snap) => {
      dep = 0;
      snap.forEach((c) => {
        const v = c.val();
        if (["completed", "success", "paid"].includes(String(v.status || "").toLowerCase())) {
          dep += Number(v.amount) || 0;
        }
      });
      setBalance(Math.max(0, dep - with_));
    });

    const u2 = onValue(wRef, (snap) => {
      with_ = 0;
      snap.forEach((c) => {
        const v = c.val();
        if (!["failed", "rejected", "cancelled"].includes(String(v.status || "").toLowerCase())) {
          with_ += Number(v.amount) || 0;
        }
      });
      setBalance(Math.max(0, dep - with_));
    });

    return () => {
      u1();
      u2();
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setInvestments([]);
      return;
    }

    const r = ref(db, `userBots/${user.uid}`);
    return onValue(r, (snap) => {
      if (snap.exists()) {
        const val = snap.val() as Record<string, Omit<ActiveInvestmentRecord, "key">>;
        const list: ActiveInvestmentRecord[] = Object.entries(val).map(([key, data]) => {
          const pct = data.dailyPct || 10;
          return {
            key,
            ...data,
            dailyPct: pct,
            dailyReturn: data.dailyReturn || data.amount * (pct / 100),
          };
        });
        list.sort((a, b) => b.activatedAt - a.activatedAt);
        setInvestments(list);
      } else {
        setInvestments([]);
      }
    });
  }, [user]);

  const totalInvested = investments.reduce((sum, i) => sum + (i.amount || 0), 0);
  const totalDailyReturn = investments.reduce((sum, i) => sum + (i.dailyReturn || 0), 0);
  const totalEarned = investments.reduce((sum, i) => sum + (i.totalEarned || 0), 0);
  const activeLevelIds = new Set(investments.map((i) => i.bot));

  async function confirmFirstInvest() {
    if (!user || !selectedPass || investments.length > 0) return;
    if (balance < selectedPass.investAmount) return;

    setSubmitting(true);
    setInvestErr("");
    try {
      const investAmt = Number(selectedPass.investAmount) || 0;
      const dailyReturn = investAmt * (selectedPass.dailyPct / 100);
      const passKey = push(ref(db, `userBots/${user.uid}`)).key!;

      await set(ref(db, `userBots/${user.uid}/${passKey}`), {
        bot: selectedPass.id,
        botName: selectedPass.name,
        amount: investAmt,
        dailyPct: selectedPass.dailyPct,
        dailyReturn,
        activatedAt: Date.now(),
        status: "active",
      });

      const debitRef = push(ref(db, `withdrawRequests/${user.uid}`));
      await set(debitRef, {
        amount: investAmt,
        currency: "USD",
        type: "bot_activation",
        botId: selectedPass.id,
        botName: selectedPass.name,
        botKey: passKey,
        destination: `Wealth Level: ${selectedPass.name}`,
        status: "completed",
        description: `Activated ${selectedPass.name} ($${investAmt.toFixed(2)}) · ${selectedPass.moviesUnlocked} Videos/day`,
        createdAt: Date.now(),
        processedAt: Date.now(),
      });

      const uRef = ref(db, `users/${user.uid}`);
      const uSnap = await get(uRef);
      const curDbBal =
        uSnap.exists() && uSnap.val().balance !== undefined
          ? Number(uSnap.val().balance) || 0
          : balance;
      const newBal = Math.max(0, parseFloat((curDbBal - investAmt).toFixed(2)));
      await update(uRef, { balance: newBal, updatedAt: Date.now() });
      setBalance(newBal);

      const notifRef = push(ref(db, `userNotifications/${user.uid}`));
      await set(notifRef, {
        type: "bot_activation",
        title: "Wealth Level Activated",
        message: `Activated ${selectedPass.name} for $${investAmt.toFixed(2)} USD. Watch ${selectedPass.moviesUnlocked} videos daily on Tasks to earn $${dailyReturn.toFixed(2)}/day.`,
        createdAt: Date.now(),
        read: false,
        meta: {
          amount: investAmt,
          currency: "USD",
          botName: selectedPass.name,
          dailyReturn,
          dailyPct: selectedPass.dailyPct,
          reference: debitRef.key,
        },
      });

      setInvestDone(true);
    } catch (err) {
      console.error("Investment failed:", err);
      setInvestErr("Could not complete investment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Shell>
      {/* ── Wealth Hero Header ── */}
      <div
        style={{
          ...glassCard,
          padding: "20px",
          marginBottom: 18,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -55,
            right: -40,
            width: 170,
            height: 170,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(251, 191, 36, 0.24) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, position: "relative", zIndex: 1 }}>
          <div>
            <div style={{ fontSize: 10.5, fontWeight: 800, color: "#fde68a", letterSpacing: "0.08em", textTransform: "uppercase" }}>
              AI-ASOP Portfolio
            </div>
            <h1 style={{ margin: "4px 0 4px", fontSize: 22, fontWeight: 900, letterSpacing: "-0.02em" }}>
              Wealth
            </h1>
            <p style={{ margin: 0, fontSize: 12.5, color: "rgba(255,255,255,0.72)", lineHeight: 1.45 }}>
              Explore investment levels, daily returns, and video counts per level.
            </p>
          </div>
          <span
            style={{
              padding: "4px 10px",
              borderRadius: 999,
              background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
              color: "#18181b",
              fontSize: 10,
              fontWeight: 900,
              letterSpacing: "0.06em",
              flexShrink: 0,
            }}
          >
            GOLD WEALTH
          </span>
        </div>

        {/* Summary Metrics */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 8,
            marginTop: 16,
            padding: "12px",
            borderRadius: 14,
            background: "rgba(255, 255, 255, 0.05)",
            border: "1px solid rgba(251, 191, 36, 0.18)",
            position: "relative",
            zIndex: 1,
          }}
        >
          <div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Invested</div>
            <div style={{ fontSize: 15, fontWeight: 900, color: "#ffffff", marginTop: 2 }}>
              ${totalInvested.toFixed(0)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Daily Return</div>
            <div style={{ fontSize: 15, fontWeight: 900, color: "#fbbf24", marginTop: 2 }}>
              +${totalDailyReturn.toFixed(2)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Earned</div>
            <div style={{ fontSize: 15, fontWeight: 900, color: "#34d399", marginTop: 2 }}>
              ${totalEarned.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* ── Investment Levels Cards ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {CINEMA_PASSES.map((level, index) => {
            const dailyReturn = level.investAmount * (level.dailyPct / 100);
            const maxReturn = level.investAmount * level.maxMultiplier;
            const isOwned = activeLevelIds.has(level.id);

            return (
              <div
                key={level.id}
                style={{
                  ...glassCard,
                  padding: "16px",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {/* Card Header */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 12,
                        background: "rgba(251, 191, 36, 0.14)",
                        border: "1px solid rgba(251, 191, 36, 0.35)",
                        color: "#fbbf24",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 900,
                        fontSize: 13,
                        flexShrink: 0,
                      }}
                    >
                      L{index + 1}
                    </div>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                        <span style={{ fontWeight: 900, fontSize: 16 }}>{level.name}</span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: "rgba(251, 191, 36, 0.16)",
                            color: "#fde68a",
                            border: "1px solid rgba(251, 191, 36, 0.3)",
                          }}
                        >
                          {level.tier}
                        </span>
                        {isOwned && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: "rgba(16, 185, 129, 0.18)",
                              color: "#34d399",
                              border: "1px solid rgba(16, 185, 129, 0.35)",
                            }}
                          >
                            Active
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.62)", marginTop: 2 }}>
                        Level {index + 1} • {level.quality}
                      </div>
                    </div>
                  </div>

                  {/* Videos Count Pill */}
                  <div
                    style={{
                      padding: "5px 11px",
                      borderRadius: 999,
                      background: "rgba(251, 191, 36, 0.14)",
                      border: "1px solid rgba(251, 191, 36, 0.35)",
                      color: "#fbbf24",
                      fontSize: 11.5,
                      fontWeight: 900,
                      whiteSpace: "nowrap",
                    }}
                  >
                    🎬 {level.moviesUnlocked} Videos
                  </div>
                </div>

                {/* Investment Details Grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 8,
                    padding: "11px 12px",
                    borderRadius: 14,
                    background: "rgba(255, 255, 255, 0.05)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.58)", fontWeight: 700, textTransform: "uppercase" }}>
                      Amount
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 900, color: "#ffffff", marginTop: 2 }}>
                      ${level.investAmount.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.58)", fontWeight: 700, textTransform: "uppercase" }}>
                      Daily Return
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 900, color: "#fbbf24", marginTop: 2 }}>
                      +${dailyReturn.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.58)", fontWeight: 700, textTransform: "uppercase" }}>
                      Videos
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 900, color: "#34d399", marginTop: 2 }}>
                      {level.moviesUnlocked} / day
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.58)", fontWeight: 700, textTransform: "uppercase" }}>
                      Monthly Return
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 900, color: "#fde68a", marginTop: 2 }}>
                      +${(dailyReturn * 30).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>

                {investments.length > 0 ? (
                  <Link
                    to="/upgrade"
                    style={{
                      display: "block",
                      textAlign: "center",
                      padding: "11px 14px",
                      borderRadius: 13,
                      background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #b45309 100%)",
                      color: "#18181b",
                      fontWeight: 900,
                      fontSize: 13,
                      textDecoration: "none",
                      boxShadow: "0 6px 16px rgba(245, 158, 11, 0.28)",
                    }}
                  >
                    {isOwned ? "Current Level · Upgrade →" : "Upgrade to This Level →"}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPass(level);
                      setInvestDone(false);
                      setInvestErr("");
                    }}
                    style={{
                      width: "100%",
                      padding: "11px 14px",
                      borderRadius: 13,
                      border: "none",
                      cursor: "pointer",
                      background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #b45309 100%)",
                      color: "#18181b",
                      fontWeight: 900,
                      fontSize: 13,
                      boxShadow: "0 6px 16px rgba(245, 158, 11, 0.28)",
                    }}
                  >
                    {`Invest $${level.investAmount.toLocaleString()} →`}
                  </button>
                )}
              </div>
            );
          })}
      </div>

      {/* ── First-Time Investment Confirmation Sheet ── */}
      {selectedPass && (
        <>
          <div
            onClick={() => !submitting && setSelectedPass(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", zIndex: 220 }}
          />
          <div
            style={{
              position: "fixed",
              bottom: 0,
              left: "50%",
              transform: "translateX(-50%)",
              width: "100%",
              maxWidth: 480,
              zIndex: 221,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              background: "linear-gradient(180deg, #18181b 0%, #09090b 100%)",
              border: "1px solid rgba(251, 191, 36, 0.35)",
              borderBottom: "none",
              padding: "22px 20px 28px",
              color: "#ffffff",
            }}
          >
            {!investDone ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: "#fde68a", textTransform: "uppercase" }}>
                      Confirm Investment
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 900 }}>{selectedPass.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPass(null)}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: "50%",
                      border: "1px solid rgba(255,255,255,0.2)",
                      background: "rgba(255,255,255,0.08)",
                      color: "#ffffff",
                      cursor: "pointer",
                    }}
                  >
                    ✕
                  </button>
                </div>

                <div
                  style={{
                    borderRadius: 16,
                    padding: "14px",
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(251,191,36,0.2)",
                    marginBottom: 14,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "rgba(255,255,255,0.68)" }}>Investment Amount</span>
                    <span style={{ fontWeight: 900, color: "#fbbf24" }}>${selectedPass.investAmount.toFixed(2)} USD</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "rgba(255,255,255,0.68)" }}>Daily Video Tasks</span>
                    <span style={{ fontWeight: 800, color: "#34d399" }}>{selectedPass.moviesUnlocked} Videos / day</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "rgba(255,255,255,0.68)" }}>Daily Return</span>
                    <span style={{ fontWeight: 800, color: "#fbbf24" }}>
                      +${(selectedPass.investAmount * (selectedPass.dailyPct / 100)).toFixed(2)} / day
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "rgba(255,255,255,0.68)" }}>Wallet Balance</span>
                    <span style={{ fontWeight: 800, color: balance < selectedPass.investAmount ? "#f87171" : "#ffffff" }}>
                      ${balance.toFixed(2)} USD
                    </span>
                  </div>
                </div>

                {investErr && <div style={{ color: "#f87171", fontSize: 12.5, marginBottom: 10 }}>{investErr}</div>}

                {balance < selectedPass.investAmount ? (
                  <Link
                    to="/deposit"
                    style={{
                      display: "block",
                      textAlign: "center",
                      padding: "13px",
                      borderRadius: 14,
                      background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
                      color: "#18181b",
                      fontWeight: 900,
                      textDecoration: "none",
                    }}
                  >
                    Deposit ${(selectedPass.investAmount - balance).toFixed(2)} More →
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void confirmFirstInvest()}
                    style={{
                      width: "100%",
                      padding: "14px",
                      borderRadius: 14,
                      border: "none",
                      cursor: submitting ? "not-allowed" : "pointer",
                      background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
                      color: "#18181b",
                      fontWeight: 900,
                      fontSize: 14,
                    }}
                  >
                    {submitting ? "Activating…" : `Confirm & Pay $${selectedPass.investAmount.toFixed(2)}`}
                  </button>
                )}
              </>
            ) : (
              <div style={{ textAlign: "center", padding: "12px 0" }}>
                <div style={{ fontSize: 22, fontWeight: 900, color: "#fbbf24", marginBottom: 6 }}>
                  {selectedPass.name} Activated!
                </div>
                <p style={{ margin: "0 0 18px", fontSize: 13, color: "rgba(255,255,255,0.75)" }}>
                  Your daily video tasks are now unlocked.
                </p>
                <Link
                  to="/tasks"
                  style={{
                    display: "block",
                    padding: "12px",
                    borderRadius: 14,
                    background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
                    color: "#18181b",
                    fontWeight: 900,
                    textDecoration: "none",
                  }}
                >
                  Start Video Tasks →
                </Link>
              </div>
            )}
          </div>
        </>
      )}
    </Shell>
  );
}
