import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { onValue, ref } from "firebase/database";
import { db } from "@/firebase";
import { Shell } from "@/components/Shell";
import { PremiumSpinner } from "@/components/PremiumSpinner";
import { useAuth } from "@/context/AuthContext";

export type TxCategory = "deposit" | "withdraw" | "commission" | "adjustment" | "bot";

export interface HistoryItem {
  id: string;
  category: TxCategory;
  amount: number;
  currency: string;
  status: string;
  createdAt: number;
  type?: string;
  orderId?: string;
  reference?: string;
  destination?: string;
  network?: string;
  networkName?: string;
  accountNo?: string;
  accountName?: string;
  senderName?: string;
  fee?: number;
  description?: string;
  adminNote?: string;
  level?: number;
  percentage?: number;
  fromPhone?: string;
  botName?: string;
}

const glassCard: React.CSSProperties = {
  borderRadius: 22,
  background: "linear-gradient(160deg, rgba(18, 18, 22, 0.90) 0%, rgba(28, 22, 16, 0.88) 55%, rgba(45, 22, 4, 0.88) 100%)",
  backdropFilter: "blur(18px)",
  border: "1px solid rgba(251, 191, 36, 0.32)",
  boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55), 0 0 28px rgba(217, 119, 6, 0.12)",
  color: "#ffffff",
};

function fmt(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "0.00";
  const n = Number(v);
  return Number.isNaN(n) ? String(v) : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDateTime(ts: number): string {
  return new Date(ts).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusMeta(status: string) {
  const s = String(status).toLowerCase();
  if (["completed", "success", "paid", "approved"].includes(s)) {
    return { label: "Completed", color: "#34d399", bg: "rgba(16, 185, 129, 0.16)", border: "rgba(16, 185, 129, 0.35)" };
  }
  if (["failed", "error", "expired", "cancelled", "rejected"].includes(s)) {
    return { label: "Rejected", color: "#f87171", bg: "rgba(239, 68, 68, 0.16)", border: "rgba(239, 68, 68, 0.35)" };
  }
  return { label: "Pending", color: "#fbbf24", bg: "rgba(251, 191, 36, 0.16)", border: "rgba(251, 191, 36, 0.35)" };
}

function categoryMeta(item: HistoryItem) {
  if (item.category === "deposit") return { label: "Deposit", sign: "+", color: "#34d399" };
  if (item.category === "withdraw") return { label: "Withdrawal", sign: "-", color: "#f87171" };
  if (item.category === "commission") return { label: "Commission", sign: "+", color: "#fbbf24" };
  if (item.category === "adjustment") {
    const isDed = item.type === "admin_deduction";
    return { label: isDed ? "Deduction" : "Adjustment", sign: isDed ? "-" : "+", color: "#fde68a" };
  }
  const isReward = item.type === "bot_reward";
  return { label: isReward ? "Task / Yield" : "Wealth Level", sign: isReward ? "+" : "-", color: isReward ? "#34d399" : "#fbbf24" };
}

/** Draws a high-res PNG receipt with diagonal AI-ASOP background watermark and downloads it */
function downloadReceiptPng(item: HistoryItem, userLabel: string) {
  const w = 900;
  const h = 1180;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // 1. Obsidian & Gold gradient background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#0d0d11");
  bg.addColorStop(0.55, "#191510");
  bg.addColorStop(1, "#2b1604");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. Diagonal repeating AI-ASOP background watermark
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((-28 * Math.PI) / 180);
  ctx.font = "900 44px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "rgba(251, 191, 36, 0.065)";
  ctx.textAlign = "center";
  for (let y = -900; y <= 900; y += 130) {
    for (let x = -800; x <= 800; x += 290) {
      ctx.fillText("AI-ASOP", x, y);
    }
  }
  ctx.restore();

  // 3. Outer Gold Frame
  ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(36, 36, w - 72, h - 72, 28);
  ctx.stroke();

  // 4. Header Brand
  ctx.fillStyle = "#fbbf24";
  ctx.font = "900 42px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("AI-ASOP", w / 2, 122);

  ctx.fillStyle = "rgba(253, 230, 138, 0.78)";
  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("OFFICIAL TRANSACTION RECEIPT", w / 2, 158);

  // Divider
  ctx.strokeStyle = "rgba(251, 191, 36, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(84, 192);
  ctx.lineTo(w - 84, 192);
  ctx.stroke();

  // 5. Amount & Status
  const cMeta = categoryMeta(item);
  const sMeta = statusMeta(item.status);

  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  ctx.font = "700 18px system-ui, -apple-system, sans-serif";
  ctx.fillText(cMeta.label.toUpperCase(), w / 2, 245);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 62px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${cMeta.sign}$${fmt(item.amount)} ${item.currency || "USD"}`, w / 2, 320);

  // Status pill
  ctx.fillStyle = sMeta.bg;
  ctx.strokeStyle = sMeta.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(w / 2 - 95, 348, 190, 42, 21);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = sMeta.color;
  ctx.font = "800 17px system-ui, -apple-system, sans-serif";
  ctx.fillText(sMeta.label.toUpperCase(), w / 2, 375);

  // 6. Detail Rows
  const rows: Array<[string, string]> = [
    ["Account", userLabel],
    ["Reference", String(item.reference || item.id)],
    ["Date & Time", fmtDateTime(item.createdAt)],
    ["Category", cMeta.label],
  ];
  if (item.network) rows.push(["Network", item.network]);
  if (item.destination) rows.push(["Destination", item.destination]);
  if (item.accountNo) rows.push(["Account No.", item.accountNo]);
  if (item.botName) rows.push(["Plan / Item", item.botName]);
  if (item.fee && Number(item.fee) > 0) rows.push(["Fee", `$${fmt(item.fee)} ${item.currency}`]);
  if (item.description) rows.push(["Details", item.description.slice(0, 48)]);

  let curY = 455;
  ctx.textAlign = "left";
  for (const [label, val] of rows) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, 88, curY);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(val, w - 88, curY);
    ctx.textAlign = "left";

    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(88, curY + 22);
    ctx.lineTo(w - 88, curY + 22);
    ctx.stroke();

    curY += 62;
  }

  // 7. Footer
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(253, 230, 138, 0.65)";
  ctx.font = "600 16px system-ui, -apple-system, sans-serif";
  ctx.fillText("Verified by AI-ASOP Platform • Thank you", w / 2, h - 80);

  const link = document.createElement("a");
  link.download = `AI-ASOP-Receipt-${String(item.reference || item.id).slice(0, 12)}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export default function PaymentHistory() {
  const { user } = useAuth();
  const [payments, setPayments] = useState<HistoryItem[]>([]);
  const [withdrawals, setWithdrawals] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | TxCategory>("all");
  const [receiptItem, setReceiptItem] = useState<HistoryItem | null>(null);

  useEffect(() => {
    if (!user) {
      setPayments([]);
      setWithdrawals([]);
      setLoading(false);
      return;
    }

    let pLoaded = false;
    let wLoaded = false;
    const checkDone = () => {
      if (pLoaded && wLoaded) setLoading(false);
    };

    const unsubP = onValue(ref(db, `userPayments/${user.uid}`), (snap) => {
      const data = snap.val() as Record<string, any> | null;
      if (data) {
        const list: HistoryItem[] = Object.entries(data).map(([id, val]) => {
          const isComm =
            val.type === "referral_commission" ||
            String(val.description || "").toLowerCase().includes("commission");
          const isAdj = val.type === "admin_adjustment";
          const isBotReward = val.type === "bot_reward";
          const category: TxCategory = isBotReward ? "bot" : isComm ? "commission" : isAdj ? "adjustment" : "deposit";

          return {
            id,
            category,
            amount: Number(val.amount) || 0,
            currency: val.currency || "USD",
            status: val.status || "pending",
            createdAt: Number(val.createdAt) || Date.now(),
            type: val.type,
            orderId: val.orderId,
            reference: val.reference || val.depositKey || id,
            network: val.networkName || val.network,
            accountNo: val.accountNo || val.phone,
            accountName: val.accountName,
            senderName: val.senderName,
            description: val.description,
            level: val.level,
            percentage: val.percentage,
            fromPhone: val.fromPhone,
            botName: val.botName,
          };
        });
        setPayments(list);
      } else {
        setPayments([]);
      }
      pLoaded = true;
      checkDone();
    });

    const unsubW = onValue(ref(db, `withdrawRequests/${user.uid}`), (snap) => {
      const data = snap.val() as Record<string, any> | null;
      if (data) {
        const list: HistoryItem[] = Object.entries(data).map(([id, val]) => {
          const isAdj = val.type === "admin_deduction";
          const isBotAct = val.type === "bot_activation";
          const category: TxCategory = isBotAct ? "bot" : isAdj ? "adjustment" : "withdraw";

          return {
            id,
            category,
            amount: Number(val.amount) || 0,
            currency: val.currency || "USD",
            status: val.status || "pending",
            createdAt: Number(val.createdAt) || Date.now(),
            type: val.type || "withdraw",
            destination: val.destination,
            network: val.networkName || val.network,
            accountName: val.accountName,
            fee: val.fee,
            description: val.description || val.adminNote,
            adminNote: val.adminNote,
            reference: id,
            botName: val.botName,
          };
        });
        setWithdrawals(list);
      } else {
        setWithdrawals([]);
      }
      wLoaded = true;
      checkDone();
    });

    return () => {
      unsubP();
      unsubW();
    };
  }, [user]);

  const allItems = useMemo(() => {
    return [...payments, ...withdrawals].sort((a, b) => b.createdAt - a.createdAt);
  }, [payments, withdrawals]);

  const filtered = useMemo(() => {
    if (filter === "all") return allItems;
    return allItems.filter((i) => i.category === filter);
  }, [allItems, filter]);

  const totalDeposits = allItems
    .filter((i) => i.category === "deposit" && ["completed", "success", "paid", "approved"].includes(String(i.status).toLowerCase()))
    .reduce((s, i) => s + i.amount, 0);

  const totalWithdraws = allItems
    .filter((i) => i.category === "withdraw" && ["completed", "success", "paid", "approved"].includes(String(i.status).toLowerCase()))
    .reduce((s, i) => s + i.amount, 0);

  const totalRewards = allItems
    .filter((i) => (i.category === "commission" || (i.category === "bot" && i.type === "bot_reward")) && ["completed", "success", "paid"].includes(String(i.status).toLowerCase()))
    .reduce((s, i) => s + i.amount, 0);

  const userLabel = user?.displayName || user?.email?.replace(/@.*$/, "") || "AI-ASOP Member";

  return (
    <Shell>
      {/* ── Obsidian & Gold Ledger Header ── */}
      <div style={{ ...glassCard, padding: "20px", marginBottom: 16, position: "relative", overflow: "hidden" }}>
        <div
          style={{
            position: "absolute",
            top: -55,
            right: -45,
            width: 170,
            height: 170,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(251, 191, 36, 0.24) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />
        <div style={{ position: "relative", zIndex: 1 }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: "#fde68a", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            AI-ASOP Ledger
          </div>
          <h1 style={{ margin: "4px 0 4px", fontSize: 22, fontWeight: 900, letterSpacing: "-0.02em" }}>
            Transaction History
          </h1>
          <p style={{ margin: 0, fontSize: 12.5, color: "rgba(255,255,255,0.7)" }}>
            Tap any transaction to view and save an official AI-ASOP receipt image.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 8,
              marginTop: 16,
              padding: "12px",
              borderRadius: 14,
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(251, 191, 36, 0.18)",
            }}
          >
            <div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Deposits</div>
              <div style={{ fontSize: 14.5, fontWeight: 900, color: "#34d399", marginTop: 2 }}>${fmt(totalDeposits)}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Withdrawals</div>
              <div style={{ fontSize: 14.5, fontWeight: 900, color: "#f87171", marginTop: 2 }}>${fmt(totalWithdraws)}</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", fontWeight: 600 }}>Rewards</div>
              <div style={{ fontSize: 14.5, fontWeight: 900, color: "#fbbf24", marginTop: 2 }}>${fmt(totalRewards)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Filter Tabs ── */}
      <div style={{ display: "flex", gap: 6, marginBottom: 16, overflowX: "auto", paddingBottom: 2 }}>
        {([
          { id: "all", label: "All" },
          { id: "deposit", label: "Deposits" },
          { id: "withdraw", label: "Withdrawals" },
          { id: "bot", label: "Wealth & Tasks" },
          { id: "commission", label: "Commissions" },
        ] as const).map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              style={{
                padding: "7px 14px",
                borderRadius: 999,
                border: active ? "none" : "1px solid rgba(251, 191, 36, 0.25)",
                cursor: "pointer",
                fontSize: 12,
                fontWeight: 800,
                whiteSpace: "nowrap",
                background: active ? "linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)" : "rgba(255,255,255,0.06)",
                color: active ? "#18181b" : "rgba(255,255,255,0.75)",
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ── Transactions List ── */}
      {!user ? (
        <div style={{ ...glassCard, padding: "32px 20px", textAlign: "center" }}>
          <Link to="/login" style={{ color: "#fbbf24", fontWeight: 800 }}>Log in to view your history →</Link>
        </div>
      ) : loading ? (
        <div style={{ ...glassCard, padding: "16px 12px" }}>
          <PremiumSpinner size="md" label="Loading Transactions" sublabel="Fetching your payment history" />
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ ...glassCard, padding: "36px 20px", textAlign: "center" }}>
          <div style={{ fontSize: 16, fontWeight: 900, marginBottom: 6 }}>No Transactions Found</div>
          <p style={{ margin: 0, fontSize: 12.5, color: "rgba(255,255,255,0.65)" }}>
            Your deposits, withdrawals, and task rewards will appear here.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {filtered.map((item) => {
            const cMeta = categoryMeta(item);
            const sMeta = statusMeta(item.status);
            return (
              <div
                key={`${item.category}-${item.id}`}
                onClick={() => setReceiptItem(item)}
                style={{
                  ...glassCard,
                  borderRadius: 18,
                  padding: "14px 16px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 900, fontSize: 14 }}>{cMeta.label}</span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: sMeta.bg,
                        color: sMeta.color,
                        border: `1px solid ${sMeta.border}`,
                      }}
                    >
                      {sMeta.label}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: "rgba(255,255,255,0.68)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {item.description || item.botName || item.network || item.destination || `Ref #${item.id.slice(0, 10)}`}
                  </div>
                  <div style={{ fontSize: 10.5, color: "rgba(255,255,255,0.48)", marginTop: 3 }}>
                    {fmtDateTime(item.createdAt)}
                  </div>
                </div>

                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontSize: 15.5, fontWeight: 900, color: cMeta.color }}>
                    {cMeta.sign}${fmt(item.amount)}
                  </div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: "#fde68a", marginTop: 3 }}>
                    View Receipt ›
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Receipt Modal with AI-ASOP Watermark & Save Image ── */}
      {receiptItem && (
        <>
          <div
            onClick={() => setReceiptItem(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.82)", backdropFilter: "blur(8px)", zIndex: 240 }}
          />
          <div
            style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "calc(100% - 28px)",
              maxWidth: 420,
              zIndex: 241,
              borderRadius: 24,
              background: "linear-gradient(160deg, #121216 0%, #1d1710 60%, #2d1604 100%)",
              border: "1.5px solid rgba(251, 191, 36, 0.45)",
              boxShadow: "0 24px 60px rgba(0,0,0,0.75)",
              padding: "22px 20px",
              color: "#ffffff",
              overflow: "hidden",
            }}
          >
            {/* Repeating Diagonal AI-ASOP Watermark */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: "-40%",
                transform: "rotate(-26deg)",
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 28,
                alignContent: "center",
                justifyItems: "center",
                pointerEvents: "none",
                userSelect: "none",
              }}
            >
              {Array.from({ length: 18 }).map((_, idx) => (
                <span
                  key={idx}
                  style={{
                    fontSize: 20,
                    fontWeight: 900,
                    letterSpacing: "0.08em",
                    color: "rgba(251, 191, 36, 0.075)",
                  }}
                >
                  AI-ASOP
                </span>
              ))}
            </div>

            <div style={{ position: "relative", zIndex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: "#fbbf24", letterSpacing: "0.06em" }}>
                    AI-ASOP
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "rgba(253,230,138,0.75)", letterSpacing: "0.08em" }}>
                    OFFICIAL RECEIPT
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptItem(null)}
                  style={{
                    width: 30,
                    height: 30,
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

              <div style={{ textAlign: "center", padding: "12px 0 16px", borderTop: "1px solid rgba(251,191,36,0.2)", borderBottom: "1px solid rgba(251,191,36,0.2)", marginBottom: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "rgba(255,255,255,0.65)", textTransform: "uppercase" }}>
                  {categoryMeta(receiptItem).label}
                </div>
                <div style={{ fontSize: 30, fontWeight: 900, margin: "4px 0 8px" }}>
                  {categoryMeta(receiptItem).sign}${fmt(receiptItem.amount)} {receiptItem.currency}
                </div>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: statusMeta(receiptItem.status).bg,
                    color: statusMeta(receiptItem.status).color,
                    border: `1px solid ${statusMeta(receiptItem.status).border}`,
                  }}
                >
                  {statusMeta(receiptItem.status).label.toUpperCase()}
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5, marginBottom: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "rgba(255,255,255,0.6)" }}>Account</span>
                  <span style={{ fontWeight: 700 }}>{userLabel}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "rgba(255,255,255,0.6)" }}>Reference</span>
                  <span style={{ fontWeight: 700, fontFamily: "monospace" }}>
                    {String(receiptItem.reference || receiptItem.id).slice(0, 16)}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "rgba(255,255,255,0.6)" }}>Date</span>
                  <span style={{ fontWeight: 700 }}>{fmtDateTime(receiptItem.createdAt)}</span>
                </div>
                {receiptItem.network && (
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "rgba(255,255,255,0.6)" }}>Network</span>
                    <span style={{ fontWeight: 700 }}>{receiptItem.network}</span>
                  </div>
                )}
                {receiptItem.destination && (
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "rgba(255,255,255,0.6)" }}>Destination</span>
                    <span style={{ fontWeight: 700 }}>{receiptItem.destination}</span>
                  </div>
                )}
                {receiptItem.description && (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span style={{ color: "rgba(255,255,255,0.6)" }}>Details</span>
                    <span style={{ fontWeight: 700, textAlign: "right" }}>{receiptItem.description}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => downloadReceiptPng(receiptItem, userLabel)}
                style={{
                  width: "100%",
                  padding: "13px",
                  borderRadius: 14,
                  border: "none",
                  cursor: "pointer",
                  background: "linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #b45309 100%)",
                  color: "#18181b",
                  fontWeight: 900,
                  fontSize: 13.5,
                }}
              >
                ⬇ Save Receipt Image (PNG)
              </button>
            </div>
          </div>
        </>
      )}
    </Shell>
  );
}
