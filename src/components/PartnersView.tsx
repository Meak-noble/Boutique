import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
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
  onCreateCustomer,
  onUpdateCustomer,
  onCreateSupplier,
  onUpdateSupplier,
  onRecordDebtPayment,
}: PartnersViewProps) {
  const [tab, setTab] = useState<'customers' | 'suppliers' | 'payments'>('customers');
  const [search, setSearch] = useState('');
  const [formType, setFormType] = useState<'customer' | 'supplier' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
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

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q),
    );
  }, [customers, search]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q),
    );
  }, [suppliers, search]);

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
      setNotice('Fiche enregistrée avec succès.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    const amt = clampNonNegative(Number(payAmount));
    if (amt <= 0) {
      setError('Indiquez un montant supérieur à 0 FCFA.');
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
      setNotice('Règlement enregistré et solde mis à jour.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du règlement.');
    } finally {
      setSaving(false);
    }
  };

  const totalReceivables = customers.reduce((a, c) => a + c.creditBalance, 0);
  const totalPayables = suppliers.reduce((a, s) => a + s.debtBalance, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-white border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('customers')}
            className={`px-4 py-2 text-xs font-semibold rounded-md ${
              tab === 'customers' ? 'bg-[#0B1B36] text-white' : 'text-slate-600'
            }`}
          >
            Clients ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('suppliers')}
            className={`px-4 py-2 text-xs font-semibold rounded-md ${
              tab === 'suppliers' ? 'bg-[#0B1B36] text-white' : 'text-slate-600'
            }`}
          >
            Fournisseurs ({suppliers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`px-4 py-2 text-xs font-semibold rounded-md ${
              tab === 'payments' ? 'bg-[#0B1B36] text-white' : 'text-slate-600'
            }`}
          >
            Règlements ({debtPayments.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
            <span className="text-slate-500 mr-1.5">Créances clients :</span>
            <strong className="font-mono text-emerald-700 tabular-nums">
              {formatFCFA(totalReceivables)}
            </strong>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
            <span className="text-slate-500 mr-1.5">Dettes fournisseurs :</span>
            <strong className="font-mono text-amber-700 tabular-nums">
              {formatFCFA(totalPayables)}
            </strong>
          </div>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {tab !== 'payments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher nom, téléphone, quartier..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            {tab === 'customers' && canManageCustomers && (
              <button
                type="button"
                onClick={() => openPartyForm('customer')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <UserPlus className="w-4 h-4" />
                Nouveau client
              </button>
            )}
            {tab === 'suppliers' && canManageSuppliers && (
              <button
                type="button"
                onClick={() => openPartyForm('supplier')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1B36] text-white text-xs font-semibold hover:bg-[#142D54]"
              >
                <Plus className="w-4 h-4" />
                Nouveau fournisseur
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Nom & Coordonnées</th>
                  <th className="py-3 px-4 font-semibold">Adresse / Notes</th>
                  <th className="py-3 px-4 font-semibold text-right">
                    {tab === 'customers' ? 'Volume achats' : 'Total approvisionné'}
                  </th>
                  <th className="py-3 px-4 font-semibold text-right">
                    {tab === 'customers' ? 'Crédit en cours' : 'Dette en cours'}
                  </th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tab === 'customers' ? (
                  filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Aucun client enregistré.
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{c.name}</p>
                          <p className="text-[11px] text-slate-500">{c.phone || 'Sans téléphone'}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          <p>{c.address || '—'}</p>
                          {c.notes && <p className="text-[11px] text-slate-400">{c.notes}</p>}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatFCFA(c.totalSpent)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${
                            c.creditBalance > 0 ? 'text-amber-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatFCFA(c.creditBalance)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryParty({ partyType: 'customer', id: c.id, name: c.name })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="w-3 h-3" />
                            Historique
                          </button>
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              <Wallet className="w-3 h-3" />
                              Encaisser
                            </button>
                          )}
                          {canManageCustomers && (
                            <button
                              type="button"
                              onClick={() => openPartyForm('customer', c)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )
                ) : filteredSuppliers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Aucun fournisseur enregistré.
                    </td>
                  </tr>
                ) : (
                  filteredSuppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{s.name}</p>
                        <p className="text-[11px] text-slate-500">{s.phone || 'Sans téléphone'}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        <p>{s.address || '—'}</p>
                        {s.notes && <p className="text-[11px] text-slate-400">{s.notes}</p>}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatFCFA(s.totalPurchased)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${
                          s.debtBalance > 0 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {formatFCFA(s.debtBalance)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setHistoryParty({ partyType: 'supplier', id: s.id, name: s.name })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="w-3 h-3" />
                          Historique
                        </button>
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
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1B36] text-white hover:bg-[#142D54]"
                          >
                            <Wallet className="w-3 h-3" />
                            Régler
                          </button>
                        )}
                        {canManageSuppliers && (
                          <button
                            type="button"
                            onClick={() => openPartyForm('supplier', s)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold">Tiers</th>
                  <th className="py-3 px-4 font-semibold">Mode</th>
                  <th className="py-3 px-4 font-semibold">Note</th>
                  <th className="py-3 px-4 font-semibold text-right">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {debtPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Aucun remboursement ou règlement enregistré.
                    </td>
                  </tr>
                ) : (
                  debtPayments.map((dp) => (
                    <tr key={dp.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDateTimeAbidjan(dp.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-medium">
                        {dp.partyType === 'customer' ? (
                          <span className="text-emerald-700">Remboursement client</span>
                        ) : (
                          <span className="text-amber-700">Règlement fournisseur</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{dp.partyName}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {PAYMENT_METHOD_LABELS[dp.paymentMethod]}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{dp.note || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatFCFA(dp.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Party Create / Edit Modal */}
      {formType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handleSaveParty}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingId ? 'Modifier' : 'Nouveau'}{' '}
                {formType === 'customer' ? 'client' : 'fournisseur'}
              </h3>
              <button
                type="button"
                onClick={() => setFormType(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nom / Raison sociale *</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Téléphone</label>
                <input
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+225..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Adresse / Quartier</label>
                <input
                  type="text"
                  maxLength={240}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormType(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] rounded-lg hover:bg-[#142D54] disabled:opacity-50"
              >
                {saving ? 'Sauvegarde...' : 'Enregistrer'}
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
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                {payModal.partyType === 'customer'
                  ? `Encaisser crédit · ${payModal.name}`
                  : `Régler fournisseur · ${payModal.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Solde actuel dû :{' '}
              <strong className="font-mono text-slate-900">{formatFCFA(payModal.balance)}</strong>
            </p>
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Montant versé (partiel ou complet, FCFA)
                </label>
                <input
                  type="number"
                  min={1}
                  max={payModal.balance}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Mode de règlement</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as DirectPaymentMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="especes">Espèces</option>
                  <option value="wave">Wave</option>
                  <option value="orange_money">Orange Money</option>
                  <option value="mtn_momo">MTN MoMo</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Note</label>
                <input
                  type="text"
                  maxLength={240}
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Ex. Acompte semaine..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Validation...' : 'Confirmer le règlement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Party Transaction History Modal */}
      {historyParty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                Historique des opérations · {historyParty.name}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryParty(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <p className="font-semibold text-slate-700 mb-2">
                  {historyParty.partyType === 'customer' ? 'Ventes associées' : 'Approvisionnements'}
                </p>
                {historyParty.partyType === 'customer' ? (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {sales
                      .filter((s) => s.customerId === historyParty.id)
                      .map((s) => (
                        <div key={s.id} className="p-3 flex justify-between items-center">
                          <div>
                            <p className="font-mono font-semibold">{s.receiptNumber}</p>
                            <p className="text-slate-500">{formatDateTimeAbidjan(s.createdAt)}</p>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="font-semibold">{formatFCFA(s.totalAmount)}</p>
                            {s.creditAmount > 0 && (
                              <p className="text-amber-700">Crédit : {formatFCFA(s.creditAmount)}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    {sales.filter((s) => s.customerId === historyParty.id).length === 0 && (
                      <p className="p-4 text-center text-slate-500">Aucune vente enregistrée.</p>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {purchases
                      .filter((p) => p.supplierId === historyParty.id)
                      .map((p) => (
                        <div key={p.id} className="p-3 flex justify-between items-center">
                          <div>
                            <p className="font-mono font-semibold">{p.referenceNumber}</p>
                            <p className="text-slate-500">{formatDateTimeAbidjan(p.createdAt)}</p>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="font-semibold">{formatFCFA(p.totalAmount)}</p>
                            {p.debtAmount > 0 && (
                              <p className="text-red-600">Dette : {formatFCFA(p.debtAmount)}</p>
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
                <p className="font-semibold text-slate-700 mb-2">Règlements effectués</p>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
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
                            {PAYMENT_METHOD_LABELS[dp.paymentMethod]} · {dp.note || 'Règlement'}
                          </p>
                          <p className="text-slate-500">{formatDateTimeAbidjan(dp.createdAt)}</p>
                        </div>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                          {formatFCFA(dp.amount)}
                        </span>
                      </div>
                    ))}
                  {debtPayments.filter(
                    (dp) =>
                      dp.partyType === historyParty.partyType &&
                      dp.partyId === historyParty.id,
                  ).length === 0 && (
                    <p className="p-4 text-center text-slate-500">Aucun règlement enregistré.</p>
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
