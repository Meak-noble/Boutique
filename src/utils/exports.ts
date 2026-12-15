import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Customer,
  Expense,
  PAYMENT_METHOD_LABELS,
  Product,
  Sale,
  Shop,
  Supplier,
} from '../types/mboutik';
import { formatDateTimeAbidjan, formatFCFA, todayDateStringAbidjan } from './format';

export interface AccountingSummaryPayload {
  periodLabel: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number;
  netProfit: number;
  netMarginPct: number;
  cashCollectedSales: number;
  customerRepayments: number;
  purchasesPaid: number;
  supplierRepayments: number;
  netCashFlow: number;
  stockValuation: number;
  totalReceivables: number;
  totalPayables: number;
}

export function exportAccountingExcel(params: {
  shop: Shop;
  summary: AccountingSummaryPayload;
  sales: Sale[];
  expenses: Expense[];
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
}): void {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    ['Boutique', params.shop.name],
    ['Activité', params.shop.activity],
    ['Période', params.summary.periodLabel],
    ['Devise', 'FCFA (XOF)'],
    ['', ''],
    ['Indicateur Comptable', 'Montant (FCFA)'],
    ["Chiffre d'affaires (Ventes validées)", Math.round(params.summary.revenue)],
    ['Coût des marchandises vendues (CMV)', Math.round(params.summary.cogs)],
    ['Bénéfice brut', Math.round(params.summary.grossProfit)],
    ['Marge brute (%)', `${params.summary.grossMarginPct.toFixed(1)} %`],
    ['Dépenses opérationnelles', Math.round(params.summary.operatingExpenses)],
    ['Bénéfice net estimé', Math.round(params.summary.netProfit)],
    ['Marge nette (%)', `${params.summary.netMarginPct.toFixed(1)} %`],
    ['', ''],
    ['Trésorerie & Bilan', 'Montant (FCFA)'],
    ['Encaissements ventes comptant', Math.round(params.summary.cashCollectedSales)],
    ['Remboursements crédits clients reçus', Math.round(params.summary.customerRepayments)],
    ['Achats payés aux fournisseurs', Math.round(params.summary.purchasesPaid)],
    ['Règlements dettes fournisseurs', Math.round(params.summary.supplierRepayments)],
    ['Flux net de trésorerie (période)', Math.round(params.summary.netCashFlow)],
    ['Valeur actuelle du stock (coût achat)', Math.round(params.summary.stockValuation)],
    ['Total créances clients', Math.round(params.summary.totalReceivables)],
    ['Total dettes fournisseurs', Math.round(params.summary.totalPayables)],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'Compte Résultat');

  const salesRows = params.sales.map((s) => ({
    Ticket: s.receiptNumber,
    Date: formatDateTimeAbidjan(s.createdAt),
    Client: s.customerName,
    Mode: PAYMENT_METHOD_LABELS[s.paymentMethod],
    Statut: s.status === 'completed' ? 'Validée' : 'Annulée',
    Total_FCFA: s.totalAmount,
    Cout_CMV_FCFA: s.totalCost,
    Marge_FCFA: s.totalAmount - s.totalCost,
    Encaisse_FCFA: s.amountPaid,
    Credit_FCFA: s.creditAmount,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(salesRows.length ? salesRows : [{ Info: 'Aucune vente sur la période' }]),
    'Ventes',
  );

  const expenseRows = params.expenses.map((e) => ({
    Date: e.expenseDate,
    Catégorie: e.category,
    Description: e.description,
    Mode: PAYMENT_METHOD_LABELS[e.paymentMethod],
    Montant_FCFA: e.amount,
    Justificatif: e.receiptRef || '-',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(expenseRows.length ? expenseRows : [{ Info: 'Aucune dépense' }]),
    'Dépenses',
  );

  const stockRows = params.products.map((p) => ({
    Référence: p.sku || '-',
    Produit: p.name,
    Catégorie: p.category,
    Unité: p.unit,
    Quantité: p.stockQty,
    Seuil_alerte: p.alertThreshold,
    Prix_Achat_FCFA: p.purchasePrice,
    Prix_Vente_FCFA: p.salePrice,
    Valeur_Stock_FCFA: Math.round(p.stockQty * p.purchasePrice),
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(stockRows.length ? stockRows : [{ Info: 'Aucun produit' }]),
    'Stocks',
  );

  const partnerRows = [
    ...params.customers.map((c) => ({
      Type: 'Client',
      Nom: c.name,
      Téléphone: c.phone,
      Solde_Crédit_ou_Dette_FCFA: c.creditBalance,
    })),
    ...params.suppliers.map((s) => ({
      Type: 'Fournisseur',
      Nom: s.name,
      Téléphone: s.phone,
      Solde_Crédit_ou_Dette_FCFA: s.debtBalance,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(partnerRows.length ? partnerRows : [{ Info: 'Aucun tiers' }]),
    'Créances & Dettes',
  );

  const slug = params.shop.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) || 'boutique';
  XLSX.writeFile(wb, `mboutik-rapport-${slug}-${todayDateStringAbidjan()}.xlsx`);
}

export function exportAccountingPDF(params: {
  shop: Shop;
  summary: AccountingSummaryPayload;
  sales: Sale[];
  expenses: Expense[];
}): void {
  const docPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Midnight Navy header band
  docPdf.setFillColor(11, 27, 54);
  docPdf.rect(0, 0, 210, 32, 'F');
  docPdf.setTextColor(255, 255, 255);
  docPdf.setFontSize(16);
  docPdf.text(params.shop.name, 14, 14);
  docPdf.setFontSize(9.5);
  docPdf.text(`${params.shop.activity}  |  ${params.shop.address || 'Côte d’Ivoire'}`, 14, 21);
  docPdf.text(`Rapport Comptable — ${params.summary.periodLabel}`, 14, 27);

  docPdf.setTextColor(15, 23, 42);
  docPdf.setFontSize(12);
  docPdf.text('1. Compte de résultat (Activité)', 14, 42);

  autoTable(docPdf, {
    startY: 46,
    head: [['Poste comptable', 'Montant / Taux']],
    body: [
      ["Chiffre d'affaires (ventes validées)", formatFCFA(params.summary.revenue)],
      ['Coût des marchandises vendues (CMV)', formatFCFA(params.summary.cogs)],
      ['Bénéfice brut', `${formatFCFA(params.summary.grossProfit)} (${params.summary.grossMarginPct.toFixed(1)} %)`],
      ['Dépenses opérationnelles', formatFCFA(params.summary.operatingExpenses)],
      ['Bénéfice net estimé', `${formatFCFA(params.summary.netProfit)} (${params.summary.netMarginPct.toFixed(1)} %)`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [11, 27, 54] },
    styles: { fontSize: 9.5 },
  });

  const afterFirst = (docPdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 95;
  docPdf.setFontSize(12);
  docPdf.text('2. Trésorerie réelle et situation patrimoniale', 14, afterFirst + 10);

  autoTable(docPdf, {
    startY: afterFirst + 14,
    head: [['Indicateur financier', 'Valeur']],
    body: [
      ['Encaissements ventes comptant', formatFCFA(params.summary.cashCollectedSales)],
      ['Remboursements crédits clients reçus', formatFCFA(params.summary.customerRepayments)],
      ['Achats fournisseurs payés', formatFCFA(params.summary.purchasesPaid)],
      ['Règlements dettes fournisseurs', formatFCFA(params.summary.supplierRepayments)],
      ['Flux net de trésorerie (période)', formatFCFA(params.summary.netCashFlow)],
      ['Valeur du stock au coût d’achat', formatFCFA(params.summary.stockValuation)],
      ['Créances clients à recouvrer', formatFCFA(params.summary.totalReceivables)],
      ['Dettes fournisseurs à payer', formatFCFA(params.summary.totalPayables)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [5, 150, 105] },
    styles: { fontSize: 9.5 },
  });

  const afterSecond = (docPdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 170;
  if (params.expenses.length > 0 && afterSecond < 235) {
    docPdf.setFontSize(12);
    docPdf.text('3. Dernières dépenses de la période', 14, afterSecond + 10);
    autoTable(docPdf, {
      startY: afterSecond + 14,
      head: [['Date', 'Catégorie', 'Description', 'Montant']],
      body: params.expenses.slice(0, 12).map((e) => [
        e.expenseDate,
        e.category,
        e.description,
        formatFCFA(e.amount),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59] },
      styles: { fontSize: 8.5 },
    });
  }

  const slug = params.shop.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24) || 'boutique';
  docPdf.save(`mboutik-rapport-${slug}-${todayDateStringAbidjan()}.pdf`);
}
