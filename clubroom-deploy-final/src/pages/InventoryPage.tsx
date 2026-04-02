// InventoryPage.tsx
// Design: Tactical Board — Inventory tracker with status indicators and inline editing
// Features: Add/edit/delete items, status badges, issued/returned tracking

import { useState } from 'react';
import { Plus, Trash2, Edit2, Check, X, Download } from 'lucide-react';
import { useApp, InventoryItem } from '@/contexts/AppContext';
import { downloadCsv, CsvColumn } from '@/lib/exportCsv';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const CATEGORIES = ['Apparel', 'Equipment', 'Medical', 'Documents', 'Other'];
const STATUSES = ['OK', 'Low', 'Missing'] as const;

function StatusBadge({ status }: { status: InventoryItem['status'] }) {
  const styles = {
    OK: 'bg-green-100 text-green-700 border-green-200',
    Low: 'bg-amber-100 text-amber-700 border-amber-200',
    Missing: 'bg-red-100 text-red-700 border-red-200',
  };
  return (
    <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-semibold border', styles[status])}>
      {status}
    </span>
  );
}

const EMPTY_ITEM: Omit<InventoryItem, 'id'> = {
  name: '', category: 'Equipment', quantity: 1, issued: 0, returned: 0, notes: '', status: 'OK',
};

export default function InventoryPage() {
  const { inventory, addInventoryItem, updateInventoryItem, deleteInventoryItem } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState<Omit<InventoryItem, 'id'>>(EMPTY_ITEM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<InventoryItem>>({});
  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = ['All', ...CATEGORIES];
  const filtered = inventory.filter(i => categoryFilter === 'All' || i.category === categoryFilter);

  const okCount = inventory.filter(i => i.status === 'OK').length;
  const lowCount = inventory.filter(i => i.status === 'Low').length;
  const missingCount = inventory.filter(i => i.status === 'Missing').length;

  const handleAdd = () => {
    if (!newItem.name.trim()) { toast.error('Item name required'); return; }
    addInventoryItem(newItem);
    setNewItem(EMPTY_ITEM);
    setShowAdd(false);
    toast.success(`${newItem.name} added`);
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setEditValues({ ...item });
  };

  const saveEdit = () => {
    if (editingId) { updateInventoryItem(editingId, editValues); toast.success('Item updated'); }
    setEditingId(null);
    setEditValues({});
  };

  const cancelEdit = () => { setEditingId(null); setEditValues({}); };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="section-heading text-2xl text-foreground">Inventory</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {inventory.length} items · {okCount} OK · {lowCount} Low · {missingCount} Missing
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const cols: CsvColumn<InventoryItem>[] = [
                { header: 'Item',      value: 'name' },
                { header: 'Category', value: 'category' },
                { header: 'Status',   value: 'status' },
                { header: 'Quantity', value: 'quantity' },
                { header: 'Issued',   value: 'issued' },
                { header: 'Returned', value: 'returned' },
                { header: 'Notes',    value: 'notes' },
              ];
              const rows = categoryFilter === 'All' ? inventory : inventory.filter(i => i.category === categoryFilter);
              downloadCsv('inventory', cols, rows);
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border border-border bg-white text-muted-foreground hover:bg-muted transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors hover:opacity-90"
            style={{ background: 'oklch(0.28 0.06 245)' }}
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </div>

      {/* Status summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'All Good', count: okCount, stripe: 'card-status-green', color: 'text-green-600' },
          { label: 'Low Stock', count: lowCount, stripe: 'card-status-amber', color: 'text-amber-600' },
          { label: 'Missing', count: missingCount, stripe: 'card-status-red', color: 'text-red-600' },
        ].map(s => (
          <div key={s.label} className={cn('bg-white rounded-xl p-4 shadow-sm border border-border', s.stripe)}>
            <div className={cn('num-display text-3xl font-bold', s.color)}>{s.count}</div>
            <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Category filter */}
      <div className="flex flex-wrap gap-2">
        {categories.map(c => (
          <button
            key={c}
            onClick={() => setCategoryFilter(c)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
              categoryFilter === c ? 'text-white' : 'bg-white border border-border text-muted-foreground hover:bg-muted'
            )}
            style={categoryFilter === c ? { background: 'oklch(0.28 0.06 245)' } : {}}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Add Item Form */}
      {showAdd && (
        <div className="bg-white rounded-xl border border-border shadow-sm p-5 animate-fade-up">
          <h3 className="section-heading text-sm text-foreground mb-4">ADD NEW ITEM</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Item Name *</label>
              <input
                type="text"
                placeholder="e.g. Match Jumpers"
                value={newItem.name}
                onChange={e => setNewItem(p => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Category</label>
              <select
                value={newItem.category}
                onChange={e => setNewItem(p => ({ ...p, category: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Quantity</label>
              <input
                type="number"
                onFocus={e => e.target.select()}
                value={newItem.quantity}
                onChange={e => setNewItem(p => ({ ...p, quantity: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Issued</label>
              <input
                type="number"
                onFocus={e => e.target.select()}
                value={newItem.issued}
                onChange={e => setNewItem(p => ({ ...p, issued: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Status</label>
              <select
                value={newItem.status}
                onChange={e => setNewItem(p => ({ ...p, status: e.target.value as any }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Notes</label>
              <input
                type="text"
                placeholder="Optional notes..."
                value={newItem.notes}
                onChange={e => setNewItem(p => ({ ...p, notes: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button
              onClick={handleAdd}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white hover:opacity-90"
              style={{ background: 'oklch(0.28 0.06 245)' }}
            >
              Add Item
            </button>
            <button
              onClick={() => { setShowAdd(false); setNewItem(EMPTY_ITEM); }}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-muted text-muted-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Inventory list */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border" style={{ background: 'oklch(0.97 0.003 240)' }}>
                {['Item', 'Category', 'Qty', 'Issued', 'Returned', 'Status', 'Notes', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground section-heading tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <img
                        src="https://d2xsxph8kpxj0f.cloudfront.net/310519663463010626/WV8nk9t9fvqDCmuj4euymk/clubroom-empty-state-n5fJbcsT3FUiDtZ9LYGWcG.webp"
                        alt="No items"
                        className="w-20 h-20 object-contain opacity-40"
                      />
                      <span className="text-sm text-muted-foreground">No inventory items found</span>
                    </div>
                  </td>
                </tr>
              )}
              {filtered.map(item => {
                const isEditing = editingId === item.id;
                return (
                  <tr
                    key={item.id}
                    className={cn(
                      'border-b border-border last:border-0 transition-colors',
                      isEditing ? 'bg-blue-50' : 'hover:bg-muted/30',
                      item.status === 'Missing' ? 'bg-red-50/30' : item.status === 'Low' ? 'bg-amber-50/30' : ''
                    )}
                  >
                    <td className="px-4 py-3 font-medium text-foreground">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editValues.name ?? ''}
                          onChange={e => setEditValues(v => ({ ...v, name: e.target.value }))}
                          className="editable-cell w-36"
                        />
                      ) : item.name}
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <select
                          value={editValues.category ?? 'Equipment'}
                          onChange={e => setEditValues(v => ({ ...v, category: e.target.value }))}
                          className="text-xs rounded border border-border px-2 py-1"
                        >
                          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      ) : (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{item.category}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <input type="number" value={editValues.quantity ?? 0} onChange={e => setEditValues(v => ({ ...v, quantity: Number(e.target.value) }))} onFocus={e => e.target.select()} className="editable-cell w-14" />
                      ) : (
                        <span className="num-display font-semibold">{item.quantity}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <input type="number" value={editValues.issued ?? 0} onChange={e => setEditValues(v => ({ ...v, issued: Number(e.target.value) }))} onFocus={e => e.target.select()} className="editable-cell w-14" />
                      ) : (
                        <span className="num-display text-muted-foreground">{item.issued}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <input type="number" value={editValues.returned ?? 0} onChange={e => setEditValues(v => ({ ...v, returned: Number(e.target.value) }))} onFocus={e => e.target.select()} className="editable-cell w-14" />
                      ) : (
                        <span className="num-display text-muted-foreground">{item.returned}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <select
                          value={editValues.status ?? 'OK'}
                          onChange={e => setEditValues(v => ({ ...v, status: e.target.value as any }))}
                          className="text-xs rounded border border-border px-2 py-1"
                        >
                          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      ) : (
                        <StatusBadge status={item.status} />
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-32 truncate">
                      {isEditing ? (
                        <input type="text" value={editValues.notes ?? ''} onChange={e => setEditValues(v => ({ ...v, notes: e.target.value }))} className="editable-cell w-28" />
                      ) : item.notes || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {isEditing ? (
                          <>
                            <button onClick={saveEdit} className="p-1.5 rounded-md text-green-600 hover:bg-green-50"><Check className="w-4 h-4" /></button>
                            <button onClick={cancelEdit} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted"><X className="w-4 h-4" /></button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => startEdit(item)} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted"><Edit2 className="w-4 h-4" /></button>
                            <button onClick={() => { deleteInventoryItem(item.id); toast.success(`${item.name} removed`); }} className="p-1.5 rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
