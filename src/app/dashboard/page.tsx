"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Stats = {
  products: number;
  sales: number;
  customers: number;
  lowStock: number;
};

export default function DashboardPage() {
  const router = useRouter();

  const [company, setCompany] = useState("Chargement...");
  const [stats, setStats] = useState<Stats>({
    products: 0,
    sales: 0,
    customers: 0,
    lowStock: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    setError("");

    const { data: auth, error: authError } =
      await supabase.auth.getUser();

    if (authError || !auth.user) {
      router.push("/connexion");
      return;
    }

    const { data: membership, error: memberError } =
      await supabase
        .from("company_members")
        .select("company_id")
        .eq("user_id", auth.user.id)
        .limit(1)
        .single();

    if (memberError || !membership) {
      setError("Aucune entreprise associée à ce compte.");
      setLoading(false);
      return;
    }

    const companyId = membership.company_id;

    const { data: companyData, error: companyError } =
      await supabase
        .from("companies")
        .select("name")
        .eq("id", companyId)
        .single();

    if (companyError) {
      setError(companyError.message);
      setLoading(false);
      return;
    }

    setCompany(companyData.name);

    const [
      productsResult,
      salesResult,
      customersResult,
      stockResult,
    ] = await Promise.all([
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId),

      supabase
        .from("sales")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId),

      supabase
        .from("customers")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId),

      supabase
        .from("products")
        .select("stock_quantity, min_stock")
        .eq("company_id", companyId),
    ]);

    const stockProducts = stockResult.data || [];

    const lowStock = stockProducts.filter(
      (product) =>
        Number(product.stock_quantity) <= Number(product.min_stock)
    ).length;

    setStats({
      products: productsResult.count || 0,
      sales: salesResult.count || 0,
      customers: customersResult.count || 0,
      lowStock,
    });

    setLoading(false);
  }

  const modules = [
    {
      title: "Produits",
      description: "Ajouter et gérer vos articles.",
      icon: "▦",
      href: "/produits",
    },
    {
      title: "Ventes",
      description: "Enregistrer vos ventes et calculer les totaux.",
      icon: "↗",
      href: "/ventes",
    },
    {
      title: "Stock",
      description: "Suivre les entrées et sorties de stock.",
      icon: "▤",
      href: "/stock",
    },
    {
      title: "Clients",
      description: "Gérer les informations de vos clients.",
      icon: "♙",
      href: "/clients",
    },
    {
      title: "Finances",
      description: "Suivre les recettes et les dépenses.",
      icon: "◇",
      href: "/finances",
    },
    {
      title: "Rapports",
      description: "Analyser les performances de l'entreprise.",
      icon: "▥",
      href: "/rapports",
    },
    {
      title: "Paramètres",
      description: "Configurer votre espace professionnel.",
      icon: "⚙",
      href: "/parametres",
    },
  ];

  if (loading) {
    return (
      <main style={styles.loading}>
        Chargement de votre tableau de bord...
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <div style={styles.brand}>NextBusiness</div>
          <p style={styles.tagline}>
            La gestion intelligente de votre entreprise.
          </p>
        </div>

        <button
          style={styles.logout}
          onClick={async () => {
            await supabase.auth.signOut();
            router.push("/connexion");
          }}
        >
          Déconnexion
        </button>
      </header>

      <section style={styles.welcome}>
        <div>
          <p style={styles.eyebrow}>ESPACE PROFESSIONNEL</p>
          <h1 style={styles.company}>{company}</h1>
          <p style={styles.welcomeText}>
            Bienvenue dans votre espace de gestion.
          </p>
        </div>
        <div style={styles.badge}>Entreprise active</div>
      </section>

      {error && <p style={styles.error}>{error}</p>}

      <h2 style={styles.sectionTitle}>Vue d'ensemble</h2>

      <section style={styles.stats}>
        <div style={styles.statCard}>
          <span style={styles.statLabel}>Produits</span>
          <strong style={styles.statNumber}>{stats.products}</strong>
        </div>

        <div style={styles.statCard}>
          <span style={styles.statLabel}>Ventes</span>
          <strong style={styles.statNumber}>{stats.sales}</strong>
        </div>

        <div style={styles.statCard}>
          <span style={styles.statLabel}>Clients</span>
          <strong style={styles.statNumber}>{stats.customers}</strong>
        </div>

        <div style={styles.statCard}>
          <span style={styles.statLabel}>Alertes de stock</span>
          <strong style={styles.alertNumber}>{stats.lowStock}</strong>
        </div>
      </section>

      <div style={styles.moduleHeader}>
        <h2 style={styles.sectionTitle}>Modules de gestion</h2>
        <button style={styles.refresh} onClick={loadDashboard}>
          Actualiser
        </button>
      </div>

      <section style={styles.grid}>
        {modules.map((module) => (
          <Link
            href={module.href}
            key={module.title}
            style={styles.module}
          >
            <div style={styles.icon}>{module.icon}</div>
            <h3 style={styles.moduleTitle}>{module.title}</h3>
            <p style={styles.moduleDescription}>
              {module.description}
            </p>
            <span style={styles.open}>Ouvrir le module →</span>
          </Link>
        ))}
      </section>

      <footer style={styles.footer}>
        NextBusiness © 2026 — Votre entreprise, mieux organisée.
      </footer>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#F4F7FC",
    padding: "25px 18px",
    color: "#101B3F",
    fontFamily: "Arial, sans-serif",
  },
  loading: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    background: "#F4F7FC",
    color: "#2563FF",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    maxWidth: 1100,
    margin: "0 auto 30px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 15,
  },
  brand: {
    fontSize: 25,
    fontWeight: 900,
    color: "#2563FF",
  },
  tagline: {
    color: "#718096",
    margin: "5px 0",
    fontSize: 13,
  },
  logout: {
    border: "1px solid #DCE3EF",
    background: "#FFFFFF",
    color: "#D93636",
    padding: "11px 17px",
    borderRadius: 9,
    fontWeight: 700,
  },
  welcome: {
    maxWidth: 1100,
    margin: "0 auto 30px",
    background: "#101B3F",
    color: "#FFFFFF",
    padding: "30px 25px",
    borderRadius: 17,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 20,
  },
  eyebrow: {
    color: "#9BB8FF",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 2,
  },
  company: {
    fontSize: 27,
    margin: "10px 0",
  },
  welcomeText: {
    color: "#D3DCF2",
  },
  badge: {
    background: "#173D35",
    color: "#83E6B2",
    padding: "10px 14px",
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700,
  },
  sectionTitle: {
    maxWidth: 1100,
    margin: "25px auto 16px",
    fontSize: 20,
  },
  stats: {
    maxWidth: 1100,
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
    gap: 14,
  },
  statCard: {
    background: "#FFFFFF",
    padding: 20,
    borderRadius: 13,
    boxShadow: "0 4px 15px rgba(16,27,63,0.04)",
  },
  statLabel: {
    display: "block",
    color: "#718096",
    fontSize: 13,
  },
  statNumber: {
    display: "block",
    marginTop: 12,
    fontSize: 28,
    color: "#2563FF",
  },
  alertNumber: {
    display: "block",
    marginTop: 12,
    fontSize: 28,
    color: "#E58A18",
  },
  moduleHeader: {
    maxWidth: 1100,
    margin: "25px auto 15px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  refresh: {
    background: "#E5EDFF",
    color: "#2563FF",
    border: 0,
    borderRadius: 8,
    padding: "9px 14px",
    fontWeight: 700,
  },
  grid: {
    maxWidth: 1100,
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 17,
  },
  module: {
    display: "block",
    textDecoration: "none",
    color: "#101B3F",
    background: "#FFFFFF",
    border: "1px solid #EDF0F5",
    borderRadius: 14,
    padding: 21,
  },
  icon: {
    width: 43,
    height: 43,
    display: "grid",
    placeItems: "center",
    background: "#E5EDFF",
    color: "#2563FF",
    borderRadius: 11,
    fontSize: 23,
    fontWeight: 800,
  },
  moduleTitle: {
    fontSize: 17,
    marginBottom: 8,
  },
  moduleDescription: {
    color: "#718096",
    fontSize: 13,
    lineHeight: 1.6,
    minHeight: 40,
  },
  open: {
    display: "block",
    color: "#2563FF",
    fontWeight: 700,
    fontSize: 13,
    marginTop: 15,
  },
  error: {
    maxWidth: 1100,
    margin: "15px auto",
    padding: 13,
    color: "#C62828",
    background: "#FFF0F0",
    borderRadius: 8,
  },
  footer: {
    maxWidth: 1100,
    margin: "40px auto 10px",
    textAlign: "center",
    color: "#8793A8",
    fontSize: 12,
  },
};
