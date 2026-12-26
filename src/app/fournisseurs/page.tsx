"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/contexts/BusinessContext";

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
  purchase_price: number;
  currency: string;
  stock_quantity: number;
  unit: string | null;
};

type Location = {
  id: string;
  name: string;
  is_primary: boolean;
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
  location_id: string | null;
  receiving_enabled: boolean;
  supplier?: { name: string } | null;
};

type PurchaseItem = {
  id: string;
  purchase_id: string;
  product_id: string;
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
  note?: string | null;
  paid_at: string;
};

type Receipt = {
  id: string;
  purchase_id: string;
  location_id: string;
  receipt_number: string | null;
  received_at: string;
  notes: string | null;
};

type ReceiptItem = {
  id: string;
  receipt_id: string;
  purchase_item_id: string;
  quantity_received: number;
  unit_cost: number;
};

type CartItem = {
  product_id: string;
  product_name: string;
  quantity: string;
  unit_cost: string;
};

const today = () => new Date().toISOString().slice(0, 10);

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "11px",
  border: "1px solid #dce3ef",
  borderRadius: 8,
  marginTop: 6,
  marginBottom: 14,
  boxSizing: "border-box",
  background: "white",
};

const buttonStyle: React.CSSProperties = {
  border: 0,
  borderRadius: 8,
  padding: "11px 16px",
  background: "#2563eb",
  color: "white",
  fontWeight: 700,
  cursor: "pointer",
};

const secondaryStyle: React.CSSProperties = {
  ...buttonStyle,
  background: "#e8eef9",
  color: "#1e3a8a",
};

const cardStyle: React.CSSProperties = {
  background: "white",
  border: "1px solid #e7ebf2",
  borderRadius: 12,
  padding: 20,
  marginBottom: 20,
};

const thStyle: React.CSSProperties = {
  padding: 12,
  textAlign: "left",
  background: "#f4f6fa",
  fontSize: 13,
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #edf0f5",
  fontSize: 13,
};

const emptySupplier = {
  name: "",
  contact_person: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

export default function SuppliersPage() {
  const { activeCompany, loading: businessLoading } = useBusiness();

  const [companyId, setCompanyId] = useState("");
  const [tab, setTab] = useState("suppliers");

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [receiptItems, setReceiptItems] = useState<ReceiptItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [supplierForm, setSupplierForm] = useState(emptySupplier);
  const [editingSupplier, setEditingSupplier] = useState("");

  const [supplierId, setSupplierId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(today());
  const [discount, setDiscount] = useState("0");
  const [purchaseNotes, setPurchaseNotes] = useState("");
  const [productToAddId, setProductToAddId] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);

  const [selectedPurchaseId, setSelectedPurchaseId] = useState("");
  const [receiptLocationId, setReceiptLocationId] = useState("");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [receiptNotes, setReceiptNotes] = useState("");
  const [receiptQuantities, setReceiptQuantities] = useState<Record<string, string>>({});

  const [paymentPurchaseId, setPaymentPurchaseId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("");

  const [detailPurchaseId, setDetailPurchaseId] = useState("");

  useEffect(() => {
    if (businessLoading) return;

    const id = activeCompany?.id || "";
    setCompanyId(id);

    setSuppliers([]);
    setProducts([]);
    setLocations([]);
    setPurchases([]);
    setItems([]);
    setPayments([]);
    setReceipts([]);
    setReceiptItems([]);

    if (!id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    loadData(id).catch((e) => {
      setError(e.message || "Erreur de chargement.");
    }).finally(() => setLoading(false));
  }, [activeCompany?.id, businessLoading]);

  async function loadData(id = companyId) {
    if (!id) return;

    const results = await Promise.all([
      supabase.from("suppliers").select("*")
        .eq("company_id", id).order("created_at", { ascending: false }),

      supabase.from("products").select("*")
        .eq("company_id", id).order("name"),

      supabase.from("business_locations").select("id,name,is_primary")
        .eq("company_id", id).eq("is_active", true)
        .order("is_primary", { ascending: false }),

      supabase.from("purchases").select("*,supplier:suppliers(name)")
        .eq("company_id", id).order("purchase_date", { ascending: false }),

      supabase.from("purchase_items").select("*")
        .eq("company_id", id),

      supabase.from("supplier_payments").select("*")
        .eq("company_id", id).order("paid_at", { ascending: false }),

      supabase.from("purchase_receipts").select("*")
        .eq("company_id", id).order("received_at", { ascending: false }),

      supabase.from("purchase_receipt_items").select("*")
        .eq("company_id", id),
    ]);

    const firstError = results.find((r) => r.error)?.error;
    if (firstError) throw firstError;

    if (id !== activeCompany?.id) return;

    setSuppliers((results[0].data || []) as Supplier[]);
    setProducts((results[1].data || []) as Product[]);
    setLocations((results[2].data || []) as Location[]);
    setPurchases((results[3].data || []) as Purchase[]);
    setItems((results[4].data || []) as PurchaseItem[]);
    setPayments((results[5].data || []) as Payment[]);
    setReceipts((results[6].data || []) as Receipt[]);
    setReceiptItems((results[7].data || []) as ReceiptItem[]);

    if (!locationId && results[2].data?.length) {
      const preferred = results[2].data.find((l: Location) => l.is_primary)
        || results[2].data[0];
      setLocationId(preferred.id);
      setReceiptLocationId(preferred.id);
    }
  }

  function notifyError(message: string) {
    setSuccess("");
    setError(message);
  }

  function notifySuccess(message: string) {
    setError("");
    setSuccess(message);
  }

  function formatMoney(value: number, curr: string) {
    return new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(value) || 0) + " " + curr;
  }

  function supplierName(id: string) {
    return suppliers.find((s) => s.id === id)?.name || "Fournisseur";
  }

  function getReceivedQuantity(purchaseItemId: string) {
    return receiptItems
      .filter((r) => r.purchase_item_id === purchaseItemId)
      .reduce((sum, r) => sum + Number(r.quantity_received), 0);
  }

  function getRemaining(item: PurchaseItem) {
    return Math.max(0, Number(item.quantity) - getReceivedQuantity(item.id));
  }

  function getPurchaseItems(id: string) {
    return items.filter((item) => item.purchase_id === id);
  }

  function getPurchaseReceiptStatus(id: string) {
    const purchaseItems = getPurchaseItems(id);

    if (!purchaseItems.length) return "Sans articles";

    const remaining = purchaseItems.reduce(
      (sum, item) => sum + getRemaining(item), 0
    );

    if (remaining <= 0) return "Entièrement reçu";

    const received = purchaseItems.some(
      (item) => getReceivedQuantity(item.id) > 0
    );

    return received ? "Partiellement reçu" : "En attente";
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
        company_id: companyId,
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
        : await supabase.from("suppliers").insert(payload);

      if (result.error) throw result.error;

      setSupplierForm(emptySupplier);
      setEditingSupplier("");
      notifySuccess("Fournisseur enregistré.");
      await loadData();
    } catch (e: unknown) {
      notifyError((e as { message?: string }).message || "Erreur fournisseur.");
    } finally {
      setSaving(false);
    }
  }

  function editSupplier(s: Supplier) {
    setEditingSupplier(s.id);
    setSupplierForm({
      name: s.name || "",
      contact_person: s.contact_person || "",
      phone: s.phone || "",
      email: s.email || "",
      address: s.address || "",
      notes: s.notes || "",
    });
    setTab("suppliers");
  }

  async function deleteSupplier(id: string) {
    if (purchases.some((p) => p.supplier_id === id)) {
      notifyError("Ce fournisseur possède des achats. Suppression impossible.");
      return;
    }

    if (!confirm("Supprimer ce fournisseur ?")) return;

    const { error } = await supabase.from("suppliers")
      .delete().eq("id", id).eq("company_id", companyId);

    if (error) {
      notifyError(error.message);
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

    if (cart.some((c) => c.product_id === product.id)) {
      notifyError("Ce produit est déjà dans la commande.");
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

  const cartTotal = useMemo(() => cart.reduce(
    (sum, item) => sum + Number(item.quantity) * Number(item.unit_cost),
    0
  ), [cart]);

  async function createPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!supplierId) {
      notifyError("Sélectionnez un fournisseur.");
      return;
    }

    if (!locationId) {
      notifyError("Sélectionnez un établissement.");
      return;
    }

    if (!cart.length) {
      notifyError("Ajoutez au moins un produit.");
      return;
    }

    const invalid = cart.some((item) =>
      !Number.isFinite(Number(item.quantity)) ||
      Number(item.quantity) <= 0 ||
      !Number.isFinite(Number(item.unit_cost)) ||
      Number(item.unit_cost) < 0
    );

    if (invalid) {
      notifyError("Vérifiez les quantités et les coûts.");
      return;
    }

    const discountValue = Number(discount);

    if (!Number.isFinite(discountValue) ||
        discountValue < 0 || discountValue > cartTotal) {
      notifyError("La remise est invalide.");
      return;
    }

    setSaving(true);

    try {
      const { data, error } = await supabase.rpc("create_purchase_order", {
        p_company_id: companyId,
        p_supplier_id: supplierId,
        p_currency: currency,
        p_location_id: locationId,
        p_items: cart.map((item) => ({
          product_id: item.product_id,
          quantity: Number(item.quantity),
          unit_cost: Number(item.unit_cost),
        })),
        p_invoice_number: invoiceNumber.trim() || null,
        p_discount: discountValue,
        p_notes: purchaseNotes.trim() || null,
        p_purchase_date: purchaseDate,
      });

      if (error) throw error;

      setCart([]);
      setSupplierId("");
      setInvoiceNumber("");
      setDiscount("0");
      setPurchaseNotes("");
      setPurchaseDate(today());

      notifySuccess(
        "Commande enregistrée. Le stock sera augmenté uniquement lors de la réception."
      );

      await loadData();
      setTab("history");
    } catch (e: unknown) {
      notifyError((e as { message?: string }).message || "Impossible de créer la commande.");
    } finally {
      setSaving(false);
    }
  }

  async function receivePurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!selectedPurchaseId) {
      notifyError("Sélectionnez une commande.");
      return;
    }

    if (!receiptLocationId) {
      notifyError("Sélectionnez l'établissement de réception.");
      return;
    }

    const purchaseItems = getPurchaseItems(selectedPurchaseId);

    const receiveItems = purchaseItems
      .map((item) => ({
        purchase_item_id: item.id,
        quantity_received: Number(receiptQuantities[item.id] || 0),
      }))
      .filter((item) => item.quantity_received > 0);

    if (!receiveItems.length) {
      notifyError("Saisissez au moins une quantité à réceptionner.");
      return;
    }

    for (const item of receiveItems) {
      const original = purchaseItems.find((p) => p.id === item.purchase_item_id);

      if (!original || item.quantity_received > getRemaining(original)) {
        notifyError("Une quantité dépasse le reste à recevoir.");
        return;
      }
    }

    setSaving(true);

    try {
      const { error } = await supabase.rpc("receive_purchase_items", {
        p_company_id: companyId,
        p_purchase_id: selectedPurchaseId,
        p_location_id: receiptLocationId,
        p_items: receiveItems,
        p_receipt_number: receiptNumber.trim() || null,
        p_notes: receiptNotes.trim() || null,
      });

      if (error) throw error;

      setReceiptQuantities({});
      setReceiptNumber("");
      setReceiptNotes("");

      notifySuccess("Réception enregistrée. Le stock a été mis à jour.");

      await loadData();
    } catch (e: unknown) {
      notifyError((e as { message?: string }).message || "Impossible d'enregistrer la réception.");
    } finally {
      setSaving(false);
    }
  }

  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const amount = Number(paymentAmount);
    const purchase = purchases.find((p) => p.id === paymentPurchaseId);

    if (!purchase) {
      notifyError("Sélectionnez une commande.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0 || amount > Number(purchase.amount_due)) {
      notifyError("Le montant du paiement est invalide ou dépasse la dette.");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.rpc("record_supplier_payment", {
        p_company_id: companyId,
        p_purchase_id: paymentPurchaseId,
        p_amount: amount,
        p_currency: purchase.currency,
        p_payment_method: paymentMethod,
        p_reference: paymentReference.trim() || null,
        p_note: paymentNote.trim() || null,
      });

      if (error) throw error;

      setPaymentAmount("");
      setPaymentPurchaseId("");
      setPaymentReference("");
      setPaymentNote("");

      notifySuccess("Paiement fournisseur enregistré.");
      await loadData();
    } catch (e: unknown) {
      notifyError((e as { message?: string }).message || "Erreur lors du paiement.");
    } finally {
      setSaving(false);
    }
  }

  const outstanding = (curr: string) => purchases
    .filter((p) => p.currency === curr)
    .reduce((sum, p) => sum + Number(p.amount_due), 0);

  const selectedPurchase = purchases.find((p) => p.id === detailPurchaseId);

  const selectedPayments = payments.filter(
    (p) => p.purchase_id === detailPurchaseId
  );

  const pendingPurchases = purchases.filter(
    (p) => p.receiving_enabled && getPurchaseReceiptStatus(p.id) !== "Entièrement reçu"
  );

  const totalOrders = purchases.length;
  const totalPendingReceipts = pendingPurchases.length;

  const tabButton = (key: string, label: string) => (
    <button
      key={key}
      onClick={() => {
        setTab(key);
        setError("");
        setSuccess("");
      }}
      style={{
        ...secondaryStyle,
        background: tab === key ? "#2563eb" : "#e8eef9",
        color: tab === key ? "white" : "#1e3a8a",
      }}
    >
      {label}
    </button>
  );

  if (businessLoading || loading) {
    return <main style={{ padding: 30 }}>Chargement du module fournisseurs...</main>;
  }

  if (!companyId) {
    return <main style={{ padding: 30 }}>Sélectionnez une entreprise pour continuer.</main>;
  }

  return (
    <main style={{
      maxWidth: 1450,
      margin: "auto",
      padding: 25,
      color: "#17233f",
      background: "#f8fafc",
      minHeight: "100vh",
    }}>
      <header style={{ marginBottom: 25 }}>
        <h1 style={{ fontSize: 27, fontWeight: 800, margin: 0 }}>
          Approvisionnements et fournisseurs
        </h1>
        <p style={{ color: "#718096" }}>
          Gérez vos fournisseurs, commandes, réceptions et paiements.
        </p>
      </header>

      {error && (
        <div style={{
          ...cardStyle,
          color: "#be123c",
          background: "#fff1f2",
          borderColor: "#fecdd3",
        }}>
          {error}
        </div>
      )}

      {success && (
        <div style={{
          ...cardStyle,
          color: "#166534",
          background: "#f0fdf4",
          borderColor: "#bbf7d0",
        }}>
          {success}
        </div>
      )}

      <section style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
        gap: 12,
        marginBottom: 22,
      }}>
        {[
          ["Fournisseurs", suppliers.length],
          ["Commandes", totalOrders],
          ["À réceptionner", totalPendingReceipts],
          ["Dettes USD", formatMoney(outstanding("USD"), "USD")],
          ["Dettes CDF", formatMoney(outstanding("CDF"), "CDF")],
        ].map(([label, value]) => (
          <div key={String(label)} style={cardStyle}>
            <div style={{ color: "#64748b", fontSize: 13 }}>{label}</div>
            <strong style={{ fontSize: 19 }}>{value}</strong>
          </div>
        ))}
      </section>

      <nav style={{
        display: "flex",
        gap: 8,
        flexWrap: "wrap",
        marginBottom: 22,
      }}>
        {tabButton("suppliers", "Fournisseurs")}
        {tabButton("purchase", "Nouvelle commande")}
        {tabButton("receipts", "Réceptions")}
        {tabButton("history", "Historique")}
        {tabButton("payments", "Paiements")}
      </nav>

      {tab === "suppliers" && (
        <>
          <section style={cardStyle}>
            <h2>{editingSupplier ? "Modifier le fournisseur" : "Ajouter un fournisseur"}</h2>

            <form onSubmit={saveSupplier}>
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                gap: 12,
              }}>
                <label>
                  Nom du fournisseur *
                  <input required style={inputStyle}
                    value={supplierForm.name}
                    onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} />
                </label>

                <label>
                  Personne de contact
                  <input style={inputStyle}
                    value={supplierForm.contact_person}
                    onChange={(e) => setSupplierForm({ ...supplierForm, contact_person: e.target.value })} />
                </label>

                <label>
                  Téléphone
                  <input style={inputStyle}
                    value={supplierForm.phone}
                    onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} />
                </label>

                <label>
                  Email
                  <input type="email" style={inputStyle}
                    value={supplierForm.email}
                    onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })} />
                </label>

                <label>
                  Adresse
                  <input style={inputStyle}
                    value={supplierForm.address}
                    onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} />
                </label>

                <label>
                  Notes
                  <input style={inputStyle}
                    value={supplierForm.notes}
                    onChange={(e) => setSupplierForm({ ...supplierForm, notes: e.target.value })} />
                </label>
              </div>

              <button style={buttonStyle} disabled={saving}>
                {saving ? "Enregistrement..." : editingSupplier ? "Enregistrer les modifications" : "Ajouter le fournisseur"}
              </button>

              {editingSupplier && (
                <button type="button" style={{ ...secondaryStyle, marginLeft: 8 }}
                  onClick={() => {
                    setEditingSupplier("");
                    setSupplierForm(emptySupplier);
                  }}>
                  Annuler
                </button>
              )}
            </form>
          </section>

          <section style={cardStyle}>
            <h2>Liste des fournisseurs</h2>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["Nom", "Contact", "Téléphone", "Email", "Actions"].map((x) => (
                      <th key={x} style={thStyle}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      <td style={tdStyle}><strong>{s.name}</strong></td>
                      <td style={tdStyle}>{s.contact_person || "—"}</td>
                      <td style={tdStyle}>{s.phone || "—"}</td>
                      <td style={tdStyle}>{s.email || "—"}</td>
                      <td style={tdStyle}>
                        <button style={secondaryStyle} onClick={() => editSupplier(s)}>Modifier</button>
                        <button style={{ ...buttonStyle, background: "#dc2626", marginLeft: 6 }}
                          onClick={() => deleteSupplier(s.id)}>Supprimer</button>
                      </td>
                    </tr>
                  ))}
                  {!suppliers.length && (
                    <tr><td style={tdStyle} colSpan={5}>Aucun fournisseur enregistré.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === "purchase" && (
        <section style={cardStyle}>
          <h2>Créer une commande fournisseur</h2>
          <p style={{ color: "#64748b" }}>
            La commande ne modifie pas le stock. Les quantités seront ajoutées lors de leur réception.
          </p>

          {locations.length === 0 ? (
            <p style={{ color: "#be123c" }}>
              Aucun établissement actif disponible. Créez d'abord un établissement dans le module Entreprise.
            </p>
          ) : (
            <form onSubmit={createPurchase}>
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                gap: 12,
              }}>
                <label>
                  Fournisseur *
                  <select required style={inputStyle} value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}>
                    <option value="">Sélectionner</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Établissement destinataire *
                  <select required style={inputStyle} value={locationId}
                    onChange={(e) => setLocationId(e.target.value)}>
                    <option value="">Sélectionner</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Devise
                  <select style={inputStyle} value={currency}
                    onChange={(e) => setCurrency(e.target.value)}>
                    <option value="USD">USD</option>
                    <option value="CDF">CDF</option>
                  </select>
                </label>

                <label>
                  Numéro de facture
                  <input style={inputStyle} value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)} />
                </label>

                <label>
                  Date de commande
                  <input type="date" required style={inputStyle}
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)} />
                </label>
              </div>

              <h3>Articles commandés</h3>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <select style={{ ...inputStyle, flex: "1 1 220px" }}
                  value={productToAddId}
                  onChange={(e) => setProductToAddId(e.target.value)}>
                  <option value="">Sélectionner un produit</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — Stock actuel : {p.stock_quantity}
                    </option>
                  ))}
                </select>

                <button type="button" style={secondaryStyle} onClick={addCartItem}>
                  Ajouter
                </button>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Produit</th>
                      <th style={thStyle}>Quantité</th>
                      <th style={thStyle}>Coût unitaire</th>
                      <th style={thStyle}>Total</th>
                      <th style={thStyle}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cart.map((item, index) => (
                      <tr key={item.product_id}>
                        <td style={tdStyle}>{item.product_name}</td>
                        <td style={tdStyle}>
                          <input type="number" min="0.001" step="0.001"
                            style={{ ...inputStyle, width: 100, margin: 0 }}
                            value={item.quantity}
                            onChange={(e) => setCart(cart.map((c, i) =>
                              i === index ? { ...c, quantity: e.target.value } : c
                            ))} />
                        </td>
                        <td style={tdStyle}>
                          <input type="number" min="0" step="0.01"
                            style={{ ...inputStyle, width: 120, margin: 0 }}
                            value={item.unit_cost}
                            onChange={(e) => setCart(cart.map((c, i) =>
                              i === index ? { ...c, unit_cost: e.target.value } : c
                            ))} />
                        </td>
                        <td style={tdStyle}>
                          {formatMoney(Number(item.quantity) * Number(item.unit_cost), currency)}
                        </td>
                        <td style={tdStyle}>
                          <button type="button"
                            style={{ ...buttonStyle, background: "#dc2626" }}
                            onClick={() => setCart(cart.filter((_, i) => i !== index))}>
                            Retirer
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!cart.length && (
                      <tr><td style={tdStyle} colSpan={5}>Aucun article ajouté.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                gap: 12,
                marginTop: 18,
              }}>
                <label>
                  Remise
                  <input type="number" min="0" step="0.01"
                    style={inputStyle} value={discount}
                    onChange={(e) => setDiscount(e.target.value)} />
                </label>

                <label>
                  Notes
                  <input style={inputStyle} value={purchaseNotes}
                    onChange={(e) => setPurchaseNotes(e.target.value)} />
                </label>
              </div>

              <div style={{ background: "#f4f6fa", padding: 15, borderRadius: 9, marginBottom: 15 }}>
                <p>Sous-total : <strong>{formatMoney(cartTotal, currency)}</strong></p>
                <p>Remise : <strong>{formatMoney(Number(discount) || 0, currency)}</strong></p>
                <h3>Total : {formatMoney(cartTotal - (Number(discount) || 0), currency)}</h3>
              </div>

              <button style={buttonStyle} disabled={saving || !suppliers.length || !cart.length}>
                {saving ? "Création..." : "Créer la commande"}
              </button>
            </form>
          )}
        </section>
      )}

      {tab === "receipts" && (
        <>
          <section style={cardStyle}>
            <h2>Réceptionner une commande</h2>

            <label>
              Commande à réceptionner *
              <select style={inputStyle} value={selectedPurchaseId}
                onChange={(e) => {
                  setSelectedPurchaseId(e.target.value);
                  setReceiptQuantities({});
                }}>
                <option value="">Sélectionner une commande</option>
                {pendingPurchases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {supplierName(p.supplier_id)} — {p.invoice_number || p.id.slice(0, 8)}
                    {" — "}{getPurchaseReceiptStatus(p.id)}
                  </option>
                ))}
              </select>
            </label>

            {selectedPurchaseId && (
              <form onSubmit={receivePurchase}>
                <label>
                  Établissement de réception *
                  <select style={inputStyle} required value={receiptLocationId}
                    onChange={(e) => setReceiptLocationId(e.target.value)}>
                    <option value="">Sélectionner</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </label>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
                  <label>
                    Numéro du bon de réception
                    <input style={inputStyle} value={receiptNumber}
                      onChange={(e) => setReceiptNumber(e.target.value)} />
                  </label>

                  <label>
                    Notes
                    <input style={inputStyle} value={receiptNotes}
                      onChange={(e) => setReceiptNotes(e.target.value)} />
                  </label>
                </div>

                <h3>Quantités à réceptionner</h3>

                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Produit</th>
                        <th style={thStyle}>Commandé</th>
                        <th style={thStyle}>Déjà reçu</th>
                        <th style={thStyle}>Reste</th>
                        <th style={thStyle}>À recevoir maintenant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getPurchaseItems(selectedPurchaseId).map((item) => {
                        const received = getReceivedQuantity(item.id);
                        const remaining = getRemaining(item);

                        return (
                          <tr key={item.id}>
                            <td style={tdStyle}>{item.product_name}</td>
                            <td style={tdStyle}>{item.quantity}</td>
                            <td style={tdStyle}>{received}</td>
                            <td style={tdStyle}><strong>{remaining}</strong></td>
                            <td style={tdStyle}>
                              <input
                                type="number"
                                min="0"
                                max={remaining}
                                step="0.001"
                                disabled={remaining <= 0}
                                style={{ ...inputStyle, width: 130, margin: 0 }}
                                value={receiptQuantities[item.id] || ""}
                                onChange={(e) => setReceiptQuantities({
                                  ...receiptQuantities,
                                  [item.id]: e.target.value,
                                })}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <button style={buttonStyle} disabled={saving}>
                  {saving ? "Enregistrement..." : "Valider la réception"}
                </button>
              </form>
            )}

            {!pendingPurchases.length && (
              <p>Aucune commande en attente de réception.</p>
            )}
          </section>

          <section style={cardStyle}>
            <h2>Historique des réceptions</h2>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Bon de réception</th>
                    <th style={thStyle}>Commande</th>
                    <th style={thStyle}>Établissement</th>
                    <th style={thStyle}>Articles reçus</th>
                  </tr>
                </thead>
                <tbody>
                  {receipts.map((receipt) => {
                    const purchase = purchases.find((p) => p.id === receipt.purchase_id);
                    const count = receiptItems
                      .filter((i) => i.receipt_id === receipt.id)
                      .reduce((sum, i) => sum + Number(i.quantity_received), 0);

                    return (
                      <tr key={receipt.id}>
                        <td style={tdStyle}>
                          {new Date(receipt.received_at).toLocaleDateString("fr-FR")}
                        </td>
                        <td style={tdStyle}>{receipt.receipt_number || "—"}</td>
                        <td style={tdStyle}>
                          {purchase?.invoice_number || receipt.purchase_id.slice(0, 8)}
                        </td>
                        <td style={tdStyle}>
                          {locations.find((l) => l.id === receipt.location_id)?.name || "—"}
                        </td>
                        <td style={tdStyle}>{count}</td>
                      </tr>
                    );
                  })}
                  {!receipts.length && (
                    <tr><td style={tdStyle} colSpan={5}>Aucune réception enregistrée.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === "history" && (
        <section style={cardStyle}>
          <h2>Historique des commandes</h2>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={thStyle}>Date</th>
                  <th style={thStyle}>Facture</th>
                  <th style={thStyle}>Fournisseur</th>
                  <th style={thStyle}>Total</th>
                  <th style={thStyle}>Payé</th>
                  <th style={thStyle}>Dette</th>
                  <th style={thStyle}>Réception</th>
                  <th style={thStyle}>Paiement</th>
                  <th style={thStyle}>Détails</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p.id}>
                    <td style={tdStyle}>{p.purchase_date}</td>
                    <td style={tdStyle}>{p.invoice_number || "—"}</td>
                    <td style={tdStyle}>{supplierName(p.supplier_id)}</td>
                    <td style={tdStyle}>{formatMoney(Number(p.total_amount), p.currency)}</td>
                    <td style={tdStyle}>{formatMoney(Number(p.amount_paid), p.currency)}</td>
                    <td style={tdStyle}><strong>{formatMoney(Number(p.amount_due), p.currency)}</strong></td>
                    <td style={tdStyle}>
                      {p.receiving_enabled ? getPurchaseReceiptStatus(p.id) : "Ancien achat"}
                    </td>
                    <td style={tdStyle}>{p.status}</td>
                    <td style={tdStyle}>
                      <button style={secondaryStyle}
                        onClick={() => setDetailPurchaseId(p.id)}>
                        Voir
                      </button>
                    </td>
                  </tr>
                ))}
                {!purchases.length && (
                  <tr><td style={tdStyle} colSpan={9}>Aucune commande enregistrée.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "payments" && (
        <>
          <section style={cardStyle}>
            <h2>Enregistrer un paiement fournisseur</h2>

            <form onSubmit={savePayment}>
              <label>
                Commande à régler *
                <select required style={inputStyle} value={paymentPurchaseId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setPaymentPurchaseId(id);
                    const purchase = purchases.find((p) => p.id === id);
                    setPaymentAmount(purchase ? String(purchase.amount_due) : "");
                  }}>
                  <option value="">Sélectionner une commande</option>
                  {purchases.filter((p) => Number(p.amount_due) > 0).map((p) => (
                    <option key={p.id} value={p.id}>
                      {supplierName(p.supplier_id)} — {p.invoice_number || p.id.slice(0, 8)}
                      {" — Dette : "}{formatMoney(Number(p.amount_due), p.currency)}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}>
                <label>
                  Montant *
                  <input required type="number" min="0.01" step="0.01"
                    style={inputStyle} value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)} />
                </label>

                <label>
                  Mode de paiement
                  <select style={inputStyle} value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="CASH">Espèces</option>
                    <option value="BANK">Banque / Virement</option>
                    <option value="AIRTEL_MONEY">Airtel Money</option>
                    <option value="ORANGE_MONEY">Orange Money</option>
                    <option value="MPESA">M-Pesa</option>
                    <option value="OTHER">Autre</option>
                  </select>
                </label>

                <label>
                  Référence
                  <input style={inputStyle} value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)} />
                </label>

                <label>
                  Note
                  <input style={inputStyle} value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)} />
                </label>
              </div>

              <button style={buttonStyle} disabled={saving || !paymentPurchaseId}>
                {saving ? "Enregistrement..." : "Enregistrer le paiement"}
              </button>
            </form>
          </section>

          <section style={cardStyle}>
            <h2>Historique des paiements</h2>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Commande</th>
                    <th style={thStyle}>Montant</th>
                    <th style={thStyle}>Mode</th>
                    <th style={thStyle}>Référence</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td style={tdStyle}>
                        {new Date(p.paid_at).toLocaleString("fr-FR")}
                      </td>
                      <td style={tdStyle}>
                        {purchases.find((x) => x.id === p.purchase_id)?.invoice_number
                          || p.purchase_id.slice(0, 8)}
                      </td>
                      <td style={tdStyle}>{formatMoney(Number(p.amount), p.currency)}</td>
                      <td style={tdStyle}>{p.payment_method}</td>
                      <td style={tdStyle}>{p.reference || "—"}</td>
                    </tr>
                  ))}
                  {!payments.length && (
                    <tr><td style={tdStyle} colSpan={5}>Aucun paiement enregistré.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {selectedPurchase && (
        <div style={{
          position: "fixed",
          inset: 0,
          zIndex: 500,
          background: "rgba(15,23,42,0.55)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 15,
        }}>
          <section style={{
            ...cardStyle,
            width: "min(900px,100%)",
            maxHeight: "90vh",
            overflowY: "auto",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <h2>Détails de la commande</h2>
              <button style={secondaryStyle} onClick={() => setDetailPurchaseId("")}>
                Fermer
              </button>
            </div>

            <p>Fournisseur : <strong>{supplierName(selectedPurchase.supplier_id)}</strong></p>
            <p>Facture : {selectedPurchase.invoice_number || "Sans numéro"}</p>
            <p>Date : {selectedPurchase.purchase_date}</p>
            <p>Total : <strong>{formatMoney(Number(selectedPurchase.total_amount), selectedPurchase.currency)}</strong></p>
            <p>Payé : {formatMoney(Number(selectedPurchase.amount_paid), selectedPurchase.currency)}</p>
            <p>Dette : {formatMoney(Number(selectedPurchase.amount_due), selectedPurchase.currency)}</p>
            <p>État de réception : <strong>{selectedPurchase.receiving_enabled
              ? getPurchaseReceiptStatus(selectedPurchase.id)
              : "Ancien approvisionnement"}</strong></p>

            <h3>Articles commandés</h3>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Produit</th>
                    <th style={thStyle}>Commandé</th>
                    <th style={thStyle}>Reçu</th>
                    <th style={thStyle}>Reste</th>
                    <th style={thStyle}>Coût unitaire</th>
                  </tr>
                </thead>
                <tbody>
                  {getPurchaseItems(selectedPurchase.id).map((item) => (
                    <tr key={item.id}>
                      <td style={tdStyle}>{item.product_name}</td>
                      <td style={tdStyle}>{item.quantity}</td>
                      <td style={tdStyle}>{getReceivedQuantity(item.id)}</td>
                      <td style={tdStyle}>{getRemaining(item)}</td>
                      <td style={tdStyle}>{formatMoney(Number(item.unit_cost), selectedPurchase.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Paiements enregistrés</h3>
            {selectedPayments.map((p) => (
              <p key={p.id}>
                {new Date(p.paid_at).toLocaleDateString("fr-FR")} —{" "}
                {formatMoney(Number(p.amount), p.currency)} — {p.payment_method}
              </p>
            ))}
            {!selectedPayments.length && <p>Aucun paiement enregistré.</p>}
          </section>
        </div>
      )}

      <style jsx global>{`
        @media (max-width: 600px) {
          main {
            padding: 14px !important;
          }
        }
      `}</style>
    </main>
  );
}
