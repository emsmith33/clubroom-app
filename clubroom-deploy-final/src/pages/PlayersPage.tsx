// PlayersPage.tsx
// Design: Tactical Board — Clean card-based player table, inline editing, team filter
// Features: Add/edit/delete players, toggle paid status, filter by team
// Games tracking: gamesPlayed, availability per player
// Payment model: paymentPerGame ($ per game played)

import { useState, useMemo } from 'react';
import { Plus, Search, Trash2, Edit2, Check, X, UserPlus, Activity, Download } from 'lucide-react';
import { useApp, Player, AvailabilityStatus, totalSeasonGames, paidSoFar } from '@/contexts/AppContext';
import { downloadCsv, CsvColumn } from '@/lib/exportCsv';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const JUMPER_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const REG_STATUSES = ['Registered', 'Unregistered'] as const;
const AVAILABILITY_OPTIONS: AvailabilityStatus[] = ['Available', 'Injured', 'Unavailable', 'Not Selected'];

const AVAILABILITY_COLORS: Record<AvailabilityStatus, string> = {
  'Available':      'bg-green-100 text-green-700 border-green-200',
  'Injured':        'bg-red-100 text-red-700 border-red-200',
  'Unavailable':    'bg-amber-100 text-amber-700 border-amber-200',
  'Not Selected':   'bg-gray-100 text-gray-500 border-gray-200',
};

function StatusBadge({ status }: { status: Player['registrationStatus'] }) {
  return (
    <span className={cn(
      'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold',
      status === 'Registered'
        ? 'bg-green-100 text-green-700 border border-green-200'
        : 'bg-red-100 text-red-700 border border-red-200'
    )}>
      {status}
    </span>
  );
}

function PaidToggle({ paid, onChange }: { paid: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!paid)}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors',
        paid
          ? 'bg-green-100 text-green-700 border border-green-200 hover:bg-green-200'
          : 'bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200'
      )}
    >
      {paid ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
      {paid ? 'Paid' : 'Unpaid'}
    </button>
  );
}

function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  return (
    <span className={cn('inline-flex px-1.5 py-0.5 rounded text-xs font-medium border', AVAILABILITY_COLORS[status])}>
      {status}
    </span>
  );
}

const EMPTY_PLAYER: Omit<Player, 'id'> = {
  name: '', mobile: '', number: '', jumperSize: 'L',
  registrationStatus: 'Registered', paid: false,
  paymentPerGame: 0, paymentType: 'Per Game Player', coachingPayment: 0,
  points: 0, team: 'Premiers',
  gamesPlayed: 0, availability: 'Available',
};

export default function PlayersPage() {
  const { players, addPlayer, updatePlayer, deletePlayer, settings } = useApp();
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [newPlayer, setNewPlayer] = useState<Omit<Player, 'id'>>(() => ({ ...EMPTY_PLAYER, team: settings.teamLabels[0] ?? 'Premiers' }));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<Player>>({});
  const [showGamesCol, setShowGamesCol] = useState(true);

  const teams = ['All', ...settings.teamLabels];
  const defaultTeam = settings.teamLabels[0] ?? 'Premiers';
  const seasonTotal = totalSeasonGames(settings);

  const filtered = useMemo(() => {
    return players.filter(p => {
      const matchSearch = !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.number.includes(search);
      const matchTeam = teamFilter === 'All' || p.team === teamFilter;
      return matchSearch && matchTeam;
    });
  }, [players, search, teamFilter]);

  const handleAdd = () => {
    if (!newPlayer.name.trim()) { toast.error('Player name is required'); return; }
    addPlayer(newPlayer);
    setNewPlayer({ ...EMPTY_PLAYER, team: defaultTeam });
    setShowAdd(false);
    toast.success(`${newPlayer.name} added`);
  };

  const startEdit = (p: Player) => {
    setEditingId(p.id);
    setEditValues({ ...p });
  };

  const saveEdit = () => {
    if (editingId && editValues.name?.trim()) {
      updatePlayer(editingId, editValues);
      toast.success('Player updated');
    }
    setEditingId(null);
    setEditValues({});
  };

  const cancelEdit = () => { setEditingId(null); setEditValues({}); };

  const handleDelete = (p: Player) => {
    deletePlayer(p.id);
    toast.success(`${p.name} removed`);
  };

  const totalPaid = players.filter(p => p.paid).length;
  const totalRegistered = players.filter(p => p.registrationStatus === 'Registered').length;
  const totalInjured = players.filter(p => p.availability === 'Injured').length;
  const totalPaidSoFar = players.filter(p => p.paid).reduce((s, p) => s + paidSoFar(p.paymentPerGame, p.gamesPlayed), 0);

  const primaryColor = settings.branding.primaryColor;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="section-heading text-2xl text-foreground">Players</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {players.length} players · {totalRegistered} registered · {totalPaid} paid
            {totalInjured > 0 && <span className="text-red-500 ml-2">· {totalInjured} injured</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowGamesCol(v => !v)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors',
              showGamesCol ? 'text-white border-transparent' : 'bg-white border-border text-muted-foreground hover:bg-muted'
            )}
            style={showGamesCol ? { background: primaryColor } : {}}
          >
            <Activity className="w-3.5 h-3.5" />
            Games
          </button>
          <button
            onClick={() => {
              const seasonGames = totalSeasonGames(settings);
              const curRound = settings.season.currentRound ?? 1;
              const cols: CsvColumn<Player>[] = [
                { header: 'Name',               value: 'name' },
                { header: 'Number',             value: 'number' },
                { header: 'Team',               value: 'team' },
                { header: 'Registration',       value: 'registrationStatus' },
                { header: 'Paid',               value: r => r.paid ? 'Yes' : 'No' },
                { header: '$/Game',             value: 'paymentPerGame' },
                { header: 'Games Played',       value: 'gamesPlayed' },
                { header: 'Paid So Far ($)',     value: r => paidSoFar(r.paymentPerGame, r.gamesPlayed) },
                { header: 'Availability',       value: 'availability' },
                { header: 'Points',             value: 'points' },
                { header: 'Jumper Size',        value: 'jumperSize' },
                { header: 'Mobile',             value: 'mobile' },
              ];
              const rows = teamFilter === 'All' ? players : players.filter(p => p.team === teamFilter);
              downloadCsv(`players-round${curRound}`, cols, rows);
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border border-border bg-white text-muted-foreground hover:bg-muted transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors hover:opacity-90"
            style={{ background: primaryColor }}
          >
            <UserPlus className="w-4 h-4" />
            Add Player
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name or number..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="flex gap-2">
          {teams.map(t => (
            <button
              key={t}
              onClick={() => setTeamFilter(t)}
              className={cn(
                'px-3 py-2 rounded-lg text-xs font-semibold transition-colors',
                teamFilter === t
                  ? 'text-white'
                  : 'bg-white border border-border text-muted-foreground hover:bg-muted'
              )}
              style={teamFilter === t ? { background: primaryColor } : {}}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Add Player Form */}
      {showAdd && (
        <div className="bg-white rounded-xl border border-border shadow-sm p-5 animate-fade-up">
          <h3 className="section-heading text-sm text-foreground mb-4">ADD NEW PLAYER</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {[
              { label: 'Name *', key: 'name', type: 'text', placeholder: 'Full name' },
              { label: 'Mobile', key: 'mobile', type: 'text', placeholder: '04xx xxx xxx' },
              { label: 'Number', key: 'number', type: 'text', placeholder: '#' },
            ].map(f => (
              <div key={f.key}>
                <label className="block text-xs font-medium text-muted-foreground mb-1">{f.label}</label>
                <input
                  type={f.type}
                  placeholder={f.placeholder}
                  value={(newPlayer as any)[f.key]}
                  onChange={e => setNewPlayer(prev => ({ ...prev, [f.key]: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            ))}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Jumper Size</label>
              <select
                value={newPlayer.jumperSize}
                onChange={e => setNewPlayer(prev => ({ ...prev, jumperSize: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {JUMPER_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Registration</label>
              <select
                value={newPlayer.registrationStatus}
                onChange={e => setNewPlayer(prev => ({ ...prev, registrationStatus: e.target.value as any }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {REG_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Team</label>
              <select
                value={newPlayer.team}
                onChange={e => setNewPlayer(prev => ({ ...prev, team: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {settings.teamLabels.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Payment Per Game ($)</label>
              <input
                type="number"
                onFocus={e => e.target.select()}
                placeholder="0"
                value={newPlayer.paymentPerGame}
                onChange={e => setNewPlayer(prev => ({ ...prev, paymentPerGame: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Points</label>
              <input
                type="number"
                onFocus={e => e.target.select()}
                placeholder="0"
                value={newPlayer.points}
                onChange={e => setNewPlayer(prev => ({ ...prev, points: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Games Played</label>
              <input
                type="number"
                onFocus={e => e.target.select()}
                min={0}
                placeholder="0"
                value={newPlayer.gamesPlayed}
                onChange={e => setNewPlayer(prev => ({ ...prev, gamesPlayed: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Availability</label>
              <select
                value={newPlayer.availability}
                onChange={e => setNewPlayer(prev => ({ ...prev, availability: e.target.value as AvailabilityStatus }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {AVAILABILITY_OPTIONS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button
              onClick={handleAdd}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white transition-colors hover:opacity-90"
              style={{ background: primaryColor }}
            >
              <Plus className="w-4 h-4 inline mr-1.5" />
              Add Player
            </button>
            <button
              onClick={() => { setShowAdd(false); setNewPlayer({ ...EMPTY_PLAYER, team: defaultTeam }); }}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Players Table */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border" style={{ background: 'oklch(0.97 0.003 240)' }}>
                {['#', 'Name', 'Mobile', 'Size', 'Registration', '$/Game', 'Points', 'Team',
                  ...(showGamesCol ? ['Played', 'Availability'] : []),
                  'Actions'
                ].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground section-heading tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={showGamesCol ? 11 : 9} className="px-4 py-12 text-center text-muted-foreground text-sm">
                    No players found
                  </td>
                </tr>
              )}
              {filtered.map((player) => {
                const isEditing = editingId === player.id;
                return (
                  <tr
                    key={player.id}
                    className={cn(
                      'border-b border-border last:border-0 transition-colors',
                      isEditing ? 'bg-blue-50' : 'hover:bg-muted/40'
                    )}
                  >
                    {/* Number */}
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editValues.number ?? ''}
                          onChange={e => setEditValues(v => ({ ...v, number: e.target.value }))}
                          className="editable-cell w-14"
                        />
                      ) : (
                        <span className="num-display font-semibold text-foreground">{player.number || '—'}</span>
                      )}
                    </td>
                    {/* Name */}
                    <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editValues.name ?? ''}
                          onChange={e => setEditValues(v => ({ ...v, name: e.target.value }))}
                          className="editable-cell w-40"
                        />
                      ) : player.name}
                    </td>
                    {/* Mobile */}
                    <td className="px-4 py-3 text-muted-foreground num-display text-xs whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editValues.mobile ?? ''}
                          onChange={e => setEditValues(v => ({ ...v, mobile: e.target.value }))}
                          className="editable-cell w-32"
                        />
                      ) : player.mobile || '—'}
                    </td>
                    {/* Jumper Size */}
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <select
                          value={editValues.jumperSize ?? 'L'}
                          onChange={e => setEditValues(v => ({ ...v, jumperSize: e.target.value }))}
                          className="text-xs rounded border border-border px-2 py-1"
                        >
                          {JUMPER_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-muted-foreground">{player.jumperSize}</span>
                      )}
                    </td>
                    {/* Registration */}
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <select
                          value={editValues.registrationStatus ?? 'Registered'}
                          onChange={e => setEditValues(v => ({ ...v, registrationStatus: e.target.value as any }))}
                          className="text-xs rounded border border-border px-2 py-1"
                        >
                          {REG_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      ) : (
                        <StatusBadge status={player.registrationStatus} />
                      )}
                    </td>
                    {/* Payment Per Game */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <PaidToggle
                          paid={isEditing ? (editValues.paid ?? player.paid) : player.paid}
                          onChange={v => isEditing ? setEditValues(ev => ({ ...ev, paid: v })) : updatePlayer(player.id, { paid: v })}
                        />
                        {isEditing ? (
                          <input
                            type="number"
                            onFocus={e => e.target.select()}
                            value={editValues.paymentPerGame ?? 0}
                            onChange={e => setEditValues(v => ({ ...v, paymentPerGame: Number(e.target.value) }))}
                            className="editable-cell w-20 text-xs"
                          />
                        ) : (
                          <span className="num-display text-xs text-muted-foreground">${player.paymentPerGame}/game</span>
                        )}
                      </div>
                    </td>
                    {/* Points */}
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <input
                          type="number"
                          onFocus={e => e.target.select()}
                          value={editValues.points ?? 0}
                          onChange={e => setEditValues(v => ({ ...v, points: Number(e.target.value) }))}
                          className="editable-cell w-16"
                        />
                      ) : (
                        <span className="num-display font-semibold text-foreground">{player.points}</span>
                      )}
                    </td>
                    {/* Team */}
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <select
                          value={editValues.team ?? defaultTeam}
                          onChange={e => setEditValues(v => ({ ...v, team: e.target.value }))}
                          className="text-xs rounded border border-border px-2 py-1"
                        >
                          {settings.teamLabels.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      ) : (
                        <span className={cn(
                          'inline-flex px-2 py-0.5 rounded-full text-xs font-semibold',
                          player.team === settings.teamLabels[0]
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-purple-100 text-purple-700'
                        )}>
                          {player.team}
                        </span>
                      )}
                    </td>

                    {/* ── GAMES TRACKING COLUMNS ── */}
                    {showGamesCol && (
                      <>
                        {/* Games Played */}
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <input
                              type="number"
                              onFocus={e => e.target.select()}
                              min={0}
                              value={editValues.gamesPlayed ?? 0}
                              onChange={e => setEditValues(v => ({ ...v, gamesPlayed: Number(e.target.value) }))}
                              className="editable-cell w-14"
                            />
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="num-display font-semibold text-foreground">{player.gamesPlayed}</span>
                              {seasonTotal > 0 && (
                                <div className="w-10 h-1.5 rounded-full bg-muted overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${Math.min(100, Math.round((player.gamesPlayed / seasonTotal) * 100))}%`,
                                      background: primaryColor,
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        {/* Availability */}
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <select
                              value={editValues.availability ?? 'Available'}
                              onChange={e => setEditValues(v => ({ ...v, availability: e.target.value as AvailabilityStatus }))}
                              className="text-xs rounded border border-border px-2 py-1 max-w-[130px]"
                            >
                              {AVAILABILITY_OPTIONS.map(a => <option key={a} value={a}>{a}</option>)}
                            </select>
                          ) : (
                            <AvailabilityBadge status={player.availability} />
                          )}
                        </td>
                      </>
                    )}

                    {/* Actions */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {isEditing ? (
                          <>
                            <button onClick={saveEdit} className="p-1.5 rounded-md text-green-600 hover:bg-green-50 transition-colors" title="Save">
                              <Check className="w-4 h-4" />
                            </button>
                            <button onClick={cancelEdit} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors" title="Cancel">
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => startEdit(player)} className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors" title="Edit">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDelete(player)} className="p-1.5 rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-500 transition-colors" title="Delete">
                              <Trash2 className="w-4 h-4" />
                            </button>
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

      {/* Summary footer */}
      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
        <span>Showing <span className="font-semibold text-foreground">{filtered.length}</span> of {players.length} players</span>
        <span>·</span>
        <span>Paid so far: <span className="num-display font-semibold text-foreground">${totalPaidSoFar.toLocaleString()}</span></span>
        <span>·</span>
        <span>Total points: <span className="num-display font-semibold text-foreground">{players.reduce((s, p) => s + p.points, 0)}</span></span>
        {showGamesCol && (
          <>
            <span>·</span>
            <span>Season: <span className="num-display font-semibold text-foreground">{seasonTotal}</span> rounds</span>
          </>
        )}
      </div>
    </div>
  );
}
