import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  Plus,
  Search,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {
  Customer,
  DebtPayment,
  DirectPaymentMethod,
  PAYMENT_METHOD_LABELS,
  Purchase,
  Sale,
  ShopMember,
  Supplier,
} from '../types/mboutik';
import { clampNonNegative, formatDateTimeAbidjan, formatFCFA } from '../utils/format';

interface PartnersViewProps {
  member: ShopMember;
  customers: Customer[];
  suppliers: Supplier[];
  sales: Sale[];
  purchases: Purchase[];
  debtPayments: DebtPayment[];
  advancedMode?: boolean;
  initialTab?: 'customers' | 'suppliers' | 'payments';
  onCreateCustomer: (input: {
    name: string;
    phone: string;
    address: string;
    notes: string;
  }) => Promise<void>;
  onUpdateCustomer: (
    id: string,
    input: { name: string; phone: string; address: string; notes: string },
  ) => Promise<void>;
  onCreateSupplier: (input: {
    name: string;
    phone: string;
    address: string;
    notes: string;
  }) => Promise<void>;
  onUpdateSupplier: (
    id: string,
    input: { name: string; phone: string; address: string; notes: string },
  ) => Promise<void>;
  onRecordDebtPayment: (params: {
    partyType: 'customer' | 'supplier';
    partyId: string;
    amount: number;
    paymentMethod: DirectPaymentMethod;
    note: string;
  }) => Promise<void>;
}

export function PartnersView({
  member,
  customers,
  suppliers,
  sales,
  purchases,
  debtPayments,
  advancedMode = false,
  initialTab = 'customers',
  onCreateCustomer,
  onUpdateCustomer,
  onCreateSupplier,
  onUpdateSupplier,
  onRecordDebtPayment,
}: PartnersViewProps) {
  const [tab, setTab] = useState<'customers' | 'suppliers' | 'payments'>(initialTab);
  const [search, setSearch] = useState('');
  const [formType, setFormType] = useState<'customer' | 'supplier' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [showExtraPartyFields, setShowExtraPartyFields] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Debt payment modal
  const [payModal, setPayModal] = useState<{
    partyType: 'customer' | 'supplier';
    id: string;
    name: string;
    balance: number;
  } | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<DirectPaymentMethod>('especes');
  const [payNote, setPayNote] = useState('');

  // History modal
  const [historyParty, setHistoryParty] = useState<{
    partyType: 'customer' | 'supplier';
    id: string;
    name: string;
  } | null>(null);

  const canManageCustomers =
    member.role === 'owner' || member.permissions.canManageCustomers || member.permissions.canSell;
  const canManageSuppliers =
    member.role === 'owner' || member.permissions.canManagePurchases;

  // Sort customers so debtors appear first
  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q),
      )
      .sort((a, b) => b.creditBalance - a.creditBalance);
  }, [customers, search]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q),
      )
      .sort((a, b) => b.debtBalance - a.debtBalance);
  }, [suppliers, search]);

  const totalReceivables = customers.reduce((a, c) => a + c.creditBalance, 0);
  const totalPayables = suppliers.reduce((a, s) => a + s.debtBalance, 0);

  const effectiveTab = advancedMode || initialTab === 'suppliers' ? tab : 'customers';

  const openPartyForm = (
    type: 'customer' | 'supplier',
    existing?: Customer | Supplier,
  ) => {
    setFormType(type);
    setEditingId(existing?.id || null);
    setName(existing?.name || '');
    setPhone(existing?.phone || '');
    setAddress(existing?.address || '');
    setNotes(existing?.notes || '');
    setShowExtraPartyFields(Boolean(existing?.address || existing?.notes));
    setError('');
  };

  const handleSaveParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formType || !name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        notes: notes.trim(),
      };
      if (formType === 'customer') {
        if (editingId) await onUpdateCustomer(editingId, payload);
        else await onCreateCustomer(payload);
      } else {
        if (editingId) await onUpdateSupplier(editingId, payload);
        else await onCreateSupplier(payload);
      }
      setFormType(null);
      setNotice('Enregistré.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer.');
    } finally {
      setSaving(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    const amt = clampNonNegative(Number(payAmount));
    if (amt <= 0) {
      setError('Indiquez un montant supérieur à 0.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onRecordDebtPayment({
        partyType: payModal.partyType,
        partyId: payModal.id,
        amount: amt,
        paymentMethod: payMethod,
        note: payNote.trim(),
      });
      setPayModal(null);
      setPayAmount('');
      setPayNote('');
      setNotice(
        payModal.partyType === 'customer'
          ? 'Paiement client encaissé.'
          : 'Paiement fournisseur enregistré.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer ce paiement.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Big Clear Summary Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            {effectiveTab === 'suppliers'
              ? 'Total que vous devez aux fournisseurs'
              : 'Argent que les clients vous doivent'}
          </p>
          <p
            className={`font-mono text-3xl font-bold tabular-nums mt-1 ${
              effectiveTab === 'suppliers'
                ? totalPayables > 0
                  ? 'text-amber-700'
                  : 'text-emerald-700'
                : totalReceivables > 0
                  ? 'text-amber-700'
                  : 'text-emerald-700'
            }`}
          >
            {formatFCFA(effectiveTab === 'suppliers' ? totalPayables : totalReceivables)}
          </p>
          {effectiveTab === 'customers' && (
            <p className="text-xs text-slate-500 mt-1">
              Inutile d&apos;enregistrer les passants : notez seulement ceux qui prennent à crédit.
            </p>
          )}
        </div>

        {(advancedMode || initialTab === 'suppliers') && (
          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setTab('customers')}
              className={`min-h-[40px] px-3.5 py-1.5 text-sm font-semibold rounded-lg ${
                effectiveTab === 'customers' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Clients ({customers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('suppliers')}
              className={`min-h-[40px] px-3.5 py-1.5 text-sm font-semibold rounded-lg ${
                effectiveTab === 'suppliers' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Fournisseurs ({suppliers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('payments')}
              className={`min-h-[40px] px-3.5 py-1.5 text-sm font-semibold rounded-lg ${
                effectiveTab === 'payments' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Paiements
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {effectiveTab !== 'payments' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-xl">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  effectiveTab === 'customers'
                    ? 'Chercher un client par nom ou téléphone...'
                    : 'Chercher un fournisseur...'
                }
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 text-base bg-white border border-slate-300 rounded-2xl"
              />
            </div>

            {effectiveTab === 'customers' && canManageCustomers && (
              <button
                type="button"
                onClick={() => openPartyForm('customer')}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-base font-bold hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-5 h-5" />
                Ajouter un client
              </button>
            )}
            {effectiveTab === 'suppliers' && canManageSuppliers && (
              <button
                type="button"
                onClick={() => openPartyForm('supplier')}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B1B36] text-white text-base font-bold hover:bg-[#142D54] whitespace-nowrap shrink-0"
              >
                <Plus className="w-5 h-5" />
                Ajouter un fournisseur
              </button>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {effectiveTab === 'customers' ? (
              filteredCustomers.length === 0 ? (
                <p className="py-10 text-center text-base text-slate-500">
                  Aucun client enregistré pour le moment.
                </p>
              ) : (
                filteredCustomers.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-base font-bold text-slate-900">{c.name}</p>
                      <p className="text-sm text-slate-500">
                        {c.phone || 'Sans numéro'}
                        {c.address ? ` · ${c.address}` : ''}
                      </p>
                      <p
                        className={`text-sm font-bold ${
                          c.creditBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {c.creditBalance > 0
                          ? `Ce client vous doit ${formatFCFA(c.creditBalance)}`
                          : 'Ne vous doit rien'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {c.creditBalance > 0 && canManageCustomers && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayModal({
                              partyType: 'customer',
                              id: c.id,
                              name: c.name,
                              balance: c.creditBalance,
                            });
                            setPayAmount(String(c.creditBalance));
                            setError('');
                          }}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 whitespace-nowrap"
                        >
                          <Wallet className="w-4 h-4" />
                          Encaisser
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryParty({ partyType: 'customer', id: c.id, name: c.name })
                        }
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="w-4 h-4" />
                        Détails
                      </button>
                      {canManageCustomers && (
                        <button
                          type="button"
                          onClick={() => openPartyForm('customer', c)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
                          aria-label="Modifier ce client"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )
            ) : filteredSuppliers.length === 0 ? (
              <p className="py-10 text-center text-base text-slate-500">
                Aucun fournisseur enregistré.
              </p>
            ) : (
              filteredSuppliers.map((s) => (
                <div
                  key={s.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-base font-bold text-slate-900">{s.name}</p>
                    <p className="text-sm text-slate-500">
                      {s.phone || 'Sans numéro'}
                      {s.address ? ` · ${s.address}` : ''}
                    </p>
                    <p
                      className={`text-sm font-bold ${
                        s.debtBalance > 0 ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {s.debtBalance > 0
                        ? `Vous devez ${formatFCFA(s.debtBalance)} à ce fournisseur`
                        : 'Compte soldé'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {s.debtBalance > 0 && canManageSuppliers && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayModal({
                            partyType: 'supplier',
                            id: s.id,
                            name: s.name,
                            balance: s.debtBalance,
                          });
                          setPayAmount(String(s.debtBalance));
                          setError('');
                        }}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1B36] text-white text-sm font-bold hover:bg-[#142D54] whitespace-nowrap"
                      >
                        <Wallet className="w-4 h-4" />
                        Payer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setHistoryParty({ partyType: 'supplier', id: s.id, name: s.name })
                      }
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="w-4 h-4" />
                      Détails
                    </button>
                    {canManageSuppliers && (
                      <button
                        type="button"
                        onClick={() => openPartyForm('supplier', s)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
                        aria-label="Modifier ce fournisseur"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {effectiveTab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
          {debtPayments.length === 0 ? (
            <p className="py-10 text-center text-base text-slate-500">
              Aucun paiement de dette enregistré.
            </p>
          ) : (
            debtPayments.map((dp) => (
              <div
                key={dp.id}
                className="p-4 flex items-center justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {dp.partyType === 'customer'
                      ? `${dp.partyName} vous a payé`
                      : `Payé à ${dp.partyName}`}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTimeAbidjan(dp.createdAt)} · {PAYMENT_METHOD_LABELS[dp.paymentMethod]}
                    {dp.note ? ` · ${dp.note}` : ''}
                  </p>
                </div>
                <span className="font-mono text-base font-bold tabular-nums text-slate-900">
                  {formatFCFA(dp.amount)}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Party Create / Edit Modal */}
      {formType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handleSaveParty}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editingId ? 'Modifier' : 'Nouveau'}{' '}
                {formType === 'customer' ? 'client' : 'fournisseur'}
              </h3>
              <button
                type="button"
                onClick={() => setFormType(null)}
                className="p-2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}
            <div className="space-y-3.5 text-sm">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nom *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Kouassi Yao"
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Téléphone</label>
                <input
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+225 07..."
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowExtraPartyFields((v) => !v)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                {showExtraPartyFields ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
                Ajouter quartier ou note (facultatif)
              </button>

              {showExtraPartyFields && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Quartier</label>
                    <input
                      type="text"
                      maxLength={240}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Note</label>
                    <input
                      type="text"
                      maxLength={400}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3.5 py-2 text-base border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormType(null)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-xl"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 text-sm font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Repayment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handlePaySubmit}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {payModal.partyType === 'customer'
                  ? `Encaisser · ${payModal.name}`
                  : `Payer · ${payModal.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="p-2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              {payModal.partyType === 'customer'
                ? 'Ce client vous doit : '
                : 'Vous devez à ce fournisseur : '}
              <strong className="font-mono text-slate-900">{formatFCFA(payModal.balance)}</strong>
            </p>
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}
            <div className="space-y-3.5 text-sm">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Montant (F)</label>
                <input
                  type="number"
                  min={1}
                  max={payModal.balance}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3.5 py-3 text-base font-mono border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payé par</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'especes', label: 'Espèces' },
                      { id: 'wave', label: 'Wave' },
                      { id: 'orange_money', label: 'Orange Money' },
                      { id: 'mtn_momo', label: 'MTN MoMo' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPayMethod(m.id)}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-sm font-semibold ${
                        payMethod === m.id
                          ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Note (facultatif)</label>
                <input
                  type="text"
                  maxLength={240}
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Ex. Acompte"
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-xl"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 text-sm font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Validation...' : 'Confirmer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History Modal */}
      {historyParty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {historyParty.name}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryParty(null)}
                className="p-2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <p className="font-semibold text-slate-700 mb-2">
                  {historyParty.partyType === 'customer' ? 'Achats effectués' : 'Livraisons'}
                </p>
                {historyParty.partyType === 'customer' ? (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {sales
                      .filter((s) => s.customerId === historyParty.id)
                      .map((s) => (
                        <div key={s.id} className="p-3 flex justify-between items-center">
                          <div>
                            <p className="font-mono font-semibold">{s.receiptNumber}</p>
                            <p className="text-xs text-slate-500">
                              {formatDateTimeAbidjan(s.createdAt)}
                            </p>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="font-bold">{formatFCFA(s.totalAmount)}</p>
                            {s.creditAmount > 0 && (
                              <p className="text-xs text-amber-700">
                                À payer : {formatFCFA(s.creditAmount)}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    {sales.filter((s) => s.customerId === historyParty.id).length === 0 && (
                      <p className="p-4 text-center text-slate-500">Aucune vente enregistrée.</p>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {purchases
                      .filter((p) => p.supplierId === historyParty.id)
                      .map((p) => (
                        <div key={p.id} className="p-3 flex justify-between items-center">
                          <div>
                            <p className="font-mono font-semibold">{p.referenceNumber}</p>
                            <p className="text-xs text-slate-500">
                              {formatDateTimeAbidjan(p.createdAt)}
                            </p>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="font-bold">{formatFCFA(p.totalAmount)}</p>
                            {p.debtAmount > 0 && (
                              <p className="text-xs text-red-600">
                                Vous devez : {formatFCFA(p.debtAmount)}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    {purchases.filter((p) => p.supplierId === historyParty.id).length === 0 && (
                      <p className="p-4 text-center text-slate-500">Aucun achat enregistré.</p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <p className="font-semibold text-slate-700 mb-2">Remboursements</p>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {debtPayments
                    .filter(
                      (dp) =>
                        dp.partyType === historyParty.partyType &&
                        dp.partyId === historyParty.id,
                    )
                    .map((dp) => (
                      <div key={dp.id} className="p-3 flex justify-between items-center">
                        <div>
                          <p className="font-medium text-slate-800">
                            {PAYMENT_METHOD_LABELS[dp.paymentMethod]}
                            {dp.note ? ` · ${dp.note}` : ''}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDateTimeAbidjan(dp.createdAt)}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-emerald-700 tabular-nums">
                          {formatFCFA(dp.amount)}
                        </span>
                      </div>
                    ))}
                  {debtPayments.filter(
                    (dp) =>
                      dp.partyType === historyParty.partyType &&
                      dp.partyId === historyParty.id,
                  ).length === 0 && (
                    <p className="p-4 text-center text-slate-500">Aucun paiement enregistré.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
