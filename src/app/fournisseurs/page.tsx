"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Supplier = {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
};

type Product = {
  id: string;
  name: string;
  sku: string | null;
  purchase_price: number;
  currency: string;
  stock_quantity: number;
  unit: string | null;
};

type Purchase = {
  id: string;
  supplier_id: string;
  invoice_number: string | null;
  currency: string;
  subtotal: number;
  discount: number;
  total_amount: number;
  amount_paid: number;
  amount_due: number;
  status: string;
  purchase_date: string;
  notes: string | null;
  supplier?: { name: string } | null;
};

type PurchaseItem = {
  id: string;
  purchase_id: string;
  product_name: string;
  quantity: number;
  unit_cost: number;
  line_total: number;
};

type Payment = {
  id: string;
  purchase_id: string;
  amount: number;
  currency: string;
  payment_method: string;
  reference: string | null;
  paid_at: string;
};

type CartItem = {
  product_id: string;
  product_name: string;
  quantity: string;
  unit_cost: string;
};

const emptySupplier = {
  name: "",
  contact_person: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: "30px",
    maxWidth: "1400px",
    margin: "auto",
    color: "#17233f",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 15,
    flexWrap: "wrap",
    marginBottom: 25,
  },
  title: { fontSize: 27, fontWeight: 800, margin: 0 },
  subtitle: { color: "#718096", marginTop: 7, fontSize: 14 },
  tabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 22,
  },
  tab: {
    padding: "11px 16px",
    border: "1px solid #dce3ef",
    borderRadius: 9,
    background: "white",
    cursor: "pointer",
    fontWeight: 650,
    color: "#334155",
  },
  activeTab: {
    background: "#2563ff",
    color: "white",
    borderColor: "#2563ff",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))",
    gap: 15,
    marginBottom: 22,
  },
  metric: {
    background: "white",
    padding: 20,
    borderRadius: 13,
    border: "1px solid #e7ebf3",
  },
  metricLabel: { color: "#718096", fontSize: 13 },
  metricValue: { fontSize: 23, fontWeight: 800, marginTop: 9 },
  card: {
    background: "white",
    border: "1px solid #e7ebf3",
    borderRadius: 13,
    padding: 22,
    marginBottom: 20,
  },
  sectionTitle: { fontSize: 18, fontWeight: 750, marginTop: 0 },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
    gap: 14,
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 650,
    marginBottom: 6,
    color: "#475569",
  },
  input: {
    width: "100%",
    padding: "11px 12px",
    border: "1px solid #dce3ef",
    borderRadius: 8,
    background: "white",
    color: "#17233f",
    fontSize: 14,
    marginBottom: 13,
  },
  button: {
    padding: "11px 17px",
    border: 0,
    borderRadius: 8,
    background: "#2563ff",
    color: "white",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondary: {
    padding: "10px 14px",
    border: "1px solid #dce3ef",
    borderRadius: 8,
    background: "white",
    color: "#334155",
    fontWeight: 650,
    cursor: "pointer",
  },
  danger: {
    padding: "9px 12px",
    border: "1px solid #fecaca",
    borderRadius: 8,
    background: "#fff1f2",
    color: "#be123c",
    cursor: "pointer",
  },
  tableWrap: { width: "100%", overflowX: "auto" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
    minWidth: 650,
  },
  th: {
    padding: 12,
    textAlign: "left",
    background: "#f5f7fb",
    color: "#64748b",
    whiteSpace: "nowrap",
  },
  td: {
    padding: 12,
    borderBottom: "1px solid #edf0f5",
    verticalAlign: "middle",
  },
  error: {
    padding: 13,
    borderRadius: 9,
    background: "#fff1f2",
    color: "#be123c",
    marginBottom: 16,
  },
  success: {
    padding: 13,
    borderRadius: 9,
    background: "#ecfdf5",
    color: "#047857",
    marginBottom: 16,
  },
  badge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
  },
};

export default function SuppliersPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [tab, setTab] = useState("suppliers");
  const [search, setSearch] = useState("");

  const [supplierForm, setSupplierForm] = useState(emptySupplier);
  const [editingSupplier, setEditingSupplier] = useState("");

  const [supplierId, setSupplierId] = useState("");
  const [productToAddId, setProductToAddId] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [discount, setDiscount] = useState("0");
  const [purchaseNotes, setPurchaseNotes] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);

  const [paymentPurchaseId, setPaymentPurchaseId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("");

  const [detailPurchase, setDetailPurchase] = useState("");

  useEffect(() => {
    initialize();
  }, []);

  async function initialize() {
    setLoading(true);
    setError("");

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!auth.user) {
        router.replace("/connexion");
        return;
      }

      const { data: membership, error: memberError } = await supabase
        .from("company_members")
        .select("company_id")
        .eq("user_id", auth.user.id)
        .limit(1)
        .maybeSingle();

      if (memberError) throw memberError;

      if (!membership?.company_id) {
        throw new Error("Aucune entreprise associée à votre compte.");
      }

      setCompanyId(membership.company_id);
      await loadData(membership.company_id);
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || "Impossible de charger le module.");
    } finally {
      setLoading(false);
    }
  }

  async function loadData(id = companyId) {
    if (!id) return;

    const results = await Promise.all([
      supabase.from("suppliers").select("*")
        .eq("company_id", id).order("created_at", { ascending: false }),
      supabase.from("products").select("*")
        .eq("company_id", id).order("name"),
      supabase.from("purchases")
        .select("*, supplier:suppliers(name)")
        .eq("company_id", id)
        .order("purchase_date", { ascending: false }),
      supabase.from("purchase_items").select("*")
        .eq("company_id", id),
      supabase.from("supplier_payments").select("*")
        .eq("company_id", id)
        .order("paid_at", { ascending: false }),
    ]);

    const firstError = results.find((r) => r.error)?.error;
    if (firstError) throw firstError;

    setSuppliers((results[0].data || []) as Supplier[]);
    setProducts((results[1].data || []) as Product[]);
    setPurchases((results[2].data || []) as Purchase[]);
    setItems((results[3].data || []) as PurchaseItem[]);
    setPayments((results[4].data || []) as Payment[]);
  }

  function notifyError(message: string) {
    setSuccess("");
    setError(message);
  }

  function notifySuccess(message: string) {
    setError("");
    setSuccess(message);
  }

  async function saveSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!supplierForm.name.trim()) {
      notifyError("Le nom du fournisseur est obligatoire.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: supplierForm.name.trim(),
        contact_person: supplierForm.contact_person.trim() || null,
        phone: supplierForm.phone.trim() || null,
        email: supplierForm.email.trim() || null,
        address: supplierForm.address.trim() || null,
        notes: supplierForm.notes.trim() || null,
      };

      const result = editingSupplier
        ? await supabase.from("suppliers").update(payload)
            .eq("id", editingSupplier).eq("company_id", companyId)
        : await supabase.from("suppliers").insert({
            ...payload,
            company_id: companyId,
          });

      if (result.error) throw result.error;

      setSupplierForm(emptySupplier);
      setEditingSupplier("");
      notifySuccess(editingSupplier
        ? "Fournisseur modifié avec succès."
        : "Fournisseur enregistré avec succès.");

      await loadData();
    } catch (err: unknown) {
      const e = err as { message?: string };
      notifyError(e.message || "Impossible d'enregistrer le fournisseur.");
    } finally {
      setSaving(false);
    }
  }

  function editSupplier(supplier: Supplier) {
    setSupplierForm({
      name: supplier.name || "",
      contact_person: supplier.contact_person || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || "",
      notes: supplier.notes || "",
    });
    setEditingSupplier(supplier.id);
    setTab("suppliers");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteSupplier(supplier: Supplier) {
    const linked = purchases.some((p) => p.supplier_id === supplier.id);

    if (linked) {
      notifyError("Ce fournisseur possède déjà des achats. Conservez sa fiche pour préserver l'historique.");
      return;
    }

    if (!confirm(`Supprimer le fournisseur « ${supplier.name} » ?`)) return;

    const { error: deleteError } = await supabase
      .from("suppliers")
      .delete()
      .eq("id", supplier.id)
      .eq("company_id", companyId);

    if (deleteError) {
      notifyError(deleteError.message);
      return;
    }

    notifySuccess("Fournisseur supprimé.");
    await loadData();
  }

  function addCartItem() {
    const product = products.find((p) => p.id === productToAddId);
    if (!product) {
      notifyError("Sélectionnez un produit.");
      return;
    }

    if (cart.some((item) => item.product_id === product.id)) {
      notifyError("Ce produit est déjà dans la liste.");
      return;
    }

    setCart([
      ...cart,
      {
        product_id: product.id,
        product_name: product.name,
        quantity: "1",
        unit_cost: String(product.purchase_price || 0),
      },
    ]);
    setProductToAddId("");
    setError("");
  }

  function cartTotal() {
    return cart.reduce(
      (sum, item) => sum + Number(item.quantity) * Number(item.unit_cost),
      0
    );
  }

  async function createPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!supplierId) {
      notifyError("Sélectionnez un fournisseur.");
      return;
    }

    if (cart.length === 0) {
      notifyError("Ajoutez au moins un produit à l'approvisionnement.");
      return;
    }

    const invalid = cart.some((item) =>
      !Number.isFinite(Number(item.quantity)) ||
      Number(item.quantity) <= 0 ||
      !Number.isFinite(Number(item.unit_cost)) ||
      Number(item.unit_cost) < 0
    );

    if (invalid) {
      notifyError("Vérifiez les quantités et les coûts unitaires.");
      return;
    }

    const discountValue = Number(discount);

    if (!Number.isFinite(discountValue) ||
        discountValue < 0 ||
        discountValue > cartTotal()) {
      notifyError("La remise est invalide ou supérieure au sous-total.");
      return;
    }

    setSaving(true);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "create_purchase",
        {
          p_company_id: companyId,
          p_supplier_id: supplierId,
          p_currency: currency,
          p_items: cart.map((item) => ({
            product_id: item.product_id,
            quantity: Number(item.quantity),
            unit_cost: Number(item.unit_cost),
          })),
          p_invoice_number: invoiceNumber.trim() || null,
          p_discount: discountValue,
          p_notes: purchaseNotes.trim() || null,
          p_purchase_date: purchaseDate,
        }
      );

      if (rpcError) throw rpcError;

      setCart([]);
      setInvoiceNumber("");
      setDiscount("0");
      setPurchaseNotes("");
      setSupplierId("");
      setPurchaseDate(new Date().toISOString().slice(0, 10));

      notifySuccess(
        `Approvisionnement enregistré. Référence : ${String(data)}. Le stock a été augmenté automatiquement.`
      );

      await loadData();
      setTab("history");
    } catch (err: unknown) {
      const e = err as { message?: string };
      notifyError(e.message || "Impossible d'enregistrer l'achat.");
    } finally {
      setSaving(false);
    }
  }

  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const purchase = purchases.find((p) => p.id === paymentPurchaseId);
    const amount = Number(paymentAmount);

    if (!purchase) {
      notifyError("Sélectionnez un achat.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      notifyError("Saisissez un montant valide.");
      return;
    }

    if (amount > Number(purchase.amount_due)) {
      notifyError("Le paiement dépasse la dette restante.");
      return;
    }

    setSaving(true);

    try {
      const { error: rpcError } = await supabase.rpc(
        "record_supplier_payment",
        {
          p_company_id: companyId,
          p_purchase_id: purchase.id,
          p_amount: amount,
          p_currency: purchase.currency,
          p_payment_method: paymentMethod,
          p_reference: paymentReference.trim() || null,
          p_note: paymentNote.trim() || null,
        }
      );

      if (rpcError) throw rpcError;

      setPaymentPurchaseId("");
      setPaymentAmount("");
      setPaymentReference("");
      setPaymentNote("");

      notifySuccess("Paiement fournisseur enregistré avec succès.");
      await loadData();
    } catch (err: unknown) {
      const e = err as { message?: string };
      notifyError(e.message || "Impossible d'enregistrer le paiement.");
    } finally {
      setSaving(false);
    }
  }


  const filteredSuppliers = suppliers.filter((s) =>
    `${s.name} ${s.phone || ""} ${s.contact_person || ""}`
      .toLowerCase().includes(search.toLowerCase())
  );

  const outstanding = (cur: string) =>
    purchases
      .filter((p) => p.currency === cur)
      .reduce((sum, p) => sum + Number(p.amount_due), 0);

  const formatMoney = (amount: number, cur: string) =>
    new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2,
    }).format(Number(amount) || 0) + " " + cur;

  const badge = (status: string) => {
    const paid = status === "paid";
    const partial = status === "partial";

    return (
      <span style={{
        ...styles.badge,
        background: paid ? "#dcfce7" : partial ? "#fef3c7" : "#fee2e2",
        color: paid ? "#166534" : partial ? "#92400e" : "#991b1b",
      }}>
        {paid ? "Payé" : partial ? "Partiellement payé" : "Non payé"}
      </span>
    );
  };

  const selectedPurchase = purchases.find((p) => p.id === detailPurchase);
  const selectedItems = items.filter((i) => i.purchase_id === detailPurchase);
  const selectedPayments = payments.filter((p) => p.purchase_id === detailPurchase);

  if (loading) {
    return <main style={styles.page}>Chargement du module fournisseurs...</main>;
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Fournisseurs et approvisionnements</h1>
          <p style={styles.subtitle}>
            Gérez vos partenaires, vos achats, vos paiements et vos dettes.
          </p>
        </div>
        <button style={styles.secondary} onClick={() => router.push("/dashboard")}>
          ← Tableau de bord
        </button>
      </header>

      {error && <div style={styles.error}>{error}</div>}
      {success && <div style={styles.success}>{success}</div>}

      <section style={styles.grid}>
        <div style={styles.metric}>
          <div style={styles.metricLabel}>Fournisseurs enregistrés</div>
          <div style={styles.metricValue}>{suppliers.length}</div>
        </div>
        <div style={styles.metric}>
          <div style={styles.metricLabel}>Nombre d'approvisionnements</div>
          <div style={styles.metricValue}>{purchases.length}</div>
        </div>
        <div style={styles.metric}>
          <div style={styles.metricLabel}>Dettes fournisseurs en USD</div>
          <div style={styles.metricValue}>{formatMoney(outstanding("USD"), "USD")}</div>
        </div>
        <div style={styles.metric}>
          <div style={styles.metricLabel}>Dettes fournisseurs en CDF</div>
          <div style={styles.metricValue}>{formatMoney(outstanding("CDF"), "CDF")}</div>
        </div>
      </section>

      <nav style={styles.tabs}>
        {[
          ["suppliers", "Fournisseurs"],
          ["purchase", "Nouvel achat"],
          ["history", "Historique des achats"],
          ["payments", "Paiements"],
        ].map(([key, label]) => (
          <button
            key={key}
            style={{
              ...styles.tab,
              ...(tab === key ? styles.activeTab : {}),
            }}
            onClick={() => {
              setTab(key);
              setError("");
              setSuccess("");
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "suppliers" && (
        <>
          <section style={styles.card}>
            <h2 style={styles.sectionTitle}>
              {editingSupplier ? "Modifier le fournisseur" : "Ajouter un fournisseur"}
            </h2>

            <form onSubmit={saveSupplier}>
              <div style={styles.formGrid}>
                <div>
                  <label style={styles.label}>Nom du fournisseur *</label>
                  <input style={styles.input} required value={supplierForm.name}
                    onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                    placeholder="Nom de l'entreprise ou du fournisseur" />
                </div>
                <div>
                  <label style={styles.label}>Personne de contact</label>
                  <input style={styles.input} value={supplierForm.contact_person}
                    onChange={(e) => setSupplierForm({ ...supplierForm, contact_person: e.target.value })}
                    placeholder="Nom du responsable" />
                </div>
                <div>
                  <label style={styles.label}>Téléphone</label>
                  <input style={styles.input} value={supplierForm.phone}
                    onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                    placeholder="+243..." />
                </div>
                <div>
                  <label style={styles.label}>Adresse e-mail</label>
                  <input style={styles.input} type="email" value={supplierForm.email}
                    onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
                    placeholder="contact@exemple.com" />
                </div>
                <div>
                  <label style={styles.label}>Adresse</label>
                  <input style={styles.input} value={supplierForm.address}
                    onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })}
                    placeholder="Adresse du fournisseur" />
                </div>
                <div>
                  <label style={styles.label}>Notes</label>
                  <input style={styles.input} value={supplierForm.notes}
                    onChange={(e) => setSupplierForm({ ...supplierForm, notes: e.target.value })}
                    placeholder="Informations complémentaires" />
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button style={styles.button} disabled={saving}>
                  {saving ? "Enregistrement..." : editingSupplier ? "Enregistrer les modifications" : "Ajouter le fournisseur"}
                </button>
                {editingSupplier && (
                  <button type="button" style={styles.secondary}
                    onClick={() => {
                      setEditingSupplier("");
                      setSupplierForm(emptySupplier);
                    }}>
                    Annuler
                  </button>
                )}
              </div>
            </form>
          </section>

          <section style={styles.card}>
            <h2 style={styles.sectionTitle}>Répertoire des fournisseurs</h2>
            <input style={{ ...styles.input, maxWidth: 420 }}
              placeholder="Rechercher par nom, téléphone ou contact..."
              value={search} onChange={(e) => setSearch(e.target.value)} />

            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Fournisseur</th>
                    <th style={styles.th}>Contact</th>
                    <th style={styles.th}>Téléphone</th>
                    <th style={styles.th}>E-mail</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSuppliers.map((s) => (
                    <tr key={s.id}>
                      <td style={styles.td}>
                        <strong>{s.name}</strong>
                        <div style={{ color: "#718096", marginTop: 4 }}>{s.address}</div>
                      </td>
                      <td style={styles.td}>{s.contact_person || "—"}</td>
                      <td style={styles.td}>{s.phone || "—"}</td>
                      <td style={styles.td}>{s.email || "—"}</td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 7 }}>
                          <button style={styles.secondary} onClick={() => editSupplier(s)}>Modifier</button>
                          <button style={styles.danger} onClick={() => deleteSupplier(s)}>Supprimer</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredSuppliers.length === 0 && (
                    <tr><td style={styles.td} colSpan={5}>Aucun fournisseur trouvé.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === "purchase" && (
        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>Enregistrer un approvisionnement</h2>
          <p style={styles.subtitle}>
            Chaque achat validé augmente automatiquement le stock des produits concernés.
          </p>

          <form onSubmit={createPurchase}>
            <div style={styles.formGrid}>
              <div>
                <label style={styles.label}>Fournisseur *</label>
                <select style={styles.input} required value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Sélectionner un fournisseur</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label style={styles.label}>Devise de l'achat *</label>
                <select style={styles.input} value={currency}
                  onChange={(e) => setCurrency(e.target.value)}>
                  <option value="USD">USD</option>
                  <option value="CDF">CDF</option>
                </select>
              </div>
              <div>
                <label style={styles.label}>Numéro de facture</label>
                <input style={styles.input} value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="FAC-001" />
              </div>
              <div>
                <label style={styles.label}>Date de l'achat *</label>
                <input style={styles.input} type="date" required value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)} />
              </div>
            </div>

            <div style={{ borderTop: "1px solid #edf0f5", paddingTop: 18, marginTop: 10 }}>
              <h3 style={{ fontSize: 15 }}>Ajouter des produits</h3>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <select style={{ ...styles.input, flex: "1 1 240px" }}
                  value={productToAddId}
                  onChange={(e) => setProductToAddId(e.target.value)}>
                  <option value="">Choisir un produit</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — Stock : {p.stock_quantity}
                    </option>
                  ))}
                </select>
                <button type="button" style={styles.secondary} onClick={addCartItem}>
                  + Ajouter le produit
                </button>
              </div>

              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Produit</th>
                      <th style={styles.th}>Quantité</th>
                      <th style={styles.th}>Coût unitaire ({currency})</th>
                      <th style={styles.th}>Total</th>
                      <th style={styles.th}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.map((item, index) => (
                      <tr key={item.product_id}>
                        <td style={styles.td}>{item.product_name}</td>
                        <td style={styles.td}>
                          <input style={{ ...styles.input, width: 100, margin: 0 }}
                            type="number" min="0.001" step="0.001"
                            value={item.quantity}
                            onChange={(e) => setCart(cart.map((c, i) =>
                              i === index ? { ...c, quantity: e.target.value } : c
                            ))} />
                        </td>
                        <td style={styles.td}>
                          <input style={{ ...styles.input, width: 120, margin: 0 }}
                            type="number" min="0" step="0.01"
                            value={item.unit_cost}
                            onChange={(e) => setCart(cart.map((c, i) =>
                              i === index ? { ...c, unit_cost: e.target.value } : c
                            ))} />
                        </td>
                        <td style={styles.td}>
                          {formatMoney(Number(item.quantity) * Number(item.unit_cost), currency)}
                        </td>
                        <td style={styles.td}>
                          <button type="button" style={styles.danger}
                            onClick={() => setCart(cart.filter((_, i) => i !== index))}>
                            Retirer
                          </button>
                        </td>
                      </tr>
                    ))}
                    {cart.length === 0 && (
                      <tr><td style={styles.td} colSpan={5}>Aucun produit ajouté.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ ...styles.formGrid, marginTop: 20 }}>
              <div>
                <label style={styles.label}>Remise ({currency})</label>
                <input style={styles.input} type="number" min="0" step="0.01"
                  value={discount} onChange={(e) => setDiscount(e.target.value)} />
              </div>
              <div>
                <label style={styles.label}>Notes</label>
                <input style={styles.input} value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                  placeholder="Informations sur l'achat" />
              </div>
            </div>

            <div style={{ background: "#f5f7fb", padding: 18, borderRadius: 10, marginBottom: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7 }}>
                <span>Sous-total</span><strong>{formatMoney(cartTotal(), currency)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                <span>Remise</span><strong>{formatMoney(Number(discount) || 0, currency)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 19 }}>
                <strong>Total de l'achat</strong>
                <strong style={{ color: "#2563ff" }}>
                  {formatMoney(Math.max(0, cartTotal() - (Number(discount) || 0)), currency)}
                </strong>
              </div>
            </div>

            <button style={styles.button} disabled={saving || suppliers.length === 0 || products.length === 0}>
              {saving ? "Enregistrement de l'achat..." : "Valider l'approvisionnement"}
            </button>
            {suppliers.length === 0 && (
              <p style={{ color: "#be123c", fontSize: 13 }}>
                Ajoutez d'abord un fournisseur dans l'onglet Fournisseurs.
              </p>
            )}
          </form>
        </section>
      )}

      {tab === "history" && (
        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>Historique des approvisionnements</h2>
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Facture</th>
                  <th style={styles.th}>Fournisseur</th>
                  <th style={styles.th}>Total</th>
                  <th style={styles.th}>Payé</th>
                  <th style={styles.th}>Dette</th>
                  <th style={styles.th}>État</th>
                  <th style={styles.th}>Détails</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td style={styles.td}>{p.purchase_date}</td>
                    <td style={styles.td}>{p.invoice_number || "—"}</td>
                    <td style={styles.td}>{p.supplier?.name || suppliers.find(s => s.id === p.supplier_id)?.name || "—"}</td>
                    <td style={styles.td}>{formatMoney(Number(p.total_amount), p.currency)}</td>
                    <td style={styles.td}>{formatMoney(Number(p.amount_paid), p.currency)}</td>
                    <td style={styles.td}><strong>{formatMoney(Number(p.amount_due), p.currency)}</strong></td>
                    <td style={styles.td}>{badge(p.status)}</td>
                    <td style={styles.td}>
                      <button style={styles.secondary} onClick={() => setDetailPurchase(p.id)}>Voir</button>
                    </td>
                  </tr>
                ))}
                {purchases.length === 0 && (
                  <tr><td style={styles.td} colSpan={8}>Aucun approvisionnement enregistré.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "payments" && (
        <>
          <section style={styles.card}>
            <h2 style={styles.sectionTitle}>Enregistrer un paiement fournisseur</h2>

            <form onSubmit={savePayment}>
              <label style={styles.label}>Achat à régler *</label>
              <select style={styles.input} required value={paymentPurchaseId}
                onChange={(e) => {
                  setPaymentPurchaseId(e.target.value);
                  const p = purchases.find(x => x.id === e.target.value);
                  setPaymentAmount(p ? String(p.amount_due) : "");
                }}>
                <option value="">Sélectionner un achat avec dette</option>
                {purchases.filter(p => Number(p.amount_due) > 0).map((p) => (
                  <option key={p.id} value={p.id}>
                    {(p.supplier?.name || suppliers.find(s => s.id === p.supplier_id)?.name || "Fournisseur")}
                    {" — "}{p.invoice_number || p.id.slice(0, 8)}
                    {" — Dette : "}{formatMoney(Number(p.amount_due), p.currency)}
                  </option>
                ))}
              </select>

              {paymentPurchaseId && (
                <div style={{ marginBottom: 15, padding: 12, background: "#f5f7fb", borderRadius: 8 }}>
                  Dette restante : <strong>
                    {formatMoney(
                      Number(purchases.find(p => p.id === paymentPurchaseId)?.amount_due || 0),
                      purchases.find(p => p.id === paymentPurchaseId)?.currency || "USD"
                    )}
                  </strong>
                </div>
              )}

              <div style={styles.formGrid}>
                <div>
                  <label style={styles.label}>Montant payé *</label>
                  <input style={styles.input} required type="number" min="0.01" step="0.01"
                    value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} />
                </div>
                <div>
                  <label style={styles.label}>Mode de paiement *</label>
                  <select style={styles.input} value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="CASH">Espèces</option>
                    <option value="BANK">Banque / Virement</option>
                    <option value="AIRTEL_MONEY">Airtel Money</option>
                    <option value="ORANGE_MONEY">Orange Money</option>
                    <option value="MPESA">M-Pesa</option>
                    <option value="OTHER">Autre</option>
                  </select>
                </div>
                <div>
                  <label style={styles.label}>Référence de paiement</label>
                  <input style={styles.input} value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Numéro de transaction" />
                </div>
                <div>
                  <label style={styles.label}>Note</label>
                  <input style={styles.input} value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Commentaire facultatif" />
                </div>
              </div>

              <button style={styles.button} disabled={saving || !paymentPurchaseId}>
                {saving ? "Enregistrement..." : "Enregistrer le paiement"}
              </button>
            </form>
          </section>

          <section style={styles.card}>
            <h2 style={styles.sectionTitle}>Historique des paiements</h2>
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Achat</th>
                    <th style={styles.th}>Montant</th>
                    <th style={styles.th}>Mode</th>
                    <th style={styles.th}>Référence</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const purchase = purchases.find(x => x.id === p.purchase_id);
                    return (
                      <tr key={p.id}>
                        <td style={styles.td}>{new Date(p.paid_at).toLocaleString("fr-FR")}</td>
                        <td style={styles.td}>{purchase?.invoice_number || p.purchase_id.slice(0, 8)}</td>
                        <td style={styles.td}><strong>{formatMoney(Number(p.amount), p.currency)}</strong></td>
                        <td style={styles.td}>{p.payment_method}</td>
                        <td style={styles.td}>{p.reference || "—"}</td>
                      </tr>
                    );
                  })}
                  {payments.length === 0 && (
                    <tr><td style={styles.td} colSpan={5}>Aucun paiement enregistré.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {detailPurchase && selectedPurchase && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(15,23,42,0.55)",
          zIndex: 300,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 15,
        }}>
          <section style={{
            ...styles.card,
            width: "min(850px,100%)",
            maxHeight: "90vh",
            overflowY: "auto",
            margin: 0,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <h2 style={styles.sectionTitle}>Détails de l'approvisionnement</h2>
              <button style={styles.secondary} onClick={() => setDetailPurchase("")}>Fermer</button>
            </div>

            <p>Facture : <strong>{selectedPurchase.invoice_number || "Sans numéro"}</strong></p>
            <p>Fournisseur : <strong>
              {selectedPurchase.supplier?.name ||
                suppliers.find(s => s.id === selectedPurchase.supplier_id)?.name || "—"}
            </strong></p>
            <p>Date : {selectedPurchase.purchase_date}</p>

            <h3>Produits achetés</h3>
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead><tr>
                  <th style={styles.th}>Produit</th>
                  <th style={styles.th}>Quantité</th>
                  <th style={styles.th}>Coût unitaire</th>
                  <th style={styles.th}>Total</th>
                </tr></thead>
                <tbody>
                  {selectedItems.map((i) => (
                    <tr key={i.id}>
                      <td style={styles.td}>{i.product_name}</td>
                      <td style={styles.td}>{i.quantity}</td>
                      <td style={styles.td}>{formatMoney(Number(i.unit_cost), selectedPurchase.currency)}</td>
                      <td style={styles.td}>{formatMoney(Number(i.line_total), selectedPurchase.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Paiements liés</h3>
            {selectedPayments.map((p) => (
              <p key={p.id}>
                {new Date(p.paid_at).toLocaleDateString("fr-FR")} —{" "}
                {formatMoney(Number(p.amount), p.currency)} — {p.payment_method}
              </p>
            ))}
            {selectedPayments.length === 0 && <p>Aucun paiement enregistré.</p>}

            <div style={{ background: "#f5f7fb", padding: 15, borderRadius: 9 }}>
              <p>Total : <strong>{formatMoney(Number(selectedPurchase.total_amount), selectedPurchase.currency)}</strong></p>
              <p>Montant payé : <strong>{formatMoney(Number(selectedPurchase.amount_paid), selectedPurchase.currency)}</strong></p>
              <p>Dette restante : <strong>{formatMoney(Number(selectedPurchase.amount_due), selectedPurchase.currency)}</strong></p>
              {badge(selectedPurchase.status)}
            </div>
          </section>
        </div>
      )}

      <style jsx global>{`
        @media (max-width: 600px) {
          .main-content > main {
            padding: 18px !important;
          }
        }
      `}</style>
    </main>
  );
}
