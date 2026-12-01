import type { jsPDF as JsPDFType } from "jspdf";

type Row = Record<string, any>;

type ExportData = {
  companyName: string;
  periodLabel: string;
  currency: string;
  role: string;
  generatedAt: string;
  report: Row;
  sales: Row[];
  saleItems: Row[];
  products: Row[];
  movements: Row[];
  payments: Row[];
  expenses: Row[];
  purchases: Row[];
  purchaseItems: Row[];
  supplierPayments: Row[];
};

const n = (value: any) => Number(value || 0);

const formatMoney = (value: number, currency: string) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value) + " " + currency;

const formatDate = (value: any) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("fr-FR");
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function filename(prefix: string, currency: string) {
  const date = new Date().toISOString().slice(0, 10);
  return `${prefix}_${currency}_${date}`;
}

export async function exportReportExcel(data: ExportData) {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();

  workbook.creator = "NextBusiness";
  workbook.created = new Date();
  workbook.modified = new Date();

  const headerFill = {
    type: "pattern" as const,
    pattern: "solid" as const,
    fgColor: { argb: "FF101B3F" },
  };

  function prepareSheet(name: string, headers: string[]) {
    const sheet = workbook.addWorksheet(name);
    sheet.addRow([data.companyName]);
    sheet.addRow([`Période : ${data.periodLabel}`]);
    sheet.addRow([`Devise : ${data.currency}`]);
    sheet.addRow([`Généré le : ${data.generatedAt}`]);
    sheet.addRow([]);
    sheet.addRow(headers);

    const header = sheet.getRow(6);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = headerFill;
    header.alignment = { vertical: "middle", wrapText: true };
    header.height = 28;

    sheet.views = [{ state: "frozen", ySplit: 6 }];
    sheet.autoFilter = {
      from: { row: 6, column: 1 },
      to: { row: 6, column: headers.length },
    };

    return sheet;
  }

  // 1. Synthèse
  const summary = workbook.addWorksheet("Synthèse");
  summary.addRow(["NEXTBUSINESS - RAPPORT D'ACTIVITÉ"]);
  summary.addRow([data.companyName]);
  summary.addRow([`Période : ${data.periodLabel}`]);
  summary.addRow([`Devise : ${data.currency}`]);
  summary.addRow([`Date de génération : ${data.generatedAt}`]);
  summary.addRow([]);
  summary.addRow(["Indicateur", "Valeur"]);

  const metrics = [
    ["Chiffre d'affaires", data.report.revenue],
    ["Nombre de ventes", data.report.salesCount],
    ["Encaissements", data.report.collected],
    ["Dépenses", data.report.expensesTotal],
    ["Achats fournisseurs", data.report.purchasesTotal],
    ["Paiements fournisseurs", data.report.supplierPaid],
    ["Créances clients", data.report.receivables],
    ["Dettes fournisseurs", data.report.payables],
    ["Marge brute estimée", data.report.grossMargin],
    ["Valeur du stock", data.report.stockValue],
    ["Quantité vendue", data.report.quantitySold],
    ["Mouvement net de trésorerie estimé", data.report.cashMovement],
    ["Produits en alerte de stock", data.report.lowStock?.length || 0],
    ["Produits en rupture", data.report.outOfStock?.length || 0],
  ];

  for (const [label, value] of metrics) {
    summary.addRow([label, value]);
  }

  summary.getRow(7).font = { bold: true, color: { argb: "FFFFFFFF" } };
  summary.getRow(7).fill = headerFill;
  summary.columns = [
    { width: 42 },
    { width: 25 },
  ];
  summary.views = [{ state: "frozen", ySplit: 7 }];

  // 2. Ventes
  const salesSheet = prepareSheet("Ventes", [
    "Facture",
    "Date",
    "Client ID",
    "Devise",
    "Total",
    "Payé",
    "Reste dû",
    "Statut",
  ]);

  for (const sale of data.sales) {
    salesSheet.addRow([
      sale.invoice_number || sale.id,
      formatDate(sale.created_at),
      sale.customer_id || "Client comptoir",
      sale.currency,
      n(sale.total_amount),
      n(sale.amount_paid),
      n(sale.amount_due),
      sale.status,
    ]);
  }

  salesSheet.columns = [
    { width: 22 }, { width: 16 }, { width: 34 },
    { width: 12 }, { width: 18 }, { width: 18 },
    { width: 18 }, { width: 16 },
  ];

  // 3. Produits
  const productsSheet = prepareSheet("Produits", [
    "Produit", "Référence", "Devise", "Prix achat",
    "Prix vente", "Stock actuel", "Stock minimum",
  ]);

  for (const product of data.products) {
    productsSheet.addRow([
      product.name,
      product.sku || "—",
      product.currency,
      n(product.purchase_price),
      n(product.selling_price),
      n(product.stock_quantity),
      n(product.min_stock),
    ]);
  }

  productsSheet.columns = [
    { width: 30 }, { width: 20 }, { width: 12 },
    { width: 18 }, { width: 18 }, { width: 18 },
    { width: 18 },
  ];

  // 4. Stock
  const stockSheet = prepareSheet("Stock", [
    "Produit", "Référence", "Type mouvement",
    "Quantité", "Note", "Date",
  ]);

  const productNames = new Map(
    data.products.map((product) => [product.id, product.name])
  );

  for (const movement of data.movements) {
    stockSheet.addRow([
      productNames.get(movement.product_id) || movement.product_id,
      movement.product_id,
      movement.movement_type,
      n(movement.quantity),
      movement.note || "",
      formatDate(movement.created_at),
    ]);
  }

  stockSheet.columns = [
    { width: 30 }, { width: 36 }, { width: 20 },
    { width: 15 }, { width: 35 }, { width: 18 },
  ];

  // 5. Finances
  const financeSheet = prepareSheet("Finances", [
    "Date", "Type", "Description",
    "Mode de paiement", "Montant", "Devise",
  ]);

  if (data.role === "owner" || data.role === "admin" || data.role === "cashier") {
    for (const payment of data.payments) {
      financeSheet.addRow([
        formatDate(payment.created_at),
        "Encaissement client",
        payment.reference || payment.sale_id,
        payment.payment_method || "",
        n(payment.amount),
        payment.currency,
      ]);
    }
  }

  if (data.role === "owner" || data.role === "admin") {
    for (const expense of data.expenses) {
      financeSheet.addRow([
        formatDate(expense.expense_date),
        "Dépense",
        expense.title,
        expense.payment_method || "",
        n(expense.amount),
        expense.currency,
      ]);
    }
  }

  for (const payment of data.supplierPayments) {
    financeSheet.addRow([
      formatDate(payment.paid_at),
      "Paiement fournisseur",
      payment.reference || payment.purchase_id,
      payment.payment_method || "",
      n(payment.amount),
      payment.currency,
    ]);
  }

  financeSheet.columns = [
    { width: 18 }, { width: 25 }, { width: 36 },
    { width: 24 }, { width: 18 }, { width: 12 },
  ];

  // 6. Fournisseurs et approvisionnements
  const supplierSheet = prepareSheet("Fournisseurs", [
    "Date achat", "Facture", "Fournisseur ID",
    "Devise", "Total achat", "Montant payé",
    "Reste dû", "Statut",
  ]);

  for (const purchase of data.purchases) {
    supplierSheet.addRow([
      formatDate(purchase.purchase_date),
      purchase.invoice_number || purchase.id,
      purchase.supplier_id || "—",
      purchase.currency,
      n(purchase.total_amount),
      n(purchase.amount_paid),
      n(purchase.amount_due),
      purchase.status,
    ]);
  }

  supplierSheet.addRow([]);
  supplierSheet.addRow(["DÉTAIL DES ARTICLES ACHETÉS"]);
  supplierSheet.addRow([
    "Date", "Achat ID", "Produit",
    "Quantité", "Coût unitaire", "Total",
  ]);

  for (const item of data.purchaseItems) {
    const purchase = data.purchases.find(
      (row) => row.id === item.purchase_id
    );

    supplierSheet.addRow([
      formatDate(purchase?.purchase_date),
      item.purchase_id,
      item.product_name || item.product_id,
      n(item.quantity),
      n(item.unit_cost),
      n(item.line_total),
    ]);
  }

  supplierSheet.columns = [
    { width: 18 }, { width: 28 }, { width: 36 },
    { width: 12 }, { width: 18 }, { width: 18 },
    { width: 18 }, { width: 16 },
  ];

  for (const sheet of workbook.worksheets) {
    sheet.eachRow((row) => {
      row.alignment = {
        vertical: "middle",
        wrapText: true,
      };
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  downloadBlob(
    blob,
    `${filename("NextBusiness_Rapport", data.currency)}.xlsx`
  );
}

export async function exportReportPdf(data: ExportData) {
  const { jsPDF } = await import("jspdf");
  const autoTableModule = await import("jspdf-autotable");
  const autoTable = autoTableModule.default;

  const doc: InstanceType<typeof JsPDFType> = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(16, 27, 63);
  doc.rect(0, 0, pageWidth, 43, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text("NextBusiness", 15, 17);

  doc.setFontSize(12);
  doc.text("Rapport de gestion", 15, 26);

  doc.setFontSize(9);
  doc.text(data.companyName, 15, 34);

  doc.setTextColor(23, 35, 66);
  doc.setFontSize(10);
  doc.text(`Période : ${data.periodLabel}`, 15, 53);
  doc.text(`Devise : ${data.currency}`, 15, 60);
  doc.text(`Généré le : ${data.generatedAt}`, 15, 67);

  autoTable(doc, {
    startY: 75,
    head: [["Indicateur", "Valeur"]],
    body: [
      ["Chiffre d'affaires", formatMoney(n(data.report.revenue), data.currency)],
      ["Nombre de ventes", String(data.report.salesCount)],
      ["Encaissements", formatMoney(n(data.report.collected), data.currency)],
      ["Dépenses", formatMoney(n(data.report.expensesTotal), data.currency)],
      ["Achats fournisseurs", formatMoney(n(data.report.purchasesTotal), data.currency)],
      ["Paiements fournisseurs", formatMoney(n(data.report.supplierPaid), data.currency)],
      ["Créances clients", formatMoney(n(data.report.receivables), data.currency)],
      ["Dettes fournisseurs", formatMoney(n(data.report.payables), data.currency)],
      ["Marge brute estimée", formatMoney(n(data.report.grossMargin), data.currency)],
      ["Valeur du stock", formatMoney(n(data.report.stockValue), data.currency)],
      ["Mouvement net de trésorerie estimé", formatMoney(n(data.report.cashMovement), data.currency)],
    ],
    theme: "grid",
    headStyles: { fillColor: [16, 27, 63] },
    styles: { fontSize: 8 },
  });

  let y = (doc as any).lastAutoTable.finalY + 12;

  if (data.report.topProducts?.length) {
    doc.setFontSize(13);
    doc.setTextColor(23, 35, 66);
    doc.text("Meilleurs produits", 15, y);

    autoTable(doc, {
      startY: y + 4,
      head: [["Produit", "Quantité vendue", "Chiffre d'affaires"]],
      body: data.report.topProducts.map((item: Row) => [
        item.name,
        String(item.quantity),
        formatMoney(n(item.revenue), data.currency),
      ]),
      theme: "striped",
      headStyles: { fillColor: [16, 27, 63] },
      styles: { fontSize: 8 },
    });

    y = (doc as any).lastAutoTable.finalY + 12;
  }

  if (data.report.lowStock?.length) {
    if (y > 245) {
      doc.addPage();
      y = 20;
    }

    doc.setFontSize(13);
    doc.text("Alertes de stock", 15, y);

    autoTable(doc, {
      startY: y + 4,
      head: [["Produit", "Stock actuel", "Stock minimum"]],
      body: data.report.lowStock.map((item: Row) => [
        item.name,
        String(n(item.stock_quantity)),
        String(n(item.min_stock)),
      ]),
      theme: "grid",
      headStyles: { fillColor: [16, 27, 63] },
      styles: { fontSize: 8 },
    });
  }

  const pageCount = doc.getNumberOfPages();

  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(110, 120, 140);
    doc.text(
      `NextBusiness - Document généré automatiquement | Page ${page}/${pageCount}`,
      15,
      287
    );
  }

  doc.save(`${filename("NextBusiness_Rapport", data.currency)}.pdf`);
}
