import { Printer, X } from 'lucide-react';
import { PAYMENT_METHOD_LABELS, Sale, Shop } from '../types/mboutik';
import { formatDateTimeAbidjan, formatFCFA } from '../utils/format';

interface ReceiptModalProps {
  sale: Sale;
  shop: Shop;
  onClose: () => void;
}

export function ReceiptModal({ sale, shop, onClose }: ReceiptModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between no-print">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Reçu de caisse · {sale.receiptNumber}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1B36] text-white text-xs font-semibold hover:bg-[#142D54]"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimer
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Ticket Content */}
        <div className="p-6 text-slate-900 font-mono text-xs space-y-4 max-h-[75vh] overflow-y-auto print-only">
          <div className="text-center space-y-1 border-b border-dashed border-slate-300 pb-3">
            <p className="font-display text-base font-bold uppercase tracking-wide">
              {shop.name}
            </p>
            {shop.activity && <p className="text-[11px] text-slate-600">{shop.activity}</p>}
            {shop.address && <p className="text-[11px] text-slate-600">{shop.address}</p>}
            {shop.phone && <p className="text-[11px] text-slate-600">Tél : {shop.phone}</p>}
          </div>

          <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3">
            <div className="flex justify-between">
              <span className="text-slate-500">Ticket N°</span>
              <span className="font-semibold">{sale.receiptNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date (Abidjan)</span>
              <span>{formatDateTimeAbidjan(sale.createdAt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Caissier</span>
              <span>{sale.cashierName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Client</span>
              <span>{sale.customerName}</span>
            </div>
            {sale.status === 'cancelled' && (
              <div className="mt-1 p-1.5 bg-red-50 text-red-700 text-center font-semibold rounded">
                TICKET ANNULÉ — {sale.cancelReason || 'Annulation'}
              </div>
            )}
          </div>

          <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
            <div className="flex justify-between text-[11px] text-slate-500 font-semibold">
              <span>Article</span>
              <span>Total</span>
            </div>
            {sale.items.map((it, idx) => (
              <div key={`${it.productId}_${idx}`} className="flex justify-between gap-2">
                <div>
                  <p className="font-medium text-slate-900">{it.productName}</p>
                  <p className="text-[11px] text-slate-500">
                    {it.qty} {it.unit} × {formatFCFA(it.unitSalePrice)}
                  </p>
                </div>
                <span className="tabular-nums font-medium shrink-0">
                  {formatFCFA(it.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-500">Sous-total</span>
              <span className="tabular-nums">{formatFCFA(sale.subtotal)}</span>
            </div>
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Remise accordée</span>
                <span className="tabular-nums">-{formatFCFA(sale.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold pt-1 border-t border-slate-200">
              <span>TOTAL À PAYER</span>
              <span className="tabular-nums">{formatFCFA(sale.totalAmount)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-slate-500">Mode de règlement</span>
              <span>{PAYMENT_METHOD_LABELS[sale.paymentMethod]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Montant encaissé</span>
              <span className="tabular-nums">{formatFCFA(sale.amountPaid)}</span>
            </div>
            {sale.changeGiven > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Monnaie rendue</span>
                <span className="tabular-nums">{formatFCFA(sale.changeGiven)}</span>
              </div>
            )}
            {sale.creditAmount > 0 && (
              <div className="flex justify-between text-amber-700 font-semibold">
                <span>Reste à crédit client</span>
                <span className="tabular-nums">{formatFCFA(sale.creditAmount)}</span>
              </div>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-500 pt-2 border-t border-dashed border-slate-300">
            Merci pour votre confiance et à bientôt !
          </p>
        </div>
      </div>
    </div>
  );
}
