// SalaryCapPage.tsx
// Design: Tactical Board — Salary cap dashboard with per-game payment model
//
// PAYMENT MODEL (v3):
//   paymentPerGame     = cap-counted amount paid per game (Playing Payment for coaches)
//   coachingPayment    = coaching-only payment (budget only, NOT in cap) — Playing Coach only
//   paidSoFar          = paymentPerGame × gamesPlayed
//   roundsRemaining    = totalSeasonGames - (currentRound - 1)
//                        current round is unplayed → included in remaining
//   projectedRemaining = paymentPerGame × roundsRemaining  (Available players only)
//   projectedSeasonTotal = paidSoFar + projectedRemaining
//
// KEY FIX: projections include ALL players with a paymentPerGame > 0,
//          NOT just players marked paid: true.
//
// PLAYING COACH:
//   - paymentPerGame  → cap-counted (Playing Payment)
//   - coachingPayment → budget-only (Coaching Payment)
//   Both are editable inline.

import { useState, useMemo } from 'react';
import { ArrowUpDown, TrendingUp, Calendar, Download, ChevronDown, ChevronUp } from 'lucide-react';
import {
  useApp, totalSeasonGames, Player, PaymentType,
  paidSoFar, roundsRemaining, projectedRemaining, projectedSeasonTotal,
  budgetPaymentPerGame,
} from '@/contexts/AppContext';
import { downloadCsv, CsvColumn } from '@/lib/exportCsv';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const fmt = (n: number) => `$${n.toLocaleString()}`;

function ProgressBar({ value, max, color }: { value: number; max: number; color?: string }) {
  const pct = Math.min(100, max > 0 ? Math.round((value / max) * 100) : 0);
  const barColor = color ?? (pct >= 100 ? '#dc2626' : pct >= 80 ? '#d97706' : '#16a34a');
  const label = pct >= 100 ? 'Over cap' : pct >= 80 ? 'Approaching limit' : 'Within cap';
  const labelColor = pct >= 100 ? 'text-red-600' : pct >= 80 ? 'text-amber-600' : 'text-green-600';
  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm text-muted-foreground">Cap utilisation</span>
        <div className="flex items-center gap-2">
          <span className={cn('text-xs font-semibold', labelColor)}>{label}</span>
          <span className="num-display text-sm font-bold text-foreground">{pct}%</span>
        </div>
      </div>
      <div className="w-full h-3 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: barColor }} />
      </div>
    </div>
  );
}

const AVAILABILITY_COLORS: Record<string, string> = {
  Available:      'bg-green-100 text-green-700',
  Injured:        'bg-red-100 text-red-700',
  Unavailable:    'bg-amber-100 text-amber-700',
  'Not Selected': 'bg-gray-100 text-gray-500',
};

const PAYMENT_TYPE_COLORS: Record<PaymentType, string> = {
  'Per Game Player': 'bg-blue-50 text-blue-700',
  'Playing Coach':   'bg-violet-100 text-violet-700',
};

export default function SalaryCapPage() {
  const { players, updatePlayer, settings, updateSettings } = useApp();
  const [teamFilter, setTeamFilter]           = useState('All');
  const [sortHighest, setSortHighest]         = useState(false);
  const [editingId, setEditingId]             = useState<string | null>(null);
  const [editField, setEditField]             = useState<'playing' | 'coaching' | 'games' | null>(null);
  const [editValue, setEditValue]             = useState('');
  const [editingCapLimit, setEditingCapLimit] = useState(false);
  const [capLimitInput, setCapLimitInput]     = useState(settings.salaryCap.toString());
  const [showProjections, setShowProjections] = useState(true);

  const teams        = ['All', ...settings.teamLabels];
  const primaryColor = settings.branding.primaryColor;
  const seasonGames  = totalSeasonGames(settings);
  const curRound     = settings.season.currentRound ?? 1;
  const remRounds    = roundsRemaining(seasonGames, curRound);

  // ── Summary stats ──────────────────────────────────────────────────────────
  // paidSoFar: ALL players with a contract (paymentPerGame > 0), not just paid:true
  const totalPaidSoFar = useMemo(() =>
    players.reduce((s, p) => s + paidSoFar(p.paymentPerGame, p.gamesPlayed), 0),
    [players]
  );
  const totalProjectedRemaining = useMemo(() =>
    players.reduce((s, p) => s + projectedRemaining(p.paymentPerGame, seasonGames, curRound, p.availability), 0),
    [players, seasonGames, curRound]
  );
  const totalProjectedSeason = useMemo(() =>
    players.reduce((s, p) => s + projectedSeasonTotal(p.paymentPerGame, p.gamesPlayed, seasonGames, curRound, p.availability), 0),
    [players, seasonGames, curRound]
  );
  const capRemaining = settings.salaryCap - totalPaidSoFar;

  // Budget total includes coaching payments
  const totalBudgetSoFar = useMemo(() =>
    players.reduce((s, p) => s + budgetPaymentPerGame(p) * p.gamesPlayed, 0),
    [players]
  );

  const paidCount = players.filter(p => p.paid).length;
  const avgPerGame = players.filter(p => p.paymentPerGame > 0).length > 0
    ? Math.round(players.filter(p => p.paymentPerGame > 0).reduce((s, p) => s + p.paymentPerGame, 0) / players.filter(p => p.paymentPerGame > 0).length)
    : 0;
  const highestPaid = [...players].filter(p => p.paymentPerGame > 0).sort((a, b) => b.paymentPerGame - a.paymentPerGame)[0];

  // ── Filtered / sorted list ───────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = players.filter(p => teamFilter === 'All' || p.team === teamFilter);
    if (sortHighest) list = [...list].sort((a, b) => b.paymentPerGame - a.paymentPerGame);
    return list;
  }, [players, teamFilter, sortHighest]);

  // ── Inline edit helpers ──────────────────────────────────────────────────
  const startEdit = (id: string, field: 'playing' | 'coaching' | 'games', currentVal: number) => {
    setEditingId(id);
    setEditField(field);
    setEditValue(currentVal.toString());
  };

  const saveEdit = (player: Player) => {
    const val = Number(editValue);
    if (!isNaN(val) && val >= 0) {
      if (editField === 'playing')  updatePlayer(player.id, { paymentPerGame: val });
      if (editField === 'coaching') updatePlayer(player.id, { coachingPayment: val });
      if (editField === 'games')    updatePlayer(player.id, { gamesPlayed: val });
      toast.success('Updated');
    }
    setEditingId(null);
    setEditField(null);
    setEditValue('');
  };

  const saveCapLimit = () => {
    const val = Number(capLimitInput);
    if (val > 0) { updateSettings({ salaryCap: val }); toast.success('Salary cap updated'); }
    setEditingCapLimit(false);
  };

  const EditCell = ({ player, field, currentVal, prefix = '' }: {
    player: Player; field: 'playing' | 'coaching' | 'games'; currentVal: number; prefix?: string;
  }) => {
    const isEditing = editingId === player.id && editField === field;
    if (isEditing) {
      return (
        <div className="flex items-center gap-1">
          {prefix && <span className="text-sm text-muted-foreground">{prefix}</span>}
          <input
            type="number"
            value={editValue}
            onChange={e => setEditValue(e.target.value)}
            onFocus={e => e.target.select()}
            onKeyDown={e => {
              if (e.key === 'Enter') saveEdit(player);
              if (e.key === 'Escape') { setEditingId(null); setEditField(null); }
            }}
            onBlur={() => saveEdit(player)}
            autoFocus
            className="editable-cell w-20 text-sm"
          />
        </div>
      );
    }
    return (
      <span
        className="num-display cursor-pointer hover:underline hover:opacity-70 transition-opacity"
        onClick={() => startEdit(player.id, field, currentVal)}
        title="Click to edit"
      >
        {prefix}{currentVal.toLocaleString()}
      </span>
    );
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="section-heading text-2xl text-foreground">Salary Cap</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Per-game payment model — <strong>cap = playing payments only</strong>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const cols: CsvColumn<Player>[] = [
                { header: 'Name',                       value: 'name' },
                { header: 'Team',                       value: 'team' },
                { header: 'Payment Type',               value: 'paymentType' },
                { header: 'Playing $/Game (Cap)',        value: 'paymentPerGame' },
                { header: 'Coaching $/Game (Budget)',    value: 'coachingPayment' },
                { header: 'Games Played',               value: 'gamesPlayed' },
                { header: 'Paid So Far ($)',             value: r => paidSoFar(r.paymentPerGame, r.gamesPlayed) },
                { header: 'Rounds Remaining',           value: () => remRounds },
                { header: 'Projected Remaining ($)',    value: r => projectedRemaining(r.paymentPerGame, seasonGames, curRound, r.availability) },
                { header: 'Projected Season Total ($)', value: r => projectedSeasonTotal(r.paymentPerGame, r.gamesPlayed, seasonGames, curRound, r.availability) },
                { header: 'Availability',               value: 'availability' },
                { header: 'Paid',                       value: r => r.paid ? 'Yes' : 'No' },
              ];
              const rows = teamFilter === 'All' ? players : players.filter(p => p.team === teamFilter);
              downloadCsv(`salary-cap-round${curRound}`, cols, rows);
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border border-border bg-white text-muted-foreground hover:bg-muted transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => setShowProjections(v => !v)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors',
              showProjections ? 'text-white border-transparent' : 'bg-white border-border text-muted-foreground hover:bg-muted'
            )}
            style={showProjections ? { background: primaryColor } : {}}
          >
            <TrendingUp className="w-4 h-4" />
            Season Projections
            {showProjections ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Season context strip */}
      <div
        className="flex flex-wrap items-center gap-6 px-5 py-3 rounded-xl border border-border text-sm"
        style={{ background: `${primaryColor}08` }}
      >
        {[
          { label: 'Total Season Rounds', value: seasonGames },
          { label: 'Current Round',       value: curRound },
          { label: 'Rounds Remaining',    value: remRounds },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground section-heading">{item.label.toUpperCase()}</span>
            <span className="num-display font-bold text-foreground">{item.value}</span>
          </div>
        ))}
        <span className="text-xs text-muted-foreground ml-auto">
          Update Current Round in Settings → Season
        </span>
      </div>

      {/* Five summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Cap Limit */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-border card-status-navy col-span-1">
          <div className="text-xs text-muted-foreground mb-1">Cap Limit</div>
          {editingCapLimit ? (
            <div className="flex items-center gap-1">
              <span className="text-sm text-muted-foreground">$</span>
              <input
                type="number"
                value={capLimitInput}
                onChange={e => setCapLimitInput(e.target.value)}
                onFocus={e => e.target.select()}
                onBlur={saveCapLimit}
                onKeyDown={e => e.key === 'Enter' && saveCapLimit()}
                autoFocus
                className="num-display text-xl font-bold w-24 border-b border-ring bg-transparent outline-none"
              />
            </div>
          ) : (
            <div
              className="num-display text-xl font-bold text-foreground cursor-pointer hover:opacity-70"
              onClick={() => { setEditingCapLimit(true); setCapLimitInput(settings.salaryCap.toString()); }}
              title="Click to edit"
            >
              {fmt(settings.salaryCap)}
            </div>
          )}
          <div className="text-xs text-muted-foreground mt-1">Click to edit</div>
        </div>

        {/* Paid So Far */}
        <div className={cn('bg-white rounded-xl p-4 shadow-sm border border-border',
          totalPaidSoFar >= settings.salaryCap ? 'card-status-red'
          : totalPaidSoFar >= settings.salaryCap * 0.8 ? 'card-status-amber' : 'card-status-green'
        )}>
          <div className="text-xs text-muted-foreground mb-1">Paid So Far</div>
          <div className="num-display text-xl font-bold text-foreground">{fmt(totalPaidSoFar)}</div>
          <div className="text-xs text-muted-foreground mt-1">Cap-counted</div>
        </div>

        {/* Projected Remaining */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-border">
          <div className="text-xs text-muted-foreground mb-1">Proj. Remaining</div>
          <div className="num-display text-xl font-bold" style={{ color: primaryColor }}>
            {fmt(totalProjectedRemaining)}
          </div>
          <div className="text-xs text-muted-foreground mt-1">Available × {remRounds} rounds</div>
        </div>

        {/* Projected Season Total */}
        <div className={cn(
          'bg-white rounded-xl p-4 shadow-sm border',
          totalProjectedSeason > settings.salaryCap ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'
        )}>
          <div className="text-xs text-muted-foreground mb-1">Proj. Season Total</div>
          <div className={cn('num-display text-xl font-bold', totalProjectedSeason > settings.salaryCap ? 'text-red-700' : 'text-green-700')}>
            {fmt(totalProjectedSeason)}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {totalProjectedSeason > settings.salaryCap
              ? `${fmt(totalProjectedSeason - settings.salaryCap)} over`
              : `${fmt(settings.salaryCap - totalProjectedSeason)} under`}
          </div>
        </div>

        {/* Remaining Cap */}
        <div className={cn('bg-white rounded-xl p-4 shadow-sm border border-border',
          capRemaining < 0 ? 'card-status-red'
          : capRemaining < settings.salaryCap * 0.2 ? 'card-status-amber' : 'card-status-green'
        )}>
          <div className="text-xs text-muted-foreground mb-1">Remaining Cap</div>
          <div className={cn('num-display text-xl font-bold', capRemaining < 0 ? 'text-red-600' : 'text-foreground')}>
            {capRemaining < 0 ? '-' : ''}{fmt(Math.abs(capRemaining))}
          </div>
          <div className="text-xs text-muted-foreground mt-1">{capRemaining < 0 ? 'Over cap!' : 'Available'}</div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="bg-white rounded-xl p-5 shadow-sm border border-border">
        <ProgressBar value={totalPaidSoFar} max={settings.salaryCap} color={primaryColor} />
        <div className="mt-3 pt-3 border-t border-border flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span>Paid players: <strong className="text-foreground">{paidCount}</strong></span>
          <span>Avg $/game: <strong className="text-foreground">{fmt(avgPerGame)}</strong></span>
          {highestPaid && <span>Highest: <strong className="text-foreground">{highestPaid.name} ({fmt(highestPaid.paymentPerGame)}/game)</strong></span>}
          <span className="ml-auto">Budget total so far: <strong className="text-foreground">{fmt(totalBudgetSoFar)}</strong> (incl. coaching)</span>
        </div>
      </div>

      {/* ── SEASON PROJECTIONS PANEL ── */}
      {showProjections && (
        <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
          <div
            className="flex items-center gap-3 px-5 py-4 border-b border-border"
            style={{ background: `${primaryColor}08` }}
          >
            <Calendar className="w-4 h-4" style={{ color: primaryColor }} />
            <div>
              <h3 className="section-heading text-sm text-foreground">SEASON PROJECTION — ALL AVAILABLE PLAYERS</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Round {curRound} of {seasonGames} · {remRounds} rounds remaining · Projection = if all Available players play every remaining round
              </p>
            </div>
          </div>

          <div className="p-5">
            {/* Projected vs cap bar */}
            <div className="mb-5">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-muted-foreground">Projected season total vs cap limit</span>
                <span className="num-display text-sm font-bold text-foreground">
                  {fmt(totalProjectedSeason)} / {fmt(settings.salaryCap)}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.min(100, settings.salaryCap > 0 ? Math.round((totalProjectedSeason / settings.salaryCap) * 100) : 0)}%`,
                    background: totalProjectedSeason > settings.salaryCap ? '#dc2626' : primaryColor,
                  }}
                />
              </div>
            </div>

            {/* Per-player projection table */}
            <h4 className="section-heading text-xs text-muted-foreground mb-3">PER-PLAYER PROJECTION</h4>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border" style={{ background: 'oklch(0.97 0.003 240)' }}>
                    {['Player', 'Team', 'Type', 'Playing $/Game', 'Coaching $/Game', 'Games', 'Paid So Far', 'Rounds Left', 'Proj. Remaining', 'Proj. Season Total', 'Status'].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-muted-foreground section-heading tracking-wider whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {players.map(player => {
                    const paid      = paidSoFar(player.paymentPerGame, player.gamesPlayed);
                    const projRem   = projectedRemaining(player.paymentPerGame, seasonGames, curRound, player.availability);
                    const projTotal = projectedSeasonTotal(player.paymentPerGame, player.gamesPlayed, seasonGames, curRound, player.availability);
                    return (
                      <tr key={player.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-3 py-3 font-medium text-foreground whitespace-nowrap">{player.name}</td>
                        <td className="px-3 py-3">
                          <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-semibold',
                            player.team === settings.teamLabels[0] ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                          )}>
                            {player.team}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-semibold', PAYMENT_TYPE_COLORS[player.paymentType ?? 'Per Game Player'])}>
                            {player.paymentType === 'Playing Coach' ? 'Coach' : 'Player'}
                          </span>
                        </td>
                        <td className="px-3 py-3 num-display font-semibold text-foreground">${player.paymentPerGame}</td>
                        <td className="px-3 py-3 num-display text-muted-foreground">
                          {player.paymentType === 'Playing Coach' ? `$${player.coachingPayment}` : '—'}
                        </td>
                        <td className="px-3 py-3 num-display text-foreground">{player.gamesPlayed}</td>
                        <td className="px-3 py-3 num-display font-semibold" style={{ color: primaryColor }}>${paid.toLocaleString()}</td>
                        <td className="px-3 py-3 num-display text-muted-foreground">{player.availability === 'Available' ? remRounds : 0}</td>
                        <td className="px-3 py-3 num-display text-foreground">${projRem.toLocaleString()}</td>
                        <td className="px-3 py-3 num-display font-bold text-foreground">${projTotal.toLocaleString()}</td>
                        <td className="px-3 py-3">
                          <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-semibold', AVAILABILITY_COLORS[player.availability] ?? 'bg-gray-100 text-gray-500')}>
                            {player.availability}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Player salary list (inline edit) */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-wrap gap-3">
          <div>
            <h3 className="section-heading text-sm text-foreground">PLAYER PAYMENT LIST</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click any value to edit inline. Playing $/Game counts toward cap. Coaching $/Game is budget-only.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {teams.map(t => (
              <button
                key={t}
                onClick={() => setTeamFilter(t)}
                className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                  teamFilter === t ? 'text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                )}
                style={teamFilter === t ? { background: primaryColor } : {}}
              >
                {t}
              </button>
            ))}
            <button
              onClick={() => setSortHighest(v => !v)}
              className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                sortHighest ? 'text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
              )}
              style={sortHighest ? { background: primaryColor } : {}}
            >
              <ArrowUpDown className="w-3 h-3" />
              Highest First
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border" style={{ background: 'oklch(0.97 0.003 240)' }}>
                {['Player', 'Team', 'Type', 'Playing $/Game', 'Coaching $/Game', 'Games Played', 'Paid So Far', 'Proj. Season Total', 'Availability', 'Paid?'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground section-heading tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(player => {
                const paid      = paidSoFar(player.paymentPerGame, player.gamesPlayed);
                const projTotal = projectedSeasonTotal(player.paymentPerGame, player.gamesPlayed, seasonGames, curRound, player.availability);
                return (
                  <tr key={player.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3.5 font-medium text-foreground whitespace-nowrap">{player.name}</td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-semibold',
                        player.team === settings.teamLabels[0] ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                      )}>
                        {player.team}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        onClick={() => updatePlayer(player.id, {
                          paymentType: player.paymentType === 'Playing Coach' ? 'Per Game Player' : 'Playing Coach',
                        })}
                        className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-semibold cursor-pointer hover:opacity-80 transition-opacity', PAYMENT_TYPE_COLORS[player.paymentType ?? 'Per Game Player'])}
                        title="Click to toggle payment type"
                      >
                        {player.paymentType === 'Playing Coach' ? 'Playing Coach' : 'Player'}
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <EditCell player={player} field="playing" currentVal={player.paymentPerGame} prefix="$" />
                    </td>
                    <td className="px-4 py-3.5">
                      {player.paymentType === 'Playing Coach' ? (
                        <EditCell player={player} field="coaching" currentVal={player.coachingPayment} prefix="$" />
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <EditCell player={player} field="games" currentVal={player.gamesPlayed} />
                    </td>
                    <td className="px-4 py-3.5 num-display font-semibold" style={{ color: primaryColor }}>
                      {fmt(paid)}
                    </td>
                    <td className="px-4 py-3.5 num-display font-bold text-foreground">
                      {fmt(projTotal)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex px-2 py-0.5 rounded-full text-xs font-semibold', AVAILABILITY_COLORS[player.availability] ?? 'bg-gray-100 text-gray-500')}>
                        {player.availability}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        onClick={() => updatePlayer(player.id, { paid: !player.paid })}
                        className={cn(
                          'w-8 h-8 rounded-full flex items-center justify-center transition-colors text-xs font-bold',
                          player.paid ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                        )}
                        title={player.paid ? 'Mark unpaid' : 'Mark paid'}
                      >
                        {player.paid ? '✓' : '○'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Playing Coach note */}
      <div className="rounded-xl border border-violet-200 bg-violet-50 px-5 py-4 text-sm text-violet-800">
        <strong>Playing Coach payments:</strong> The <em>Playing $/Game</em> amount counts toward the salary cap.
        The <em>Coaching $/Game</em> amount is included in the team budget only. Click the type badge on any player to toggle between Player and Playing Coach.
      </div>

    </div>
  );
}
