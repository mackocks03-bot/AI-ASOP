import logoImg from "@/assets/ai-asop-logo.png";

interface BrandLogoProps {
  size?: number;
  ringWidth?: number;
}

/**
 * Circular AI-ASOP 3D logo with a rotating green ring around it.
 */
export function BrandLogo({ size = 34, ringWidth = 2.5 }: BrandLogoProps) {
  const innerSize = Math.max(16, size - ringWidth * 2);
  const imgSize = Math.round(innerSize * 0.78);

  return (
    <span
      aria-hidden="true"
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: "50%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {/* Rotating green ring */}
      <span
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background:
            "conic-gradient(from 0deg, #10b981 0deg, #34d399 95deg, rgba(16, 185, 129, 0.12) 190deg, #059669 290deg, #10b981 360deg)",
          boxShadow: "0 0 12px rgba(16, 185, 129, 0.45)",
          animation: "logoRingSpin 2.6s linear infinite",
        }}
      />
      {/* Inner dark circle holding the 3D logo */}
      <span
        style={{
          position: "relative",
          zIndex: 1,
          width: innerSize,
          height: innerSize,
          borderRadius: "50%",
          background: "#121216",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <img
          src={logoImg}
          alt="AI-ASOP"
          width={imgSize}
          height={imgSize}
          style={{ objectFit: "contain", display: "block" }}
        />
      </span>
    </span>
  );
}
