// DashboardPage.tsx
// Design: Tactical Board — Game Day Status banner, alert strip, summary cards
// Layout: Full-width status banner → alert row → 5 summary cards → recent activity

import { useMemo } from 'react';
import { useLocation } from 'wouter';
import {
  CheckCircle2, XCircle, AlertTriangle, Users, TrendingUp,
  Star, Heart, Package, ChevronRight, Info
} from 'lucide-react';
import { useApp, seniorTeamLabel, totalSeasonGames, paidSoFar, projectedSeasonTotal, budgetPaymentPerGame } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';

function ProgressBar({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const color = pct >= 100 ? 'progress-red' : pct >= 80 ? 'progress-amber' : 'progress-green';
  return (
    <div className={cn('w-full h-2 rounded-full bg-muted overflow-hidden', className)}>
      <div className={cn('h-full rounded-full transition-all duration-700', color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function DashboardPage() {
  const { players, seniorPlayers, finance, inventory, gameDayRoles, roundAssignments, settings } = useApp();
  const [, navigate] = useLocation();

  // The label of the senior/top team (always teamLabels[0])
  const seniorLabel = seniorTeamLabel(settings);

  // Derived stats
  const stats = useMemo(() => {
    const totalPlayers = players.length;
    const unregistered = players.filter(p => p.registrationStatus === 'Unregistered').length;
    const unpaidPlayers = players.filter(p => !p.paid).length;

    const seasonGames = totalSeasonGames(settings);
    const curRound = settings.season.currentRound ?? 1;
    // Paid so far = paymentPerGame × gamesPlayed (ALL players with a contract, not just paid:true)
    // Uses cap-counted paymentPerGame only (not coaching payment)
    const totalSalary = players
      .reduce((s, p) => s + paidSoFar(p.paymentPerGame, p.gamesPlayed), 0);
    // Projected season total (includes remaining rounds for Available players)
    const fullSeasonSalary = players
      .reduce((s, p) => s + projectedSeasonTotal(p.paymentPerGame, p.gamesPlayed, seasonGames, curRound, p.availability), 0);
    // Budget total (includes coaching payments for Playing Coaches)
    const totalBudgetSalary = players
      .reduce((s, p) => s + budgetPaymentPerGame(p) * p.gamesPlayed, 0);
    const salaryCap = settings.salaryCap;
    const salaryPct = Math.round((totalSalary / salaryCap) * 100);

    // ── POINTS CAP: senior/top team only ──────────────────────────────────────
    const seniorPoints = seniorPlayers.reduce((s, p) => s + p.points, 0);
    const pointsCap = settings.pointsCap;
    const pointsPct = Math.round((seniorPoints / pointsCap) * 100);
    // ─────────────────────────────────────────────────────────────────────────

    // Game day roles: count filled/unfilled for the current round
    const curRoundForVolunteers = settings.season.currentRound ?? 1;
    const totalRoles = gameDayRoles.length;
    const filledRoles = gameDayRoles.filter(role => {
      const assignment = roundAssignments.find(a => a.roleId === role.id && a.round === curRoundForVolunteers);
      return assignment && assignment.assignedTo.trim() !== '';
    }).length;
    const unfilledRoles = totalRoles - filledRoles;

    const lowInventory = inventory.filter(i => i.status === 'Low' || i.status === 'Missing').length;

    const jumpersMissing = players.filter(p => !p.number || p.number === '').length;

    const totalIncome = finance.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0);
    const totalExpenses = finance.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
    const budget = settings.budget;
    const budgetPct = Math.round((totalExpenses / budget) * 100);

    // Game day ready?
    const isReady = unregistered === 0 && (totalRoles === 0 || unfilledRoles === 0) && jumpersMissing === 0 && salaryPct < 100 && pointsPct <= 100;

    const onFieldExpenses  = finance.filter(e => e.group === 'on-field').reduce((s, e) => s + e.amount, 0);
    const offFieldExpenses = finance.filter(e => e.group === 'off-field').reduce((s, e) => s + e.amount, 0);

    return {
      totalPlayers, unregistered, unpaidPlayers,
      totalSalary, fullSeasonSalary, totalBudgetSalary, salaryCap, salaryPct,
      seniorPoints, pointsCap, pointsPct,
      filledRoles, totalRoles, unfilledRoles,
      lowInventory, jumpersMissing,
      totalIncome, totalExpenses, onFieldExpenses, offFieldExpenses, budget, budgetPct,
      isReady,
    };
  }, [players, seniorPlayers, finance, inventory, gameDayRoles, roundAssignments, settings]);

  const alerts = useMemo(() => {
    const list: { type: 'error' | 'warning' | 'info'; message: string; link: string }[] = [];
    if (stats.unregistered > 0) list.push({ type: 'error', message: `${stats.unregistered} player${stats.unregistered > 1 ? 's' : ''} unregistered`, link: '/players' });
    if (stats.unfilledRoles > 0) list.push({ type: 'error', message: `${stats.unfilledRoles} volunteer role${stats.unfilledRoles > 1 ? 's' : ''} unfilled`, link: '/volunteers' });
    if (stats.jumpersMissing > 0) list.push({ type: 'warning', message: `${stats.jumpersMissing} player${stats.jumpersMissing > 1 ? 's' : ''} without jumper number`, link: '/players' });
    if (stats.salaryPct >= 100) list.push({ type: 'error', message: 'Salary cap exceeded', link: '/salary-cap' });
    else if (stats.salaryPct >= 80) list.push({ type: 'warning', message: `Salary cap at ${stats.salaryPct}% — approaching limit`, link: '/salary-cap' });
    if (stats.pointsPct > 100) list.push({ type: 'error', message: `${seniorLabel} points cap exceeded (${stats.seniorPoints} / ${stats.pointsCap})`, link: '/points' });
    else if (stats.pointsPct >= 90) list.push({ type: 'warning', message: `${seniorLabel} points at ${stats.pointsPct}% of cap`, link: '/points' });
    if (stats.lowInventory > 0) list.push({ type: 'warning', message: `${stats.lowInventory} inventory item${stats.lowInventory > 1 ? 's' : ''} low or missing`, link: '/inventory' });
    if (stats.unpaidPlayers > 0) list.push({ type: 'info', message: `${stats.unpaidPlayers} player${stats.unpaidPlayers > 1 ? 's' : ''} with outstanding payments`, link: '/players' });
    return list;
  }, [stats, seniorLabel]);

  const alertIcon = (type: string) => {
    if (type === 'error') return <XCircle className="w-4 h-4 flex-shrink-0" style={{ color: 'oklch(0.62 0.22 27)' }} />;
    if (type === 'warning') return <AlertTriangle className="w-4 h-4 flex-shrink-0" style={{ color: 'oklch(0.65 0.16 55)' }} />;
    return <Info className="w-4 h-4 flex-shrink-0" style={{ color: 'oklch(0.5 0.15 245)' }} />;
  };

  const alertBg = (type: string) => {
    if (type === 'error') return 'bg-red-50 border-red-200';
    if (type === 'warning') return 'bg-amber-50 border-amber-200';
    return 'bg-blue-50 border-blue-200';
  };

  const alertText = (type: string) => {
    if (type === 'error') return 'text-red-800';
    if (type === 'warning') return 'text-amber-800';
    return 'text-blue-800';
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      {/* Page title */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="section-heading text-2xl text-foreground">Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Round {settings.season.currentRound} — Game Day Overview</p>
        </div>
        <div className="text-xs text-muted-foreground num-display">
          {new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
      </div>

      {/* Game Day Status Banner */}
      <div
        className="relative rounded-xl overflow-hidden"
        style={{
          background: stats.isReady
            ? 'linear-gradient(135deg, oklch(0.18 0.05 145), oklch(0.25 0.06 145))'
            : 'linear-gradient(135deg, oklch(0.2 0.06 27), oklch(0.28 0.07 27))',
        }}
      >
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: 'url(https://d2xsxph8kpxj0f.cloudfront.net/310519663463010626/WV8nk9t9fvqDCmuj4euymk/clubroom-hero-banner-27TvajCk5v4ixjSyV7UNcM.webp)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
        <div className="relative flex items-center gap-6 p-6">
          <img
            src="https://d2xsxph8kpxj0f.cloudfront.net/310519663463010626/WV8nk9t9fvqDCmuj4euymk/clubroom-gameday-ready-UvJiuMfnwpKeEzu5vWD6kn.webp"
            alt="Game Day Status"
            className="w-16 h-16 object-contain flex-shrink-0"
          />
          <div className="flex-1">
            <div className="section-heading text-xs text-white/60 mb-1">GAME DAY STATUS</div>
            <div className="flex items-center gap-3">
              {stats.isReady
                ? <CheckCircle2 className="w-7 h-7" style={{ color: 'oklch(0.7 0.2 145)' }} />
                : <XCircle className="w-7 h-7" style={{ color: 'oklch(0.75 0.2 27)' }} />
              }
              <span
                className="text-3xl font-bold text-white"
                style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.04em' }}
              >
                {stats.isReady ? 'READY TO PLAY' : 'NOT READY'}
              </span>
            </div>
            <p className="text-sm text-white/70 mt-1">
              {stats.isReady
                ? 'All systems go. Your club is ready to play.'
                : `${alerts.filter(a => a.type === 'error').length} issue${alerts.filter(a => a.type === 'error').length !== 1 ? 's' : ''} need attention before game day.`
              }
            </p>
          </div>
          <div className="hidden md:flex flex-col items-end gap-1">
            <div className="text-white/50 text-xs section-heading">ROUND</div>
            <div className="num-display text-5xl font-bold text-white/90">{settings.season.currentRound}</div>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          <h3 className="section-heading text-xs text-muted-foreground">ALERTS & ACTIONS REQUIRED</h3>
          <div className="space-y-2">
            {alerts.map((alert, i) => (
              <div
                key={i}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-lg border cursor-pointer transition-opacity hover:opacity-80 animate-fade-up',
                  alertBg(alert.type)
                )}
                style={{ animationDelay: `${i * 40}ms` }}
                onClick={() => navigate(alert.link)}
              >
                {alertIcon(alert.type)}
                <span className={cn('text-sm font-medium flex-1', alertText(alert.type))}>
                  {alert.message}
                </span>
                <ChevronRight className={cn('w-4 h-4', alertText(alert.type))} />
              </div>
            ))}
          </div>
        </div>
      )}

      {alerts.length === 0 && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg border bg-green-50 border-green-200">
          <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
          <span className="text-sm font-medium text-green-800">No alerts — everything looks good!</span>
        </div>
      )}

      {/* Summary Cards */}
      <div>
        <h3 className="section-heading text-xs text-muted-foreground mb-3">SUMMARY</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">

          {/* Players */}
          <div
            className="bg-white rounded-xl p-5 shadow-sm border border-border card-status-navy cursor-pointer card-hover animate-fade-up"
            style={{ animationDelay: '0ms' }}
            onClick={() => navigate('/players')}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 rounded-lg" style={{ background: 'oklch(0.28 0.06 245 / 0.1)' }}>
                <Users className="w-4 h-4" style={{ color: 'oklch(0.28 0.06 245)' }} />
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="num-display text-3xl font-bold text-foreground">{stats.totalPlayers}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Players</div>
            {stats.unregistered > 0 && (
              <div className="mt-2 text-xs font-medium" style={{ color: 'oklch(0.62 0.22 27)' }}>
                {stats.unregistered} unregistered
              </div>
            )}
          </div>

          {/* Salary Cap */}
          <div
            className={cn(
              'bg-white rounded-xl p-5 shadow-sm border border-border cursor-pointer card-hover animate-fade-up',
              stats.salaryPct >= 100 ? 'card-status-red' : stats.salaryPct >= 80 ? 'card-status-amber' : 'card-status-green'
            )}
            style={{ animationDelay: '60ms' }}
            onClick={() => navigate('/salary-cap')}
          >

            <div className="flex items-center justify-between mb-3">
              <div className="p-2 rounded-lg" style={{ background: 'oklch(0.6 0.18 145 / 0.1)' }}>
                <TrendingUp className="w-4 h-4" style={{ color: 'oklch(0.45 0.18 145)' }} />
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="num-display text-3xl font-bold text-foreground">{stats.salaryPct}%</div>
            <div className="text-xs text-muted-foreground mt-1">Salary Cap Used</div>
            <ProgressBar value={stats.totalSalary} max={stats.salaryCap} className="mt-2" />
            <div className="mt-1 text-xs text-muted-foreground num-display">
              ${stats.totalSalary.toLocaleString()} / ${stats.salaryCap.toLocaleString()}
            </div>
          </div>

          {/* Points — senior team only */}
          <div
            className={cn(
              'bg-white rounded-xl p-5 shadow-sm border border-border cursor-pointer card-hover animate-fade-up',
              stats.pointsPct > 100 ? 'card-status-red' : stats.pointsPct >= 90 ? 'card-status-amber' : 'card-status-green'
            )}
            style={{ animationDelay: '120ms' }}
            onClick={() => navigate('/points')}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 rounded-lg" style={{ background: 'oklch(0.75 0.16 55 / 0.1)' }}>
                <Star className="w-4 h-4" style={{ color: 'oklch(0.55 0.16 55)' }} />
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="num-display text-3xl font-bold text-foreground">{stats.seniorPoints}</div>
            <div className="text-xs text-muted-foreground mt-1">{seniorLabel} Points</div>
            <ProgressBar value={stats.seniorPoints} max={stats.pointsCap} className="mt-2" />
            <div className="mt-1 text-xs text-muted-foreground num-display">
              Cap: {stats.pointsCap}
            </div>
          </div>

          {/* Volunteers */}
          <div
            className={cn(
              'bg-white rounded-xl p-5 shadow-sm border border-border cursor-pointer hover:shadow-md transition-shadow animate-fade-up',
              stats.unfilledRoles > 0 ? 'card-status-red' : 'card-status-green'
            )}
            style={{ animationDelay: '180ms' }}
            onClick={() => navigate('/volunteers')}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 rounded-lg" style={{ background: 'oklch(0.62 0.22 27 / 0.08)' }}>
                <Heart className="w-4 h-4" style={{ color: 'oklch(0.5 0.22 27)' }} />
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="num-display text-3xl font-bold text-foreground">
              {stats.filledRoles}/{stats.totalRoles}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Volunteers Filled</div>
            <ProgressBar value={stats.filledRoles} max={stats.totalRoles} className="mt-2" />
            {stats.unfilledRoles > 0 && (
              <div className="mt-1 text-xs font-medium" style={{ color: 'oklch(0.62 0.22 27)' }}>
                {stats.unfilledRoles} roles unfilled
              </div>
            )}
          </div>

          {/* Inventory */}
          <div
            className={cn(
              'bg-white rounded-xl p-5 shadow-sm border border-border cursor-pointer hover:shadow-md transition-shadow animate-fade-up',
              stats.lowInventory > 0 ? 'card-status-amber' : 'card-status-green'
            )}
            style={{ animationDelay: '240ms' }}
            onClick={() => navigate('/inventory')}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 rounded-lg" style={{ background: 'oklch(0.5 0.15 245 / 0.1)' }}>
                <Package className="w-4 h-4" style={{ color: 'oklch(0.4 0.15 245)' }} />
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="num-display text-3xl font-bold text-foreground">{inventory.length}</div>
            <div className="text-xs text-muted-foreground mt-1">Inventory Items</div>
            {stats.lowInventory > 0 ? (
              <div className="mt-2 text-xs font-medium" style={{ color: 'oklch(0.55 0.16 55)' }}>
                {stats.lowInventory} item{stats.lowInventory > 1 ? 's' : ''} need attention
              </div>
            ) : (
              <div className="mt-2 text-xs font-medium" style={{ color: 'oklch(0.45 0.18 145)' }}>
                All items OK
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Finance snapshot */}
      <div>
        <h3 className="section-heading text-xs text-muted-foreground mb-3">FINANCE SNAPSHOT</h3>
        <div
          className="bg-white rounded-xl p-5 shadow-sm border border-border cursor-pointer hover:shadow-md transition-shadow"
          onClick={() => navigate('/finance')}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-foreground">Budget Overview</span>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Budget', value: `$${stats.budget.toLocaleString()}`, color: 'text-foreground' },
              { label: 'Total Expenses', value: `$${stats.totalExpenses.toLocaleString()}`, color: stats.budgetPct >= 100 ? 'text-red-600' : 'text-foreground' },
              { label: 'Total Income', value: `$${stats.totalIncome.toLocaleString()}`, color: 'text-green-600' },
              { label: 'Net Position', value: `${stats.totalIncome - stats.totalExpenses >= 0 ? '+' : ''}$${(stats.totalIncome - stats.totalExpenses).toLocaleString()}`, color: stats.totalIncome - stats.totalExpenses >= 0 ? 'text-green-600' : 'text-red-600' },
            ].map(item => (
              <div key={item.label}>
                <div className="text-xs text-muted-foreground mb-1">{item.label}</div>
                <div className={cn('num-display text-xl font-bold', item.color)}>{item.value}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>Budget used</span>
                <span className="num-display">{stats.budgetPct}%</span>
              </div>
              <ProgressBar value={stats.totalExpenses} max={stats.budget} />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border">
              <div>
                <div className="text-xs text-muted-foreground mb-0.5">On-field expenses</div>
                <div className="num-display text-sm font-semibold text-foreground">${stats.onFieldExpenses.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-0.5">Off-field expenses</div>
                <div className="num-display text-sm font-semibold text-foreground">${stats.offFieldExpenses.toLocaleString()}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
