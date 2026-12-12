"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/contexts/BusinessContext";

type Currency = "CDF" | "USD";
type Period = "all" | "month" | "30days";

type Expense = {
  id: string;
  title: string;
  category: string;
  amount: number;
  currency: Currency;
  payment_method: string;
  description: string | null;
  expense_date: string;
  created_at: string;
};

type Payment = {
  id: string;
  amount: number;
  currency: Currency;
  payment_method: string;
  reference: string | null;
  created_at: string;
  sale_id: string;
};

type Sale = {
  id: string;
  invoice_number: string;
  total_amount: number;
  amount_paid: number;
  amount_due: number;
  currency: Currency;
  status: string;
  created_at: string;
};

type Purchase = {
  id: string;
  total_amount: number;
  amount_paid: number;
  amount_due: number;
  currency: Currency;
  status: string;
  purchase_date: string;
};

type SupplierPayment = {
  id: string;
  amount: number;
  currency: Currency;
  payment_method: string;
  paid_at: string;
};

type Tab =
  | "overview"
  | "expenses"
  | "income"
  | "receivables"
  | "payables";

const money = (value: number, currency: Currency) =>
  new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value) + (currency === "CDF" ? " FC" : " $");

const dateLabel = (value: string) =>
  new Date(value).toLocaleDateString("fr-FR");

const emptyForm = {
  title: "",
  category: "Loyer",
  amount: "",
  currency: "CDF" as Currency,
  payment_method: "cash",
  description: "",
  expense_date: new Date().toISOString().slice(0, 10),
};

export default function FinancesPage() {
  const { activeCompany, loading: businessLoading } = useBusiness();
  const [companyId, setCompanyId] = useState("");
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("");
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPayment[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [tab, setTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<Period>("month");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");

  const canManageExpenses = ["owner", "admin"].includes(role);
  const canReadSales = ["owner", "admin", "cashier"].includes(role);

  const loadData = useCallback(async () => {
    if (!activeCompany) { setExpenses([]); setPayments([]); setSales([]); setPurchases([]); setSupplierPayments([]); setCompanyId(""); setLoading(false); return; }
    const company = activeCompany;
    setTab("overview"); setEditingId(""); setForm(emptyForm); setSuccess("");
    setLoading(true);
    setError("");

    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Vous devez être connecté.");
      setUserId(auth.user.id);
      setCompanyId(company.id);
      setRole(company.role);
      const companyId = company.id;
      const role = company.role;

      const requests = await Promise.all([
        ["owner", "admin", "cashier"].includes(role)
          ? supabase
              .from("payments")
              .select("id,amount,currency,payment_method,reference,created_at,sale_id")
              .eq("company_id", companyId)
              .order("created_at", { ascending: false })
              .limit(500)
          : Promise.resolve({ data: [], error: null }),

        ["owner", "admin", "cashier"].includes(role)
          ? supabase
              .from("sales")
              .select("id,invoice_number,total_amount,amount_paid,amount_due,currency,status,created_at")
              .eq("company_id", companyId)
              .order("created_at", { ascending: false })
              .limit(500)
          : Promise.resolve({ data: [], error: null }),

        ["owner", "admin"].includes(role)
          ? supabase
              .from("expenses")
              .select("*")
              .eq("company_id", companyId)
              .order("expense_date", { ascending: false })
              .limit(500)
          : Promise.resolve({ data: [], error: null }),

        supabase
          .from("purchases")
          .select("id,total_amount,amount_paid,amount_due,currency,status,purchase_date")
          .eq("company_id", companyId)
          .order("purchase_date", { ascending: false })
          .limit(500),

        supabase
          .from("supplier_payments")
          .select("id,amount,currency,payment_method,paid_at")
          .eq("company_id", companyId)
          .order("paid_at", { ascending: false })
          .limit(500),
      ]);

      if (company.id !== activeCompany?.id) return;

      for (const request of requests) {
        if (request.error) throw request.error;
      }

      setPayments((requests[0].data || []) as Payment[]);
      setSales((requests[1].data || []) as Sale[]);
      setExpenses((requests[2].data || []) as Expense[]);
      setPurchases((requests[3].data || []) as Purchase[]);
      setSupplierPayments((requests[4].data || []) as SupplierPayment[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données financières."
      );
    } finally {
      setLoading(false);
    }
  }, [activeCompany?.id, activeCompany?.role]);

  useEffect(() => {
    if (!businessLoading) void loadData();
  }, [loadData, businessLoading]);

  const inPeriod = (date: string) => {
    if (period === "all") return true;

    const value = new Date(date);
    const now = new Date();

    if (period === "month") {
      return (
        value.getMonth() === now.getMonth() &&
        value.getFullYear() === now.getFullYear()
      );
    }

    const start = new Date();
    start.setDate(start.getDate() - 30);
    start.setHours(0, 0, 0, 0);

    return value >= start && value <= now;
  };

  const financial = useMemo(() => {
    const result = {
      CDF: {
        income: 0,
        expenses: 0,
        supplierPayments: 0,
        receivables: 0,
        payables: 0,
        net: 0,
      },
      USD: {
        income: 0,
        expenses: 0,
        supplierPayments: 0,
        receivables: 0,
        payables: 0,
        net: 0,
      },
    };

    payments.filter(p => inPeriod(p.created_at)).forEach(p => {
      if (p.currency === "CDF" || p.currency === "USD") {
        result[p.currency].income += Number(p.amount || 0);
      }
    });

    expenses.filter(e => inPeriod(e.expense_date)).forEach(e => {
      if (e.currency === "CDF" || e.currency === "USD") {
        result[e.currency].expenses += Number(e.amount || 0);
      }
    });

    supplierPayments.filter(p => inPeriod(p.paid_at)).forEach(p => {
      if (p.currency === "CDF" || p.currency === "USD") {
        result[p.currency].supplierPayments += Number(p.amount || 0);
      }
    });

    sales.filter(s => s.status !== "cancelled").forEach(s => {
      if (s.currency === "CDF" || s.currency === "USD") {
        result[s.currency].receivables += Math.max(0, Number(s.amount_due || 0));
      }
    });

    purchases.forEach(p => {
      if (p.currency === "CDF" || p.currency === "USD") {
        result[p.currency].payables += Math.max(0, Number(p.amount_due || 0));
      }
    });

    (["CDF", "USD"] as Currency[]).forEach(currency => {
      result[currency].net =
        result[currency].income -
        result[currency].expenses -
        result[currency].supplierPayments;
    });

    return result;
  }, [payments, expenses, supplierPayments, sales, purchases, period]);

  const filteredExpenses = expenses.filter(e => inPeriod(e.expense_date));
  const filteredPayments = payments.filter(p => inPeriod(p.created_at));

  async function saveExpense(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!canManageExpenses) {
      setError("Seuls les propriétaires et administrateurs peuvent gérer les dépenses.");
      return;
    }

    const amount = Number(form.amount);

    if (!form.title.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("Saisissez un intitulé et un montant valide.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        company_id: companyId,
        title: form.title.trim(),
        category: form.category,
        amount,
        currency: form.currency,
        payment_method: form.payment_method,
        description: form.description.trim() || null,
        expense_date: form.expense_date,
        created_by: userId,
      };

      const request = editingId
        ? supabase
            .from("expenses")
            .update(payload)
            .eq("id", editingId)
            .eq("company_id", companyId)
        : supabase.from("expenses").insert(payload);

      const { error: saveError } = await request;

      if (saveError) throw saveError;

      setForm(emptyForm);
      setEditingId("");
      setSuccess(editingId ? "Dépense modifiée." : "Dépense enregistrée.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  function editExpense(expense: Expense) {
    setForm({
      title: expense.title,
      category: expense.category,
      amount: String(expense.amount),
      currency: expense.currency,
      payment_method: expense.payment_method,
      description: expense.description || "",
      expense_date: expense.expense_date,
    });
    setEditingId(expense.id);
    setTab("expenses");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteExpense(id: string) {
    if (!confirm("Voulez-vous vraiment supprimer cette dépense ?")) return;

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("expenses")
      .delete()
      .eq("id", id)
      .eq("company_id", companyId);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setSuccess("Dépense supprimée.");
    await loadData();
  }

  const styles: Record<string, React.CSSProperties> = {
    page: { maxWidth: 1250, margin: "0 auto", padding: "24px 16px 50px", color: "#17233e" },
    title: { fontSize: 27, fontWeight: 800, margin: "0 0 6px" },
    subtitle: { color: "#64748b", marginBottom: 24 },
    grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 14, marginBottom: 22 },
    card: { background: "#fff", border: "1px solid #e5eaf2", borderRadius: 14, padding: 18, boxShadow: "0 3px 12px #15264a08" },
    label: { fontSize: 13, color: "#64748b", marginBottom: 9 },
    value: { fontSize: 23, fontWeight: 800, overflowWrap: "anywhere" },
    tabs: { display: "flex", flexWrap: "wrap", gap: 8, margin: "20px 0" },
    button: { border: "1px solid #dce3ee", borderRadius: 9, padding: "10px 14px", background: "#fff", color: "#334155", cursor: "pointer", fontWeight: 650 },
    active: { background: "#2563eb", color: "#fff", borderColor: "#2563eb" },
    panel: { background: "#fff", border: "1px solid #e5eaf2", borderRadius: 14, padding: 18, marginBottom: 18 },
    input: { width: "100%", boxSizing: "border-box", padding: 12, border: "1px solid #d7dfeb", borderRadius: 9, background: "#fff", color: "#17233e" },
    tableWrap: { overflowX: "auto", width: "100%" },
    table: { width: "100%", borderCollapse: "collapse", minWidth: 650 },
    th: { textAlign: "left", padding: 12, fontSize: 12, color: "#64748b", borderBottom: "1px solid #e5eaf2", whiteSpace: "nowrap" },
    td: { padding: 12, fontSize: 13, borderBottom: "1px solid #edf0f5" },
    primary: { background: "#2563eb", color: "#fff", border: 0, borderRadius: 9, padding: "12px 17px", fontWeight: 700, cursor: "pointer" },
    muted: { color: "#64748b", fontSize: 13 },
  };

  const tabButton = (key: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      style={{ ...styles.button, ...(tab === key ? styles.active : {}) }}
    >
      {label}
    </button>
  );

  if (loading) {
    return <main style={styles.page}>Chargement des données financières...</main>;
  }

  return (
    <main style={styles.page}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={styles.title}>Finances et trésorerie</h1>
          <div style={styles.subtitle}>Pilotez les mouvements financiers de votre entreprise.</div>
        </div>
        <button style={styles.button} onClick={() => void loadData()}>Actualiser</button>
      </div>

      {error && <div role="alert" style={{ background: "#fee2e2", color: "#991b1b", padding: 13, borderRadius: 9, marginBottom: 14 }}>{error}</div>}
      {success && <div style={{ background: "#dcfce7", color: "#166534", padding: 13, borderRadius: 9, marginBottom: 14 }}>{success}</div>}

      <div style={{ ...styles.panel, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <strong>Période d'analyse</strong>
          <div style={styles.muted}>Les mouvements de trésorerie suivent la période sélectionnée.</div>
        </div>
        <select value={period} onChange={e => setPeriod(e.target.value as Period)} style={{ ...styles.input, width: "auto", minWidth: 170 }}>
          <option value="month">Mois en cours</option>
          <option value="30days">30 derniers jours</option>
          <option value="all">Toute la période</option>
        </select>
      </div>

      <div style={styles.grid}>
        {(["CDF", "USD"] as Currency[]).map(currency => (
          <div key={currency} style={styles.card}>
            <div style={styles.label}>Encaissements — {currency}</div>
            <div style={styles.value}>{money(financial[currency].income, currency)}</div>
            <div style={styles.muted}>Paiements clients reçus</div>
          </div>
        ))}
        {(["CDF", "USD"] as Currency[]).map(currency => (
          <div key={currency} style={styles.card}>
            <div style={styles.label}>Dépenses — {currency}</div>
            <div style={styles.value}>{money(financial[currency].expenses, currency)}</div>
            <div style={styles.muted}>Dépenses enregistrées</div>
          </div>
        ))}
        {(["CDF", "USD"] as Currency[]).map(currency => (
          <div key={currency} style={styles.card}>
            <div style={styles.label}>Trésorerie nette — {currency}</div>
            <div style={{ ...styles.value, color: financial[currency].net >= 0 ? "#15803d" : "#dc2626" }}>
              {money(financial[currency].net, currency)}
            </div>
            <div style={styles.muted}>Encaissements − dépenses − paiements fournisseurs</div>
          </div>
        ))}
      </div>

      <div style={styles.grid}>
        {(["CDF", "USD"] as Currency[]).map(currency => (
          <div key={currency} style={styles.card}>
            <div style={styles.label}>Créances clients — {currency}</div>
            <div style={styles.value}>{money(financial[currency].receivables, currency)}</div>
            <div style={styles.muted}>Solde total des ventes non réglées</div>
          </div>
        ))}
        {(["CDF", "USD"] as Currency[]).map(currency => (
          <div key={currency} style={styles.card}>
            <div style={styles.label}>Dettes fournisseurs — {currency}</div>
            <div style={styles.value}>{money(financial[currency].payables, currency)}</div>
            <div style={styles.muted}>Solde total des achats non réglés</div>
          </div>
        ))}
      </div>

      <div style={styles.tabs}>
        {tabButton("overview", "Vue générale")}
        {tabButton("expenses", "Dépenses")}
        {tabButton("income", "Recettes")}
        {tabButton("receivables", "Créances clients")}
        {tabButton("payables", "Dettes fournisseurs")}
      </div>

      {tab === "overview" && (
        <section style={styles.panel}>
          <h2 style={{ marginTop: 0 }}>Situation financière</h2>
          <p style={styles.muted}>Les devises sont calculées séparément. Aucun taux de conversion n'est appliqué.</p>
          {(["CDF", "USD"] as Currency[]).map(currency => (
            <div key={currency} style={{ borderTop: "1px solid #edf0f5", padding: "15px 0" }}>
              <strong>{currency}</strong>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12, marginTop: 12 }}>
                <div><div style={styles.label}>Encaissements</div><strong>{money(financial[currency].income, currency)}</strong></div>
                <div><div style={styles.label}>Dépenses</div><strong>{money(financial[currency].expenses, currency)}</strong></div>
                <div><div style={styles.label}>Paiements fournisseurs</div><strong>{money(financial[currency].supplierPayments, currency)}</strong></div>
                <div><div style={styles.label}>Flux net</div><strong>{money(financial[currency].net, currency)}</strong></div>
              </div>
            </div>
          ))}
          <p style={styles.muted}>Le flux net représente les mouvements enregistrés dans l'application. Il ne constitue pas un bénéfice comptable certifié et ne tient pas compte des mouvements saisis hors de NextBusiness.</p>
        </section>
      )}

      {tab === "expenses" && (
        <>
          {canManageExpenses ? (
            <form onSubmit={saveExpense} style={styles.panel}>
              <h2 style={{ marginTop: 0 }}>{editingId ? "Modifier une dépense" : "Enregistrer une dépense"}</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 13 }}>
                <label>Intitulé<input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} style={styles.input} placeholder="Ex. Loyer du local" /></label>
                <label>Catégorie<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} style={styles.input}>
                  {["Loyer", "Transport", "Salaires", "Électricité", "Eau", "Internet", "Achats divers", "Entretien", "Taxes", "Autres"].map(x => <option key={x}>{x}</option>)}
                </select></label>
                <label>Montant<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} style={styles.input} /></label>
                <label>Devise<select value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value as Currency })} style={styles.input}><option value="CDF">CDF</option><option value="USD">USD</option></select></label>
                <label>Mode de paiement<select value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value })} style={styles.input}>
                  <option value="cash">Espèces</option><option value="bank">Banque</option><option value="airtel_money">Airtel Money</option><option value="orange_money">Orange Money</option><option value="mpesa">M-Pesa</option><option value="other">Autre</option>
                </select></label>
                <label>Date<input required type="date" value={form.expense_date} onChange={e => setForm({ ...form, expense_date: e.target.value })} style={styles.input} /></label>
              </div>
              <label style={{ display: "block", marginTop: 13 }}>Description<textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} style={{ ...styles.input, minHeight: 75 }} /></label>
              <div style={{ display: "flex", gap: 9, marginTop: 14, flexWrap: "wrap" }}>
                <button disabled={saving} style={styles.primary}>{saving ? "Enregistrement..." : editingId ? "Enregistrer les modifications" : "Enregistrer la dépense"}</button>
                {editingId && <button type="button" style={styles.button} onClick={() => { setEditingId(""); setForm(emptyForm); }}>Annuler</button>}
              </div>
            </form>
          ) : (
            <div style={styles.panel}>La consultation des dépenses n'est accessible qu'aux propriétaires et administrateurs selon les autorisations actuelles.</div>
          )}

          <section style={styles.panel}>
            <h2 style={{ marginTop: 0 }}>Historique des dépenses</h2>
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead><tr><th style={styles.th}>Date</th><th style={styles.th}>Intitulé</th><th style={styles.th}>Catégorie</th><th style={styles.th}>Mode</th><th style={styles.th}>Montant</th><th style={styles.th}>Actions</th></tr></thead>
                <tbody>
                  {filteredExpenses.map(e => <tr key={e.id}>
                    <td style={styles.td}>{dateLabel(e.expense_date)}</td><td style={styles.td}>{e.title}</td><td style={styles.td}>{e.category}</td><td style={styles.td}>{e.payment_method}</td><td style={styles.td}><strong>{money(Number(e.amount), e.currency)}</strong></td>
                    <td style={styles.td}><button style={styles.button} onClick={() => editExpense(e)}>Modifier</button> <button style={{ ...styles.button, color: "#dc2626" }} onClick={() => void deleteExpense(e.id)}>Supprimer</button></td>
                  </tr>)}
                  {filteredExpenses.length === 0 && <tr><td style={styles.td} colSpan={6}>Aucune dépense pour cette période.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === "income" && (
        <section style={styles.panel}>
          <h2 style={{ marginTop: 0 }}>Recettes encaissées</h2>
          <p style={styles.muted}>Seuls les paiements réellement enregistrés sont comptabilisés comme recettes.</p>
          <div style={styles.tableWrap}><table style={styles.table}>
            <thead><tr><th style={styles.th}>Date</th><th style={styles.th}>Facture</th><th style={styles.th}>Mode</th><th style={styles.th}>Référence</th><th style={styles.th}>Montant</th></tr></thead>
            <tbody>{filteredPayments.map(p => {
              const sale = sales.find(s => s.id === p.sale_id);
              return <tr key={p.id}><td style={styles.td}>{dateLabel(p.created_at)}</td><td style={styles.td}>{sale?.invoice_number || "Vente"}</td><td style={styles.td}>{p.payment_method}</td><td style={styles.td}>{p.reference || "—"}</td><td style={styles.td}><strong>{money(Number(p.amount), p.currency)}</strong></td></tr>;
            })}
            {filteredPayments.length === 0 && <tr><td style={styles.td} colSpan={5}>Aucun encaissement pour cette période.</td></tr>}</tbody>
          </table></div>
        </section>
      )}

      {tab === "receivables" && (
        <section style={styles.panel}>
          <h2 style={{ marginTop: 0 }}>Créances clients</h2>
          <p style={styles.muted}>Toutes les ventes non annulées avec un solde restant dû.</p>
          <div style={styles.tableWrap}><table style={styles.table}>
            <thead><tr><th style={styles.th}>Date</th><th style={styles.th}>Facture</th><th style={styles.th}>Total</th><th style={styles.th}>Payé</th><th style={styles.th}>Reste dû</th><th style={styles.th}>Statut</th></tr></thead>
            <tbody>{sales.filter(s => s.status !== "cancelled" && Number(s.amount_due) > 0).map(s => <tr key={s.id}>
              <td style={styles.td}>{dateLabel(s.created_at)}</td><td style={styles.td}>{s.invoice_number}</td><td style={styles.td}>{money(Number(s.total_amount), s.currency)}</td><td style={styles.td}>{money(Number(s.amount_paid), s.currency)}</td><td style={styles.td}><strong>{money(Number(s.amount_due), s.currency)}</strong></td><td style={styles.td}>{s.status}</td>
            </tr>)}
            {!sales.some(s => s.status !== "cancelled" && Number(s.amount_due) > 0) && <tr><td style={styles.td} colSpan={6}>Aucune créance client en cours.</td></tr>}</tbody>
          </table></div>
        </section>
      )}

      {tab === "payables" && (
        <section style={styles.panel}>
          <h2 style={{ marginTop: 0 }}>Dettes fournisseurs</h2>
          <p style={styles.muted}>Suivi des approvisionnements qui ne sont pas encore entièrement réglés.</p>
          <div style={styles.tableWrap}><table style={styles.table}>
            <thead><tr><th style={styles.th}>Date</th><th style={styles.th}>Achat</th><th style={styles.th}>Total</th><th style={styles.th}>Payé</th><th style={styles.th}>Reste dû</th><th style={styles.th}>Statut</th></tr></thead>
            <tbody>{purchases.filter(p => Number(p.amount_due) > 0).map(p => <tr key={p.id}>
              <td style={styles.td}>{dateLabel(p.purchase_date)}</td><td style={styles.td}>{p.id.slice(0, 8).toUpperCase()}</td><td style={styles.td}>{money(Number(p.total_amount), p.currency)}</td><td style={styles.td}>{money(Number(p.amount_paid), p.currency)}</td><td style={styles.td}><strong>{money(Number(p.amount_due), p.currency)}</strong></td><td style={styles.td}>{p.status}</td>
            </tr>)}
            {!purchases.some(p => Number(p.amount_due) > 0) && <tr><td style={styles.td} colSpan={6}>Aucune dette fournisseur en cours.</td></tr>}</tbody>
          </table></div>
        </section>
      )}

      <div style={{ ...styles.panel, ...styles.muted }}>
        Les données affichées proviennent des enregistrements de votre entreprise. Les recettes correspondent aux paiements clients, et non au total des factures. Le flux net est un indicateur de trésorerie simplifié, pas un état comptable certifié.
      </div>
    </main>
  );
}
