import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/context/AuthContext";
import { Link } from "react-router-dom";
import { ref, onValue, push, set, get, update } from "firebase/database";
import { db } from "@/firebase";
import { CINEMA_PASSES, getCinemaPassById, type CinemaPass } from "@/lib/cinema";

interface ActiveRecord {
  key: string;
  bot: string;
  botName: string;
  amount: number;
  dailyPct: number;
  dailyReturn: number;
  activatedAt: number;
}

const glassCard: React.CSSProperties = {
  borderRadius: 22,
  background: "linear-gradient(160deg, rgba(18, 18, 22, 0.90) 0%, rgba(28, 22, 16, 0.88) 55%, rgba(45, 22, 4, 0.88) 100%)",
  backdropFilter: "blur(18px)",
  border: "1px solid rgba(251, 191, 36, 0.32)",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55), 0 0 28px rgba(217, 119, 6, 0.12)",
  color: "#ffffff",
};

export default function Upgrade() {
  const { user } = useAuth();
  const [balance, setBalance] = useState(0);
  const [records, setRecords] = useState<ActiveRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [targetPass, setTargetPass] = useState<CinemaPass | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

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
      setRecords([]);
      setLoading(false);
      return;
    }
    return onValue(ref(db, `userBots/${user.uid}`), (snap) => {
      if (snap.exists()) {
        const val = snap.val() as Record<string, Omit<ActiveRecord, "key">>;
        const list = Object.entries(val).map(([key, d]) => ({ key, ...d }));
        list.sort((a, b) => (b.amount || 0) - (a.amount || 0));
        setRecords(list);
      } else {
        setRecords([]);
      }
      setLoading(false);
    });
  }, [user]);

  const currentRecord = records[0] || null;
  const currentPass = currentRecord ? getCinemaPassById(currentRecord.bot) : null;
  const currentAmount = currentRecord ? Number(currentRecord.amount) || currentPass?.investAmount || 0 : 0;

  const upgradeOptions = currentPass
    ? CINEMA_PASSES.filter((p) => p.investAmount > currentAmount)
    : [];

  const upgradeCost = targetPass ? Math.max(0, targetPass.investAmount - currentAmount) : 0;
  const insufficient = targetPass ? balance < upgradeCost : false;

  async function confirmUpgrade() {
    if (!user || !currentRecord || !targetPass) return;
    if (balance < upgradeCost) return;

    setSubmitting(true);
    setErrorMsg("");
    try {
      const newDailyReturn = targetPass.investAmount * (targetPass.dailyPct / 100);

      // 1. Update existing investment record to the upgraded level
      await update(ref(db, `userBots/${user.uid}/${currentRecord.key}`), {
        bot: targetPass.id,
        botName: targetPass.name,
        amount: targetPass.investAmount,
        dailyPct: targetPass.dailyPct,
        dailyReturn: newDailyReturn,
        upgradedAt: Date.now(),
        status: "active",
      });

      // 2. Record upgrade difference debit in withdrawRequests
      const debitRef = push(ref(db, `withdrawRequests/${user.uid}`));
      await set(debitRef, {
        amount: upgradeCost,
        currency: "USD",
        type: "bot_activation",
        botId: targetPass.id,
        botName: targetPass.name,
        botKey: currentRecord.key,
        destination: `Level Upgrade: ${targetPass.name}`,
        status: "completed",
        description: `Upgraded to ${targetPass.name} (Paid $${upgradeCost.toFixed(2)})`,
        createdAt: Date.now(),
        processedAt: Date.now(),
      });

      // 3. Deduct upgradeCost from users/${user.uid}/balance
      const uRef = ref(db, `users/${user.uid}`);
      const uSnap = await get(uRef);
      const curDbBal =
        uSnap.exists() && uSnap.val().balance !== undefined
          ? Number(uSnap.val().balance) || 0
          : balance;
      const newBal = Math.max(0, parseFloat((curDbBal - upgradeCost).toFixed(2)));
      await update(uRef, { balance: newBal, updatedAt: Date.now() });
      setBalance(newBal);

      // 4. Send notification
      const notifRef = push(ref(db, `userNotifications/${user.uid}`));
      await set(notifRef, {
        type: "bot_activation",
        title: "Investment Level Upgraded",
        message: `Upgraded to ${targetPass.name} ($${targetPass.investAmount.toFixed(2)}). You now earn $${newDailyReturn.toFixed(2)}/day with ${targetPass.moviesUnlocked} videos.`,
        createdAt: Date.now(),
        read: false,
        meta: {
          amount: upgradeCost,
          currency: "USD",
          botName: targetPass.name,
          dailyReturn: newDailyReturn,
          dailyPct: targetPass.dailyPct,
          reference: debitRef.key,
        },
      });

      setDone(true);
    } catch (err) {
      console.error("Upgrade failed:", err);
      setErrorMsg("Could not complete upgrade. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Shell>
      {/* ── Upgrade Hero Header ── */}
      <div style={{ ...glassCard, padding: "20px", marginBottom: 18, position: "relative", overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            top: -50,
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
              AI-ASOP Upgrade
            </div>
            <h1 style={{ margin: "4px 0 4px", fontSize: 22, fontWeight: 900, letterSpacing: "-0.02em" }}>
              Upgrade Level
            </h1>
            <p style={{ margin: 0, fontSize: 12.5, color: "rgba(255,255,255,0.72)", lineHeight: 1.45 }}>
              Pay only the difference from your current level to unlock higher daily returns and more videos.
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
              flexShrink: 0,
            }}
          >
            UPGRADE
          </span>
        </div>

        <div
          style={{
            marginTop: 14,
            padding: "11px 14px",
            borderRadius: 14,
            background: "rgba(255, 255, 255, 0.05)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "relative",
            zIndex: 1,
          }}
        >
          <div>
            <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Wallet Balance</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: "#fbbf24" }}>${balance.toFixed(2)} USD</div>
          </div>
          <Link
            to="/deposit"
            style={{
              padding: "7px 14px",
              borderRadius: 999,
              background: "rgba(251, 191, 36, 0.16)",
              border: "1px solid rgba(251, 191, 36, 0.4)",
              color: "#fde68a",
              fontSize: 12,
              fontWeight: 800,
              textDecoration: "none",
            }}
          >
            + Top Up
          </Link>
        </div>
      </div>

      {loading ? (
        <div style={{ ...glassCard, padding: "36px 20px", textAlign: "center", color: "rgba(255,255,255,0.68)" }}>
          Loading your current level…
        </div>
      ) : !currentPass ? (
        <div style={{ ...glassCard, padding: "30px 20px", textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 900, marginBottom: 6 }}>No Active Investment Yet</div>
          <p style={{ margin: "0 0 18px", fontSize: 13, color: "rgba(255,255,255,0.7)" }}>
            Start by activating your first investment level before upgrading.
          </p>
          <Link
            to="/wealth"
            style={{
              display: "inline-block",
              padding: "12px 22px",
              borderRadius: 999,
              background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
              color: "#18181b",
              fontWeight: 900,
              fontSize: 13,
              textDecoration: "none",
            }}
          >
            Go to Wealth →
          </Link>
        </div>
      ) : (
        <>
          {/* Current Level Card */}
          <div style={{ ...glassCard, padding: "16px", marginBottom: 18, borderColor: "rgba(16, 185, 129, 0.4)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 10.5, fontWeight: 800, color: "#34d399", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                Current Active Level
              </span>
              <span style={{ fontSize: 12, fontWeight: 800, color: "#fbbf24" }}>
                🎬 {currentPass.moviesUnlocked} Videos / day
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ fontSize: 18, fontWeight: 900 }}>{currentPass.name}</div>
              <div style={{ fontSize: 16, fontWeight: 900, color: "#fde68a" }}>${currentAmount.toFixed(2)}</div>
            </div>
          </div>

          {upgradeOptions.length === 0 ? (
            <div style={{ ...glassCard, padding: "28px 20px", textAlign: "center" }}>
              <div style={{ fontSize: 17, fontWeight: 900, color: "#fbbf24", marginBottom: 6 }}>
                Maximum Level Reached
              </div>
              <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.72)" }}>
                You are already on the highest available level.
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {upgradeOptions.map((pass) => {
                const diff = pass.investAmount - currentAmount;
                const dailyEarn = pass.investAmount * (pass.dailyPct / 100);

                return (
                  <div key={pass.id} style={{ ...glassCard, padding: "16px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                      <div>
                        <div style={{ fontWeight: 900, fontSize: 16 }}>{pass.name}</div>
                        <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.65)" }}>
                          {pass.tier} • {pass.quality} • {pass.moviesUnlocked} Videos
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 18, fontWeight: 900, color: "#fbbf24" }}>
                          +${diff.toLocaleString()}
                        </div>
                        <div style={{ fontSize: 10, color: "rgba(255,255,255,0.58)", fontWeight: 700 }}>
                          Upgrade Cost
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(4, 1fr)",
                        gap: 8,
                        padding: "10px 12px",
                        borderRadius: 12,
                        background: "rgba(255, 255, 255, 0.05)",
                        marginBottom: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.58)", fontWeight: 700 }}>AMOUNT</div>
                        <div style={{ fontSize: 13, fontWeight: 900 }}>${pass.investAmount.toLocaleString()}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.58)", fontWeight: 700 }}>DAILY</div>
                        <div style={{ fontSize: 13, fontWeight: 900, color: "#fbbf24" }}>+${dailyEarn.toFixed(2)}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.58)", fontWeight: 700 }}>MONTHLY</div>
                        <div style={{ fontSize: 13, fontWeight: 900, color: "#fde68a" }}>+${(dailyEarn * 30).toFixed(0)}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9.5, color: "rgba(255,255,255,0.58)", fontWeight: 700 }}>VIDEOS</div>
                        <div style={{ fontSize: 13, fontWeight: 900, color: "#34d399" }}>{pass.moviesUnlocked} / day</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setTargetPass(pass);
                        setDone(false);
                        setErrorMsg("");
                      }}
                      style={{
                        width: "100%",
                        padding: "12px",
                        borderRadius: 13,
                        border: "none",
                        cursor: "pointer",
                        background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #b45309 100%)",
                        color: "#18181b",
                        fontWeight: 900,
                        fontSize: 13.5,
                      }}
                    >
                      Upgrade for ${diff.toLocaleString()} →
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ── Upgrade Confirmation Sheet ── */}
      {targetPass && (
        <>
          <div
            onClick={() => !submitting && setTargetPass(null)}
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
            {!done ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: "#fde68a", textTransform: "uppercase" }}>
                      Confirm Upgrade
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 900 }}>{targetPass.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTargetPass(null)}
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
                    <span style={{ color: "rgba(255,255,255,0.68)" }}>Upgrade Difference</span>
                    <span style={{ fontWeight: 900, color: "#fbbf24" }}>${upgradeCost.toFixed(2)} USD</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "rgba(255,255,255,0.68)" }}>New Daily Return</span>
                    <span style={{ fontWeight: 800, color: "#34d399" }}>
                      +${(targetPass.investAmount * (targetPass.dailyPct / 100)).toFixed(2)} / day
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "rgba(255,255,255,0.68)" }}>Wallet Balance</span>
                    <span style={{ fontWeight: 800, color: insufficient ? "#f87171" : "#ffffff" }}>
                      ${balance.toFixed(2)} USD
                    </span>
                  </div>
                </div>

                {errorMsg && <div style={{ color: "#f87171", fontSize: 12.5, marginBottom: 10 }}>{errorMsg}</div>}

                {insufficient ? (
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
                    Deposit ${(upgradeCost - balance).toFixed(2)} More →
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void confirmUpgrade()}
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
                    {submitting ? "Upgrading…" : `Confirm & Pay $${upgradeCost.toFixed(2)}`}
                  </button>
                )}
              </>
            ) : (
              <div style={{ textAlign: "center", padding: "12px 0" }}>
                <div style={{ fontSize: 22, fontWeight: 900, color: "#fbbf24", marginBottom: 6 }}>
                  Upgraded to {targetPass.name}!
                </div>
                <p style={{ margin: "0 0 18px", fontSize: 13, color: "rgba(255,255,255,0.75)" }}>
                  Your Wealth level and daily return have been updated.
                </p>
                <Link
                  to="/wealth"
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
                  View Wealth Portfolio →
                </Link>
              </div>
            )}
          </div>
        </>
      )}
    </Shell>
  );
}
