import { useEffect, useState } from "react";
import { CINEMA_MOVIES } from "@/lib/cinema";

interface SlidingMovieBackdropProps {
  variant?: "light" | "dark";
}

/**
 * Full-bleed fixed background that smoothly slides through action movie covers
 * with a frosted pearl ("light") or obsidian-gold ("dark") overlay.
 */
export function SlidingMovieBackdrop({ variant = "light" }: SlidingMovieBackdropProps) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActive((prev) => (prev + 1) % CINEMA_MOVIES.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const isDark = variant === "dark";

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {/* Cross-fading & gently sliding movie cover layers */}
      {CINEMA_MOVIES.map((movie, idx) => {
        const isCurrent = idx === active;
        return (
          <img
            key={movie.id}
            src={movie.img}
            alt=""
            style={{
              position: "absolute",
              inset: "-6%",
              width: "112%",
              height: "112%",
              objectFit: "cover",
              opacity: isCurrent ? (isDark ? 0.55 : 0.34) : 0,
              transform: isCurrent ? "scale(1.06) translateX(0%)" : "scale(1.0) translateX(-3%)",
              filter: isDark ? "blur(6px) saturate(1.15)" : "blur(10px) saturate(1.1)",
              transition: "opacity 1.4s ease, transform 5s ease-out",
            }}
          />
        );
      })}

      {/* Frosted / Cinematic Gradient Overlay */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: isDark
            ? "linear-gradient(135deg, rgba(9, 9, 11, 0.78) 0%, rgba(24, 24, 27, 0.68) 50%, rgba(69, 26, 3, 0.66) 100%)"
            : "linear-gradient(180deg, rgba(238, 242, 246, 0.80) 0%, rgba(248, 250, 252, 0.86) 55%, rgba(238, 242, 246, 0.90) 100%)",
          backdropFilter: isDark ? "blur(3px)" : "blur(6px)",
        }}
      />
    </div>
  );
}
