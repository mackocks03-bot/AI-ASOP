import { BrandLogo } from "@/components/BrandLogo";

interface PremiumSpinnerProps {
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  size?: "sm" | "md" | "lg";
}

export function PremiumSpinner({
  label = "Loading",
  sublabel,
  fullScreen = false,
  size = "lg",
}: PremiumSpinnerProps) {
  const ringPx = size === "sm" ? 44 : size === "md" ? 64 : 84;
  const logoPx = size === "sm" ? 22 : size === "md" ? 32 : 42;

  const content = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: size === "sm" ? 10 : 14,
        padding: fullScreen ? "24px" : "28px 16px",
        textAlign: "center",
      }}
    >
      <style>{`
        @keyframes psOrbitCw {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes psOrbitCcw {
          0% { transform: rotate(360deg); }
          100% { transform: rotate(0deg); }
        }
        @keyframes psPulseGlow {
          0%, 100% {
            transform: scale(0.96);
            box-shadow: 0 0 18px rgba(251, 191, 36, 0.25), 0 0 40px rgba(16, 185, 129, 0.12);
          }
          50% {
            transform: scale(1.04);
            box-shadow: 0 0 28px rgba(251, 191, 36, 0.48), 0 0 56px rgba(16, 185, 129, 0.24);
          }
        }
        @keyframes psDots {
          0%, 20% { opacity: 0.25; }
          50% { opacity: 1; }
          100% { opacity: 0.25; }
        }
      `}</style>

      <div
        style={{
          position: "relative",
          width: ringPx,
          height: ringPx,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Ambient radial glow */}
        <div
          style={{
            position: "absolute",
            inset: -6,
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(251,191,36,0.22) 0%, rgba(16,185,129,0.08) 52%, transparent 72%)",
            animation: "psPulseGlow 2.2s ease-in-out infinite",
            pointerEvents: "none",
          }}
        />

        {/* Outer gold orbital arc */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            border: "2.5px solid rgba(251, 191, 36, 0.12)",
            borderTopColor: "#fbbf24",
            borderRightColor: "rgba(251, 191, 36, 0.65)",
            animation: "psOrbitCw 1.15s cubic-bezier(0.55, 0.15, 0.45, 0.85) infinite",
            boxSizing: "border-box",
          }}
        />

        {/* Middle counter-rotating emerald arc */}
        <div
          style={{
            position: "absolute",
            inset: size === "sm" ? 6 : 8,
            borderRadius: "50%",
            border: "2px solid rgba(16, 185, 129, 0.10)",
            borderBottomColor: "#34d399",
            borderLeftColor: "rgba(52, 211, 153, 0.6)",
            animation: "psOrbitCcw 1.55s linear infinite",
            boxSizing: "border-box",
          }}
        />

        {/* Center obsidian medallion + BrandLogo */}
        <div
          style={{
            width: logoPx + 10,
            height: logoPx + 10,
            borderRadius: "50%",
            background: "linear-gradient(145deg, #111622 0%, #090b10 100%)",
            border: "1px solid rgba(251, 191, 36, 0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "inset 0 1px 4px rgba(255,255,255,0.08)",
            zIndex: 1,
          }}
        >
          <BrandLogo size={logoPx} ringWidth={1.5} />
        </div>
      </div>

      {(label || sublabel) && (
        <div>
          {label && (
            <div
              style={{
                fontSize: size === "sm" ? 12 : 13.5,
                fontWeight: 800,
                letterSpacing: "0.04em",
                background: "linear-gradient(90deg, #fde68a 0%, #fbbf24 50%, #f59e0b 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
              }}
            >
              <span>{label}</span>
              <span style={{ display: "inline-flex", gap: 2, marginLeft: 2 }}>
                <span style={{ animation: "psDots 1.2s infinite 0s", color: "#fbbf24", WebkitTextFillColor: "#fbbf24" }}>.</span>
                <span style={{ animation: "psDots 1.2s infinite 0.25s", color: "#fbbf24", WebkitTextFillColor: "#fbbf24" }}>.</span>
                <span style={{ animation: "psDots 1.2s infinite 0.5s", color: "#fbbf24", WebkitTextFillColor: "#fbbf24" }}>.</span>
              </span>
            </div>
          )}
          {sublabel && (
            <div
              style={{
                marginTop: 4,
                fontSize: 11,
                fontWeight: 600,
                color: "rgba(148, 163, 184, 0.85)",
              }}
            >
              {sublabel}
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (!fullScreen) return content;

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(circle at 50% 30%, #151926 0%, #090b10 70%)",
      }}
    >
      {content}
    </div>
  );
}
