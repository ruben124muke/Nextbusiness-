"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  sku: string | null;
  purchase_price: number;
  selling_price: number;
  currency: string;
  stock_quantity: number;
  min_stock: number;
  unit: string | null;
};

export default function ProductsPage() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    name: "",
    sku: "",
    purchase_price: "",
    selling_price: "",
    currency: "USD",
    stock_quantity: "",
    min_stock: "2",
    unit: "pièce",
  });

  useEffect(() => {
    loadProducts();
  }, []);

  async function getCompanyId() {
    const { data: { user }, error: authError } =
      await supabase.auth.getUser();

    if (authError) throw authError;

    if (!user) {
      router.replace("/connexion");
      return null;
    }

    const { data, error: memberError } = await supabase
      .from("company_members")
      .select("company_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (memberError) throw memberError;

    if (!data?.company_id) {
      throw new Error("Aucune entreprise associée à votre compte.");
    }

    return data.company_id;
  }

  async function loadProducts() {
    setLoading(true);
    setError("");

    try {
      const companyId = await getCompanyId();
      if (!companyId) return;

      const { data, error: productsError } = await supabase
        .from("products")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });

      if (productsError) throw productsError;

      setProducts((data || []) as Product[]);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || "Erreur de chargement des produits.");
    } finally {
      setLoading(false);
    }
  }

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.name.trim()) {
      setError("Le nom du produit est obligatoire.");
      return;
    }

    if (
      form.purchase_price === "" ||
      form.selling_price === "" ||
      form.stock_quantity === ""
    ) {
      setError("Remplis tous les champs de prix et de quantité.");
      return;
    }

    const purchase = Number(form.purchase_price);
    const selling = Number(form.selling_price);
    const quantity = Number(form.stock_quantity);
    const minimum = Number(form.min_stock);

    if (
      ![purchase, selling, quantity, minimum].every(Number.isFinite) ||
      purchase < 0 || selling < 0 || quantity < 0 || minimum < 0
    ) {
      setError("Vérifie les prix et les quantités.");
      return;
    }

    setSaving(true);

    try {
      const companyId = await getCompanyId();
      if (!companyId) return;

      const { error: insertError } = await supabase
        .from("products")
        .insert({
          company_id: companyId,
          name: form.name.trim(),
          sku: form.sku.trim() || null,
          purchase_price: purchase,
          selling_price: selling,
          currency: form.currency,
          stock_quantity: quantity,
          min_stock: minimum,
          unit: form.unit,
        });

      if (insertError) throw insertError;

      setSuccess("Produit enregistré avec succès.");

      setForm({
        name: "",
        sku: "",
        purchase_price: "",
        selling_price: "",
        currency: "USD",
        stock_quantity: "",
        min_stock: "2",
        unit: "pièce",
      });

      await loadProducts();
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || "Impossible d'enregistrer le produit.");
    } finally {
      setSaving(false);
    }
  }

  const money = (amount: number, currency: string) =>
    new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2,
    }).format(Number(amount) || 0) + " " + currency;

  if (loading) {
    return <main style={styles.center}>Chargement des produits...</main>;
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.logo}>NextBusiness</h1>
          <p>Gestion des produits</p>
        </div>
        <button style={styles.buttonLight}
          onClick={() => router.push("/dashboard")}>
          ← Tableau de bord
        </button>
      </header>

      <section style={styles.hero}>
        <h2>Gestion de vos produits</h2>
        <p>Enregistrez et suivez vos articles et vos stocks.</p>
      </section>

      {error && <p style={styles.error}>{error}</p>}
      {success && <p style={styles.success}>{success}</p>}

      <section style={styles.card}>
        <h2>Ajouter un produit</h2>

        <form onSubmit={addProduct}>
          <label style={styles.label}>Nom du produit *</label>
          <input style={styles.input} required
            value={form.name} placeholder="Ex : Chemise homme"
            onChange={e => setForm({...form, name: e.target.value})} />

          <label style={styles.label}>Référence</label>
          <input style={styles.input}
            value={form.sku} placeholder="Ex : CH001"
            onChange={e => setForm({...form, sku: e.target.value})} />

          <label style={styles.label}>Prix d'achat</label>
          <input style={styles.input} type="number" min="0" step="0.01"
            value={form.purchase_price}
            onChange={e => setForm({...form, purchase_price: e.target.value})} />

          <label style={styles.label}>Prix de vente</label>
          <input style={styles.input} type="number" min="0" step="0.01"
            value={form.selling_price}
            onChange={e => setForm({...form, selling_price: e.target.value})} />

          <label style={styles.label}>Devise</label>
          <select style={styles.input} value={form.currency}
            onChange={e => setForm({...form, currency: e.target.value})}>
            <option value="USD">Dollar américain (USD)</option>
            <option value="CDF">Franc congolais (CDF)</option>
          </select>

          <label style={styles.label}>Quantité en stock</label>
          <input style={styles.input} type="number" min="0" step="1"
            value={form.stock_quantity}
            onChange={e => setForm({...form, stock_quantity: e.target.value})} />

          <label style={styles.label}>Seuil d'alerte</label>
          <input style={styles.input} type="number" min="0" step="1"
            value={form.min_stock}
            onChange={e => setForm({...form, min_stock: e.target.value})} />

          <label style={styles.label}>Unité</label>
          <select style={styles.input} value={form.unit}
            onChange={e => setForm({...form, unit: e.target.value})}>
            <option value="pièce">Pièce</option>
            <option value="paire">Paire</option>
            <option value="carton">Carton</option>
            <option value="sac">Sac</option>
            <option value="kg">Kilogramme</option>
            <option value="litre">Litre</option>
          </select>

          <button style={styles.submit} type="submit" disabled={saving}>
            {saving ? "Enregistrement..." : "+ Enregistrer le produit"}
          </button>
        </form>
      </section>

      <section style={styles.card}>
        <h2>Liste des produits ({products.length})</h2>

        {products.length === 0 ? (
          <p>Aucun produit enregistré pour le moment.</p>
        ) : (
          products.map(product => (
            <article key={product.id} style={styles.product}>
              <div>
                <h3>{product.name}</h3>
                <p>Référence : {product.sku || "Non définie"}</p>
                <p>Achat : {money(product.purchase_price, product.currency)}</p>
                <p>Vente : {money(product.selling_price, product.currency)}</p>
              </div>
              <div>
                <strong>Stock : {product.stock_quantity} {product.unit}</strong>
                {Number(product.stock_quantity) <= Number(product.min_stock) &&
                  <p style={styles.warning}>Stock faible</p>}
              </div>
            </article>
          ))
        )}
      </section>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: "22px",
    background: "#F4F7FC",
    color: "#101B3F",
    fontFamily: "Arial, sans-serif",
  },
  center: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
  },
  logo: { color: "#2563FF", marginBottom: "5px" },
  hero: {
    background: "linear-gradient(120deg,#2563FF,#1739A5)",
    color: "white",
    padding: "25px",
    borderRadius: "16px",
    margin: "25px 0",
  },
  card: {
    background: "white",
    padding: "22px",
    borderRadius: "15px",
    marginBottom: "22px",
    border: "1px solid #E6EBF5",
  },
  label: {
    display: "block",
    fontWeight: 600,
    marginTop: "15px",
    marginBottom: "8px",
  },
  input: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    padding: "14px",
    border: "1px solid #DCE3F0",
    borderRadius: "9px",
    fontSize: "15px",
    background: "white",
    color: "#101B3F",
  },
  submit: {
    width: "100%",
    background: "#2563FF",
    color: "white",
    border: "none",
    padding: "15px",
    borderRadius: "10px",
    marginTop: "22px",
    fontWeight: 700,
  },
  buttonLight: {
    background: "white",
    border: "1px solid #DCE3F0",
    padding: "12px",
    borderRadius: "9px",
  },
  error: {
    background: "#FEE2E2",
    color: "#991B1B",
    padding: "14px",
    borderRadius: "9px",
  },
  success: {
    background: "#DCFCE7",
    color: "#166534",
    padding: "14px",
    borderRadius: "9px",
  },
  product: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "12px",
    border: "1px solid #E6EBF5",
    padding: "15px",
    borderRadius: "12px",
    marginTop: "12px",
  },
  warning: { color: "#DC2626", fontWeight: 700 },
};
