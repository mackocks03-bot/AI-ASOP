import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { onValue, ref } from "firebase/database";
import { db } from "@/firebase";
import { useAuth } from "@/context/AuthContext";
import { Shell } from "@/components/Shell";
import { PremiumSpinner } from "@/components/PremiumSpinner";

type EarningCategory = "task" | "commission" | "bonus";
type FilterTab = "all" | "task" | "commission" | "bonus";

interface EarningEntry {
  key: string;
  category: EarningCategory;
  title: string;
  subtitle: string;
  amount: number;
  currency: string;
  createdAt: number;
  isTaskCommission?: boolean;
}

const glassCard: React.CSSProperties = {
  borderRadius: 20,
  background: "linear-gradient(155deg, rgba(20, 22, 30, 0.94) 0%, rgba(11, 13, 19, 0.96) 100%)",
  border: "1px solid rgba(251, 191, 36, 0.22)",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55), 0 0 28px rgba(217, 119, 6, 0.10)",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
};

function startOfTodayMs(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export default function Earnings() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [entries, setEntries] = useState<EarningEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>("all");

  useEffect(() => {
    if (!user) {
      setEntries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const payRef = ref(db, `userPayments/${user.uid}`);
    const unsub = onValue(
      payRef,
      (snap) => {
        const todayStart = startOfTodayMs();
        const list: EarningEntry[] = [];

        if (snap.exists()) {
          snap.forEach((child) => {
            const v = child.val() || {};
            const status = String(v.status || "").toLowerCase();
            if (!["completed", "success", "paid"].includes(status)) return;

            const createdAt = Number(v.createdAt || 0);
            if (!createdAt || createdAt < todayStart) return;

            const amt = Number(v.amount || 0);
            if (amt <= 0) return;

            const type = String(v.type || "deposit").toLowerCase();
            const desc = String(v.description || "");

            if (type === "bot_reward") {
              list.push({
                key: child.key || String(createdAt),
                category: "task",
                title: desc.replace(/^Video Task\s*(\(Intern\))?:\s*/i, "") || v.botName || "Video Task Reward",
                subtitle: desc.includes("(Intern)") ? "Intern Video Task" : `${v.botName || "Cinema"} Video Task`,
                amount: amt,
                currency: String(v.currency || "USD"),
                createdAt,
              });
            } else if (type === "referral_commission" || type === "commission") {
              const isTaskComm =
                Number(v.percentage) === 5 ||
                desc.toLowerCase().includes("task commission");
              list.push({
                key: child.key || String(createdAt),
                category: "commission",
                title: isTaskComm ? "5% Downline Task Commission" : "Referral Commission",
                subtitle: desc || (v.fromPhone ? `From ${v.fromPhone}` : "Partner Network Reward"),
                amount: amt,
                currency: String(v.currency || "USD"),
                createdAt,
                isTaskCommission: isTaskComm,
              });
            } else if (type === "admin_adjustment" || type === "spin_reward") {
              list.push({
                key: child.key || String(createdAt),
                category: "bonus",
                title: type === "spin_reward" ? "Lucky Wheel Win" : "Account Bonus",
                subtitle: desc || "Platform reward credit",
                amount: amt,
                currency: String(v.currency || "USD"),
                createdAt,
              });
            }
          });
        }

        list.sort((a, b) => b.createdAt - a.createdAt);
        setEntries(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsub();
  }, [user]);

  const totals = useMemo(() => {
    const tasks = entries
      .filter((e) => e.category === "task")
      .reduce((s, e) => s + e.amount, 0);
    const commissions = entries
      .filter((e) => e.category === "commission")
      .reduce((s, e) => s + e.amount, 0);
    const bonuses = entries
      .filter((e) => e.category === "bonus")
      .reduce((s, e) => s + e.amount, 0);
    return {
      all: tasks + commissions + bonuses,
      tasks,
      commissions,
      bonuses,
    };
  }, [entries]);

  const filtered = useMemo(() => {
    if (filter === "all") return entries;
    return entries.filter((e) => e.category === filter);
  }, [entries, filter]);

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <Shell>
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
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  color: "#fbbf24",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                Live Daily Ledger
              </div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "#fff", letterSpacing: "-0.02em" }}>
                Today&apos;s Earnings
              </h1>
            </div>
          </div>

          <div
            style={{
              padding: "6px 11px",
              borderRadius: 999,
              background: "rgba(16, 185, 129, 0.14)",
              border: "1px solid rgba(52, 211, 153, 0.35)",
              fontSize: 11,
              fontWeight: 800,
              color: "#34d399",
              whiteSpace: "nowrap",
            }}
          >
            {todayLabel}
          </div>
        </div>

        {loading ? (
          <div style={{ ...glassCard, padding: "20px 14px" }}>
            <PremiumSpinner size="md" label="Loading Today's Earnings" sublabel="Syncing tasks & commissions" />
          </div>
        ) : (
          <>
            {/* ── Hero Total Card ── */}
            <div style={{ ...glassCard, padding: "18px 16px", position: "relative", overflow: "hidden" }}>
              <div
                style={{
                  position: "absolute",
                  top: -40,
                  right: -30,
                  width: 140,
                  height: 140,
                  borderRadius: "50%",
                  background: "radial-gradient(circle, rgba(52,211,153,0.22) 0%, transparent 70%)",
                  pointerEvents: "none",
                }}
              />
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.62)", textTransform: "uppercase", letterSpacing: "0.07em" }}>
                Total Earned Today
              </div>
              <div
                style={{
                  fontSize: 32,
                  fontWeight: 900,
                  letterSpacing: "-0.03em",
                  marginTop: 2,
                  background: "linear-gradient(90deg, #fff 0%, #fde68a 50%, #34d399 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                +${totals.all.toFixed(2)} <span style={{ fontSize: 13 }}>USD</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 14 }}>
                {[
                  { label: "Video Tasks", val: totals.tasks, color: "#fbbf24", bg: "rgba(251,191,36,0.10)", border: "rgba(251,191,36,0.28)" },
                  { label: "Commissions", val: totals.commissions, color: "#34d399", bg: "rgba(52,211,153,0.10)", border: "rgba(52,211,153,0.28)" },
                  { label: "Bonuses", val: totals.bonuses, color: "#60a5fa", bg: "rgba(96,165,250,0.10)", border: "rgba(96,165,250,0.28)" },
                ].map((b) => (
                  <div
                    key={b.label}
                    style={{
                      padding: "10px 8px",
                      borderRadius: 13,
                      background: b.bg,
                      border: `1px solid ${b.border}`,
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: 9.5, fontWeight: 800, color: "rgba(255,255,255,0.7)", textTransform: "uppercase" }}>
                      {b.label}
                    </div>
                    <div style={{ fontSize: 15.5, fontWeight: 900, color: b.color, marginTop: 3 }}>
                      +${b.val.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Filter & Feed Card ── */}
            <div style={{ ...glassCard, padding: "14px" }}>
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
                  { id: "all" as const, label: "All", count: entries.length },
                  { id: "task" as const, label: "Tasks", count: entries.filter((e) => e.category === "task").length },
                  { id: "commission" as const, label: "Comm.", count: entries.filter((e) => e.category === "commission").length },
                  { id: "bonus" as const, label: "Bonus", count: entries.filter((e) => e.category === "bonus").length },
                ].map((t) => {
                  const active = filter === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFilter(t.id)}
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
                      }}
                    >
                      {t.label} ({t.count})
                    </button>
                  );
                })}
              </div>

              {filtered.length === 0 ? (
                <div style={{ textAlign: "center", padding: "28px 14px" }}>
                  <div style={{ fontSize: 30, marginBottom: 8 }}>✨</div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: "#fff", marginBottom: 4 }}>
                    No Earnings Recorded Yet Today
                  </div>
                  <p style={{ margin: "0 0 16px", fontSize: 12, color: "rgba(255,255,255,0.6)", lineHeight: 1.5 }}>
                    Watch your daily video tasks or invite friends to earn task &amp; referral commissions today.
                  </p>
                  <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                    <Link
                      to="/tasks"
                      style={{
                        padding: "9px 16px",
                        borderRadius: 999,
                        background: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
                        color: "#090b10",
                        fontSize: 12,
                        fontWeight: 900,
                        textDecoration: "none",
                      }}
                    >
                      Go to Tasks
                    </Link>
                    <Link
                      to="/affiliate"
                      style={{
                        padding: "9px 16px",
                        borderRadius: 999,
                        border: "1px solid rgba(251,191,36,0.35)",
                        background: "rgba(255,255,255,0.04)",
                        color: "#fbbf24",
                        fontSize: 12,
                        fontWeight: 800,
                        textDecoration: "none",
                      }}
                    >
                      Invite Friends
                    </Link>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {filtered.map((item) => {
                    const badge =
                      item.category === "task"
                        ? { text: "TASK", color: "#fbbf24", bg: "rgba(251,191,36,0.14)" }
                        : item.category === "commission"
                        ? {
                            text: item.isTaskCommission ? "5% TASK COMM" : "COMMISSION",
                            color: "#34d399",
                            bg: "rgba(52,211,153,0.14)",
                          }
                        : { text: "BONUS", color: "#60a5fa", bg: "rgba(96,165,250,0.14)" };

                    return (
                      <div
                        key={item.key}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          padding: "11px 12px",
                          borderRadius: 13,
                          background: "rgba(255,255,255,0.03)",
                          border: "1px solid rgba(255,255,255,0.08)",
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span
                              style={{
                                fontSize: 9,
                                fontWeight: 900,
                                padding: "2px 7px",
                                borderRadius: 999,
                                background: badge.bg,
                                color: badge.color,
                                letterSpacing: "0.04em",
                              }}
                            >
                              {badge.text}
                            </span>
                            <span
                              style={{
                                fontSize: 12.5,
                                fontWeight: 800,
                                color: "#fff",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {item.title}
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: 10.5,
                              color: "rgba(255,255,255,0.58)",
                              marginTop: 3,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {item.subtitle} · {formatTime(item.createdAt)}
                          </div>
                        </div>

                        <div style={{ fontSize: 14.5, fontWeight: 900, color: "#34d399", flexShrink: 0 }}>
                          +${item.amount.toFixed(2)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
