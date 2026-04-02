// PointsPage.tsx
// Design: Tactical Board — Points cap dashboard
//
// LOGIC RULES (DO NOT CHANGE):
//   1. Points cap total = sum of points for players with team === teamLabels[0] (senior team) ONLY.
//   2. Reserves players are shown in a separate "display only" section below.
//   3. Reserves points are NEVER added to the senior total.
//   4. Moving a player from Reserves → Senior automatically adds their points to the cap total.
//   5. The Dashboard binding uses seniorPlayers from AppContext (same filter).

import { useState, useMemo } from 'react';
import {
  Star, AlertTriangle, CheckCircle2, Info, Calendar, Users, Download, Shield, Eye
} from 'lucide-react';
import { useApp, seniorTeamLabel, totalSeasonGames, Player } from '@/contexts/AppContext';
import { downloadCsv, CsvColumn } from '@/lib/exportCsv';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

function ProgressBar({
  value, max, label, color,
}: { value: number; max: number; label: string; color?: string }) {
  const displayPct = max > 0 ? Math.round((value / max) * 100) : 0;
  const barColor = color
    ? color
    : displayPct > 100 ? '#dc2626' : displayPct >= 90 ? '#d97706' : '#16a34a';
  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="num-display text-sm font-bold text-foreground">{displayPct}%</span>
      </div>
      <div className="w-full h-3 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${Math.min(100, displayPct)}%`, background: barColor }}
        />
      </div>
    </div>
  );
}

function PlayerPointRow({
  player,
  isSenior,
  rank,
  pointsCap,
  seniorLabel,
  primaryColor,
  editingPointId,
  editingPointValue,
  setEditingPointId,
  setEditingPointValue,
  savePoint,
}: {
  player: Player;
  isSenior: boolean;
  rank: number;
  pointsCap: number;
  seniorLabel: string;
  primaryColor: string;
  editingPointId: string | null;
  editingPointValue: string;
  setEditingPointId: (id: string | null) => void;
  setEditingPointValue: (v: string) => void;
  savePoint: (id: string) => void;
}) {
  const isEditing = editingPointId === player.id;
  const share = isSenior && pointsCap > 0
    ? Math.round((player.points / pointsCap) * 100)
    : null;

  return (
    <tr className={cn(
      'border-b border-border last:border-0 transition-colors',
      isSenior ? 'hover:bg-muted/30' : 'bg-muted/10 hover:bg-muted/20'
    )}>
      <td className="px-5 py-3.5">
        <span className="num-display text-sm font-bold text-muted-foreground">{rank}</span>
      </td>
      <td className="px-5 py-3.5 font-medium text-foreground">{player.name}</td>
      <td className="px-5 py-3.5">
        <span className={cn(
          'inline-flex px-2 py-0.5 rounded-full text-xs font-semibold',
          isSenior ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
        )}>
          {player.team}
        </span>
      </td>
      <td className="px-5 py-3.5">
        {isEditing ? (
          <div className="flex items-center gap-1">
            <input
              type="number"
              onFocus={e => e.target.select()}
              value={editingPointValue}
              onChange={e => setEditingPointValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') savePoint(player.id);
                if (e.key === 'Escape') setEditingPointId(null);
              }}
              autoFocus
              className="editable-cell w-16 text-sm"
            />
            <button onClick={() => savePoint(player.id)} className="p-1 text-green-600 hover:bg-green-50 rounded text-xs">✓</button>
            <button onClick={() => setEditingPointId(null)} className="p-1 text-muted-foreground hover:bg-muted rounded text-xs">✕</button>
          </div>
        ) : (
          <div
            className="num-display text-lg font-bold text-foreground cursor-pointer hover:opacity-70 inline-flex items-center gap-1"
            onClick={() => { setEditingPointId(player.id); setEditingPointValue(player.points.toString()); }}
            title="Click to edit"
          >
            {player.points}
            <Star className="w-3 h-3 text-amber-400" />
          </div>
        )}
      </td>
      <td className="px-5 py-3.5">
        {share !== null ? (
          <div className="flex items-center gap-2">
            <div className="w-20 h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.min(100, share)}%`, background: primaryColor }}
              />
            </div>
            <span className="num-display text-xs text-muted-foreground">{share}%</span>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground italic">Display only — not in cap</span>
        )}
      </td>
    </tr>
  );
}

export default function PointsPage() {
  const { players, updatePlayer, settings, updateSettings } = useApp();

  const seniorLabel = seniorTeamLabel(settings);
  const primaryColor = settings.branding.primaryColor;
  const seasonTotal = totalSeasonGames(settings);

  const [editingCap, setEditingCap] = useState(false);
  const [capInput, setCapInput] = useState(settings.pointsCap.toString());
  const [editingPointId, setEditingPointId] = useState<string | null>(null);
  const [editingPointValue, setEditingPointValue] = useState('');
  const [showPlanning, setShowPlanning] = useState(true);

  // ── CORE LOGIC ──────────────────────────────────────────────────────────────
  // Senior players = team === teamLabels[0].  ONLY these count toward the cap.
  const seniorPlayers = useMemo(
    () => players.filter(p => p.team === seniorLabel).sort((a, b) => b.points - a.points),
    [players, seniorLabel]
  );

  // Reserves = all other players.  Shown for reference only.
  const reservesPlayers = useMemo(
    () => players.filter(p => p.team !== seniorLabel).sort((a, b) => b.points - a.points),
    [players, seniorLabel]
  );

  const seniorPoints = useMemo(() => seniorPlayers.reduce((s, p) => s + p.points, 0), [seniorPlayers]);
  const reservesPoints = useMemo(() => reservesPlayers.reduce((s, p) => s + p.points, 0), [reservesPlayers]);
  const remaining = settings.pointsCap - seniorPoints;
  const pct = settings.pointsCap > 0 ? Math.round((seniorPoints / settings.pointsCap) * 100) : 0;
  // ────────────────────────────────────────────────────────────────────────────

  // ── SEASON PLANNING ─────────────────────────────────────────────────────────
  const planningStats = useMemo(() => {
    const available   = seniorPlayers.filter(p => p.availability === 'Available');
    const injured     = seniorPlayers.filter(p => p.availability === 'Injured');
    const notSelected = seniorPlayers.filter(p => p.availability === 'Not Selected');
    const other       = seniorPlayers.filter(p => p.availability === 'Unavailable');
    return {
      available, injured, notSelected, other,
      availablePoints: available.reduce((s, p) => s + p.points, 0),
      injuredPoints:   injured.reduce((s, p) => s + p.points, 0),
    };
  }, [seniorPlayers]);
  // ────────────────────────────────────────────────────────────────────────────

  const saveCap = () => {
    const val = Number(capInput);
    if (val > 0) { updateSettings({ pointsCap: val }); toast.success('Points cap updated'); }
    setEditingCap(false);
  };

  const savePoint = (id: string) => {
    const val = Number(editingPointValue);
    if (!isNaN(val) && val >= 0) { updatePlayer(id, { points: val }); toast.success('Points updated'); }
    setEditingPointId(null);
    setEditingPointValue('');
  };

  const handleExportCsv = () => {
    const cols: CsvColumn<Player>[] = [
      { header: 'Name',         value: 'name' },
      { header: 'Team',         value: 'team' },
      { header: 'Points',       value: 'points' },
      { header: 'In Cap',       value: r => r.team === seniorLabel ? 'Yes' : 'No (display only)' },
      { header: 'Availability', value: 'availability' },
    ];
    downloadCsv('points-cap', cols, players);
  };

  const tableHeaders = ['Rank', 'Player', 'Team', 'Points', 'Cap Share'];

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="section-heading text-2xl text-foreground">Points</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Season points cap — tracked against <strong>{seniorLabel}</strong> (senior team) only
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border border-border bg-white text-muted-foreground hover:bg-muted transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => setShowPlanning(v => !v)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors',
              showPlanning ? 'text-white border-transparent' : 'bg-white border-border text-muted-foreground hover:bg-muted'
            )}
            style={showPlanning ? { background: primaryColor } : {}}
          >
            <Calendar className="w-4 h-4" />
            Season Planning
          </button>
        </div>
      </div>

      {/* ── Context banner ── */}
      <div className="flex items-start gap-3 px-4 py-3 rounded-lg border bg-blue-50 border-blue-200">
        <Info className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-blue-800">
          The points cap applies only to <strong>{seniorLabel}</strong> players.
          Reserve players are listed separately below for reference — their points are
          <strong> not counted</strong> toward the cap unless they are moved into {seniorLabel}.
        </p>
      </div>

      {/* ── Summary cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        {/* Cap limit */}
        <div className="bg-white rounded-xl p-5 shadow-sm border border-border card-status-navy">
          <div className="text-xs text-muted-foreground mb-1">Points Cap Limit</div>
          {editingCap ? (
            <input
              type="number"
              onFocus={e => e.target.select()}
              value={capInput}
              onChange={e => setCapInput(e.target.value)}
              onBlur={saveCap}
              onKeyDown={e => e.key === 'Enter' && saveCap()}
              autoFocus
              className="num-display text-3xl font-bold w-28 border-b border-ring bg-transparent outline-none"
            />
          ) : (
            <div
              className="num-display text-3xl font-bold text-foreground cursor-pointer hover:opacity-70"
              onClick={() => setEditingCap(true)}
              title="Click to edit"
            >
              {settings.pointsCap}
            </div>
          )}
          <div className="text-xs text-muted-foreground mt-1">Click to edit</div>
        </div>

        {/* Senior team total — the ONLY total that counts */}
        <div className={cn(
          'bg-white rounded-xl p-5 shadow-sm border border-border',
          pct > 100 ? 'card-status-red' : pct >= 90 ? 'card-status-amber' : 'card-status-green'
        )}>
          <div className="flex items-center gap-1.5 mb-1">
            <Shield className="w-3.5 h-3.5 text-blue-600" />
            <div className="text-xs text-muted-foreground">Senior Total Points</div>
          </div>
          <div className="num-display text-3xl font-bold text-foreground">{seniorPoints}</div>
          <div className="text-xs text-muted-foreground mt-1">
            {seniorLabel} · {seniorPlayers.length} player{seniorPlayers.length !== 1 ? 's' : ''}
          </div>
        </div>

        {/* Remaining */}
        <div className={cn(
          'bg-white rounded-xl p-5 shadow-sm border border-border',
          remaining < 0 ? 'card-status-red' : remaining < settings.pointsCap * 0.1 ? 'card-status-amber' : 'card-status-green'
        )}>
          <div className="text-xs text-muted-foreground mb-1">Remaining Points Available</div>
          <div className={cn('num-display text-3xl font-bold', remaining < 0 ? 'text-red-600' : 'text-foreground')}>
            {remaining < 0 ? '-' : ''}{Math.abs(remaining)}
          </div>
          <div className={cn('text-xs mt-1 font-medium flex items-center gap-1',
            remaining < 0 ? 'text-red-600' : 'text-green-600'
          )}>
            {remaining < 0
              ? <><AlertTriangle className="w-3 h-3" /> {seniorLabel} over cap!</>
              : <><CheckCircle2 className="w-3 h-3" /> {seniorLabel} within cap</>
            }
          </div>
        </div>
      </div>

      {/* Reserves display-only card */}
      {reservesPlayers.length > 0 && (
        <div className="bg-white rounded-xl p-5 shadow-sm border border-border border-l-4 border-l-purple-300">
          <div className="flex items-center gap-2 mb-1">
            <Eye className="w-4 h-4 text-purple-500" />
            <div className="text-xs font-semibold text-purple-700 section-heading tracking-wider">
              RESERVE PLAYER POINTS (DISPLAY ONLY)
            </div>
          </div>
          <div className="flex items-baseline gap-3">
            <div className="num-display text-2xl font-bold text-foreground">{reservesPoints}</div>
            <div className="text-xs text-muted-foreground">
              pts across {reservesPlayers.length} reserve player{reservesPlayers.length !== 1 ? 's' : ''} — <strong>not included in cap</strong>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            These points are shown so you can see what each reserve player is worth if selected or promoted to {seniorLabel}.
            Move a player to <strong>{seniorLabel}</strong> in the Players module to include them in the cap total.
          </p>
        </div>
      )}

      {/* Progress bar — senior team only */}
      <div className="bg-white rounded-xl p-5 shadow-sm border border-border">
        <ProgressBar
          value={seniorPoints}
          max={settings.pointsCap}
          label={`${seniorLabel} points cap utilisation (senior total only)`}
          color={primaryColor}
        />
      </div>

      {/* ── SEASON PLANNING PANEL ── */}
      {showPlanning && (
        <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
          <div
            className="flex items-center gap-3 px-5 py-4 border-b border-border"
            style={{ background: `${primaryColor}08` }}
          >
            <Calendar className="w-4 h-4" style={{ color: primaryColor }} />
            <div>
              <h3 className="section-heading text-sm text-foreground">SEASON PLANNING VIEW</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                How the {seniorLabel} points total changes based on player availability
                {seasonTotal > 0 && <> · {seasonTotal}-game season</>}
              </p>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Availability breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Available',    count: planningStats.available.length,   points: planningStats.availablePoints, color: '#16a34a', bg: 'bg-green-50',  border: 'border-green-200' },
                { label: 'Injured',      count: planningStats.injured.length,     points: planningStats.injuredPoints,   color: '#dc2626', bg: 'bg-red-50',    border: 'border-red-200' },
                { label: 'Not Selected', count: planningStats.notSelected.length, points: planningStats.notSelected.reduce((s, p) => s + p.points, 0), color: '#d97706', bg: 'bg-amber-50', border: 'border-amber-200' },
                { label: 'Unavailable',  count: planningStats.other.length,       points: planningStats.other.reduce((s, p) => s + p.points, 0), color: '#6b7280', bg: 'bg-gray-50', border: 'border-gray-200' },
              ].map(s => (
                <div key={s.label} className={cn('rounded-xl border p-4', s.bg, s.border)}>
                  <div className="flex items-center gap-1.5 mb-2">
                    <div className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                    <span className="text-xs font-semibold" style={{ color: s.color }}>{s.label}</span>
                  </div>
                  <div className="num-display text-2xl font-bold text-foreground">{s.count}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{s.points} pts</div>
                </div>
              ))}
            </div>

            {/* Scenario: if injured players are excluded */}
            {planningStats.injured.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-amber-800 mb-1">
                      Scenario: If {planningStats.injured.length} injured player{planningStats.injured.length !== 1 ? 's' : ''} {planningStats.injured.length !== 1 ? 'are' : 'is'} replaced
                    </div>
                    <p className="text-xs text-amber-700 mb-3">
                      Removing injured players from the {seniorLabel} selection reduces the points total.
                      This shows how much cap headroom opens up if replacements are brought in with lower points.
                    </p>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <div className="text-xs text-muted-foreground">Current senior total</div>
                        <div className="num-display text-lg font-bold text-foreground">{seniorPoints} pts</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Without injured</div>
                        <div className="num-display text-lg font-bold text-green-700">{planningStats.availablePoints} pts</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Cap freed up</div>
                        <div className="num-display text-lg font-bold" style={{ color: primaryColor }}>
                          {planningStats.injuredPoints} pts
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Senior player availability table */}
            <div>
              <h4 className="section-heading text-xs text-muted-foreground mb-3">
                <Users className="w-3 h-3 inline mr-1" />
                {seniorLabel.toUpperCase()} PLAYER AVAILABILITY
              </h4>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border" style={{ background: 'oklch(0.97 0.003 240)' }}>
                      {['Player', 'Points', 'Games Played', 'Availability', 'Status', 'Season Impact'].map(h => (
                        <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground section-heading tracking-wider whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {seniorPlayers.map(player => {
                      const isInjured     = player.availability === 'Injured';
                      const isNotSelected = player.availability === 'Not Selected';
                      const hasIssue      = player.availability !== 'Available';
                      const availPct = settings.season.totalGames > 0
                        ? Math.round((player.gamesPlayed / settings.season.totalGames) * 100)
                        : 100;
                      return (
                        <tr
                          key={player.id}
                          className={cn(
                            'border-b border-border last:border-0 transition-colors',
                            isInjured ? 'bg-red-50/50' : isNotSelected ? 'bg-amber-50/30' : 'hover:bg-muted/30'
                          )}
                        >
                          <td className="px-4 py-3 font-medium text-foreground">{player.name}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <span className="num-display text-base font-bold text-foreground">{player.points}</span>
                              <Star className="w-3 h-3 text-amber-400" />
                            </div>
                          </td>
                          <td className="px-4 py-3 num-display text-foreground">{player.gamesPlayed}</td>
                          <td className="px-4 py-3">
                            <span className={cn('num-display font-semibold', hasIssue ? 'text-amber-600' : 'text-muted-foreground')}>
                              {hasIssue ? player.availability : '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {hasIssue ? (
                              <span className={cn(
                                'inline-flex px-2 py-0.5 rounded-full text-xs font-semibold border',
                                isInjured ? 'bg-red-100 text-red-700 border-red-200' :
                                isNotSelected ? 'bg-amber-100 text-amber-700 border-amber-200' :
                                'bg-gray-100 text-gray-600 border-gray-200'
                              )}>
                                {player.availability}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700 border border-green-200">
                                <CheckCircle2 className="w-3 h-3" />
                                Available
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${availPct}%`,
                                    background: availPct >= 80 ? '#16a34a' : availPct >= 50 ? '#d97706' : '#dc2626',
                                  }}
                                />
                              </div>
                              <span className="num-display text-xs text-muted-foreground">{availPct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {seniorPlayers.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground text-sm">
                          No {seniorLabel} players found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── SECTION 1: SENIOR TEAM POINTS (counted in cap) ── */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        <div
          className="flex items-center gap-3 px-5 py-4 border-b border-border"
          style={{ background: `${primaryColor}08` }}
        >
          <Shield className="w-4 h-4" style={{ color: primaryColor }} />
          <div className="flex-1">
            <h3 className="section-heading text-sm text-foreground">
              SENIOR TEAM POINTS — {seniorLabel.toUpperCase()}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              These players are counted in the points cap total · {seniorPoints} pts used of {settings.pointsCap}
            </p>
          </div>
          <div className="text-right">
            <div className="num-display text-xl font-bold" style={{ color: primaryColor }}>{seniorPoints}</div>
            <div className="text-xs text-muted-foreground">Senior Total</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border" style={{ background: 'oklch(0.97 0.003 240)' }}>
                {tableHeaders.map(h => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground section-heading tracking-wider">
                    {h === 'Cap Share' ? <>{h} <span className="font-normal text-muted-foreground/60">({seniorLabel})</span></> : h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {seniorPlayers.map((player, idx) => (
                <PlayerPointRow
                  key={player.id}
                  player={player}
                  isSenior={true}
                  rank={idx + 1}
                  pointsCap={settings.pointsCap}
                  seniorLabel={seniorLabel}
                  primaryColor={primaryColor}
                  editingPointId={editingPointId}
                  editingPointValue={editingPointValue}
                  setEditingPointId={setEditingPointId}
                  setEditingPointValue={setEditingPointValue}
                  savePoint={savePoint}
                />
              ))}
              {seniorPlayers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-muted-foreground text-sm">
                    No {seniorLabel} players found. Assign players to {seniorLabel} in the Players module.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── SECTION 2: RESERVE PLAYER POINTS (display only, not in cap) ── */}
      {reservesPlayers.length > 0 && (
        <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-border bg-purple-50/40">
            <Eye className="w-4 h-4 text-purple-500" />
            <div className="flex-1">
              <h3 className="section-heading text-sm text-foreground">
                RESERVE PLAYER POINTS — DISPLAY ONLY
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                These points are <strong>not included</strong> in the cap total.
                Move a player to {seniorLabel} to include them.
              </p>
            </div>
            <div className="text-right">
              <div className="num-display text-xl font-bold text-purple-600">{reservesPoints}</div>
              <div className="text-xs text-muted-foreground">Reserves Total</div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-purple-50/20">
                  {tableHeaders.map(h => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-muted-foreground section-heading tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reservesPlayers.map((player, idx) => (
                  <PlayerPointRow
                    key={player.id}
                    player={player}
                    isSenior={false}
                    rank={idx + 1}
                    pointsCap={settings.pointsCap}
                    seniorLabel={seniorLabel}
                    primaryColor={primaryColor}
                    editingPointId={editingPointId}
                    editingPointValue={editingPointValue}
                    setEditingPointId={setEditingPointId}
                    setEditingPointValue={setEditingPointValue}
                    savePoint={savePoint}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 bg-purple-50/30 border-t border-border">
            <p className="text-xs text-muted-foreground">
              <strong>Tip:</strong> If you are considering promoting a reserve player to {seniorLabel}, check their points value above.
              Their points will automatically flow into the senior cap total once their team is changed in the Players module.
            </p>
          </div>
        </div>
      )}

    </div>
  );
}
