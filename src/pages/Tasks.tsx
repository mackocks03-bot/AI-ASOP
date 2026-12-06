import { useCallback, useEffect, useRef, useState } from "react";
import { Shell } from "@/components/Shell";
import { PremiumSpinner } from "@/components/PremiumSpinner";
import { useAuth } from "@/context/AuthContext";
import { Link } from "react-router-dom";
import { ref, onValue, push, set, update, get } from "firebase/database";
import { db } from "@/firebase";
import { CINEMA_MOVIES, getCinemaPassById, type CinemaMovie } from "@/lib/cinema";

interface ActivePassRecord {
  key: string;
  bot: string;
  botName: string;
  amount: number;
  dailyPct: number;
  dailyReturn: number;
  activatedAt: number;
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

function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function Tasks() {
  const { user } = useAuth();
  const [records, setRecords] = useState<ActivePassRecord[]>([]);
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [internStartAt, setInternStartAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  // Active video task modal
  const [activeMovie, setActiveMovie] = useState<CinemaMovie | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [isPlaying, setIsPlaying] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [earnedNotice, setEarnedNotice] = useState(false);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);

  const todayKey = getTodayKey();

  useEffect(() => {
    if (!user) {
      setRecords([]);
      setLoading(false);
      return;
    }
    return onValue(ref(db, `userBots/${user.uid}`), (snap) => {
      if (snap.exists()) {
        const val = snap.val() as Record<string, Omit<ActivePassRecord, "key">>;
        const list: ActivePassRecord[] = Object.entries(val).map(([key, d]) => {
          const pct = d.dailyPct || 10;
          return {
            key,
            ...d,
            dailyPct: pct,
            dailyReturn: d.dailyReturn || d.amount * (pct / 100),
          };
        });
        list.sort((a, b) => (b.amount || 0) - (a.amount || 0));
        setRecords(list);
      } else {
        setRecords([]);
      }
      setLoading(false);
    });
  }, [user]);

  useEffect(() => {
    if (!user) {
      setCompletedIds({});
      return;
    }
    return onValue(ref(db, `userVideoTasks/${user.uid}/${todayKey}`), (snap) => {
      setCompletedIds(snap.exists() ? (snap.val() as Record<string, boolean>) : {});
    });
  }, [user, todayKey]);

  // Load or initialize 2-day Intern trial start timestamp
  useEffect(() => {
    if (!user) {
      setInternStartAt(null);
      return;
    }
    const uRef = ref(db, `users/${user.uid}`);
    get(uRef)
      .then((snap) => {
        if (snap.exists()) {
          const val = snap.val();
          if (val.internStartAt) {
            setInternStartAt(Number(val.internStartAt));
          } else {
            const start = Number(val.createdAt) || Date.now();
            setInternStartAt(start);
            update(uRef, { internStartAt: start }).catch(() => {});
          }
        } else {
          const nowTs = Date.now();
          setInternStartAt(nowTs);
          update(uRef, { internStartAt: nowTs }).catch(() => {});
        }
      })
      .catch(() => {
        setInternStartAt(Date.now());
      });
  }, [user]);

  // Load YouTube IFrame API and bind play/pause state listener
  useEffect(() => {
    if (!activeMovie) {
      setIsPlaying(false);
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
        ytPlayerRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const mountPlayer = () => {
      if (cancelled || !playerHostRef.current) return;
      const YT = (window as any).YT;
      if (!YT || !YT.Player) return;

      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
      }

      ytPlayerRef.current = new YT.Player(playerHostRef.current, {
        videoId: activeMovie.trailerId,
        playerVars: {
          autoplay: 1,
          rel: 0,
          playsinline: 1,
          enablejsapi: 1,
        },
        events: {
          onStateChange: (ev: { data: number }) => {
            // 1 = PLAYING, 2 = PAUSED, 3 = BUFFERING, 0 = ENDED
            if (ev.data === 1) {
              setIsPlaying(true);
            } else if (ev.data === 2 || ev.data === 3 || ev.data === 0) {
              setIsPlaying(false);
            }
          },
        },
      });
    };

    const win = window as any;
    if (win.YT && win.YT.Player) {
      mountPlayer();
    } else {
      const prevReady = win.onYouTubeIframeAPIReady;
      win.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === "function") prevReady();
        mountPlayer();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(tag);
      }
    }

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try { ytPlayerRef.current.destroy(); } catch {}
        ytPlayerRef.current = null;
      }
    };
  }, [activeMovie]);

  // 15s watch timer: ONLY ticks while video is actively playing; pauses when paused
  useEffect(() => {
    if (!activeMovie || !isPlaying || secondsLeft <= 0) return;
    const id = setTimeout(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(id);
  }, [activeMovie, isPlaying, secondsLeft]);

  const currentRecord = records[0] || null;
  const currentPass = currentRecord ? getCinemaPassById(currentRecord.bot) : null;

  const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
  const isIntern = !currentPass;
  const internRemainingMs =
    isIntern && internStartAt !== null ? Math.max(0, internStartAt + TWO_DAYS_MS - Date.now()) : 0;
  const internActive = isIntern && (internStartAt === null || internRemainingMs > 0);
  const internExpired = isIntern && internStartAt !== null && internRemainingMs <= 0;
  const internHoursLeft = Math.ceil(internRemainingMs / (1000 * 60 * 60));

  const totalVideos = currentPass ? currentPass.moviesUnlocked : internActive ? 4 : 0;
  const tasksList = CINEMA_MOVIES.slice(0, totalVideos);
  const perVideoReward = currentRecord && currentPass
    ? parseFloat((currentRecord.dailyReturn / totalVideos).toFixed(2))
    : internActive
    ? 0.1
    : 0;

  const doneCount = tasksList.filter((m) => completedIds[m.id]).length;
  const earnedToday = parseFloat((doneCount * perVideoReward).toFixed(2));
  const progressPct = totalVideos > 0 ? Math.round((doneCount / totalVideos) * 100) : 0;

  function openTask(movie: CinemaMovie) {
    setActiveMovie(movie);
    setSecondsLeft(15);
    setIsPlaying(false);
    setEarnedNotice(false);
  }

  const completeVideoTask = useCallback(async () => {
    if (!user || !activeMovie || claiming) return;
    if (!currentRecord && !internActive) return;
    if (completedIds[activeMovie.id]) return;

    setClaiming(true);
    try {
      // 1. Mark today's video task completed
      await set(ref(db, `userVideoTasks/${user.uid}/${todayKey}/${activeMovie.id}`), true);

      // 2. Credit per-video reward to userPayments
      const payRef = push(ref(db, `userPayments/${user.uid}`));
      await set(payRef, {
        amount: perVideoReward,
        currency: "USD",
        type: "bot_reward",
        botId: currentRecord ? currentRecord.bot : "intern",
        botName: currentPass?.name || currentRecord?.botName || "Intern Trial",
        status: "completed",
        description: `Video Task${isIntern ? " (Intern)" : ""}: ${activeMovie.title}`,
        createdAt: Date.now(),
      });

      // 3. Update totalEarned on active investment record (if invested)
      if (currentRecord) {
        await update(ref(db, `userBots/${user.uid}/${currentRecord.key}`), {
          totalEarned: (currentRecord.totalEarned || 0) + perVideoReward,
          lastClaimedAt: Date.now(),
        });
      }

      // 4. Update user's balance
      const uRef = ref(db, `users/${user.uid}`);
      const uSnap = await get(uRef);
      const uData = uSnap.exists() ? uSnap.val() : null;
      if (uData) {
        const curBal = Number(uData.balance) || 0;
        await update(uRef, {
          balance: parseFloat((curBal + perVideoReward).toFixed(2)),
          updatedAt: Date.now(),
        });
      }

      // 5. Notify user
      const notifRef = push(ref(db, `userNotifications/${user.uid}`));
      await set(notifRef, {
        type: "bot_reward",
        title: "Video Task Completed",
        message: `Earned +$${perVideoReward.toFixed(2)} USD for watching ${activeMovie.title}.`,
        createdAt: Date.now(),
        read: false,
        meta: {
          amount: perVideoReward,
          currency: "USD",
          botName: activeMovie.title,
          reference: payRef.key,
        },
      });

      // 6. If user is invested (not intern) and just completed ALL tasks for today,
      //    pay their direct upliner 5% of the user's daily return amount.
      if (currentRecord && currentPass && totalVideos > 0) {
        const allDoneNow = tasksList.every(
          (m) => m.id === activeMovie.id || Boolean(completedIds[m.id])
        );
        const uplineUid = uData?.referredBy ? String(uData.referredBy) : "";
        if (allDoneNow && uplineUid && uplineUid !== user.uid) {
          const paidFlagRef = ref(
            db,
            `userVideoTasks/${user.uid}/${todayKey}/_uplineCommissionPaid`
          );
          const paidFlagSnap = await get(paidFlagRef);
          if (!paidFlagSnap.exists()) {
            const uplineCommission = parseFloat((currentRecord.dailyReturn * 0.05).toFixed(2));
            if (uplineCommission > 0) {
              await set(paidFlagRef, true);
              const memberLabel =
                uData?.phone ||
                (user.email ? user.email.replace(/@.*$/, "") : "Partner");

              await push(ref(db, `userPayments/${uplineUid}`), {
                amount: uplineCommission,
                currency: "USD",
                type: "referral_commission",
                level: 1,
                percentage: 5,
                fromUid: user.uid,
                fromPhone: memberLabel,
                status: "completed",
                description: `5% Daily Task Commission from ${memberLabel}`,
                createdAt: Date.now(),
              });

              await push(ref(db, `referralEarnings/${uplineUid}`), {
                amount: uplineCommission,
                currency: "USD",
                level: 1,
                percentage: 5,
                fromUid: user.uid,
                fromPhone: memberLabel,
                depositAmount: 0,
                source: "daily_tasks",
                createdAt: Date.now(),
              });

              const upSnap = await get(ref(db, `users/${uplineUid}`));
              if (upSnap.exists()) {
                const upBal = Number(upSnap.val().balance) || 0;
                await update(ref(db, `users/${uplineUid}`), {
                  balance: parseFloat((upBal + uplineCommission).toFixed(2)),
                  updatedAt: Date.now(),
                });
              }

              await push(ref(db, `userNotifications/${uplineUid}`), {
                type: "commission",
                title: "🎬 Task Bonus Commission!",
                message: `You earned $${uplineCommission.toFixed(2)} USD (5% of daily return) after ${memberLabel} completed all daily video tasks.`,
                createdAt: Date.now(),
                read: false,
                meta: {
                  commissionAmount: uplineCommission,
                  fromUid: user.uid,
                  level: 1,
                  percentage: 5,
                },
              });
            }
          }
        }
      }

      setEarnedNotice(true);
      setTimeout(() => {
        setActiveMovie(null);
        setEarnedNotice(false);
      }, 1200);
    } catch (err) {
      console.error("Failed to complete video task:", err);
    } finally {
      setClaiming(false);
    }
  }, [user, currentRecord, internActive, isIntern, activeMovie, claiming, completedIds, todayKey, perVideoReward, currentPass]);

  // Automatically credit reward as soon as 15s countdown reaches 0
  useEffect(() => {
    if (activeMovie && secondsLeft === 0 && !claiming && !earnedNotice && !completedIds[activeMovie.id]) {
      void completeVideoTask();
    }
  }, [activeMovie, secondsLeft, claiming, earnedNotice, completedIds, completeVideoTask]);

  return (
    <Shell>
      {/* ── Tasks Hero Header ── */}
      <div style={{ ...glassCard, padding: "20px", marginBottom: 18, position: "relative", overflow: "hidden" }}>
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
              Daily Video Tasks
            </div>
            <h1 style={{ margin: "4px 0 4px", fontSize: 22, fontWeight: 900, letterSpacing: "-0.02em" }}>
              Tasks
            </h1>
            <p style={{ margin: 0, fontSize: 12.5, color: "rgba(255,255,255,0.72)", lineHeight: 1.45 }}>
              {currentPass && currentRecord
                ? `${currentPass.name} · Watch ${totalVideos} videos daily to earn $${currentRecord.dailyReturn.toFixed(2)}/day.`
                : internActive
                ? `Intern Trial (${internHoursLeft}h left of 2 days) · Watch 4 videos to earn $0.10 per video.`
                : "Your 2-day Intern trial has ended. Invest in a Wealth level to continue."}
            </p>
          </div>
          {(currentPass || internActive) && (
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
              {doneCount}/{totalVideos} DONE
            </span>
          )}
        </div>

        {(currentPass || internActive) && (
          <div style={{ marginTop: 16, position: "relative", zIndex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
              <span style={{ color: "rgba(255,255,255,0.75)" }}>Today's Progress ({progressPct}%)</span>
              <span style={{ color: "#34d399" }}>Earned: +${earnedToday.toFixed(2)}</span>
            </div>
            <div style={{ height: 8, borderRadius: 999, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
              <div
                style={{
                  width: `${progressPct}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: "linear-gradient(90deg, #fde68a, #f59e0b)",
                  transition: "width 0.35s ease",
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div style={{ ...glassCard, padding: "16px 12px" }}>
          <PremiumSpinner size="md" label="Loading Daily Tasks" sublabel="Syncing your video rewards" />
        </div>
      ) : internExpired ? (
        <div style={{ ...glassCard, padding: "32px 20px", textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 900, color: "#fbbf24", marginBottom: 6 }}>
            Intern Trial Ended
          </div>
          <p style={{ margin: "0 0 18px", fontSize: 13, color: "rgba(255,255,255,0.72)", lineHeight: 1.5 }}>
            Your 2-day Intern period has ended. Activate an investment level on the Wealth page to unlock daily video tasks.
          </p>
          <Link
            to="/wealth"
            style={{
              display: "inline-block",
              padding: "12px 24px",
              borderRadius: 999,
              background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)",
              color: "#18181b",
              fontWeight: 900,
              fontSize: 13.5,
              textDecoration: "none",
            }}
          >
            Go to Wealth →
          </Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {tasksList.map((movie, idx) => {
            const isDone = Boolean(completedIds[movie.id]);
            return (
              <div
                key={movie.id}
                style={{
                  ...glassCard,
                  padding: 14,
                  display: "flex",
                  gap: 14,
                  alignItems: "center",
                  borderColor: isDone ? "rgba(16, 185, 129, 0.4)" : "rgba(251, 191, 36, 0.32)",
                }}
              >
                <div style={{ position: "relative", flexShrink: 0 }}>
                  <img
                    src={movie.img}
                    alt={movie.title}
                    width={76}
                    height={108}
                    style={{
                      borderRadius: 12,
                      objectFit: "cover",
                      border: "1px solid rgba(251, 191, 36, 0.35)",
                      display: "block",
                    }}
                  />
                  <span
                    style={{
                      position: "absolute",
                      top: 6,
                      left: 6,
                      padding: "2px 6px",
                      borderRadius: 999,
                      background: "rgba(9,9,11,0.85)",
                      color: "#fbbf24",
                      fontSize: 9.5,
                      fontWeight: 800,
                    }}
                  >
                    #{idx + 1}
                  </span>
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginBottom: 4 }}>
                    <span style={{ fontSize: 10, fontWeight: 800, color: "#fde68a", textTransform: "uppercase" }}>
                      {movie.quality} • {movie.duration}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 900,
                        color: "#34d399",
                        background: "rgba(16, 185, 129, 0.14)",
                        padding: "2px 8px",
                        borderRadius: 999,
                      }}
                    >
                      +${perVideoReward.toFixed(2)}
                    </span>
                  </div>

                  <div style={{ fontWeight: 900, fontSize: 15.5, marginBottom: 4 }}>{movie.title}</div>
                  <p
                    style={{
                      margin: "0 0 10px",
                      fontSize: 11.5,
                      color: "rgba(255,255,255,0.68)",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {movie.desc}
                  </p>

                  {isDone ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "7px 14px",
                        borderRadius: 999,
                        background: "rgba(16, 185, 129, 0.16)",
                        border: "1px solid rgba(16, 185, 129, 0.35)",
                        color: "#34d399",
                        fontSize: 12,
                        fontWeight: 800,
                      }}
                    >
                      ✓ Completed Today
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openTask(movie)}
                      style={{
                        padding: "8px 16px",
                        borderRadius: 999,
                        border: "none",
                        cursor: "pointer",
                        background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 60%, #b45309 100%)",
                        color: "#18181b",
                        fontWeight: 900,
                        fontSize: 12,
                      }}
                    >
                      ▶ Watch & Earn +${perVideoReward.toFixed(2)}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Video Task Player Modal ── */}
      {activeMovie && (
        <>
          <div
            onClick={() => !claiming && setActiveMovie(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(8px)", zIndex: 240 }}
          />
          <div
            style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "calc(100% - 28px)",
              maxWidth: 520,
              zIndex: 241,
              borderRadius: 22,
              background: "#09090b",
              border: "1px solid rgba(251, 191, 36, 0.4)",
              boxShadow: "0 24px 60px rgba(0, 0, 0, 0.75)",
              overflow: "hidden",
              color: "#ffffff",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 16px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 800, color: "#fbbf24", textTransform: "uppercase" }}>
                  Video Task • Reward +${perVideoReward.toFixed(2)}
                </div>
                <div style={{ fontSize: 16, fontWeight: 900 }}>{activeMovie.title}</div>
              </div>
              <button
                type="button"
                onClick={() => setActiveMovie(null)}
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

            <div style={{ position: "relative", paddingTop: "56.25%", background: "#000000" }}>
              <div
                ref={playerHostRef}
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
              />
            </div>

            <div style={{ padding: "14px 16px" }}>
              <div
                style={{
                  width: "100%",
                  padding: "13px 16px",
                  borderRadius: 14,
                  textAlign: "center",
                  background: earnedNotice
                    ? "rgba(16, 185, 129, 0.18)"
                    : isPlaying
                    ? "rgba(251, 191, 36, 0.16)"
                    : "rgba(255, 255, 255, 0.08)",
                  border: earnedNotice
                    ? "1px solid rgba(16, 185, 129, 0.45)"
                    : "1px solid rgba(251, 191, 36, 0.3)",
                  color: earnedNotice ? "#34d399" : "#fde68a",
                  fontWeight: 900,
                  fontSize: 13.5,
                }}
              >
                {earnedNotice
                  ? `✓ +$${perVideoReward.toFixed(2)} Credited Automatically!`
                  : claiming
                  ? "Crediting Reward Automatically…"
                  : secondsLeft === 0
                  ? "Finalizing Reward…"
                  : isPlaying
                  ? `Playing · ${secondsLeft}s remaining (Auto-Earns +$${perVideoReward.toFixed(2)})`
                  : `Paused · Press Play to Continue (${secondsLeft}s remaining)`}
              </div>
            </div>
          </div>
        </>
      )}
    </Shell>
  );
}
