// FinancePage.tsx
// Design: Tactical Board — Finance dashboard with category structure
// Layout: Summary cards → net position → expandable category sections (Income / On-field / Off-field)
// Numeric inputs: auto-select on focus for clean UX

import { useState, useMemo } from 'react';
import {
  Plus, Trash2, DollarSign, TrendingUp, TrendingDown,
  ChevronDown, ChevronRight, Edit2, Check, X, Download, Users
} from 'lucide-react';
import {
  useApp, FinanceEntry,
  paidSoFar, projectedRemaining, projectedSeasonTotal, budgetPaymentPerGame, totalSeasonGames,
} from '@/contexts/AppContext';
import { downloadCsv, CsvColumn } from '@/lib/exportCsv';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// ── Category definitions ──────────────────────────────────────────────────

const ON_FIELD_CATEGORIES  = ['Player Payments', 'Coaching', 'Equipment', 'Medical', 'Umpires', 'Other On-field'];
const OFF_FIELD_CATEGORIES = ['Venue / Ground', 'Events', 'Admin', 'Travel', 'Canteen', 'Other Off-field'];
const INCOME_CATEGORIES    = ['Sponsorship', 'Registration', 'Fundraising', 'Grants', 'Canteen', 'Other Income'];

// ── Helpers ───────────────────────────────────────────────────────────────

function fmt(n: number) { return `$${n.toLocaleString()}`; }

/** Auto-select input content on focus for clean numeric UX */
function onFocusSelect(e: React.FocusEvent<HTMLInputElement>) {
  e.target.select();
}

// ── Progress bar ──────────────────────────────────────────────────────────

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = Math.min(100, max > 0 ? Math.round((value / max) * 100) : 0);
  const color = pct >= 100 ? '#dc2626' : pct >= 80 ? '#d97706' : '#16a34a';
  const label = pct >= 100 ? 'Over budget' : pct >= 80 ? 'Approaching limit' : 'On track';
  const labelColor = pct >= 100 ? 'text-red-600' : pct >= 80 ? 'text-amber-600' : 'text-green-600';
  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm text-muted-foreground">Budget utilisation</span>
        <div className="flex items-center gap-2">
          <span className={cn('text-xs font-semibold', labelColor)}>{label}</span>
          <span className="num-display text-sm font-bold text-foreground">{pct}%</span>
        </div>
      </div>
      <div className="w-full h-3 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

// ── Add entry form ─────────────────────────────────────────────────────────

function AddEntryForm({
  type,
  onAdd,
  onCancel,
}: {
  type: 'income' | 'on-field' | 'off-field';
  onAdd: (entry: Omit<FinanceEntry, 'id'>) => void;
  onCancel: () => void;
}) {
  const categories = type === 'income' ? INCOME_CATEGORIES : type === 'on-field' ? ON_FIELD_CATEGORIES : OFF_FIELD_CATEGORIES;
  const group: FinanceEntry['group'] = type === 'income' ? 'income' : type === 'on-field' ? 'on-field' : 'off-field';
  const entryType: 'income' | 'expense' = type === 'income' ? 'income' : 'expense';

  const [desc, setDesc] = useState('');
  const [cat, setCat] = useState(categories[0]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  const handleAdd = () => {
    if (!desc.trim()) { toast.error('Description required'); return; }
    const amt = Number(amount);
    if (!amt || amt <= 0) { toast.error('Amount must be greater than 0'); return; }
    onAdd({ description: desc.trim(), category: cat, group, amount: amt, type: entryType, date });
  };

  const bgColor = type === 'income' ? 'bg-green-50' : type === 'on-field' ? 'bg-blue-50' : 'bg-orange-50';

  return (
    <div className={cn('px-5 py-4 border-b border-border animate-fade-up', bgColor)}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-muted-foreground mb-1">Description *</label>
          <input
            type="text"
            placeholder="e.g. Ground hire — Round 6"
            value={desc}
            onChange={e => setDesc(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
            autoFocus
            className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Category</label>
          <select
            value={cat}
            onChange={e => setCat(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Amount ($)</label>
          <input
            type="number"
            placeholder="0"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            onFocus={onFocusSelect}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
            className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <button onClick={handleAdd} className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-foreground hover:opacity-90">
          Add
        </button>
        <button onClick={onCancel} className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-muted text-muted-foreground hover:bg-muted/80">
          Cancel
        </button>
      </div>
    </div>
  );
}

// ── Entry row ──────────────────────────────────────────────────────────────

function EntryRow({
  entry,
  onDelete,
  onUpdate,
}: {
  entry: FinanceEntry;
  onDelete: () => void;
  onUpdate: (updates: Partial<FinanceEntry>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [desc, setDesc] = useState(entry.description);
  const [amount, setAmount] = useState(entry.amount.toString());

  const save = () => {
    const amt = Number(amount);
    if (!desc.trim() || !amt || amt <= 0) return;
    onUpdate({ description: desc.trim(), amount: amt });
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-3 px-5 py-3 border-b border-border last:border-0 bg-muted/20">
        <input
          type="text"
          value={desc}
          onChange={e => setDesc(e.target.value)}
          className="flex-1 px-2 py-1 text-sm rounded border border-border bg-white focus:outline-none focus:ring-1 focus:ring-ring"
          autoFocus
        />
        <div className="flex items-center gap-1">
          <span className="text-sm text-muted-foreground">$</span>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            onFocus={onFocusSelect}
            onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
            className="w-24 px-2 py-1 text-sm rounded border border-border bg-white focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        <button onClick={save} className="p-1 text-green-600 hover:bg-green-50 rounded"><Check className="w-4 h-4" /></button>
        <button onClick={() => setEditing(false)} className="p-1 text-muted-foreground hover:bg-muted rounded"><X className="w-4 h-4" /></button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 px-5 py-3 border-b border-border last:border-0 hover:bg-muted/20 transition-colors group">
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground truncate">{entry.description}</div>
        <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
          <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{entry.category}</span>
          <span>{entry.date}</span>
        </div>
      </div>
      <div className={cn(
        'num-display text-base font-bold',
        entry.type === 'income' ? 'text-green-700' : 'text-foreground'
      )}>
        {entry.type === 'income' ? '+' : ''}{fmt(entry.amount)}
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => setEditing(true)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
          <Edit2 className="w-3.5 h-3.5" />
        </button>
        <button onClick={onDelete} className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// ── Category section ───────────────────────────────────────────────────────

function CategorySection({
  title,
  subtitle,
  entries,
  total,
  addType,
  accentColor,
  onDelete,
  onUpdate,
  onAdd,
}: {
  title: string;
  subtitle: string;
  entries: FinanceEntry[];
  total: number;
  addType: 'income' | 'on-field' | 'off-field';
  accentColor: string;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<FinanceEntry>) => void;
  onAdd: (entry: Omit<FinanceEntry, 'id'>) => void;
}) {
  const [open, setOpen] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  // Group by category
  const byCategory = useMemo(() => {
    const map = new Map<string, FinanceEntry[]>();
    entries.forEach(e => {
      const list = map.get(e.category) ?? [];
      list.push(e);
      map.set(e.category, list);
    });
    return map;
  }, [entries]);

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
      {/* Section header */}
      <div
        className="flex items-center justify-between px-5 py-4 border-b border-border cursor-pointer hover:bg-muted/20 transition-colors"
        onClick={() => setOpen(v => !v)}
      >
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-sm flex-shrink-0" style={{ background: accentColor }} />
          <div>
            <h3 className="section-heading text-sm text-foreground">{title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{subtitle} · {entries.length} entries</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={cn('num-display text-lg font-bold', addType === 'income' ? 'text-green-700' : 'text-foreground')}>
            {addType === 'income' ? '+' : ''}{fmt(total)}
          </span>
          {open ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
        </div>
      </div>

      {open && (
        <>
          {/* Add form */}
          {showAdd && (
            <AddEntryForm
              type={addType}
              onAdd={e => { onAdd(e); setShowAdd(false); toast.success('Entry added'); }}
              onCancel={() => setShowAdd(false)}
            />
          )}

          {/* Entries grouped by category */}
          {entries.length === 0 && !showAdd ? (
            <div className="px-5 py-8 text-center text-sm text-muted-foreground">
              No entries yet.{' '}
              <button className="underline hover:text-foreground" onClick={e => { e.stopPropagation(); setShowAdd(true); }}>
                Add one
              </button>
            </div>
          ) : (
            <>
              {Array.from(byCategory.entries()).map(([cat, catEntries]) => (
                <div key={cat}>
                  <div className="px-5 py-2 bg-muted/30 border-b border-border">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{cat}</span>
                    <span className="num-display text-xs text-muted-foreground ml-2">
                      {fmt(catEntries.reduce((s, e) => s + e.amount, 0))}
                    </span>
                  </div>
                  {catEntries.map(entry => (
                    <EntryRow
                      key={entry.id}
                      entry={entry}
                      onDelete={() => onDelete(entry.id)}
                      onUpdate={updates => onUpdate(entry.id, updates)}
                    />
                  ))}
                </div>
              ))}
            </>
          )}

          {/* Add button */}
          <div className="px-5 py-3 border-t border-border">
            <button
              onClick={e => { e.stopPropagation(); setShowAdd(v => !v); }}
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add {addType === 'income' ? 'Income' : addType === 'on-field' ? 'On-field Expense' : 'Off-field Expense'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function FinancePage() {
  const { finance, addFinanceEntry, deleteFinanceEntry, updateFinanceEntry, settings, updateSettings, players } = useApp();
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(settings.budget.toString());

  const primaryColor = settings.branding.primaryColor;

  // Totals
  const totals = useMemo(() => {
    const totalExpenses = finance.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    const totalIncome   = finance.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const onField       = finance.filter(e => e.group === 'on-field').reduce((s, e) => s + e.amount, 0);
    const offField      = finance.filter(e => e.group === 'off-field').reduce((s, e) => s + e.amount, 0);
    const net           = totalIncome - totalExpenses;
    const remaining     = settings.budget - totalExpenses;
    return { totalExpenses, totalIncome, onField, offField, net, remaining };
  }, [finance, settings.budget]);

  // Grouped entries
  const incomeEntries  = finance.filter(e => e.group === 'income');
  const onFieldEntries = finance.filter(e => e.group === 'on-field');
  const offFieldEntries= finance.filter(e => e.group === 'off-field');

  // ── Player payments auto-sync (derived from player data) ──────────────────
  const seasonGames = totalSeasonGames(settings);
  const curRound    = settings.season.currentRound ?? 1;

  const playerPaymentStats = useMemo(() => {
    const paidSoFarTotal = players.reduce((s, p) => s + budgetPaymentPerGame(p) * p.gamesPlayed, 0);
    const projRemainingTotal = players.reduce((s, p) =>
      s + projectedRemaining(budgetPaymentPerGame(p), seasonGames, curRound, p.availability), 0);
    const projSeasonTotal = players.reduce((s, p) =>
      s + projectedSeasonTotal(budgetPaymentPerGame(p), p.gamesPlayed, seasonGames, curRound, p.availability), 0);
    const capOnlyPaidSoFar = players.reduce((s, p) => s + paidSoFar(p.paymentPerGame, p.gamesPlayed), 0);
    const coachingPaidSoFar = players
      .filter(p => p.paymentType === 'Playing Coach')
      .reduce((s, p) => s + p.coachingPayment * p.gamesPlayed, 0);
    return { paidSoFarTotal, projRemainingTotal, projSeasonTotal, capOnlyPaidSoFar, coachingPaidSoFar };
  }, [players, seasonGames, curRound]);

  // Income by category (for breakdown)
  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    incomeEntries.forEach(e => map.set(e.category, (map.get(e.category) ?? 0) + e.amount));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [incomeEntries]);

  const saveBudget = () => {
    const val = Number(budgetInput);
    if (val > 0) { updateSettings({ budget: val }); toast.success('Budget updated'); }
    setEditingBudget(false);
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="section-heading text-2xl text-foreground">Finance</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Budget overview, income and expense tracking</p>
        </div>
        <button
          onClick={() => {
            const cols: CsvColumn<FinanceEntry>[] = [
              { header: 'Description', value: 'description' },
              { header: 'Type',        value: 'type' },
              { header: 'Group',       value: r => r.group ?? '' },
              { header: 'Category',    value: 'category' },
              { header: 'Amount ($)',  value: 'amount' },
              { header: 'Date',        value: 'date' },
            ];
            downloadCsv('finance-budget', cols, finance);
          }}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border border-border bg-white text-muted-foreground hover:bg-muted transition-colors flex-shrink-0"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* ── Summary cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Budget */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-border card-status-navy">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg" style={{ background: `${primaryColor}15` }}>
              <DollarSign className="w-4 h-4" style={{ color: primaryColor }} />
            </div>
          </div>
          {editingBudget ? (
            <div className="flex items-center gap-1">
              <span className="text-sm text-muted-foreground">$</span>
              <input
                type="number"
                value={budgetInput}
                onChange={e => setBudgetInput(e.target.value)}
                onFocus={onFocusSelect}
                onBlur={saveBudget}
                onKeyDown={e => e.key === 'Enter' && saveBudget()}
                autoFocus
                className="num-display text-xl font-bold w-28 border-b border-ring bg-transparent outline-none"
              />
            </div>
          ) : (
            <div
              className="num-display text-2xl font-bold text-foreground cursor-pointer hover:opacity-70"
              onClick={() => { setEditingBudget(true); setBudgetInput(settings.budget.toString()); }}
              title="Click to edit"
            >
              {fmt(settings.budget)}
            </div>
          )}
          <div className="text-xs text-muted-foreground mt-1">Total Budget</div>
        </div>

        {/* Total Income */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-border card-status-green">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg bg-green-50">
              <TrendingUp className="w-4 h-4 text-green-600" />
            </div>
          </div>
          <div className="num-display text-2xl font-bold text-green-700">{fmt(totals.totalIncome)}</div>
          <div className="text-xs text-muted-foreground mt-1">Total Income</div>
        </div>

        {/* Total Expenses */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-border card-status-red">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg bg-red-50">
              <TrendingDown className="w-4 h-4 text-red-600" />
            </div>
          </div>
          <div className="num-display text-2xl font-bold text-foreground">{fmt(totals.totalExpenses)}</div>
          <div className="text-xs text-muted-foreground mt-1">Total Expenses</div>
        </div>

        {/* Net */}
        <div className={cn(
          'bg-white rounded-xl p-5 shadow-sm border border-border',
          totals.net >= 0 ? 'card-status-green' : 'card-status-red'
        )}>
          <div className="flex items-center gap-2 mb-3">
            <div className={cn('p-2 rounded-lg', totals.net >= 0 ? 'bg-green-50' : 'bg-red-50')}>
              <DollarSign className={cn('w-4 h-4', totals.net >= 0 ? 'text-green-600' : 'text-red-600')} />
            </div>
          </div>
          <div className={cn('num-display text-2xl font-bold', totals.net >= 0 ? 'text-green-700' : 'text-red-600')}>
            {totals.net >= 0 ? '+' : ''}{fmt(totals.net)}
          </div>
          <div className="text-xs text-muted-foreground mt-1">Net Position</div>
        </div>
      </div>

      {/* Budget progress */}
      <div className="bg-white rounded-xl p-5 shadow-sm border border-border">
        <ProgressBar value={totals.totalExpenses} max={settings.budget} />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="text-xs text-muted-foreground">
            On-field: <span className="num-display font-semibold text-foreground">{fmt(totals.onField)}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            Off-field: <span className="num-display font-semibold text-foreground">{fmt(totals.offField)}</span>
          </div>
        </div>
      </div>

      {/* Income breakdown */}
      {incomeByCategory.length > 0 && (
        <div className="bg-white rounded-xl p-5 shadow-sm border border-border">
          <h3 className="section-heading text-xs text-muted-foreground mb-3">INCOME BY CATEGORY</h3>
          <div className="space-y-2">
            {incomeByCategory.map(([cat, amt]) => {
              const pct = totals.totalIncome > 0 ? Math.round((amt / totals.totalIncome) * 100) : 0;
              return (
                <div key={cat} className="flex items-center gap-3">
                  <div className="w-28 text-xs text-muted-foreground truncate">{cat}</div>
                  <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-green-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="num-display text-xs font-semibold text-foreground w-16 text-right">{fmt(amt)}</div>
                  <div className="text-xs text-muted-foreground w-8 text-right">{pct}%</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Player Payments Auto-Sync Panel ── */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <div
          className="flex items-center gap-3 px-5 py-4 border-b border-border"
          style={{ background: `${primaryColor}08` }}
        >
          <Users className="w-4 h-4" style={{ color: primaryColor }} />
          <div>
            <h3 className="section-heading text-sm text-foreground">PLAYER PAYMENTS — AUTO-SYNCED FROM SALARY CAP</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Calculated from player data · Round {curRound} of {seasonGames} · Update in Salary Cap module
            </p>
          </div>
        </div>
        <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-lg border border-border p-4">
            <div className="text-xs text-muted-foreground mb-1">Paid So Far (Budget)</div>
            <div className="num-display text-lg font-bold text-foreground">{fmt(playerPaymentStats.paidSoFarTotal)}</div>
            <div className="text-xs text-muted-foreground mt-1">Playing + coaching</div>
          </div>
          <div className="rounded-lg border border-border p-4">
            <div className="text-xs text-muted-foreground mb-1">Cap-Counted Only</div>
            <div className="num-display text-lg font-bold" style={{ color: primaryColor }}>{fmt(playerPaymentStats.capOnlyPaidSoFar)}</div>
            <div className="text-xs text-muted-foreground mt-1">Playing payments only</div>
          </div>
          <div className="rounded-lg border border-border p-4">
            <div className="text-xs text-muted-foreground mb-1">Proj. Remaining</div>
            <div className="num-display text-lg font-bold text-foreground">{fmt(playerPaymentStats.projRemainingTotal)}</div>
            <div className="text-xs text-muted-foreground mt-1">Available players</div>
          </div>
          <div className="rounded-lg border border-border p-4">
            <div className="text-xs text-muted-foreground mb-1">Proj. Season Total</div>
            <div className="num-display text-lg font-bold text-foreground">{fmt(playerPaymentStats.projSeasonTotal)}</div>
            <div className="text-xs text-muted-foreground mt-1">Full season forecast</div>
          </div>
        </div>
        {playerPaymentStats.coachingPaidSoFar > 0 && (
          <div className="px-5 pb-4">
            <div className="rounded-lg bg-violet-50 border border-violet-200 px-4 py-3 text-sm text-violet-800">
              <strong>Playing Coach payments:</strong> {fmt(playerPaymentStats.capOnlyPaidSoFar)} cap-counted + {fmt(playerPaymentStats.coachingPaidSoFar)} coaching = {fmt(playerPaymentStats.paidSoFarTotal)} total budget spend
            </div>
          </div>
        )}
      </div>

      {/* ── Category sections ── */}
      <CategorySection
        title="INCOME"
        subtitle="All income sources"
        entries={incomeEntries}
        total={totals.totalIncome}
        addType="income"
        accentColor="#16a34a"
        onDelete={deleteFinanceEntry}
        onUpdate={updateFinanceEntry}
        onAdd={addFinanceEntry}
      />

      <CategorySection
        title="ON-FIELD EXPENSES"
        subtitle="Player payments, coaching, equipment, medical"
        entries={onFieldEntries}
        total={totals.onField}
        addType="on-field"
        accentColor={primaryColor}
        onDelete={deleteFinanceEntry}
        onUpdate={updateFinanceEntry}
        onAdd={addFinanceEntry}
      />

      <CategorySection
        title="OFF-FIELD EXPENSES"
        subtitle="Venue, events, admin, travel, canteen"
        entries={offFieldEntries}
        total={totals.offField}
        addType="off-field"
        accentColor="#d97706"
        onDelete={deleteFinanceEntry}
        onUpdate={updateFinanceEntry}
        onAdd={addFinanceEntry}
      />
    </div>
  );
}
