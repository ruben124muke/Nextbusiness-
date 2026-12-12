"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import WorkspaceSwitcher from "@/components/WorkspaceSwitcher";

const navigation = [
  {
    section: "GÉNÉRAL",
    items: [
      { label: "Tableau de bord", href: "/dashboard", icon: "▦" },
      { label: "Mon entreprise", href: "/entreprise", icon: "▣" },
      { label: "Personnel", href: "/personnel", icon: "♙" },
    ],
  },
  {
    section: "GESTION COMMERCIALE",
    items: [
      { label: "Produits", href: "/produits", icon: "□" },
      { label: "Gestion du stock", href: "/stock", icon: "◇" },
      { label: "Ventes", href: "/ventes", icon: "↗" },
      { label: "Clients", href: "/clients", icon: "♧" },
      { label: "Fournisseurs", href: "/fournisseurs", icon: "♙" },
    ],
  },
  {
    section: "GESTION FINANCIÈRE",
    items: [
      { label: "Finances et trésorerie", href: "/finances", icon: "▤" },
    ],
  },
  {
    section: "PILOTAGE",
    items: [
      { label: "Rapports et statistiques", href: "/rapports", icon: "▥" },
    ],
  },
];

const upcomingModules = [
  "Paramètres",
];

export default function AppNavigation({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  const publicPages = ["/", "/connexion", "/inscription", "/accepter-invitation"];
  const isPublicPage = publicPages.includes(pathname);

  async function logout() {
    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("Impossible de se déconnecter. Réessayez.");
      setLoggingOut(false);
      return;
    }

    router.replace("/connexion");
  }

  if (isPublicPage) {
    return <>{children}</>;
  }

  return (
    <div className="app-shell">
      <button
        className="mobile-menu-button"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
        aria-expanded={menuOpen}
        aria-controls="nextbusiness-sidebar"
        type="button"
      >
        {menuOpen ? "✕" : "☰"}
      </button>

      {menuOpen && (
        <button
          className="mobile-overlay"
          onClick={() => setMenuOpen(false)}
          aria-label="Fermer le menu"
          type="button"
        />
      )}

      <aside id="nextbusiness-sidebar" className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">N</div>
          <div>
            <div className="brand-name">NextBusiness</div>
            <div className="brand-caption">Gestion intelligente</div>
          </div>
        </div>

        <WorkspaceSwitcher />

        <div className="sidebar-content">
          {navigation.map((group) => (
            <div className="nav-group" key={group.section}>
              <div className="nav-section">{group.section}</div>

              {group.items.map((item) => {
                const active = pathname === item.href;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-link ${active ? "active" : ""}`}
                    onClick={() => setMenuOpen(false)}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}

          <div className="nav-group">
            <div className="nav-section">AUTRES MODULES</div>

            {upcomingModules.map((module) => (
              <div className="nav-link disabled-link" key={module}>
                <span className="nav-icon">◇</span>
                <span>{module}</span>
                <span className="coming-soon">À venir</span>
              </div>
            ))}
          </div>
        </div>

        <div className="sidebar-footer">
          <div className="footer-brand">
            <span className="status-dot" />
            Espace professionnel
          </div>

          <button
            className="logout-button"
            onClick={logout}
            disabled={loggingOut}
          >
            <span>⇥</span>
            {loggingOut ? "Déconnexion..." : "Se déconnecter"}
          </button>
        </div>
      </aside>

      <main className="main-content">
        {children}
      </main>

      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        .app-shell {
          min-height: 100vh;
          background: #f5f7fb;
        }

        .sidebar {
          position: fixed;
          top: 0;
          left: 0;
          bottom: 0;
          width: 255px;
          background: #101b3f;
          overscroll-behavior: contain;
          color: white;
          display: flex;
          flex-direction: column;
          z-index: 100;
          overflow-y: auto;
        }

        .brand {
          height: 88px;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0 22px;
          border-bottom: 1px solid rgba(255,255,255,0.1);
          flex-shrink: 0;
        }

        .brand-icon {
          width: 40px;
          height: 40px;
          border-radius: 11px;
          background: #2563ff;
          display: grid;
          place-items: center;
          font-size: 23px;
          font-weight: 800;
        }

        .brand-name {
          font-size: 18px;
          font-weight: 750;
        }

        .brand-caption {
          font-size: 11px;
          color: #aab8d8;
          margin-top: 3px;
        }

        .sidebar-content {
          flex: 1;
          padding: 22px 13px;
        }

        .nav-group {
          margin-bottom: 28px;
        }

        .nav-section {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1px;
          color: #91a0c4;
          padding: 0 11px;
          margin-bottom: 10px;
        }

        .nav-link {
          min-height: 46px;
          padding: 12px 11px;
          touch-action: manipulation;
          display: flex;
          align-items: center;
          gap: 12px;
          border-radius: 8px;
          margin-bottom: 4px;
          color: #d7def0;
          text-decoration: none;
          font-size: 13px;
          transition: 0.2s;
        }

        .nav-link:not(.disabled-link):hover {
          background: rgba(255,255,255,0.09);
          color: white;
        }

        .nav-link.active {
          background: #2563ff;
          color: white;
          font-weight: 650;
        }

        .nav-icon {
          width: 19px;
          text-align: center;
          font-size: 17px;
        }

        .disabled-link {
          color: #8794b3;
          cursor: default;
          font-size: 12px;
        }

        .coming-soon {
          margin-left: auto;
          font-size: 9px;
          color: #aab8d8;
          white-space: nowrap;
        }

        .sidebar-footer {
          padding: 16px;
          border-top: 1px solid rgba(255,255,255,0.1);
        }

        .footer-brand {
          display: flex;
          align-items: center;
          gap: 9px;
          font-size: 11px;
          color: #b9c6e0;
          margin-bottom: 15px;
        }

        .status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #22c55e;
        }

        .logout-button {
          width: 100%;
          padding: 11px;
          border: 1px solid rgba(255,255,255,0.15);
          border-radius: 8px;
          background: transparent;
          color: white;
          text-align: left;
          display: flex;
          gap: 11px;
          align-items: center;
          cursor: pointer;
          font-size: 13px;
          min-height: 46px;
          touch-action: manipulation;
        }

        .logout-button:hover {
          background: rgba(255,255,255,0.08);
        }

        .logout-button:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        .main-content {
          min-height: 100vh;
          margin-left: 255px;
          min-width: 0;
        }

        .mobile-menu-button,
        .mobile-overlay {
          display: none;
        }

        @media (max-width: 800px) {
          .sidebar {
            transform: translateX(-100%);
            transition: transform 0.25s ease;
            width: min(290px, 86vw);
            padding-bottom: env(safe-area-inset-bottom);
          }

          .sidebar.sidebar-open {
            transform: translateX(0);
          }

          .main-content {
            margin-left: 0;
            padding-top: 55px;
          }

          .mobile-menu-button {
            display: grid;
            place-items: center;
            position: fixed;
            top: 10px;
            left: 12px;
            z-index: 120;
            width: 40px;
            height: 44px;
            min-height: 44px;
            border: none;
            touch-action: manipulation;
            border-radius: 8px;
            background: #101b3f;
            color: white;
            font-size: 22px;
            cursor: pointer;
          }

          .mobile-overlay {
            display: block;
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.45);
            border: none;
            z-index: 90;
            touch-action: manipulation;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .sidebar {
            transition: none;
          }

          .nav-link {
            transition: none;
          }
        }
      `}</style>
    </div>
  );
}
