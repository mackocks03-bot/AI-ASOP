import { BrandLogo } from "@/components/BrandLogo";

interface PremiumSpinnerProps {
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  size?: "sm" | "md" | "lg";
}

export function PremiumSpinner({
  fullScreen = false,
  size = "lg",
}: PremiumSpinnerProps) {
  const ringPx = size === "sm" ? 44 : size === "md" ? 64 : 84;
  const logoPx = size === "sm" ? 22 : size === "md" ? 32 : 42;
  const brandLetters = ["A", "I", "-", "A", "S", "O", "P"];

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
        @keyframes psLetterReveal {
          0%, 8% {
            opacity: 0;
            transform: translateY(7px) scale(0.86);
            filter: blur(2px);
          }
          22%, 74% {
            opacity: 1;
            transform: translateY(0) scale(1);
            filter: blur(0);
          }
          90%, 100% {
            opacity: 0;
            transform: translateY(-4px) scale(0.94);
            filter: blur(1px);
          }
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

      <div
        aria-label="AI-ASOP"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: size === "sm" ? 2 : 3.5,
          fontSize: size === "sm" ? 13 : size === "md" ? 16 : 19,
          fontWeight: 900,
          letterSpacing: "0.14em",
        }}
      >
        {brandLetters.map((char, idx) => (
          <span
            key={`${char}-${idx}`}
            style={{
              display: "inline-block",
              background:
                char === "-"
                  ? "linear-gradient(180deg, #34d399 0%, #10b981 100%)"
                  : "linear-gradient(180deg, #fef3c7 0%, #fbbf24 55%, #d97706 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              textShadow: "0 0 14px rgba(251, 191, 36, 0.28)",
              animationName: "psLetterReveal",
              animationDuration: "2.2s",
              animationTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              animationIterationCount: "infinite",
              animationFillMode: "both",
              animationDelay: `${idx * 0.11}s`,
            }}
          >
            {char}
          </span>
        ))}
      </div>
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
