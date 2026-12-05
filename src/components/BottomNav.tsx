import { NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { BrandLogo } from "@/components/BrandLogo";

function linkCls({ isActive }: { isActive: boolean }) {
  return isActive ? "dock-item active" : "dock-item";
}

/** Modal that appears when a guest taps a protected nav item */
function LoginPromptModal({
  section,
  onClose,
}: {
  section: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { t } = useLanguage();

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0, 0, 0, 0.75)",
          backdropFilter: "blur(6px)",
          zIndex: 200,
          animation: "fadeIn 0.2s ease",
        }}
      />

      {/* Modal card */}
      <div
        style={{
          position: "fixed",
          bottom: 100,
          left: "50%",
          transform: "translateX(-50%)",
          width: "calc(100% - 40px)",
          maxWidth: 360,
          zIndex: 201,
          background: "linear-gradient(160deg, rgba(17,27,51,0.98), rgba(5,8,22,0.98))",
          border: "1px solid rgba(250, 204, 21, 0.35)",
          borderRadius: 20,
          boxShadow: "0 0 60px rgba(250, 204, 21, 0.18), 0 24px 60px rgba(0,0,0,0.6)",
          padding: "28px 24px 24px",
          animation: "slideUp 0.25s cubic-bezier(0.34,1.56,0.64,1)",
          textAlign: "center",
        }}
      >
        {/* 3D Platform Logo with rotating green ring */}
        <div style={{ margin: "0 auto 16px", display: "inline-flex" }}>
          <BrandLogo size={60} ringWidth={3} />
        </div>

        <h2
          style={{
            margin: "0 0 8px",
            fontSize: 18,
            fontWeight: 800,
            background: "linear-gradient(to right, #fef08a, #facc15)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {t.signInRequired}
        </h2>
        <p style={{ margin: "0 0 24px", color: "var(--muted)", fontSize: 14, lineHeight: 1.5 }}>
          {t.signInDesc(section)}
        </p>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: "11px 0",
              borderRadius: 12,
              border: "1px solid rgba(148,163,184,0.25)",
              background: "transparent",
              color: "var(--muted)",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            Cancel
          </button>
          <button
            onClick={() => { onClose(); navigate("/register"); }}
            style={{
              flex: 1,
              padding: "11px 0",
              borderRadius: 12,
              border: "1px solid rgba(250,204,21,0.4)",
              background: "linear-gradient(135deg, rgba(250,204,21,0.15), rgba(161,98,7,0.3))",
              color: "#fef08a",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            {t.register}
          </button>
          <button
            onClick={() => { onClose(); navigate("/login"); }}
            style={{
              flex: 1,
              padding: "11px 0",
              borderRadius: 12,
              border: "none",
              background: "linear-gradient(135deg, #facc15, #a16207)",
              color: "#050816",
              fontSize: 14,
              fontWeight: 800,
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            {t.logIn}
          </button>
        </div>
      </div>
    </>
  );
}

/** A dock item that intercepts the tap if the user is a guest */
function GuardedDockItem({
  to,
  label,
  icon,
  isGuest,
  onGuest,
}: {
  to: string;
  label: string;
  icon: React.ReactNode;
  isGuest: boolean;
  onGuest: (section: string) => void;
}) {
  if (isGuest) {
    return (
      <button
        className="dock-item"
        onClick={() => onGuest(label)}
        style={{
          background: "none",
          border: "none",
          padding: 0,
          cursor: "pointer",
        }}
      >
        {icon}
        <span>{label}</span>
      </button>
    );
  }

  return (
    <NavLink to={to} className={({ isActive }) => isActive ? "dock-item active" : "dock-item"}>
      {icon}
      <span>{label}</span>
    </NavLink>
  );
}

export function BottomNav() {
  const { user, isAdmin } = useAuth();
  const { t } = useLanguage();
  const [promptSection, setPromptSection] = useState<string | null>(null);
  const isGuest = !user;

  const handleGuest = (section: string) => setPromptSection(section);
  const closePrompt = () => setPromptSection(null);

  return (
    <>
      <div className="bottom-dock-container">
        <nav className="bottom-dock">
          {/* Home — always accessible */}
          <NavLink to="/" className={linkCls} end>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 10.5L12 3l9 7.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8.5Z" fill="currentColor" fillOpacity="0.14" />
              <path d="M9.5 21v-6a2.5 2.5 0 0 1 5 0v6" />
            </svg>
            <span>{t.home}</span>
          </NavLink>

          {/* Wealth — protected */}
          <GuardedDockItem
            to="/wealth"
            label="Wealth"
            isGuest={isGuest}
            onGuest={handleGuest}
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 17l6-6 4 4 8-8" />
                <path d="M17 7h4v4" />
                <path d="M3 21h18" opacity="0.5" />
              </svg>
            }
          />

          {/* Tasks — protected */}
          <GuardedDockItem
            to="/tasks"
            label="Tasks"
            isGuest={isGuest}
            onGuest={handleGuest}
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="3" fill="currentColor" fillOpacity="0.14" />
                <polygon points="10,9 15.5,12 10,15" fill="currentColor" stroke="none" />
              </svg>
            }
          />

          {/* Wallet — protected */}
          <GuardedDockItem
            to="/deposit"
            label={t.wallet}
            isGuest={isGuest}
            onGuest={handleGuest}
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" fill="currentColor" fillOpacity="0.14" />
                <path d="M21 11h-5a2 2 0 0 0 0 4h5v-4Z" fill="currentColor" fillOpacity="0.22" />
                <circle cx="16.5" cy="13" r="0.8" fill="currentColor" stroke="none" />
              </svg>
            }
          />

          {/* History — protected */}
          <GuardedDockItem
            to="/payments"
            label="History"
            isGuest={isGuest}
            onGuest={handleGuest}
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.12" />
                <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" />
                <path d="M3.5 4v4.5H8" />
                <path d="M12 7.5v4.5l3 1.8" />
              </svg>
            }
          />

          {/* Profile — protected */}
          <GuardedDockItem
            to="/account"
            label={t.profile}
            isGuest={isGuest}
            onGuest={handleGuest}
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.12" />
                <circle cx="12" cy="9.5" r="3" />
                <path d="M6.8 18.8a6 6 0 0 1 10.4 0" />
              </svg>
            }
          />

          {/* Admin — only visible for admin users */}
          {user && isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => isActive ? "dock-item active" : "dock-item"}
              style={{ position: "relative" }}
            >
              <span style={{
                position: "absolute",
                top: 2,
                right: 2,
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: "#fbbf24",
                boxShadow: "0 0 6px rgba(251,191,36,0.85)",
              }} />
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2.5L4.5 5.8v5.7c0 5 3.2 9.4 7.5 10.5 4.3-1.1 7.5-5.5 7.5-10.5V5.8L12 2.5Z" fill="currentColor" fillOpacity="0.16" />
                <path d="M9.5 12l1.8 1.8 3.5-3.6" />
              </svg>
              <span>Admin</span>
            </NavLink>
          )}
        </nav>
      </div>

      {/* Login prompt modal */}
      {promptSection && (
        <LoginPromptModal section={promptSection} onClose={closePrompt} />
      )}
    </>
  );
}
