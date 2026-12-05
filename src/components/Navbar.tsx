import { Link, NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "@/firebase";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type { AppNotification } from "@/types";
import { BrandLogo } from "@/components/BrandLogo";

function linkCls({ isActive }: { isActive: boolean }) {
  return isActive ? "active" : undefined;
}

export function Navbar() {
  const { user, loading, isAdmin } = useAuth();
  const { t } = useLanguage();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    
    let globalNotifs: AppNotification[] = [];
    let personalNotifs: AppNotification[] = [];
    let reads: Record<string, boolean> = {};

    const updateCount = () => {
      const all = [...personalNotifs, ...globalNotifs];
      const count = all.filter(n => n.id && !reads[n.id]).length;
      setUnreadCount(count);
    };

    const notifRef = ref(db, "notifications");
    const unsubNotifs = onValue(notifRef, (snap) => {
      const data = snap.val() as Record<string, AppNotification> | null;
      if (data) {
        globalNotifs = Object.entries(data).map(([id, val]) => ({ ...val, id: `global_${id}` }));
      } else {
        globalNotifs = [];
      }
      updateCount();
    });

    const userNotifRef = ref(db, `userNotifications/${user.uid}`);
    const unsubUserNotifs = onValue(userNotifRef, (snap) => {
      const data = snap.val() as Record<string, AppNotification> | null;
      if (data) {
        personalNotifs = Object.entries(data).map(([id, val]) => ({ ...val, id: `personal_${id}` }));
      } else {
        personalNotifs = [];
      }
      updateCount();
    });

    const readsRef = ref(db, `userReads/${user.uid}`);
    const unsubReads = onValue(readsRef, (snap) => {
      reads = snap.val() || {};
      updateCount();
    });

    return () => {
      unsubNotifs();
      unsubUserNotifs();
      unsubReads();
    };
  }, [user]);

  return (
    <nav className="nav">
      <Link to="/" className="brand" title="AI-ASOP">
        <BrandLogo size={32} ringWidth={2.5} />
        <span className="brand-text-aiasop" style={{ fontSize: 14, fontWeight: 800, letterSpacing: "0.06em", fontStyle: "normal" }}>AI-ASOP</span>
      </Link>
      <div className="nav-links">
        {user && isAdmin && (
          <NavLink to="/admin" className={linkCls}>
            {t.admin}
          </NavLink>
        )}
        {!loading && !user && (
          <>
            <NavLink to="/login" className={linkCls}>
              {t.logIn}
            </NavLink>
            <NavLink to="/register" className={linkCls}>
              {t.register}
            </NavLink>
          </>
        )}
        {user && (
          <div className="row" style={{ alignItems: "center", gap: 16 }}>
            <Link
              to="/notifications"
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fde68a",
                padding: "4px",
                overflow: "visible",
              }}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 4.5 1.8 6.5 2.6 7.4a1 1 0 0 1-.74 1.6H4.14a1 1 0 0 1-.74-1.6C4.2 14.5 6 12.5 6 8Z" fill="currentColor" fillOpacity="0.16" />
                <path d="M9.5 17a2.5 2.5 0 0 0 5 0" />
                <path d="M12 2v1" />
              </svg>
              {unreadCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -2,
                    right: -4,
                    zIndex: 99999,
                    background: "var(--danger, #ef4444)",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 800,
                    borderRadius: "999px",
                    padding: "1px 5px",
                    minWidth: 16,
                    height: 16,
                    lineHeight: "14px",
                    textAlign: "center",
                    boxShadow: "0 0 0 2px var(--bg1), 0 2px 8px rgba(239,68,68,0.5)",
                    pointerEvents: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}
