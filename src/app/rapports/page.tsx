"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { exportReportExcel, exportReportPdf } from "@/lib/reportExports";
import { useBusiness } from "@/contexts/BusinessContext";

type Row = Record<string, any>;
type Currency = "CDF" | "USD";
type Period = "7" | "30" | "90" | "365" | "all";

const number = (value: any) => Number(value || 0);

function money(value: number, currency: Currency) {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value) + " " + currency;
}

function dateText(value: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fr-FR");
}

function startDate(period: Period) {
  if (period === "all") return null;

  const date = new Date();
  date.setDate(date.getDate() - Number(period));
  return date;
}

function inPeriod(value: string, period: Period) {
  const start = startDate(period);
  return !start || new Date(value) >= start;
}

function sum(rows: Row[], field: string) {
  return rows.reduce((total, row) => total + number(row[field]), 0);
}

export default function ReportsPage() {
  const { activeCompany, loading: businessLoading } = useBusiness();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [period, setPeriod] = useState<Period>("30");
  const [currency, setCurrency] = useState<Currency>("CDF");
  const [tab, setTab] = useState("overview");
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
  const [exportError, setExportError] = useState("");

  const [products, setProducts] = useState<Row[]>([]);
  const [sales, setSales] = useState<Row[]>([]);
  const [saleItems, setSaleItems] = useState<Row[]>([]);
  const [payments, setPayments] = useState<Row[]>([]);
  const [expenses, setExpenses] = useState<Row[]>([]);
  const [purchases, setPurchases] = useState<Row[]>([]);
  const [purchaseItems, setPurchaseItems] = useState<Row[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<Row[]>([]);
  const [movements, setMovements] = useState<Row[]>([]);

  const canReadSales = ["owner", "admin", "cashier"].includes(role);
  const canReadExpenses = ["owner", "admin"].includes(role);

  const loadData = useCallback(async () => {
    if (!activeCompany) { setCompanyName(""); setProducts([]); setSales([]); setSaleItems([]); setPayments([]); setExpenses([]); setPurchases([]); setPurchaseItems([]); setSupplierPayments([]); setMovements([]); setLoading(false); return; }
    const company = activeCompany;
    setTab("overview"); setExportError(""); setLoading(true);
    setError("");

    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Veuillez vous connecter pour consulter les rapports.");
      setRole(company.role);
      const companyId = company.id;
      const role = company.role;

      const companyQuery = supabase
        .from("companies")
        .select("name")
        .eq("id", companyId)
        .maybeSingle();

      const productsQuery = supabase
        .from("products")
        .select("*")
        .eq("company_id", companyId)
        .limit(1000);

      const movementsQuery = supabase
        .from("stock_movements")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false })
        .limit(1000);

      const purchasesQuery = supabase
        .from("purchases")
        .select("*")
        .eq("company_id", companyId)
        .order("purchase_date", { ascending: false })
        .limit(1000);

      const purchaseItemsQuery = supabase
        .from("purchase_items")
        .select("*")
        .eq("company_id", companyId)
        .limit(2000);

      const supplierPaymentsQuery = supabase
        .from("supplier_payments")
        .select("*")
        .eq("company_id", companyId)
        .order("paid_at", { ascending: false })
        .limit(1000);

      const salesQuery = ["owner", "admin", "cashier"].includes(role)
        ? supabase
            .from("sales")
            .select("*")
            .eq("company_id", companyId)
            .order("created_at", { ascending: false })
            .limit(1000)
        : Promise.resolve({ data: [], error: null } as any);

      const saleItemsQuery = ["owner", "admin", "cashier"].includes(role)
        ? supabase
            .from("sale_items")
            .select("*")
            .eq("company_id", companyId)
            .limit(2000)
        : Promise.resolve({ data: [], error: null } as any);

      const paymentsQuery = ["owner", "admin", "cashier"].includes(role)
        ? supabase
            .from("payments")
            .select("*")
            .eq("company_id", companyId)
            .order("created_at", { ascending: false })
            .limit(1000)
        : Promise.resolve({ data: [], error: null } as any);

      const expensesQuery = ["owner", "admin"].includes(role)
        ? supabase
            .from("expenses")
            .select("*")
            .eq("company_id", companyId)
            .order("expense_date", { ascending: false })
            .limit(1000)
        : Promise.resolve({ data: [], error: null } as any);

      const results = await Promise.all([
        companyQuery,
        productsQuery,
        movementsQuery,
        purchasesQuery,
        purchaseItemsQuery,
        supplierPaymentsQuery,
        salesQuery,
        saleItemsQuery,
        paymentsQuery,
        expensesQuery,
      ]);

      if (company.id !== activeCompany?.id) return;

      for (const result of results) {
        if (result.error) throw result.error;
      }

      setCompanyName(results[0].data?.name || "Mon entreprise");
      setProducts(results[1].data || []);
      setMovements(results[2].data || []);
      setPurchases(results[3].data || []);
      setPurchaseItems(results[4].data || []);
      setSupplierPayments(results[5].data || []);
      setSales(results[6].data || []);
      setSaleItems(results[7].data || []);
      setPayments(results[8].data || []);
      setExpenses(results[9].data || []);
    } catch (err: any) {
      setError(err.message || "Impossible de charger les rapports.");
    } finally {
      setLoading(false);
    }
  }, [activeCompany?.id, activeCompany?.role]);

  useEffect(() => {
    if (!businessLoading) void loadData();
  }, [loadData, businessLoading]);

  const report = useMemo(() => {
    const validSales = sales.filter(
      (item) =>
        item.status !== "cancelled" &&
        inPeriod(item.created_at, period)
    );

    const validPayments = payments.filter((item) =>
      inPeriod(item.created_at, period)
    );

    const validExpenses = expenses.filter((item) =>
      inPeriod(item.expense_date, period)
    );

    const validPurchases = purchases.filter((item) =>
      inPeriod(item.purchase_date, period)
    );

    const validSupplierPayments = supplierPayments.filter((item) =>
      inPeriod(item.paid_at, period)
    );

    const selectedSales = validSales.filter(
      (item) => item.currency === currency
    );

    const selectedPayments = validPayments.filter(
      (item) => item.currency === currency
    );

    const selectedExpenses = validExpenses.filter(
      (item) => item.currency === currency
    );

    const selectedPurchases = validPurchases.filter(
      (item) => item.currency === currency
    );

    const selectedSupplierPayments = validSupplierPayments.filter(
      (item) => item.currency === currency
    );

    const revenue = sum(selectedSales, "total_amount");
    const collected = sum(selectedPayments, "amount");
    const expensesTotal = sum(selectedExpenses, "amount");
    const purchasesTotal = sum(selectedPurchases, "total_amount");
    const supplierPaid = sum(selectedSupplierPayments, "amount");

    const receivables = sum(
      sales.filter(
        (item) =>
          item.currency === currency &&
          item.status !== "cancelled"
      ),
      "amount_due"
    );

    const payables = sum(
      purchases.filter((item) => item.currency === currency),
      "amount_due"
    );

    const selectedItems = saleItems.filter((item) => {
      const sale = validSales.find((s) => s.id === item.sale_id);
      return sale && sale.currency === currency;
    });

    const quantitySold = sum(selectedItems, "quantity");

    const grossMargin = selectedItems.reduce(
      (total, item) =>
        total +
        (number(item.unit_price) - number(item.purchase_price)) *
          number(item.quantity),
      0
    );

    const averageBasket =
      selectedSales.length > 0 ? revenue / selectedSales.length : 0;

    const selectedProducts = products.filter(
      (item) => item.currency === currency
    );

    const stockValue = selectedProducts.reduce(
      (total, item) =>
        total + number(item.purchase_price) * number(item.stock_quantity),
      0
    );

    const lowStock = selectedProducts.filter(
      (item) => number(item.stock_quantity) <= number(item.min_stock)
    );

    const outOfStock = selectedProducts.filter(
      (item) => number(item.stock_quantity) <= 0
    );

    const ranking = new Map<string, Row>();

    for (const item of selectedItems) {
      const key = item.product_id || item.product_name;

      const current = ranking.get(key) || {
        name: item.product_name || "Produit",
        quantity: 0,
        revenue: 0,
      };

      current.quantity += number(item.quantity);
      current.revenue += number(item.line_total);

      ranking.set(key, current);
    }

    const topProducts = [...ranking.values()]
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    const movementPeriod = movements.filter((item) =>
      inPeriod(item.created_at, period)
    );

    const stockIn = sum(
      movementPeriod.filter((item) => item.movement_type === "IN"),
      "quantity"
    );

    const stockOut = sum(
      movementPeriod.filter((item) => item.movement_type === "OUT"),
      "quantity"
    );

    const chart = Array.from({ length: 7 }, (_, index) => {
      const now = new Date();
      const start = startDate(period);

      const base = start || new Date(now.getFullYear(), 0, 1);

      const from = new Date(
        base.getTime() +
          ((now.getTime() - base.getTime()) / 7) * index
      );

      const to = new Date(
        base.getTime() +
          ((now.getTime() - base.getTime()) / 7) * (index + 1)
      );

      const value = selectedPayments
        .filter((item) => {
          const date = new Date(item.created_at);
          return date >= from && (index === 6 ? date <= now : date < to);
        })
        .reduce((total, item) => total + number(item.amount), 0);

      return {
        label: "P" + (index + 1),
        value,
      };
    });

    const cashMovement =
      collected - expensesTotal - supplierPaid;

    return {
      revenue,
      collected,
      expensesTotal,
      purchasesTotal,
      supplierPaid,
      receivables,
      payables,
      averageBasket,
      quantitySold,
      grossMargin,
      stockValue,
      lowStock,
      outOfStock,
      topProducts,
      stockIn,
      stockOut,
      salesCount: selectedSales.length,
      chart,
      cashMovement,
      expensesCount: selectedExpenses.length,
      purchasesCount: selectedPurchases.length,
    };
  }, [
    sales,
    saleItems,
    payments,
    expenses,
    purchases,
    supplierPayments,
    products,
    movements,
    period,
    currency,
  ]);

  const periodLabel =
    period === "all" ? "Depuis le début" :
    period === "365" ? "12 derniers mois" :
    `${period} derniers jours`;

  const exportData = () => {
    const validSales = sales.filter(
      (item) =>
        item.status !== "cancelled" &&
        inPeriod(item.created_at, period) &&
        item.currency === currency
    );

    const saleIds = new Set(validSales.map((item) => item.id));

    const validPurchases = purchases.filter(
      (item) =>
        inPeriod(item.purchase_date, period) &&
        item.currency === currency
    );

    const purchaseIds = new Set(validPurchases.map((item) => item.id));

    const selectedProducts = products.filter(
      (item) => item.currency === currency
    );

    const productIds = new Set(selectedProducts.map((item) => item.id));

    return {
      companyName,
      periodLabel,
      currency,
      role,
      generatedAt: new Date().toLocaleString("fr-FR"),
      report,
      sales: canReadSales ? validSales : [],
      saleItems: canReadSales
        ? saleItems.filter((item) => saleIds.has(item.sale_id))
        : [],
      products: selectedProducts,
      movements: movements.filter(
        (item) =>
          productIds.has(item.product_id) &&
          inPeriod(item.created_at, period)
      ),
      payments: canReadSales
        ? payments.filter(
            (item) =>
              item.currency === currency &&
              inPeriod(item.created_at, period)
          )
        : [],
      expenses: canReadExpenses
        ? expenses.filter(
            (item) =>
              item.currency === currency &&
              inPeriod(item.expense_date, period)
          )
        : [],
      purchases: validPurchases,
      purchaseItems: purchaseItems.filter(
        (item) => purchaseIds.has(item.purchase_id)
      ),
      supplierPayments: supplierPayments.filter(
        (item) =>
          item.currency === currency &&
          inPeriod(item.paid_at, period)
      ),
    };
  };

  const handleExport = async (format: "pdf" | "excel") => {
    setExporting(format);
    setExportError("");

    try {
      const data = exportData();

      if (format === "pdf") {
        await exportReportPdf(data);
      } else {
        await exportReportExcel(data);
      }
    } catch (err: any) {
      console.error("Erreur export rapport :", err);
      setExportError(
        err?.message || "Impossible de générer le fichier."
      );
    } finally {
      setExporting(null);
    }
  };

  const maxChart = Math.max(
    ...report.chart.map((item) => item.value),
    1
  );

  const tabs = [
    ["overview", "Vue générale"],
    ["sales", "Ventes"],
    ["products", "Produits"],
    ["stock", "Stock"],
    ["finance", "Finances"],
    ["suppliers", "Fournisseurs"],
  ];

  if (loading) {
    return (
      <div className="reports-page">
        <div className="loading">Chargement des rapports...</div>
        <style jsx>{styles}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div className="reports-page">
        <div className="error-box">
          <h2>Impossible de charger les rapports</h2>
          <p>{error}</p>
          <button onClick={loadData}>Réessayer</button>
        </div>
        <style jsx>{styles}</style>
      </div>
    );
  }

  return (
    <div className="reports-page">
      <header className="page-header">
        <div>
          <div className="eyebrow">PILOTAGE DE L'ENTREPRISE</div>
          <h1>Rapports et statistiques</h1>
          <p>{companyName} · Analyse de vos performances</p>
        </div>

        <div className="header-actions">
          <button
            className="export-button pdf-button"
            onClick={() => handleExport("pdf")}
            disabled={exporting !== null}
          >
            {exporting === "pdf" ? "Génération..." : "Exporter PDF"}
          </button>

          <button
            className="export-button excel-button"
            onClick={() => handleExport("excel")}
            disabled={exporting !== null}
          >
            {exporting === "excel" ? "Génération..." : "Exporter Excel"}
          </button>

          <button className="refresh-button" onClick={loadData}>
            ↻ Actualiser
          </button>
        </div>
      </header>

      {exportError && (
        <div className="export-error" role="alert">
          {exportError}
        </div>
      )}

      <section className="filters">
        <div>
          <label>Période d'analyse</label>
          <select
            value={period}
            onChange={(event) =>
              setPeriod(event.target.value as Period)
            }
          >
            <option value="7">7 derniers jours</option>
            <option value="30">30 derniers jours</option>
            <option value="90">90 derniers jours</option>
            <option value="365">12 derniers mois</option>
            <option value="all">Depuis le début</option>
          </select>
        </div>

        <div>
          <label>Devise d'analyse</label>
          <select
            value={currency}
            onChange={(event) =>
              setCurrency(event.target.value as Currency)
            }
          >
            <option value="CDF">Franc congolais (CDF)</option>
            <option value="USD">Dollar américain (USD)</option>
          </select>
        </div>
      </section>

      <nav className="report-tabs">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "selected" : ""}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <>
          <section className="metrics">
            <Metric
              label="Chiffre d'affaires"
              value={money(report.revenue, currency)}
              detail="Ventes non annulées"
              icon="↗"
            />
            <Metric
              label="Encaissements"
              value={money(report.collected, currency)}
              detail="Paiements reçus"
              icon="◆"
            />
            <Metric
              label="Dépenses"
              value={
                canReadExpenses
                  ? money(report.expensesTotal, currency)
                  : "Accès limité"
              }
              detail="Dépenses enregistrées"
              icon="−"
            />
            <Metric
              label="Mouvement net"
              value={
                canReadExpenses
                  ? money(report.cashMovement, currency)
                  : "Accès limité"
              }
              detail="Encaissements − sorties suivies"
              icon="◈"
            />
          </section>

          <section className="grid-two">
            <div className="panel">
              <h2>Évolution des encaissements</h2>
              <p className="muted">
                Répartition indicative sur la période sélectionnée
              </p>

              <div className="chart">
                {report.chart.map((item) => (
                  <div className="chart-column" key={item.label}>
                    <div className="bar-area">
                      <div
                        className="bar"
                        style={{
                          height:
                            (item.value / maxChart) * 100 + "%",
                        }}
                        title={money(item.value, currency)}
                      />
                    </div>
                    <span>{item.label}</span>
                    <small>
                      {new Intl.NumberFormat("fr-FR", {
                        notation: "compact",
                      }).format(item.value)}
                    </small>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h2>Indicateurs commerciaux</h2>
              <Stat
                label="Nombre de ventes"
                value={String(report.salesCount)}
              />
              <Stat
                label="Panier moyen"
                value={money(report.averageBasket, currency)}
              />
              <Stat
                label="Quantités vendues"
                value={String(report.quantitySold)}
              />
              <Stat
                label="Marge brute estimée"
                value={money(report.grossMargin, currency)}
              />
            </div>
          </section>

          <section className="grid-two">
            <div className="panel">
              <h2>Situation du stock</h2>
              <Stat
                label="Valeur d'achat estimée"
                value={money(report.stockValue, currency)}
              />
              <Stat
                label="Produits en stock faible"
                value={String(report.lowStock.length)}
              />
              <Stat
                label="Produits en rupture"
                value={String(report.outOfStock.length)}
              />
              <Stat
                label="Entrées de stock"
                value={String(report.stockIn)}
              />
              <Stat
                label="Sorties de stock"
                value={String(report.stockOut)}
              />
            </div>

            <div className="panel">
              <h2>Situation financière</h2>
              <Stat
                label="Créances clients"
                value={money(report.receivables, currency)}
              />
              <Stat
                label="Dettes fournisseurs"
                value={money(report.payables, currency)}
              />
              <Stat
                label="Paiements fournisseurs"
                value={money(report.supplierPaid, currency)}
              />
              <Stat
                label="Achats de la période"
                value={money(report.purchasesTotal, currency)}
              />
            </div>
          </section>
        </>
      )}

      {tab === "sales" && (
        <section className="panel">
          <h2>Analyse commerciale</h2>
          <div className="metrics compact">
            <Metric
              label="Chiffre d'affaires"
              value={money(report.revenue, currency)}
            />
            <Metric
              label="Nombre de ventes"
              value={String(report.salesCount)}
            />
            <Metric
              label="Panier moyen"
              value={money(report.averageBasket, currency)}
            />
            <Metric
              label="Encaissements"
              value={money(report.collected, currency)}
            />
          </div>

          <h3>Performance des ventes</h3>
          <Stat
            label="Montant restant dû par les clients"
            value={money(report.receivables, currency)}
          />
          <Stat
            label="Quantités vendues"
            value={String(report.quantitySold)}
          />
          <Stat
            label="Marge brute estimée"
            value={money(report.grossMargin, currency)}
          />
        </section>
      )}

      {tab === "products" && (
        <section className="panel">
          <h2>Classement des produits</h2>
          {report.topProducts.length === 0 ? (
            <Empty message="Aucune vente enregistrée sur cette période." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Quantité vendue</th>
                    <th>Montant des ventes</th>
                  </tr>
                </thead>
                <tbody>
                  {report.topProducts.map((item, index) => (
                    <tr key={item.name + index}>
                      <td>
                        <strong>{item.name}</strong>
                      </td>
                      <td>{item.quantity}</td>
                      <td>{money(item.revenue, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "stock" && (
        <>
          <section className="metrics">
            <Metric
              label="Valeur estimée du stock"
              value={money(report.stockValue, currency)}
            />
            <Metric
              label="Produits en stock faible"
              value={String(report.lowStock.length)}
            />
            <Metric
              label="Produits en rupture"
              value={String(report.outOfStock.length)}
            />
          </section>

          <section className="panel">
            <h2>Produits nécessitant une attention</h2>
            {report.lowStock.length === 0 ? (
              <Empty message="Aucune alerte de stock." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Produit</th>
                      <th>Stock actuel</th>
                      <th>Stock minimum</th>
                      <th>État</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.lowStock.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{number(item.stock_quantity)}</td>
                        <td>{number(item.min_stock)}</td>
                        <td>
                          <span
                            className={
                              number(item.stock_quantity) <= 0
                                ? "badge danger"
                                : "badge warning"
                            }
                          >
                            {number(item.stock_quantity) <= 0
                              ? "Rupture"
                              : "Stock faible"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {tab === "finance" && (
        <>
          <section className="metrics">
            <Metric
              label="Encaissements"
              value={money(report.collected, currency)}
            />
            <Metric
              label="Dépenses"
              value={
                canReadExpenses
                  ? money(report.expensesTotal, currency)
                  : "Accès limité"
              }
            />
            <Metric
              label="Paiements fournisseurs"
              value={money(report.supplierPaid, currency)}
            />
            <Metric
              label="Mouvement net suivi"
              value={
                canReadExpenses
                  ? money(report.cashMovement, currency)
                  : "Accès limité"
              }
            />
          </section>

          <section className="panel">
            <h2>Situation financière</h2>
            <Stat
              label="Créances clients"
              value={money(report.receivables, currency)}
            />
            <Stat
              label="Dettes fournisseurs"
              value={money(report.payables, currency)}
            />
            <Stat
              label="Marge brute estimée sur les ventes"
              value={money(report.grossMargin, currency)}
            />
            {!canReadExpenses && (
              <p className="notice">
                Les détails des dépenses sont réservés aux propriétaires
                et administrateurs.
              </p>
            )}
          </section>
        </>
      )}

      {tab === "suppliers" && (
        <>
          <section className="metrics">
            <Metric
              label="Achats sur la période"
              value={money(report.purchasesTotal, currency)}
            />
            <Metric
              label="Nombre d'achats"
              value={String(report.purchasesCount)}
            />
            <Metric
              label="Paiements fournisseurs"
              value={money(report.supplierPaid, currency)}
            />
            <Metric
              label="Dettes restantes"
              value={money(report.payables, currency)}
            />
          </section>

          <section className="panel">
            <h2>Suivi des fournisseurs</h2>
            <Stat
              label="Total des achats"
              value={money(report.purchasesTotal, currency)}
            />
            <Stat
              label="Règlements effectués"
              value={money(report.supplierPaid, currency)}
            />
            <Stat
              label="Solde restant dû"
              value={money(report.payables, currency)}
            />
          </section>
        </>
      )}

      <div className="disclaimer">
        <strong>Note méthodologique :</strong> ces rapports sont des outils
        de gestion. Le chiffre d'affaires correspond aux ventes non annulées.
        Les encaissements correspondent aux paiements enregistrés.
        La marge brute est une estimation fondée sur les prix d'achat
        enregistrés dans les lignes de vente. Le mouvement net est calculé
        uniquement à partir des encaissements, dépenses et paiements
        fournisseurs suivis dans NextBusiness. Ce n'est pas un bilan
        comptable certifié.
      </div>

      <div className="report-footer">
        <span>Rôle : {role}</span>
        <span>Données actualisées à la demande</span>
      </div>

      <style jsx>{styles}</style>
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail?: string;
  icon?: string;
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        {icon && <span className="metric-icon">{icon}</span>}
      </div>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Empty({ message }: { message: string }) {
  return <div className="empty">{message}</div>;
}

const styles = `
.reports-page {
  max-width: 1450px;
  margin: 0 auto;
  padding: 34px;
  color: #172342;
  min-height: 100vh;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin-bottom: 26px;
}
.eyebrow {
  font-size: 11px;
  font-weight: 800;
  color: #2563ff;
  letter-spacing: 1.5px;
  margin-bottom: 9px;
}
h1 {
  font-size: 28px;
  margin: 0;
  font-weight: 800;
}
.page-header p {
  color: #71809d;
  margin: 8px 0 0;
  font-size: 14px;
}
.header-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 9px;
}

.export-button {
  border: 0;
  border-radius: 10px;
  padding: 12px 15px;
  color: #fff;
  font-weight: 750;
  cursor: pointer;
}

.export-button:disabled {
  opacity: 0.55;
  cursor: wait;
}

.pdf-button {
  background: #101b3f;
}

.excel-button {
  background: #16834a;
}

.export-error {
  margin-bottom: 16px;
  padding: 12px 15px;
  color: #a11b1b;
  background: #fff0f0;
  border: 1px solid #ffd4d4;
  border-radius: 10px;
  font-size: 13px;
}

.refresh-button, button {
  cursor: pointer;
}
.refresh-button {
  background: #fff;
  color: #2563ff;
  border: 1px solid #dce4f3;
  border-radius: 10px;
  padding: 12px 17px;
  font-weight: 700;
}
.filters {
  display: flex;
  gap: 15px;
  flex-wrap: wrap;
  background: white;
  border: 1px solid #e8edf5;
  border-radius: 13px;
  padding: 17px;
  margin-bottom: 20px;
}
.filters div {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 190px;
}
.filters label {
  font-size: 11px;
  font-weight: 700;
  color: #71809d;
}
.filters select {
  padding: 11px;
  border: 1px solid #dce4f3;
  border-radius: 8px;
  background: white;
  color: #172342;
}
.report-tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 15px;
  margin-bottom: 8px;
}
.report-tabs button {
  white-space: nowrap;
  border: 1px solid #e3e9f3;
  background: white;
  color: #60708e;
  border-radius: 9px;
  padding: 11px 16px;
  font-weight: 700;
}
.report-tabs button.selected {
  background: #2563ff;
  color: white;
  border-color: #2563ff;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 15px;
  margin-bottom: 19px;
}
.metric-card, .panel {
  background: white;
  border: 1px solid #e8edf5;
  border-radius: 13px;
  padding: 20px;
}
.metric-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #71809d;
  font-size: 12px;
  font-weight: 700;
  gap: 8px;
}
.metric-icon {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  background: #edf3ff;
  color: #2563ff;
  font-size: 17px;
}
.metric-card > strong {
  display: block;
  font-size: 21px;
  margin-top: 16px;
  overflow-wrap: anywhere;
}
.metric-card small {
  display: block;
  color: #98a3b7;
  margin-top: 7px;
  font-size: 11px;
}
.grid-two {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 18px;
  margin-bottom: 18px;
}
.panel {
  margin-bottom: 18px;
  min-width: 0;
}
.panel h2 {
  margin: 0 0 8px;
  font-size: 17px;
}
.panel h3 {
  margin: 25px 0 12px;
  font-size: 14px;
}
.muted {
  color: #8a96aa;
  font-size: 12px;
  margin: 0;
}
.chart {
  height: 220px;
  display: flex;
  gap: 12px;
  align-items: stretch;
  margin-top: 24px;
}
.chart-column {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  gap: 7px;
}
.bar-area {
  height: 155px;
  width: 100%;
  display: flex;
  align-items: end;
  background: #f5f7fc;
  border-radius: 7px;
  overflow: hidden;
}
.bar {
  width: 100%;
  min-height: 2px;
  background: #2563ff;
  border-radius: 6px 6px 0 0;
}
.chart-column span {
  font-size: 11px;
  color: #71809d;
}
.chart-column small {
  font-size: 10px;
  color: #98a3b7;
}
.stat-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid #edf0f5;
  font-size: 13px;
}
.stat-row:last-child {
  border-bottom: 0;
}
.stat-row span {
  color: #71809d;
}
.stat-row strong {
  text-align: right;
  overflow-wrap: anywhere;
}
.table-wrap {
  overflow-x: auto;
  width: 100%;
}
table {
  border-collapse: collapse;
  width: 100%;
  min-width: 480px;
  margin-top: 15px;
}
th, td {
  text-align: left;
  padding: 14px 12px;
  border-bottom: 1px solid #edf0f5;
  font-size: 13px;
}
th {
  color: #71809d;
  font-size: 11px;
  text-transform: uppercase;
}
.badge {
  display: inline-block;
  border-radius: 20px;
  padding: 6px 10px;
  font-size: 11px;
  font-weight: 700;
}
.warning {
  background: #fff4df;
  color: #a56a00;
}
.danger {
  background: #ffe8e8;
  color: #c52b2b;
}
.notice {
  background: #f0f5ff;
  color: #345b9e;
  padding: 13px;
  border-radius: 8px;
  font-size: 12px;
  margin-top: 18px;
}
.disclaimer {
  background: #eef3fc;
  color: #62718d;
  padding: 16px;
  border-radius: 10px;
  font-size: 11px;
  line-height: 1.7;
  margin-top: 18px;
}
.report-footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: #98a3b7;
  font-size: 11px;
  margin: 18px 2px;
}
.empty, .loading {
  padding: 35px 15px;
  text-align: center;
  color: #8390a6;
  font-size: 13px;
}
.error-box {
  max-width: 550px;
  margin: 70px auto;
  background: white;
  border: 1px solid #f1dada;
  border-radius: 12px;
  padding: 25px;
}
.error-box h2 {
  font-size: 18px;
}
.error-box p {
  color: #a04444;
  font-size: 13px;
}
.error-box button {
  border: 0;
  border-radius: 8px;
  background: #2563ff;
  color: white;
  padding: 11px 17px;
}
@media(max-width: 1050px) {
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media(max-width: 750px) {
  .reports-page {
    padding: 22px 14px;
  }
  .page-header {
    align-items: flex-start;
    flex-direction: column;
  }
  .header-actions {
    width: 100%;
    justify-content: flex-start;
  }
  .header-actions button {
    flex: 1 1 auto;
  }
  h1 {
    font-size: 23px;
  }
  .grid-two {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .metric-card, .panel {
    padding: 15px;
  }
  .metric-card > strong {
    font-size: 17px;
  }
  .filters div {
    width: 100%;
  }
  .report-footer {
    flex-direction: column;
  }
}
@media(max-width: 380px) {
  .metrics {
    grid-template-columns: 1fr;
  }
}
`;
