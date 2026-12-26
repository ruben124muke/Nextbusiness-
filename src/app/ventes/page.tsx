"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/contexts/BusinessContext";

type Product = {
  id: string;
  name: string;
  selling_price: number;
  purchase_price: number;
  stock_quantity: number;
  currency: string;
  sku: string | null;
};

type Customer = {
  id: string;
  full_name: string;
  phone: string | null;
};

type CartItem = {
  product: Product;
  quantity: number;
};

type Sale = {
  id: string;
  invoice_number: string | null;
  currency: string;
  total_amount: number;
  amount_paid: number;
  amount_due: number;
  status: string;
  created_at: string;
  customer_id: string | null;
};

type SaleItem = {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
};

type Payment = {
  id: string;
  amount: number;
  currency: string;
  payment_method: string;
  reference: string | null;
  created_at: string;
};

const paymentMethods = [
  { value: "cash", label: "Espèces" },
  { value: "airtel_money", label: "Airtel Money" },
  { value: "orange_money", label: "Orange Money" },
  { value: "mpesa", label: "M-Pesa" },
  { value: "bank_transfer", label: "Virement bancaire" },
  { value: "other", label: "Autre" },
];

export default function SalesPage() {
  const router = useRouter();
  const { activeCompany, activeLocation, loading: businessLoading } = useBusiness();

  const [companyId, setCompanyId] = useState("");
  const [companyName, setCompanyName] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentReference, setPaymentReference] = useState("");

  const [activeTab, setActiveTab] = useState("caisse");
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [salePayments, setSalePayments] = useState<Payment[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (businessLoading) return;
    if (!activeCompany) { setCompanyId(""); setCompanyName(""); setProducts([]); setCustomers([]); setSales([]); setCart([]); setSelectedSale(null); setSaleItems([]); setSalePayments([]); setLoading(false); return; }
    const id = activeCompany.id;
    setCompanyId(id); setCompanyName(activeCompany.name);
    setCart([]); setCustomerId(""); setSearch(""); setSelectedSale(null); setSaleItems([]); setSalePayments([]); setActiveTab("caisse");
    setLoading(true); setError("");
    void Promise.all([loadProducts(id), loadCustomers(id), loadSales(id)]).finally(() => setLoading(false));
  }, [activeCompany?.id, businessLoading]);

  const total = useMemo(
    () =>
      cart.reduce(
        (sum, item) =>
          sum +
          Number(item.product.selling_price) * item.quantity,
        0
      ),
    [cart]
  );

  const paidAmount = Number(paymentAmount || 0);
  const remainingAmount = Math.max(0, total - paidAmount);

  const filteredProducts = products.filter((product) => {
    const matchesCurrency = product.currency === currency;

    const matchesSearch = product.name
      .toLowerCase()
      .includes(search.toLowerCase());

    return matchesCurrency && matchesSearch;
  });


  async function loadProducts(id: string) {
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, name, selling_price, purchase_price, stock_quantity, currency, sku"
      )
      .eq("company_id", id)
      .order("name");

    if (error) {
      setError("Erreur de chargement des produits : " + error.message);
      return;
    }

    if (id !== activeCompany?.id) return;
    setProducts(data || []);
  }

  async function loadCustomers(id: string) {
    const { data } = await supabase
      .from("customers")
      .select("id, full_name, phone")
      .eq("company_id", id)
      .order("full_name");

    if (id !== activeCompany?.id) return;
    setCustomers(data || []);
  }

  async function loadSales(id: string) {
    const { data, error } = await supabase
      .from("sales")
      .select(
        "id, invoice_number, currency, total_amount, amount_paid, amount_due, status, created_at, customer_id"
      )
      .eq("company_id", id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      setError("Erreur de chargement des ventes : " + error.message);
      return;
    }

    if (id !== activeCompany?.id) return;
    setSales(data || []);
  }

  function addProduct(product: Product) {
    setError("");
    setSuccess("");

    if (Number(product.stock_quantity) <= 0) {
      setError("Ce produit est en rupture de stock.");
      return;
    }

    const existing = cart.find(
      (item) => item.product.id === product.id
    );

    const currentQuantity = existing?.quantity || 0;

    if (currentQuantity + 1 > Number(product.stock_quantity)) {
      setError("Stock insuffisant.");
      return;
    }

    if (existing) {
      setCart(
        cart.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
    } else {
      setCart([...cart, { product, quantity: 1 }]);
    }
  }

  function changeQuantity(productId: string, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 1) return;

    setCart((current) =>
      current.map((item) => {
        if (item.product.id !== productId) return item;

        if (quantity > Number(item.product.stock_quantity)) {
          setError("La quantité dépasse le stock disponible.");
          return item;
        }

        setError("");
        return { ...item, quantity };
      })
    );
  }

  function removeProduct(productId: string) {
    setCart(cart.filter((item) => item.product.id !== productId));
  }

  function clearCart() {
    setCart([]);
    setPaymentAmount("");
    setPaymentReference("");
    setCustomerId("");
    setError("");
  }

  async function validateSale() {
    setError("");
    setSuccess("");

    if (!companyId) {
      setError("Entreprise introuvable.");
      return;
    }

    if (cart.length === 0) {
      setError("Ajoutez au moins un produit.");
      return;
    }

    for (const item of cart) {
      if (item.quantity > Number(item.product.stock_quantity)) {
        setError("Stock insuffisant pour " + item.product.name);
        return;
      }
    }

    if (
      paymentAmount.trim() !== "" &&
      (!Number.isFinite(paidAmount) || paidAmount < 0)
    ) {
      setError("Montant du paiement invalide.");
      return;
    }

    if (paidAmount > total) {
      setError("Le paiement dépasse le montant total.");
      return;
    }

    if (paidAmount > 0 && !paymentMethod) {
      setError("Sélectionnez un moyen de paiement.");
      return;
    }

    if (!activeLocation || activeLocation.company_id !== companyId) {
      setError("Sélectionnez un établissement valide avant d'enregistrer la vente.");
      return;
    }

    setSaving(true);

    const items = cart.map((item) => ({
      product_id: item.product.id,
      quantity: item.quantity,
    }));

    const { data: saleId, error: saleError } =
      await supabase.rpc("create_sale", {
        p_company_id: companyId,
        p_customer_id: customerId || null,
        p_currency: currency,
        p_items: items,
        p_location_id: activeLocation.id,
      });

    if (saleError || !saleId) {
      setError(
        "Impossible d'enregistrer la vente : " +
          (saleError?.message || "Erreur inconnue")
      );
      setSaving(false);
      return;
    }

    if (paidAmount > 0) {
      const { error: paymentError } = await supabase.rpc(
        "record_payment",
        {
          p_company_id: companyId,
          p_sale_id: saleId,
          p_amount: paidAmount,
          p_currency: currency,
          p_payment_method: paymentMethod,
          p_reference: paymentReference || null,
        }
      );

      if (paymentError) {
        setError(
          "La vente a été créée, mais le paiement n'a pas été enregistré : " +
            paymentError.message +
            ". Consultez l'historique avant de recommencer."
        );

        await loadProducts(companyId);
        await loadSales(companyId);
        setSaving(false);
        return;
      }
    }

    setSuccess(
      paidAmount === 0
        ? "Vente enregistrée à crédit avec succès."
        : paidAmount === total
          ? "Vente payée et enregistrée avec succès."
          : "Vente enregistrée avec paiement partiel."
    );

    clearCart();

    await Promise.all([
      loadProducts(companyId),
      loadSales(companyId),
    ]);

    setActiveTab("historique");
    setSaving(false);
  }

  async function openSale(sale: Sale) {
    setSelectedSale(sale);
    setSaleItems([]);
    setSalePayments([]);

    const [itemsResult, paymentsResult] = await Promise.all([
      supabase
        .from("sale_items")
        .select("id, product_name, quantity, unit_price, line_total")
        .eq("sale_id", sale.id)
        .eq("company_id", companyId),

      supabase
        .from("payments")
        .select(
          "id, amount, currency, payment_method, reference, created_at"
        )
        .eq("sale_id", sale.id)
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
    ]);

    if (itemsResult.error) {
      setError(itemsResult.error.message);
    }

    if (paymentsResult.error) {
      setError(paymentsResult.error.message);
    }

    setSaleItems(itemsResult.data || []);
    setSalePayments(paymentsResult.data || []);
    setActiveTab("details");
  }

  async function cancelSale(sale: Sale) {
    const confirmed = window.confirm(
      "Voulez-vous vraiment annuler cette vente ? Les produits seront remis en stock."
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    const { error } = await supabase.rpc("cancel_sale", {
      p_company_id: companyId,
      p_sale_id: sale.id,
    });

    if (error) {
      setError("Impossible d'annuler la vente : " + error.message);
      return;
    }

    setSuccess("Vente annulée et stock restauré.");

    setSelectedSale(null);

    await Promise.all([
      loadProducts(companyId),
      loadSales(companyId),
    ]);

    setActiveTab("historique");
  }

  function money(value: number, curr = currency) {
    return new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2,
    }).format(Number(value || 0)) + " " + curr;
  }

  function dateFormat(value: string) {
    return new Date(value).toLocaleString("fr-FR");
  }

  function customerName(id: string | null) {
    if (!id) return "Client comptant";

    return (
      customers.find((customer) => customer.id === id)?.full_name ||
      "Client"
    );
  }

  function statusLabel(status: string) {
    const labels: Record<string, string> = {
      paid: "Payée",
      partial: "Partiellement payée",
      pending: "En attente",
      cancelled: "Annulée",
    };

    return labels[status] || status;
  }

  function methodLabel(method: string) {
    return (
      paymentMethods.find((item) => item.value === method)?.label ||
      method
    );
  }

  if (loading) {
    return <main style={styles.loading}>Chargement de NextBusiness...</main>;
  }

  return (
    <main style={styles.page}>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #receipt, #receipt * { visibility: visible !important; }
          #receipt {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: black !important;
          }
          .no-print { display: none !important; }
        }
      `}</style>

      <header style={styles.header}>
        <div>
          <div style={styles.brand}>NextBusiness</div>
          <div style={styles.subtitle}>{companyName}</div>
        </div>

        <button
          style={styles.backButton}
          onClick={() => router.push("/dashboard")}
        >
          ← Tableau de bord
        </button>
      </header>

      <section style={styles.hero}>
        <div>
          <p style={styles.eyebrow}>GESTION COMMERCIALE</p>
          <h1 style={styles.title}>Ventes & Caisse</h1>
          <p style={styles.heroText}>
            Gérez vos ventes, vos paiements et vos clients.
          </p>
        </div>

        <div style={styles.heroNumber}>
          <span>Ventes enregistrées</span>
          <strong>{sales.length}</strong>
        </div>
      </section>

      <nav style={styles.tabs} className="no-print">
        <button
          style={activeTab === "caisse" ? styles.activeTab : styles.tab}
          onClick={() => setActiveTab("caisse")}
        >
          Nouvelle vente
        </button>

        <button
          style={activeTab === "historique" ? styles.activeTab : styles.tab}
          onClick={() => setActiveTab("historique")}
        >
          Historique
        </button>

        {selectedSale && (
          <button
            style={activeTab === "details" ? styles.activeTab : styles.tab}
            onClick={() => setActiveTab("details")}
          >
            Détails de vente
          </button>
        )}
      </nav>

      {error && <div style={styles.error}>{error}</div>}
      {success && <div style={styles.success}>{success}</div>}

      {activeTab === "caisse" && (
        <div style={styles.layout}>
          <section style={styles.panel}>
            <div style={styles.panelHeader}>
              <h2 style={styles.heading}>Catalogue des produits</h2>

              <select
                style={styles.currencySelect}
                value={currency}
                onChange={(event) => {
                  setCurrency(event.target.value);
                  setCart([]);
                  setPaymentAmount("");
                }}
              >
                <option value="CDF">CDF</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <input
              style={styles.search}
              placeholder="Rechercher un produit..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <div style={styles.productGrid}>
              {filteredProducts.map((product) => (
                <button
                  key={product.id}
                  style={styles.productCard}
                  onClick={() => addProduct(product)}
                >
                  <span style={styles.productIcon}>▦</span>
                  <strong>{product.name}</strong>
                  <span style={styles.productPrice}>
                    {money(Number(product.selling_price), currency)}
                  </span>
                  <span style={styles.productStock}>
                    Stock : {product.stock_quantity}
                  </span>
                </button>
              ))}
            </div>

            {filteredProducts.length === 0 && (
              <p style={styles.empty}>
                Aucun produit disponible dans cette devise.
              </p>
            )}
          </section>

          <section style={styles.panel}>
            <h2 style={styles.heading}>Panier de vente</h2>

            <label style={styles.label}>Client</label>

            <select
              style={styles.input}
              value={customerId}
              onChange={(event) => setCustomerId(event.target.value)}
            >
              <option value="">Client comptant / Sans client</option>

              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.full_name}
                  {customer.phone ? " — " + customer.phone : ""}
                </option>
              ))}
            </select>

            <div style={styles.cart}>
              {cart.length === 0 ? (
                <p style={styles.empty}>
                  Sélectionnez des produits pour commencer.
                </p>
              ) : (
                cart.map((item) => (
                  <div key={item.product.id} style={styles.cartItem}>
                    <div style={{ flex: 1 }}>
                      <strong>{item.product.name}</strong>

                      <div style={styles.muted}>
                        {money(
                          Number(item.product.selling_price),
                          currency
                        )}{" "}
                        / unité
                      </div>
                    </div>

                    <input
                      type="number"
                      min="1"
                      max={item.product.stock_quantity}
                      value={item.quantity}
                      style={styles.quantityInput}
                      onChange={(event) =>
                        changeQuantity(
                          item.product.id,
                          Number(event.target.value)
                        )
                      }
                    />

                    <button
                      style={styles.remove}
                      onClick={() => removeProduct(item.product.id)}
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>

            <div style={styles.totalBox}>
              <span>Total à payer</span>
              <strong>{money(total, currency)}</strong>
            </div>

            <h3 style={styles.subheading}>Informations de paiement</h3>

            <label style={styles.label}>Montant reçu</label>

            <input
              style={styles.input}
              type="number"
              min="0"
              step="0.01"
              placeholder="0 = vente à crédit"
              value={paymentAmount}
              onChange={(event) => setPaymentAmount(event.target.value)}
            />

            <div style={styles.quickAmounts}>
              <button
                style={styles.quickButton}
                onClick={() => setPaymentAmount(String(total))}
              >
                Payer tout
              </button>

              <button
                style={styles.quickButton}
                onClick={() => setPaymentAmount("0")}
              >
                À crédit
              </button>

              <button
                style={styles.quickButton}
                onClick={() => setPaymentAmount(String(total / 2))}
              >
                50 %
              </button>
            </div>

            {paidAmount > 0 && (
              <>
                <label style={styles.label}>Mode de paiement</label>

                <select
                  style={styles.input}
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(event.target.value)
                  }
                >
                  {paymentMethods.map((method) => (
                    <option key={method.value} value={method.value}>
                      {method.label}
                    </option>
                  ))}
                </select>

                <label style={styles.label}>
                  Référence de transaction (facultatif)
                </label>

                <input
                  style={styles.input}
                  placeholder="Numéro de transaction..."
                  value={paymentReference}
                  onChange={(event) =>
                    setPaymentReference(event.target.value)
                  }
                />
              </>
            )}

            <div style={styles.paymentSummary}>
              <div>
                <span>Reçu</span>
                <strong>{money(paidAmount, currency)}</strong>
              </div>

              <div>
                <span>Reste à payer</span>
                <strong>{money(remainingAmount, currency)}</strong>
              </div>
            </div>

            <button
              style={{
                ...styles.primaryButton,
                opacity: saving || cart.length === 0 ? 0.6 : 1,
              }}
              onClick={validateSale}
              disabled={saving || cart.length === 0}
            >
              {saving ? "Enregistrement..." : "Valider la vente"}
            </button>

            <button style={styles.clearButton} onClick={clearCart}>
              Vider le panier
            </button>
          </section>
        </div>
      )}

      {activeTab === "historique" && (
        <section style={styles.panel}>
          <div style={styles.panelHeader}>
            <h2 style={styles.heading}>Historique des ventes</h2>

            <button
              style={styles.refreshButton}
              onClick={() => loadSales(companyId)}
            >
              Actualiser
            </button>
          </div>

          {sales.length === 0 ? (
            <p style={styles.empty}>Aucune vente enregistrée.</p>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th>Facture</th>
                    <th>Date</th>
                    <th>Client</th>
                    <th>Total</th>
                    <th>Payé</th>
                    <th>Reste</th>
                    <th>Statut</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {sales.map((sale) => (
                    <tr key={sale.id}>
                      <td>
                        {sale.invoice_number || sale.id.slice(0, 8)}
                      </td>
                      <td>{dateFormat(sale.created_at)}</td>
                      <td>{customerName(sale.customer_id)}</td>
                      <td>
                        {money(Number(sale.total_amount), sale.currency)}
                      </td>
                      <td>
                        {money(Number(sale.amount_paid), sale.currency)}
                      </td>
                      <td>
                        {money(Number(sale.amount_due), sale.currency)}
                      </td>
                      <td>
                        <span
                          style={{
                            ...styles.status,
                            background:
                              sale.status === "paid"
                                ? "#E5F8EC"
                                : sale.status === "cancelled"
                                  ? "#FFE9E9"
                                  : "#FFF4D9",
                            color:
                              sale.status === "paid"
                                ? "#168344"
                                : sale.status === "cancelled"
                                  ? "#C62828"
                                  : "#A36A00",
                          }}
                        >
                          {statusLabel(sale.status)}
                        </span>
                      </td>
                      <td>
                        <button
                          style={styles.detailButton}
                          onClick={() => openSale(sale)}
                        >
                          Voir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === "details" && selectedSale && (
        <section style={styles.panel}>
          <div className="no-print" style={styles.panelHeader}>
            <h2 style={styles.heading}>Détails de la vente</h2>

            <button
              style={styles.refreshButton}
              onClick={() => setActiveTab("historique")}
            >
              Retour
            </button>
          </div>

          <div id="receipt" style={styles.receipt}>
            <div style={styles.receiptHeader}>
              <h1 style={styles.receiptBrand}>NextBusiness</h1>
              <h2>{companyName}</h2>
              <p>REÇU DE VENTE</p>
            </div>

            <div style={styles.receiptInfo}>
              <p>
                <strong>Facture :</strong>{" "}
                {selectedSale.invoice_number || selectedSale.id}
              </p>

              <p>
                <strong>Date :</strong>{" "}
                {dateFormat(selectedSale.created_at)}
              </p>

              <p>
                <strong>Client :</strong>{" "}
                {customerName(selectedSale.customer_id)}
              </p>

              <p>
                <strong>Statut :</strong>{" "}
                {statusLabel(selectedSale.status)}
              </p>
            </div>

            <h3>Articles vendus</h3>

            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Qté</th>
                  <th>Prix unitaire</th>
                  <th>Total</th>
                </tr>
              </thead>

              <tbody>
                {saleItems.map((item) => (
                  <tr key={item.id}>
                    <td>{item.product_name}</td>
                    <td>{item.quantity}</td>
                    <td>
                      {money(
                        Number(item.unit_price),
                        selectedSale.currency
                      )}
                    </td>
                    <td>
                      {money(
                        Number(item.line_total),
                        selectedSale.currency
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={styles.receiptTotals}>
              <p>
                Montant total :{" "}
                <strong>
                  {money(
                    Number(selectedSale.total_amount),
                    selectedSale.currency
                  )}
                </strong>
              </p>

              <p>
                Montant payé :{" "}
                <strong>
                  {money(
                    Number(selectedSale.amount_paid),
                    selectedSale.currency
                  )}
                </strong>
              </p>

              <p>
                Reste à payer :{" "}
                <strong>
                  {money(
                    Number(selectedSale.amount_due),
                    selectedSale.currency
                  )}
                </strong>
              </p>
            </div>

            <h3>Paiements enregistrés</h3>

            {salePayments.length === 0 ? (
              <p>Aucun paiement enregistré.</p>
            ) : (
              salePayments.map((payment) => (
                <div key={payment.id} style={styles.paymentRow}>
                  <span>{methodLabel(payment.payment_method)}</span>
                  <strong>
                    {money(Number(payment.amount), payment.currency)}
                  </strong>
                  <span>{dateFormat(payment.created_at)}</span>
                </div>
              ))
            )}

            <p style={styles.thanks}>
              Merci pour votre confiance.
            </p>
          </div>

          <div className="no-print" style={styles.actionRow}>
            <button
              style={styles.primaryButton}
              onClick={() => window.print()}
            >
              Imprimer le reçu
            </button>

            {selectedSale.status !== "cancelled" &&
              Number(selectedSale.amount_paid) === 0 && (
                <button
                  style={styles.cancelSaleButton}
                  onClick={() => cancelSale(selectedSale)}
                >
                  Annuler cette vente
                </button>
              )}
          </div>
        </section>
      )}
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#F3F6FC",
    color: "#101B3F",
    padding: "22px 16px 50px",
    fontFamily: "Arial, sans-serif",
  },
  loading: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    color: "#2563FF",
  },
  header: {
    maxWidth: 1250,
    margin: "0 auto 25px",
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
  subtitle: {
    fontSize: 13,
    color: "#718096",
    marginTop: 5,
  },
  backButton: {
    padding: "11px 16px",
    background: "#FFFFFF",
    border: "1px solid #DCE3EF",
    borderRadius: 9,
    color: "#2563FF",
    fontWeight: 700,
  },
  hero: {
    maxWidth: 1250,
    margin: "0 auto 22px",
    background: "#101B3F",
    color: "#FFFFFF",
    padding: 25,
    borderRadius: 16,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 15,
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 2,
    color: "#91B2FF",
    fontWeight: 800,
  },
  title: {
    fontSize: 29,
    margin: "8px 0",
  },
  heroText: {
    color: "#CCD6ED",
    fontSize: 14,
  },
  heroNumber: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    background: "#1B2C57",
    padding: "15px 22px",
    borderRadius: 12,
    color: "#C9D7F5",
    fontSize: 12,
  },
  heading: {
    fontSize: 19,
    margin: 0,
  },
  tabs: {
    maxWidth: 1250,
    margin: "0 auto 20px",
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },
  tab: {
    padding: "12px 18px",
    border: "1px solid #DCE3EF",
    background: "#FFFFFF",
    borderRadius: 9,
    color: "#718096",
    fontWeight: 700,
  },
  activeTab: {
    padding: "12px 18px",
    border: 0,
    background: "#2563FF",
    borderRadius: 9,
    color: "#FFFFFF",
    fontWeight: 700,
  },
  layout: {
    maxWidth: 1250,
    margin: "0 auto",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.1fr) minmax(320px, 0.9fr)",
    gap: 20,
    alignItems: "start",
  },
  panel: {
    maxWidth: 1250,
    margin: "0 auto 20px",
    background: "#FFFFFF",
    padding: 22,
    borderRadius: 15,
    boxShadow: "0 5px 20px rgba(16,27,63,0.04)",
    minWidth: 0,
  },
  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 18,
  },
  currencySelect: {
    padding: 11,
    border: "1px solid #DCE3EF",
    borderRadius: 8,
    background: "#FFFFFF",
    fontWeight: 700,
  },
  search: {
    width: "100%",
    padding: 14,
    border: "1px solid #DCE3EF",
    borderRadius: 9,
    fontSize: 14,
    boxSizing: "border-box",
    marginBottom: 17,
  },
  productGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
    gap: 12,
  },
  productCard: {
    minHeight: 145,
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
    textAlign: "left",
    background: "#F8FAFF",
    border: "1px solid #E6ECF6",
    borderRadius: 11,
    padding: 13,
    color: "#101B3F",
  },
  productIcon: {
    background: "#E5EDFF",
    color: "#2563FF",
    padding: 9,
    borderRadius: 8,
    fontSize: 18,
  },
  productPrice: {
    fontWeight: 800,
    color: "#2563FF",
    fontSize: 13,
  },
  productStock: {
    color: "#718096",
    fontSize: 12,
  },
  empty: {
    padding: 20,
    textAlign: "center",
    color: "#8793A8",
    fontSize: 14,
  },
  label: {
    display: "block",
    fontWeight: 700,
    fontSize: 13,
    margin: "15px 0 8px",
  },
  input: {
    width: "100%",
    padding: 12,
    border: "1px solid #DCE3EF",
    borderRadius: 8,
    fontSize: 14,
    boxSizing: "border-box",
    background: "#FFFFFF",
  },
  cart: {
    marginTop: 15,
    borderTop: "1px solid #EDF0F5",
  },
  cartItem: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "13px 0",
    borderBottom: "1px solid #EDF0F5",
  },
  muted: {
    fontSize: 12,
    color: "#718096",
    marginTop: 5,
  },
  quantityInput: {
    width: 58,
    padding: 8,
    border: "1px solid #DCE3EF",
    borderRadius: 7,
  },
  remove: {
    border: 0,
    borderRadius: 7,
    background: "#FFECEC",
    color: "#D93636",
    fontSize: 21,
    width: 32,
    height: 32,
  },
  totalBox: {
    marginTop: 18,
    padding: 17,
    background: "#F0F5FF",
    borderRadius: 10,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 16,
    fontWeight: 700,
  },
  subheading: {
    fontSize: 15,
    marginTop: 25,
  },
  quickAmounts: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap",
    marginTop: 9,
  },
  quickButton: {
    padding: "8px 11px",
    border: "1px solid #DCE3EF",
    background: "#F8FAFF",
    color: "#2563FF",
    borderRadius: 7,
    fontSize: 12,
    fontWeight: 700,
  },
  paymentSummary: {
    background: "#F8FAFF",
    padding: 14,
    borderRadius: 9,
    margin: "18px 0",
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },
  primaryButton: {
    width: "100%",
    padding: 15,
    border: 0,
    borderRadius: 9,
    background: "#2563FF",
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: 800,
  },
  clearButton: {
    width: "100%",
    padding: 12,
    marginTop: 9,
    background: "#FFFFFF",
    border: "1px solid #DCE3EF",
    borderRadius: 9,
    color: "#718096",
    fontWeight: 700,
  },
  error: {
    maxWidth: 1250,
    margin: "0 auto 15px",
    padding: 13,
    background: "#FFF0F0",
    color: "#C62828",
    borderRadius: 9,
  },
  success: {
    maxWidth: 1250,
    margin: "0 auto 15px",
    padding: 13,
    background: "#E7F8EE",
    color: "#168344",
    borderRadius: 9,
  },
  tableWrap: {
    width: "100%",
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
    textAlign: "left",
  },
  status: {
    display: "inline-block",
    padding: "6px 9px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  detailButton: {
    padding: "8px 12px",
    background: "#E5EDFF",
    border: 0,
    borderRadius: 7,
    color: "#2563FF",
    fontWeight: 700,
  },
  refreshButton: {
    padding: "10px 14px",
    background: "#E5EDFF",
    color: "#2563FF",
    border: 0,
    borderRadius: 8,
    fontWeight: 700,
  },
  receipt: {
    maxWidth: 850,
    margin: "20px auto",
    padding: 25,
    border: "1px solid #E1E5ED",
    borderRadius: 10,
    background: "#FFFFFF",
    color: "#101B3F",
  },
  receiptHeader: {
    textAlign: "center",
    borderBottom: "1px dashed #AAB3C2",
    paddingBottom: 15,
  },
  receiptBrand: {
    color: "#2563FF",
    fontSize: 27,
  },
  receiptInfo: {
    padding: "15px 0",
    fontSize: 13,
  },
  receiptTotals: {
    marginTop: 20,
    borderTop: "1px solid #DCE3EF",
    paddingTop: 12,
  },
  paymentRow: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
    padding: "10px 0",
    borderBottom: "1px solid #EDF0F5",
    fontSize: 12,
  },
  thanks: {
    textAlign: "center",
    marginTop: 30,
    fontWeight: 700,
  },
  actionRow: {
    maxWidth: 850,
    margin: "15px auto",
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 12,
  },
  cancelSaleButton: {
    padding: 14,
    border: 0,
    borderRadius: 9,
    background: "#FFECEC",
    color: "#C62828",
    fontWeight: 800,
  },
};
