import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ref, onValue, set } from "firebase/database";
import { db } from "@/firebase";
import { Shell } from "@/components/Shell";
import { useAuth } from "@/context/AuthContext";
import type { AppNotification } from "@/types";

type FilterTab = "all" | "unread" | "wallet" | "system";

function fmt(v: unknown): string {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return "0.00";
  const n = Number(v);
  return Number.isNaN(n) ? String(v) : n.toFixed(2);
}

function formatTimeAgo(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Formats all transaction details into fresh, concise notification copy */
function getNotificationParagraph(n: AppNotification): string {
  const meta = n.meta;
  if (!meta) return n.message;

  const t = n.type;
  if (t === "deposit_approved") {
    const amt = meta.amount != null ? `$${fmt(meta.amount)} ${meta.currency || "USD"}` : "funds";
    const net = meta.network ? ` on ${meta.network}` : "";
    const acc = meta.accountNo ? ` (${meta.accountNo})` : "";
    const sender = meta.senderName ? ` sent by ${meta.senderName}` : "";
    const plan = meta.botName ? ` · Plan: ${meta.botName}` : "";
    const refId = meta.reference ? ` · Ref #${String(meta.reference).slice(0, 14)}` : "";
    return `Credited ${amt}${net}${acc}${sender} to your Gold Vault.${plan}${refId}`;
  }

  if (t === "deposit_rejected") {
    const amt = meta.amount != null ? `$${fmt(meta.amount)} ${meta.currency || "USD"}` : "deposit";
    const net = meta.network ? ` via ${meta.network}` : "";
    const acc = meta.accountNo ? ` (${meta.accountNo})` : "";
    const reason = meta.reason ? ` — ${meta.reason}` : "";
    const refId = meta.reference ? ` · Ref #${String(meta.reference).slice(0, 14)}` : "";
    return `Deposit of ${amt}${net}${acc} could not be verified${reason}.${refId} Reach out to support if you need a review.`;
  }

  if (t === "commission") {
    const comm = meta.commissionAmount != null ? `$${fmt(meta.commissionAmount)} ${meta.currency || "USD"}` : "a bonus";
    const lvl = meta.level != null ? `Tier ${meta.level}` : "Referral";
    const pct = meta.percentage != null ? ` (${meta.percentage}%)` : "";
    const from = meta.fromUser ? ` from ${meta.fromUser}` : "";
    const depAmt = meta.depositAmount != null ? ` on a $${fmt(meta.depositAmount)} top-up` : "";
    const net = meta.network ? ` via ${meta.network}` : "";
    const refId = meta.depositReference ? ` · Ref #${String(meta.depositReference).slice(0, 14)}` : "";
    return `${lvl} reward unlocked: +${comm}${pct}${from}${depAmt}${net}.${refId}`;
  }

  if (t === "withdrawal_approved") {
    const amt = meta.amount != null ? `$${fmt(meta.amount)} ${meta.currency || "USD"}` : "your payout";
    const dest = meta.destination ? ` → ${meta.destination}` : "";
    const net = meta.network ? ` (${meta.network})` : "";
    const feeInfo = meta.fee && Number(meta.fee) > 0 ? ` · Net $${fmt(meta.netAmount)}, Fee $${fmt(meta.fee)}` : "";
    const refId = meta.reference ? ` · Ref #${String(meta.reference).slice(0, 14)}` : "";
    return `Payout sent: ${amt}${dest}${net}${feeInfo}. Funds are on the way.${refId}`;
  }

  if (t === "withdrawal_rejected") {
    const amt = meta.amount != null ? `$${fmt(meta.amount)} ${meta.currency || "USD"}` : "payout";
    const dest = meta.destination ? ` to ${meta.destination}` : "";
    const reason = meta.reason ? ` — ${meta.reason}` : "";
    const refId = meta.reference ? ` · Ref #${String(meta.reference).slice(0, 14)}` : "";
    return `Payout of ${amt}${dest} was declined${reason}.${refId} Contact support for details.`;
  }

  if (t === "balance_adjustment") {
    const amt = meta.amount != null ? `$${fmt(meta.amount)} USD` : "an amount";
    const newBal = meta.newBalance != null ? ` Updated balance: $${fmt(meta.newBalance)} USD.` : "";
    const reason = meta.reason ? ` (${meta.reason})` : "";
    const refId = meta.reference ? ` · Ref #${String(meta.reference).slice(0, 14)}` : "";
    return `Account balance updated by ${amt}${reason}.${newBal}${refId}`;
  }

  if (t === "bot_activation") {
    const amt = meta.amount != null ? `$${fmt(meta.amount)} USD` : "";
    const name = meta.botName ? `${meta.botName}` : "AI Bot";
    const daily = meta.dailyReturn != null ? ` · Est. $${fmt(meta.dailyReturn)}/day (${meta.dailyPct || 0}%)` : "";
    const refId = meta.reference ? ` · Ref #${String(meta.reference).slice(0, 14)}` : "";
    return `${name} is now live${amt ? ` with ${amt} allocated` : ""}${daily}.${refId}`;
  }

  if (t === "bot_reward") {
    const amt = meta.amount != null ? `$${fmt(meta.amount)} ${meta.currency || "USD"}` : "yield";
    const name = meta.botName ? ` (${meta.botName})` : "";
    const refId = meta.reference ? ` · Ref #${String(meta.reference).slice(0, 14)}` : "";
    return `Daily bot return: +${amt}${name} added to your Gold Vault.${refId}`;
  }

  return n.message;
}

interface TypeVisual {
  label: string;
  color: string;
  bg: string;
  border: string;
  category: "wallet" | "system";
  icon: React.ReactNode;
}

function getTypeVisual(type?: string): TypeVisual {
  switch (type) {
    case "deposit_approved":
      return {
        label: "Deposit",
        color: "#059669",
        bg: "rgba(16, 185, 129, 0.12)",
        border: "rgba(16, 185, 129, 0.25)",
        category: "wallet",
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12l7 7 7-7" />
          </svg>
        ),
      };
    case "deposit_rejected":
    case "withdrawal_rejected":
      return {
        label: type === "deposit_rejected" ? "Deposit Declined" : "Payout Declined",
        color: "#dc2626",
        bg: "rgba(239, 68, 68, 0.12)",
        border: "rgba(239, 68, 68, 0.25)",
        category: "wallet",
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M15 9l-6 6M9 9l6 6" />
          </svg>
        ),
      };
    case "withdrawal_approved":
      return {
        label: "Withdrawal",
        color: "#0284c7",
        bg: "rgba(14, 165, 233, 0.12)",
        border: "rgba(14, 165, 233, 0.25)",
        category: "wallet",
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        ),
      };
    case "commission":
    case "balance_adjustment":
      return {
        label: type === "commission" ? "Commission" : "Balance",
        color: "#fbbf24",
        bg: "rgba(245, 158, 11, 0.14)",
        border: "rgba(217, 119, 6, 0.28)",
        category: "wallet",
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M14.5 9.5a2.5 2.5 0 0 0-5 0c0 2 5 1.5 5 4a2.5 2.5 0 0 1-5 0" />
            <path d="M12 6.5v11" />
          </svg>
        ),
      };
    case "bot_activation":
    case "bot_reward":
      return {
        label: type === "bot_reward" ? "Bot Yield" : "AI Bot",
        color: "#7c3aed",
        bg: "rgba(124, 58, 237, 0.12)",
        border: "rgba(124, 58, 237, 0.25)",
        category: "system",
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="7" width="16" height="12" rx="4" />
            <path d="M12 3v4" />
            <circle cx="9" cy="13" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="15" cy="13" r="1.2" fill="currentColor" stroke="none" />
          </svg>
        ),
      };
    default:
      return {
        label: "Announcement",
        color: "#fbbf24",
        bg: "rgba(245, 158, 11, 0.14)",
        border: "rgba(217, 119, 6, 0.28)",
        category: "system",
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 8a6 6 0 0 1 12 0c0 4.5 1.8 6.5 2.6 7.4a1 1 0 0 1-.74 1.6H4.14a1 1 0 0 1-.74-1.6C4.2 14.5 6 12.5 6 8Z" />
            <path d="M9.5 17a2.5 2.5 0 0 0 5 0" />
          </svg>
        ),
      };
  }
}

function NotificationSkeleton() {
  return (
    <div
      style={{
        padding: "16px",
        borderRadius: 18,
        background: "linear-gradient(160deg, rgba(18, 18, 22, 0.90) 0%, rgba(28, 22, 16, 0.88) 55%, rgba(45, 22, 4, 0.88) 100%)",
        border: "1px solid rgba(148, 163, 184, 0.2)",
        boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)",
        display: "flex",
        gap: 14,
        alignItems: "flex-start",
      }}
    >
      <div
        className="skeleton-pulse"
        style={{
          width: 44,
          height: 44,
          borderRadius: 13,
          flexShrink: 0,
          background: "rgba(148, 163, 184, 0.22)",
        }}
      />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 9 }}>
        <div className="skeleton-pulse" style={{ width: "42%", height: 14, borderRadius: 6, background: "rgba(148, 163, 184, 0.25)" }} />
        <div className="skeleton-pulse" style={{ width: "92%", height: 12, borderRadius: 5, background: "rgba(148, 163, 184, 0.18)" }} />
        <div className="skeleton-pulse" style={{ width: "68%", height: 12, borderRadius: 5, background: "rgba(148, 163, 184, 0.18)" }} />
      </div>
    </div>
  );
}

export default function Notifications() {
  const { user } = useAuth();
  const [globalNotifs, setGlobalNotifs] = useState<AppNotification[]>([]);
  const [personalNotifs, setPersonalNotifs] = useState<AppNotification[]>([]);
  const [reads, setReads] = useState<Record<string, boolean>>({});
  const [loadingGlobal, setLoadingGlobal] = useState(true);
  const [loadingPersonal, setLoadingPersonal] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  // Global broadcast notifications
  useEffect(() => {
    const r = ref(db, "notifications");
    return onValue(r, (snap) => {
      const data = snap.val() as Record<string, AppNotification> | null;
      if (data) {
        setGlobalNotifs(
          Object.entries(data)
            .map(([id, val]) => ({ ...val, id: `global_${id}`, type: val.type || "broadcast" }))
            .sort((a, b) => b.createdAt - a.createdAt)
        );
      } else {
        setGlobalNotifs([]);
      }
      setLoadingGlobal(false);
    });
  }, []);

  // Personal per-user notifications
  useEffect(() => {
    if (!user) {
      setLoadingPersonal(false);
      return;
    }
    const r = ref(db, `userNotifications/${user.uid}`);
    return onValue(r, (snap) => {
      const data = snap.val() as Record<string, AppNotification> | null;
      if (data) {
        setPersonalNotifs(
          Object.entries(data)
            .map(([id, val]) => ({ ...val, id: `personal_${id}` }))
            .sort((a, b) => b.createdAt - a.createdAt)
        );
      } else {
        setPersonalNotifs([]);
      }
      setLoadingPersonal(false);
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const r = ref(db, `userReads/${user.uid}`);
    return onValue(r, (snap) => {
      setReads(snap.val() || {});
    });
  }, [user]);

  const notifications = [...personalNotifs, ...globalNotifs].sort(
    (a, b) => b.createdAt - a.createdAt
  );

  const markAsRead = async (id: string) => {
    if (!user || reads[id]) return;
    try {
      await set(ref(db, `userReads/${user.uid}/${id}`), true);
    } catch {
      // ignore
    }
  };

  const markAllAsRead = async () => {
    if (!user) return;
    const newReads = { ...reads };
    notifications.forEach((n) => {
      if (n.id) newReads[n.id] = true;
    });
    try {
      await set(ref(db, `userReads/${user.uid}`), newReads);
    } catch {
      // ignore
    }
  };

  if (!user) {
    return (
      <Shell>
        <div
          style={{
            borderRadius: 22,
            padding: "32px 20px",
            textAlign: "center",
            background: "linear-gradient(135deg, #18181b 0%, #27272a 60%, #451a03 100%)",
            border: "1px solid rgba(251, 191, 36, 0.3)",
            color: "rgba(255, 255, 255, 0.07)",
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Sign in to view activity</div>
          <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "rgba(255,255,255,0.72)" }}>
            Your deposits, payouts, and announcements appear here.
          </p>
          <Link
            to="/login"
            style={{
              display: "inline-block",
              padding: "10px 22px",
              borderRadius: 999,
              background: "linear-gradient(135deg, #fbbf24 0%, #d97706 100%)",
              color: "#18181b",
              fontWeight: 800,
              fontSize: 13,
              textDecoration: "none",
            }}
          >
            Log in
          </Link>
        </div>
      </Shell>
    );
  }

  const isLoading = loadingGlobal || loadingPersonal;
  const unreadCount = notifications.filter((n) => n.id && !reads[n.id]).length;

  const filtered = notifications.filter((n) => {
    if (activeTab === "unread") return Boolean(n.id && !reads[n.id]);
    if (activeTab === "wallet") return getTypeVisual(n.type).category === "wallet";
    if (activeTab === "system") return getTypeVisual(n.type).category === "system";
    return true;
  });

  return (
    <Shell>
      {/* ── Obsidian & Gold Activity Hero Header ── */}
      <div
        style={{
          borderRadius: 24,
          background: "linear-gradient(135deg, #18181b 0%, #27272a 55%, #451a03 100%)",
          border: "1px solid rgba(251, 191, 36, 0.32)",
          boxShadow: "0 16px 34px rgba(9, 9, 11, 0.24), 0 4px 16px rgba(217, 119, 6, 0.14)",
          padding: "20px",
          marginBottom: 18,
          position: "relative",
          overflow: "hidden",
          color: "rgba(255, 255, 255, 0.07)",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -50,
            right: -40,
            width: 160,
            height: 160,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(251, 191, 36, 0.24) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, position: "relative", zIndex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 14,
                background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 60%, #b45309 100%)",
                color: "#18181b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 6px 16px rgba(245, 158, 11, 0.35)",
                flexShrink: 0,
              }}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 4.5 1.8 6.5 2.6 7.4a1 1 0 0 1-.74 1.6H4.14a1 1 0 0 1-.74-1.6C4.2 14.5 6 12.5 6 8Z" />
                <path d="M9.5 17a2.5 2.5 0 0 0 5 0" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "#fde68a", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Activity Center
              </div>
              <h1 style={{ margin: "2px 0 0", fontSize: 20, fontWeight: 900, color: "rgba(255, 255, 255, 0.07)", letterSpacing: "-0.02em" }}>
                Notifications
              </h1>
            </div>
          </div>

          {!isLoading && unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              style={{
                padding: "8px 13px",
                borderRadius: 999,
                border: "none",
                cursor: "pointer",
                background: "linear-gradient(135deg, #fbbf24 0%, #d97706 100%)",
                color: "#18181b",
                fontSize: 11.5,
                fontWeight: 800,
                whiteSpace: "nowrap",
                boxShadow: "0 4px 12px rgba(245, 158, 11, 0.32)",
              }}
            >
              Mark all read
            </button>
          )}
        </div>

        {/* Summary Counters */}
        <div style={{ display: "flex", gap: 8, marginTop: 16, position: "relative", zIndex: 1 }}>
          <div
            style={{
              padding: "5px 12px",
              borderRadius: 999,
              background: "rgba(255, 255, 255, 0.08)",
              border: "1px solid rgba(251, 191, 36, 0.25)",
              fontSize: 11.5,
              fontWeight: 700,
              color: "#fde68a",
            }}
          >
            {unreadCount} Unread
          </div>
          <div
            style={{
              padding: "5px 12px",
              borderRadius: 999,
              background: "rgba(255, 255, 255, 0.06)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              fontSize: 11.5,
              fontWeight: 600,
              color: "rgba(255, 255, 255, 0.75)",
            }}
          >
            {notifications.length} Total
          </div>
        </div>
      </div>

      {/* ── Filter Tabs ── */}
      <div
        style={{
          display: "flex",
          gap: 6,
          marginBottom: 16,
          overflowX: "auto",
          paddingBottom: 2,
        }}
      >
        {([
          { id: "all", label: "All" },
          { id: "unread", label: `Unread${unreadCount > 0 ? ` (${unreadCount})` : ""}` },
          { id: "wallet", label: "Wallet" },
          { id: "system", label: "System" },
        ] as const).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "7px 14px",
                borderRadius: 999,
                border: active ? "none" : "1px solid rgba(148, 163, 184, 0.25)",
                cursor: "pointer",
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: "nowrap",
                background: active
                  ? "linear-gradient(135deg, #f59e0b 0%, #d97706 60%, #b45309 100%)"
                  : "rgba(255, 255, 255, 0.07)",
                color: active ? "#ffffff" : "var(--muted)",
                boxShadow: active ? "0 4px 12px rgba(217, 119, 6, 0.28)" : "0 2px 6px rgba(15, 23, 42, 0.04)",
                transition: "all 0.2s ease",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ── Notification Feed ── */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {isLoading && (
          <>
            <NotificationSkeleton />
            <NotificationSkeleton />
            <NotificationSkeleton />
          </>
        )}

        {!isLoading &&
          filtered.map((n) => {
            const isUnread = Boolean(n.id && !reads[n.id]);
            const visual = getTypeVisual(n.type);
            const paragraphMessage = getNotificationParagraph(n);

            return (
              <div
                key={n.id}
                onClick={() => {
                  if (isUnread && n.id) void markAsRead(n.id);
                }}
                style={{
                  borderRadius: 18,
                  padding: "15px 16px",
                  cursor: isUnread ? "pointer" : "default",
                  background: isUnread
                    ? "linear-gradient(160deg, rgba(45, 22, 4, 0.90) 0%, rgba(24, 24, 27, 0.92) 100%)"
                    : "linear-gradient(160deg, rgba(18, 18, 22, 0.90) 0%, rgba(28, 22, 16, 0.88) 55%, rgba(45, 22, 4, 0.88) 100%)",
                  border: isUnread
                    ? "1px solid rgba(217, 119, 6, 0.35)"
                    : "1px solid rgba(148, 163, 184, 0.2)",
                  borderLeft: isUnread ? "4px solid #d97706" : "1px solid rgba(148, 163, 184, 0.2)",
                  boxShadow: isUnread
                    ? "0 8px 22px rgba(217, 119, 6, 0.12)"
                    : "0 4px 14px rgba(15, 23, 42, 0.04)",
                  transition: "all 0.2s ease",
                  display: "flex",
                  gap: 13,
                  alignItems: "flex-start",
                }}
              >
                {/* Icon / Image */}
                {n.imageUrl ? (
                  <img
                    src={n.imageUrl}
                    alt=""
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 13,
                      objectFit: "cover",
                      flexShrink: 0,
                      border: "1px solid rgba(217, 119, 6, 0.2)",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 13,
                      flexShrink: 0,
                      background: visual.bg,
                      border: `1px solid ${visual.border}`,
                      color: visual.color,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {visual.icon}
                  </div>
                )}

                {/* Body */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: "0.05em",
                        textTransform: "uppercase",
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: visual.bg,
                        color: visual.color,
                      }}
                    >
                      {visual.label}
                    </span>

                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
                        {formatTimeAgo(n.createdAt)}
                      </span>
                      {isUnread && (
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: "#d97706",
                            boxShadow: "0 0 8px rgba(217, 119, 6, 0.7)",
                          }}
                        />
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: 14.5,
                      color: "var(--text)",
                      marginBottom: 4,
                      lineHeight: 1.3,
                    }}
                  >
                    {n.title}
                  </div>

                  <p
                    style={{
                      margin: 0,
                      fontSize: 13,
                      lineHeight: 1.5,
                      color: isUnread ? "var(--text)" : "var(--muted)",
                    }}
                  >
                    {paragraphMessage}
                  </p>
                </div>
              </div>
            );
          })}

        {/* Empty State */}
        {!isLoading && filtered.length === 0 && (
          <div
            style={{
              borderRadius: 22,
              padding: "42px 20px",
              textAlign: "center",
              background: "linear-gradient(160deg, rgba(18, 18, 22, 0.90) 0%, rgba(28, 22, 16, 0.88) 55%, rgba(45, 22, 4, 0.88) 100%)",
              border: "1px solid rgba(217, 119, 6, 0.16)",
              boxShadow: "0 6px 18px rgba(15, 23, 42, 0.05)",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                margin: "0 auto 14px",
                borderRadius: 18,
                background: "rgba(245, 158, 11, 0.12)",
                border: "1px solid rgba(217, 119, 6, 0.25)",
                color: "#fbbf24",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 4.5 1.8 6.5 2.6 7.4a1 1 0 0 1-.74 1.6H4.14a1 1 0 0 1-.74-1.6C4.2 14.5 6 12.5 6 8Z" />
                <path d="M9.5 17a2.5 2.5 0 0 0 5 0" />
              </svg>
            </div>
            <div style={{ fontWeight: 800, fontSize: 16, color: "var(--text)", marginBottom: 4 }}>
              {activeTab === "unread" ? "All caught up" : "No notifications yet"}
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
              {activeTab === "unread"
                ? "You have no unread notifications right now."
                : "New account alerts and updates will appear here."}
            </p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes skeletonShimmer {
          0% { opacity: 0.4; }
          50% { opacity: 0.9; }
          100% { opacity: 0.4; }
        }
        .skeleton-pulse {
          animation: skeletonShimmer 1.4s ease-in-out infinite;
        }
      `}</style>
    </Shell>
  );
}
