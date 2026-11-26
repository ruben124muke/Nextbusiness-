"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Customer = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  created_at: string;
};

type Sale = {
  id: string;
  invoice_number: string;
  currency: string;
  total_amount: number;
  amount_paid: number;
  amount_due: number;
  status: string;
  created_at: string;
};

type PaymentForm = {
  saleId: string;
  amount: string;
  method: string;
  reference: string;
};

export default function ClientsPage() {
  const router = useRouter();

  const [companyId, setCompanyId] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    email: "",
    address: "",
  });

  const [paymentForm, setPaymentForm] = useState<PaymentForm>({
    saleId: "",
    amount: "",
    method: "cash",
    reference: "",
  });

  const [showPayment, setShowPayment] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function initialize() {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.push("/connexion");
        return;
      }

      const { data: membership, error: membershipError } =
        await supabase
          .from("company_members")
          .select("company_id")
          .eq("user_id", authData.user.id)
          .limit(1)
          .single();

      if (membershipError || !membership) {
        throw new Error("Aucune entreprise associée à ce compte.");
      }

      setCompanyId(membership.company_id);

      await loadCustomers(membership.company_id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les clients."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadCustomers(id = companyId) {
    if (!id) return;

    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .eq("company_id", id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    setCustomers((data || []) as Customer[]);
  }

  async function loadCustomerSales(customer: Customer) {
    setSelectedCustomer(customer);
    setSales([]);
    setError("");
    setSuccess("");

    const { data, error } = await supabase
      .from("sales")
      .select(
        "id, invoice_number, currency, total_amount, amount_paid, amount_due, status, created_at"
      )
      .eq("company_id", companyId)
      .eq("customer_id", customer.id)
      .order("created_at", { ascending: false });

    if (error) {
      setError("Impossible de charger l'historique du client.");
      return;
    }

    setSales((data || []) as Sale[]);
  }

  useEffect(() => {
    initialize();
  }, []);

  const filteredCustomers = useMemo(() => {
    const value = search.toLowerCase().trim();

    if (!value) return customers;

    return customers.filter((customer) =>
      [
        customer.full_name,
        customer.phone || "",
        customer.email || "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(value)
    );
  }, [customers, search]);

  const totalCDF = customers.reduce((total, customer) => {
    return total;
  }, 0);

  const [allDebts, setAllDebts] = useState({
    CDF: 0,
    USD: 0,
  });

  async function loadDebts(id = companyId) {
    if (!id) return;

    const { data, error } = await supabase
      .from("sales")
      .select("currency, amount_due, status")
      .eq("company_id", id)
      .in("status", ["pending", "partial"]);

    if (error) return;

    const debts = {
      CDF: 0,
      USD: 0,
    };

    (data || []).forEach((sale) => {
      const amount = Number(sale.amount_due || 0);

      if (sale.currency === "CDF") debts.CDF += amount;
      if (sale.currency === "USD") debts.USD += amount;
    });

    setAllDebts(debts);
  }

  useEffect(() => {
    if (companyId) loadDebts(companyId);
  }, [companyId]);

  function openNewCustomer() {
    setEditingId(null);

    setForm({
      full_name: "",
      phone: "",
      email: "",
      address: "",
    });

    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function openEditCustomer(customer: Customer) {
    setEditingId(customer.id);

    setForm({
      full_name: customer.full_name,
      phone: customer.phone || "",
      email: customer.email || "",
      address: customer.address || "",
    });

    setShowForm(true);
    setError("");
    setSuccess("");
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.full_name.trim()) {
      setError("Le nom du client est obligatoire.");
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        const { error } = await supabase
          .from("customers")
          .update({
            full_name: form.full_name.trim(),
            phone: form.phone.trim() || null,
            email: form.email.trim() || null,
            address: form.address.trim() || null,
          })
          .eq("id", editingId)
          .eq("company_id", companyId);

        if (error) throw error;

        setSuccess("Client modifié avec succès.");
      } else {
        const { error } = await supabase
          .from("customers")
          .insert({
            company_id: companyId,
            full_name: form.full_name.trim(),
            phone: form.phone.trim() || null,
            email: form.email.trim() || null,
            address: form.address.trim() || null,
          });

        if (error) throw error;

        setSuccess("Client enregistré avec succès.");
      }

      setShowForm(false);
      await loadCustomers();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le client."
      );
    } finally {
      setSaving(false);
    }
  }

  function openPayment(sale: Sale) {
    setPaymentForm({
      saleId: sale.id,
      amount: String(sale.amount_due),
      method: "cash",
      reference: "",
    });

    setShowPayment(true);
    setError("");
    setSuccess("");
  }

  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedCustomer) return;

    setError("");
    setSuccess("");

    const amount = Number(paymentForm.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Entrez un montant de paiement valide.");
      return;
    }

    const sale = sales.find((item) => item.id === paymentForm.saleId);

    if (!sale) {
      setError("Vente introuvable.");
      return;
    }

    if (amount > Number(sale.amount_due)) {
      setError("Le montant dépasse la dette restante.");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.rpc("record_payment", {
        p_company_id: companyId,
        p_sale_id: sale.id,
        p_amount: amount,
        p_currency: sale.currency,
        p_payment_method: paymentForm.method,
        p_reference: paymentForm.reference.trim() || null,
      });

      if (error) throw error;

      setSuccess("Paiement enregistré avec succès.");
      setShowPayment(false);

      await loadCustomerSales(selectedCustomer);
      await loadDebts();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le paiement."
      );
    } finally {
      setSaving(false);
    }
  }

  function formatMoney(amount: number, currency: string) {
    return new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(amount || 0)) + " " + currency;
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-600">Chargement des clients...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              onClick={() => router.push("/dashboard")}
              className="text-blue-600 text-sm mb-2"
            >
              ← Retour au tableau de bord
            </button>

            <h1 className="text-3xl font-bold text-slate-900">
              Gestion des clients
            </h1>

            <p className="text-slate-500 mt-1">
              Gérez vos clients, leurs achats et leurs dettes.
            </p>
          </div>

          <button
            onClick={openNewCustomer}
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-5 py-3 font-semibold"
          >
            + Nouveau client
          </button>
        </header>

        {error && (
          <div className="bg-red-50 text-red-700 border border-red-200 p-3 rounded-xl">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 text-green-700 border border-green-200 p-3 rounded-xl">
            {success}
          </div>
        )}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border">
            <p className="text-slate-500 text-sm">Nombre de clients</p>
            <p className="text-3xl font-bold mt-2 text-slate-900">
              {customers.length}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border">
            <p className="text-slate-500 text-sm">Créances en CDF</p>
            <p className="text-2xl font-bold mt-2 text-orange-600">
              {formatMoney(allDebts.CDF, "CDF")}
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border">
            <p className="text-slate-500 text-sm">Créances en USD</p>
            <p className="text-2xl font-bold mt-2 text-orange-600">
              {formatMoney(allDebts.USD, "USD")}
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          <div className="lg:col-span-1 bg-white rounded-2xl border shadow-sm overflow-hidden">
            <div className="p-5 border-b">
              <h2 className="font-bold text-lg text-slate-900">
                Répertoire clients
              </h2>

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un client..."
                className="w-full mt-4 border rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="divide-y max-h-[600px] overflow-y-auto">
              {filteredCustomers.length === 0 && (
                <p className="p-6 text-center text-slate-500">
                  Aucun client trouvé.
                </p>
              )}

              {filteredCustomers.map((customer) => (
                <div
                  key={customer.id}
                  className={`p-4 cursor-pointer hover:bg-blue-50 ${
                    selectedCustomer?.id === customer.id
                      ? "bg-blue-50 border-l-4 border-blue-600"
                      : ""
                  }`}
                  onClick={() => loadCustomerSales(customer)}
                >
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {customer.full_name}
                      </p>

                      <p className="text-sm text-slate-500 mt-1">
                        {customer.phone || "Pas de téléphone"}
                      </p>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditCustomer(customer);
                      }}
                      className="text-blue-600 text-sm font-medium"
                    >
                      Modifier
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border shadow-sm overflow-hidden">

            {!selectedCustomer ? (
              <div className="p-12 text-center">
                <div className="text-5xl mb-4">👥</div>

                <h2 className="text-xl font-bold text-slate-800">
                  Sélectionnez un client
                </h2>

                <p className="text-slate-500 mt-2">
                  Son historique et ses créances apparaîtront ici.
                </p>
              </div>
            ) : (
              <>
                <div className="p-5 border-b flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      {selectedCustomer.full_name}
                    </h2>

                    <p className="text-sm text-slate-500 mt-1">
                      {selectedCustomer.phone || "Téléphone non renseigné"}
                    </p>

                    {selectedCustomer.email && (
                      <p className="text-sm text-slate-500">
                        {selectedCustomer.email}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => openEditCustomer(selectedCustomer)}
                    className="border border-blue-600 text-blue-600 rounded-lg px-4 py-2 h-fit"
                  >
                    Modifier le client
                  </button>
                </div>

                <div className="p-5">
                  <h3 className="font-bold text-slate-900 mb-4">
                    Historique des achats
                  </h3>

                  {sales.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">
                      Aucune vente enregistrée pour ce client.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {sales.map((sale) => (
                        <div
                          key={sale.id}
                          className="border rounded-xl p-4"
                        >
                          <div className="flex flex-wrap justify-between gap-3">
                            <div>
                              <p className="font-semibold text-slate-900">
                                Vente {sale.invoice_number}
                              </p>

                              <p className="text-xs text-slate-500 mt-1">
                                {new Date(sale.created_at).toLocaleDateString("fr-FR")}
                              </p>
                            </div>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                sale.status === "paid"
                                  ? "bg-green-100 text-green-700"
                                  : sale.status === "cancelled"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-orange-100 text-orange-700"
                              }`}
                            >
                              {sale.status === "paid"
                                ? "Payé"
                                : sale.status === "partial"
                                ? "Paiement partiel"
                                : sale.status === "cancelled"
                                ? "Annulé"
                                : "En attente"}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4 text-sm">
                            <div>
                              <p className="text-slate-500">Total</p>
                              <p className="font-bold">
                                {formatMoney(sale.total_amount, sale.currency)}
                              </p>
                            </div>

                            <div>
                              <p className="text-slate-500">Déjà payé</p>
                              <p className="font-bold text-green-600">
                                {formatMoney(sale.amount_paid, sale.currency)}
                              </p>
                            </div>

                            <div>
                              <p className="text-slate-500">Reste à payer</p>
                              <p className="font-bold text-orange-600">
                                {formatMoney(sale.amount_due, sale.currency)}
                              </p>
                            </div>
                          </div>

                          {Number(sale.amount_due) > 0 &&
                            sale.status !== "cancelled" && (
                              <button
                                onClick={() => openPayment(sale)}
                                className="mt-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2 text-sm font-semibold"
                              >
                                Enregistrer un paiement
                              </button>
                            )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </section>

        {showForm && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <form
              onSubmit={saveCustomer}
              className="bg-white rounded-2xl p-6 w-full max-w-lg space-y-4"
            >
              <h2 className="text-xl font-bold">
                {editingId ? "Modifier le client" : "Nouveau client"}
              </h2>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Nom complet *
                </label>

                <input
                  required
                  value={form.full_name}
                  onChange={(e) =>
                    setForm({ ...form, full_name: e.target.value })
                  }
                  className="w-full border rounded-xl p-3"
                  placeholder="Nom du client"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Téléphone
                </label>

                <input
                  value={form.phone}
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                  className="w-full border rounded-xl p-3"
                  placeholder="+243..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Adresse e-mail
                </label>

                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  className="w-full border rounded-xl p-3"
                  placeholder="client@email.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Adresse
                </label>

                <textarea
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  className="w-full border rounded-xl p-3"
                  placeholder="Adresse du client"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 border rounded-xl p-3"
                >
                  Annuler
                </button>

                <button
                  disabled={saving}
                  className="flex-1 bg-blue-600 text-white rounded-xl p-3 font-semibold disabled:opacity-50"
                >
                  {saving ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        )}

        {showPayment && selectedCustomer && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <form
              onSubmit={savePayment}
              className="bg-white rounded-2xl p-6 w-full max-w-lg space-y-4"
            >
              <h2 className="text-xl font-bold">
                Enregistrer un paiement
              </h2>

              <p className="text-sm text-slate-500">
                Client : {selectedCustomer.full_name}
              </p>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Montant reçu
                </label>

                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={paymentForm.amount}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      amount: e.target.value,
                    })
                  }
                  className="w-full border rounded-xl p-3"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Moyen de paiement
                </label>

                <select
                  value={paymentForm.method}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      method: e.target.value,
                    })
                  }
                  className="w-full border rounded-xl p-3"
                >
                  <option value="cash">Espèces</option>
                  <option value="airtel_money">Airtel Money</option>
                  <option value="orange_money">Orange Money</option>
                  <option value="mpesa">M-Pesa</option>
                  <option value="bank_transfer">Virement bancaire</option>
                  <option value="other">Autre</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Référence du paiement (facultatif)
                </label>

                <input
                  value={paymentForm.reference}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      reference: e.target.value,
                    })
                  }
                  className="w-full border rounded-xl p-3"
                  placeholder="Référence de transaction"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowPayment(false)}
                  className="flex-1 border rounded-xl p-3"
                >
                  Annuler
                </button>

                <button
                  disabled={saving}
                  className="flex-1 bg-blue-600 text-white rounded-xl p-3 font-semibold disabled:opacity-50"
                >
                  {saving ? "Traitement..." : "Confirmer le paiement"}
                </button>
              </div>
            </form>
          </div>
        )}

      </div>
    </main>
  );
}
