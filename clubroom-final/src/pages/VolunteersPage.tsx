// VolunteersPage.tsx
// Design: Tactical Board — two-tab volunteer management
// Tab 1: Game Day Roles — roles that must be filled each round, with round history
// Tab 2: Season Volunteers — general season-long volunteer list (no weekly reset)

import { useState, useMemo } from 'react';
import {
  Plus, Trash2, Edit2, Check, X, Heart, AlertTriangle,
  History, ChevronDown, ChevronUp, Users, Download
} from 'lucide-react';
import {
  useApp,
  GameDayRole,
  RoundAssignment,
  SeasonVolunteer,
} from '@/contexts/AppContext';
import { downloadCsv, CsvColumn } from '@/lib/exportCsv';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const SUGGESTED_ROLES = [
  'Runner', 'Water Carrier', 'Boundary Umpire', 'Goal Umpire',
  'Timekeeper', 'First Aid / Trainer', 'Canteen', 'Umpire Escort',
  'Social Media / Photographer', 'Scoreboard', 'Gate Duty', 'Other',
];

// ============================================================
// GAME DAY ROLES TAB
// ============================================================

function GameDayRolesTab() {
  const {
    gameDayRoles, addGameDayRole, updateGameDayRole, deleteGameDayRole,
    roundAssignments, setRoundAssignment,
    settings,
  } = useApp();

  const currentRound = settings.season.currentRound ?? 1;
  const totalRounds  = settings.season.totalGames ?? 16;

  // UI state
  const [showAddRole, setShowAddRole]   = useState(false);
  const [newRoleName, setNewRoleName]   = useState('');
  const [newRoleNotes, setNewRoleNotes] = useState('');
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [editRoleName, setEditRoleName]   = useState('');
  const [editRoleNotes, setEditRoleNotes] = useState('');
  const [historyRoleId, setHistoryRoleId] = useState<string | null>(null);

  // For each role, get the current round's assignment
  const getAssignment = (roleId: string, round: number): RoundAssignment | undefined =>
    roundAssignments.find(a => a.roleId === roleId && a.round === round);

  // Summary stats for current round
  const { filled, unfilled } = useMemo(() => {
    let f = 0, u = 0;
    gameDayRoles.forEach(role => {
      const a = getAssignment(role.id, currentRound);
      if (a && a.assignedTo.trim()) f++; else u++;
    });
    return { filled: f, unfilled: u };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameDayRoles, roundAssignments, currentRound]);

  const handleAddRole = () => {
    if (!newRoleName.trim()) { toast.error('Role name is required'); return; }
    addGameDayRole({ name: newRoleName.trim(), notes: newRoleNotes.trim() });
    setNewRoleName(''); setNewRoleNotes(''); setShowAddRole(false);
    toast.success('Role added');
  };

  const startEditRole = (role: GameDayRole) => {
    setEditingRoleId(role.id);
    setEditRoleName(role.name);
    setEditRoleNotes(role.notes);
  };

  const saveEditRole = () => {
    if (!editRoleName.trim()) { toast.error('Role name is required'); return; }
    if (editingRoleId) {
      updateGameDayRole(editingRoleId, { name: editRoleName.trim(), notes: editRoleNotes.trim() });
      toast.success('Role updated');
    }
    setEditingRoleId(null);
  };

  // History: all past rounds for a role
  const getRoleHistory = (roleId: string) =>
    roundAssignments
      .filter(a => a.roleId === roleId && a.round !== currentRound && a.assignedTo.trim())
      .sort((a, b) => b.round - a.round);

  // Split into unfilled / filled for current round
  const unfilledRoles = gameDayRoles.filter(r => {
    const a = getAssignment(r.id, currentRound);
    return !a || !a.assignedTo.trim();
  });
  const filledRoles = gameDayRoles.filter(r => {
    const a = getAssignment(r.id, currentRound);
    return a && a.assignedTo.trim();
  });

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="section-heading text-xs px-2 py-0.5 rounded-full text-white"
              style={{ background: 'oklch(0.28 0.06 245)' }}
            >
              ROUND {currentRound}
            </span>
            <span className="text-xs text-muted-foreground">of {totalRounds}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {filled} of {gameDayRoles.length} roles filled for Round {currentRound}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              // Build a flat CSV: one row per role, with current round assignment
              type RoleRow = { role: string; notes: string; round: number; assignedTo: string };
              const rows: RoleRow[] = gameDayRoles.map(role => {
                const a = roundAssignments.find(a => a.roleId === role.id && a.round === currentRound);
                return { role: role.name, notes: role.notes, round: currentRound, assignedTo: a?.assignedTo ?? '' };
              });
              const cols: CsvColumn<RoleRow>[] = [
                { header: 'Role',        value: 'role' },
                { header: 'Notes',       value: 'notes' },
                { header: 'Round',       value: 'round' },
                { header: 'Assigned To', value: 'assignedTo' },
                { header: 'Status',      value: r => r.assignedTo ? 'Filled' : 'Unfilled' },
              ];
              downloadCsv(`gameday-roles-round${currentRound}`, cols, rows);
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border border-border bg-white text-muted-foreground hover:bg-muted transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => setShowAddRole(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors hover:opacity-90 flex-shrink-0"
            style={{ background: 'oklch(0.28 0.06 245)' }}
          >
            <Plus className="w-4 h-4" />
            Add Role
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white rounded-xl p-4 shadow-sm border border-border card-status-green">
          <div className="num-display text-3xl font-bold text-foreground">{filled}</div>
          <div className="text-xs text-muted-foreground mt-1">Filled</div>
        </div>
        <div className={cn('bg-white rounded-xl p-4 shadow-sm border border-border', unfilled > 0 ? 'card-status-red' : 'card-status-green')}>
          <div className={cn('num-display text-3xl font-bold', unfilled > 0 ? 'text-red-600' : 'text-foreground')}>{unfilled}</div>
          <div className="text-xs text-muted-foreground mt-1">Unfilled</div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm border border-border card-status-navy">
          <div className="num-display text-3xl font-bold text-foreground">{gameDayRoles.length}</div>
          <div className="text-xs text-muted-foreground mt-1">Total Roles</div>
        </div>
      </div>

      {/* Unfilled alert */}
      {unfilled > 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg border bg-red-50 border-red-200">
          <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span className="text-sm font-medium text-red-800">
            {unfilled} role{unfilled > 1 ? 's' : ''} still need to be filled for Round {currentRound}.
          </span>
        </div>
      )}

      {/* Add Role form */}
      {showAddRole && (
        <div className="bg-white rounded-xl border border-border shadow-sm p-5 animate-fade-up">
          <h3 className="section-heading text-sm text-foreground mb-4">ADD GAME DAY ROLE</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Role Name *</label>
              <input
                type="text"
                placeholder="e.g. Runner"
                value={newRoleName}
                onChange={e => setNewRoleName(e.target.value)}
                list="role-suggestions"
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <datalist id="role-suggestions">
                {SUGGESTED_ROLES.map(r => <option key={r} value={r} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Notes (optional)</label>
              <input
                type="text"
                placeholder="e.g. Premiers only"
                value={newRoleNotes}
                onChange={e => setNewRoleNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button
              onClick={handleAddRole}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white hover:opacity-90"
              style={{ background: 'oklch(0.28 0.06 245)' }}
            >
              Add Role
            </button>
            <button
              onClick={() => { setShowAddRole(false); setNewRoleName(''); setNewRoleNotes(''); }}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-muted text-muted-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Unfilled roles */}
      {unfilledRoles.length > 0 && (
        <div>
          <h3 className="section-heading text-xs text-red-600 mb-2 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            UNFILLED — ACTION REQUIRED
          </h3>
          <div className="space-y-2">
            {unfilledRoles.map(role => (
              <RoleRow
                key={role.id}
                role={role}
                currentRound={currentRound}
                assignment={getAssignment(role.id, currentRound)}
                isEditing={editingRoleId === role.id}
                editRoleName={editRoleName}
                editRoleNotes={editRoleNotes}
                setEditRoleName={setEditRoleName}
                setEditRoleNotes={setEditRoleNotes}
                onEdit={() => startEditRole(role)}
                onSaveEdit={saveEditRole}
                onCancelEdit={() => setEditingRoleId(null)}
                onDelete={() => { deleteGameDayRole(role.id); toast.success('Role removed'); }}
                onAssign={(val) => setRoundAssignment(role.id, currentRound, val)}
                historyOpen={historyRoleId === role.id}
                onToggleHistory={() => setHistoryRoleId(prev => prev === role.id ? null : role.id)}
                history={getRoleHistory(role.id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Filled roles */}
      {filledRoles.length > 0 && (
        <div>
          <h3 className="section-heading text-xs text-green-600 mb-2 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            FILLED ROLES
          </h3>
          <div className="space-y-2">
            {filledRoles.map(role => (
              <RoleRow
                key={role.id}
                role={role}
                currentRound={currentRound}
                assignment={getAssignment(role.id, currentRound)}
                isEditing={editingRoleId === role.id}
                editRoleName={editRoleName}
                editRoleNotes={editRoleNotes}
                setEditRoleName={setEditRoleName}
                setEditRoleNotes={setEditRoleNotes}
                onEdit={() => startEditRole(role)}
                onSaveEdit={saveEditRole}
                onCancelEdit={() => setEditingRoleId(null)}
                onDelete={() => { deleteGameDayRole(role.id); toast.success('Role removed'); }}
                onAssign={(val) => setRoundAssignment(role.id, currentRound, val)}
                historyOpen={historyRoleId === role.id}
                onToggleHistory={() => setHistoryRoleId(prev => prev === role.id ? null : role.id)}
                history={getRoleHistory(role.id)}
              />
            ))}
          </div>
        </div>
      )}

      {gameDayRoles.length === 0 && (
        <div className="bg-white rounded-xl border border-border p-12 text-center">
          <Heart className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
          <p className="text-sm text-muted-foreground font-medium">No game day roles yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Add roles like Runner, Water Carrier, Timekeeper to get started.</p>
        </div>
      )}
    </div>
  );
}

// ── Role Row component ────────────────────────────────────────────────────────

interface RoleRowProps {
  role: GameDayRole;
  currentRound: number;
  assignment: RoundAssignment | undefined;
  isEditing: boolean;
  editRoleName: string;
  editRoleNotes: string;
  setEditRoleName: (v: string) => void;
  setEditRoleNotes: (v: string) => void;
  onEdit: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
  onAssign: (val: string) => void;
  historyOpen: boolean;
  onToggleHistory: () => void;
  history: RoundAssignment[];
}

function RoleRow({
  role, currentRound, assignment, isEditing,
  editRoleName, editRoleNotes, setEditRoleName, setEditRoleNotes,
  onEdit, onSaveEdit, onCancelEdit, onDelete,
  onAssign, historyOpen, onToggleHistory, history,
}: RoleRowProps) {
  const isFilled = assignment && assignment.assignedTo.trim();

  return (
    <div className={cn(
      'bg-white rounded-xl border shadow-sm p-4 transition-colors',
      isFilled ? 'border-border' : 'border-red-200 bg-red-50/20',
    )}>
      {isEditing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Role Name</label>
              <input
                type="text"
                value={editRoleName}
                onChange={e => setEditRoleName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Notes</label>
              <input
                type="text"
                value={editRoleNotes}
                onChange={e => setEditRoleNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={onSaveEdit} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white" style={{ background: 'oklch(0.28 0.06 245)' }}>
              <Check className="w-3 h-3" /> Save
            </button>
            <button onClick={onCancelEdit} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-muted text-muted-foreground">
              <X className="w-3 h-3" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            {/* Status dot */}
            <div className={cn('w-2 h-2 rounded-full mt-1.5 flex-shrink-0', isFilled ? 'bg-green-500' : 'bg-red-400')} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-foreground">{role.name}</span>
                {role.notes && (
                  <span className="text-xs text-muted-foreground">— {role.notes}</span>
                )}
              </div>
              {/* Assignment input */}
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  placeholder={`Assign for Round ${currentRound}…`}
                  value={assignment?.assignedTo ?? ''}
                  onChange={e => onAssign(e.target.value)}
                  className={cn(
                    'flex-1 px-3 py-1.5 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-ring',
                    isFilled ? 'border-border' : 'border-red-300 bg-red-50/40'
                  )}
                />
                {isFilled && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 border border-green-200 px-2 py-1 rounded-full flex-shrink-0">
                    <Check className="w-3 h-3" /> Filled
                  </span>
                )}
              </div>
            </div>
            {/* Actions */}
            <div className="flex items-center gap-1 flex-shrink-0">
              {history.length > 0 && (
                <button
                  onClick={onToggleHistory}
                  className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors"
                  title="View history"
                >
                  {historyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <History className="w-3.5 h-3.5" />}
                </button>
              )}
              <button onClick={onEdit} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors">
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              <button onClick={onDelete} className="p-1.5 rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-600 transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* History panel */}
          {historyOpen && history.length > 0 && (
            <div className="mt-2 pt-3 border-t border-border/60">
              <div className="section-heading text-xs text-muted-foreground mb-2 flex items-center gap-1">
                <History className="w-3 h-3" /> PREVIOUS ROUNDS
              </div>
              <div className="space-y-1">
                {history.map(h => (
                  <div key={h.id} className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="num-display font-semibold w-16 flex-shrink-0">Round {h.round}</span>
                    <span className="text-foreground">{h.assignedTo}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================
// SEASON VOLUNTEERS TAB
// ============================================================

function SeasonVolunteersTab() {
  const { seasonVolunteers, addSeasonVolunteer, updateSeasonVolunteer, deleteSeasonVolunteer } = useApp();

  const [showAdd, setShowAdd] = useState(false);
  const [newVol, setNewVol] = useState<Omit<SeasonVolunteer, 'id'>>({ name: '', role: '', contact: '', notes: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<SeasonVolunteer>>({});

  const handleAdd = () => {
    if (!newVol.name.trim()) { toast.error('Volunteer name is required'); return; }
    addSeasonVolunteer(newVol);
    setNewVol({ name: '', role: '', contact: '', notes: '' });
    setShowAdd(false);
    toast.success('Volunteer added');
  };

  const startEdit = (v: SeasonVolunteer) => {
    setEditingId(v.id);
    setEditValues({ ...v });
  };

  const saveEdit = () => {
    if (editingId) {
      updateSeasonVolunteer(editingId, editValues);
      toast.success('Volunteer updated');
    }
    setEditingId(null);
    setEditValues({});
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {seasonVolunteers.length} season volunteer{seasonVolunteers.length !== 1 ? 's' : ''} registered
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const cols: CsvColumn<SeasonVolunteer>[] = [
                { header: 'Name',    value: 'name' },
                { header: 'Role',    value: 'role' },
                { header: 'Contact', value: 'contact' },
                { header: 'Notes',   value: 'notes' },
              ];
              downloadCsv('season-volunteers', cols, seasonVolunteers);
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border border-border bg-white text-muted-foreground hover:bg-muted transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors hover:opacity-90 flex-shrink-0"
            style={{ background: 'oklch(0.28 0.06 245)' }}
          >
            <Plus className="w-4 h-4" />
            Add Volunteer
          </button>
        </div>
      </div>

      {/* Add form */}
      {showAdd && (
        <div className="bg-white rounded-xl border border-border shadow-sm p-5 animate-fade-up">
          <h3 className="section-heading text-sm text-foreground mb-4">ADD SEASON VOLUNTEER</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Name *</label>
              <input type="text" placeholder="Full name" value={newVol.name}
                onChange={e => setNewVol(p => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Role</label>
              <input type="text" placeholder="e.g. Canteen Coordinator" value={newVol.role}
                onChange={e => setNewVol(p => ({ ...p, role: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Contact</label>
              <input type="text" placeholder="Phone or email" value={newVol.contact}
                onChange={e => setNewVol(p => ({ ...p, contact: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Notes</label>
              <input type="text" placeholder="Any notes..." value={newVol.notes}
                onChange={e => setNewVol(p => ({ ...p, notes: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={handleAdd} className="px-4 py-2 rounded-lg text-sm font-semibold text-white hover:opacity-90" style={{ background: 'oklch(0.28 0.06 245)' }}>
              Add Volunteer
            </button>
            <button onClick={() => { setShowAdd(false); setNewVol({ name: '', role: '', contact: '', notes: '' }); }}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-muted text-muted-foreground">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Volunteer list */}
      <div className="space-y-2">
        {seasonVolunteers.map(v => (
          <div key={v.id} className="bg-white rounded-xl border border-border shadow-sm p-4">
            {editingId === v.id ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Name</label>
                    <input type="text" value={editValues.name ?? ''} onChange={e => setEditValues(p => ({ ...p, name: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Role</label>
                    <input type="text" value={editValues.role ?? ''} onChange={e => setEditValues(p => ({ ...p, role: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Contact</label>
                    <input type="text" value={editValues.contact ?? ''} onChange={e => setEditValues(p => ({ ...p, contact: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Notes</label>
                    <input type="text" value={editValues.notes ?? ''} onChange={e => setEditValues(p => ({ ...p, notes: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={saveEdit} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white" style={{ background: 'oklch(0.28 0.06 245)' }}>
                    <Check className="w-3 h-3" /> Save
                  </button>
                  <button onClick={() => { setEditingId(null); setEditValues({}); }} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-muted text-muted-foreground">
                    <X className="w-3 h-3" /> Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0" style={{ background: 'oklch(0.28 0.06 245)' }}>
                  {v.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-foreground">{v.name}</div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                    {v.role && <span className="text-xs text-muted-foreground">{v.role}</span>}
                    {v.contact && <span className="text-xs text-muted-foreground">{v.contact}</span>}
                    {v.notes && <span className="text-xs text-muted-foreground italic">{v.notes}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => startEdit(v)} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => { deleteSeasonVolunteer(v.id); toast.success('Volunteer removed'); }}
                    className="p-1.5 rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-600 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {seasonVolunteers.length === 0 && (
          <div className="bg-white rounded-xl border border-border p-12 text-center">
            <Users className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
            <p className="text-sm text-muted-foreground font-medium">No season volunteers yet.</p>
            <p className="text-xs text-muted-foreground mt-1">Add your regular volunteers who help throughout the season.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function VolunteersPage() {
  const [activeTab, setActiveTab] = useState<'gameday' | 'season'>('gameday');
  const { gameDayRoles, roundAssignments, seasonVolunteers, settings } = useApp();

  const currentRound = settings.season.currentRound ?? 1;

  // Unfilled count for badge
  const unfilledCount = gameDayRoles.filter(role => {
    const a = roundAssignments.find(a => a.roleId === role.id && a.round === currentRound);
    return !a || !a.assignedTo.trim();
  }).length;

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      {/* Page header */}
      <div>
        <h2 className="section-heading text-2xl text-foreground">Volunteers</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Game day roles and season volunteers
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/50 rounded-xl p-1 w-fit">
        <button
          onClick={() => setActiveTab('gameday')}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all',
            activeTab === 'gameday'
              ? 'bg-white shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Heart className="w-4 h-4" />
          Game Day Roles
          {unfilledCount > 0 && (
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-bold text-white" style={{ background: 'oklch(0.62 0.22 27)' }}>
              {unfilledCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('season')}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all',
            activeTab === 'season'
              ? 'bg-white shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Users className="w-4 h-4" />
          Season Volunteers
          <span className="text-xs text-muted-foreground font-normal">({seasonVolunteers.length})</span>
        </button>
      </div>

      {/* Tab content */}
      {activeTab === 'gameday' ? <GameDayRolesTab /> : <SeasonVolunteersTab />}
    </div>
  );
}
