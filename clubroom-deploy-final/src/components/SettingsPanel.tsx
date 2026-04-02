// SettingsPanel.tsx
// Design: Tactical Board — Settings modal with three tabs: Club & Branding, Season, Caps & Budget
// Branding: logo upload, primary colour, secondary colour
// Season: total H&A games, finals toggle, finals rounds
// Caps: salary cap, points cap, budget

import { useState, useRef } from 'react';
import { X, Check, Plus, Trash2, Upload, Palette } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface SettingsPanelProps {
  onClose: () => void;
}

type Tab = 'club' | 'season' | 'caps';

const PRESET_COLORS = [
  '#1e3a5f', '#1d4ed8', '#0f766e', '#15803d', '#7c3aed',
  '#b91c1c', '#c2410c', '#0369a1', '#374151', '#1a1a2e',
];

export default function SettingsPanel({ onClose }: SettingsPanelProps) {
  const { settings, updateSettings } = useApp();
  const [tab, setTab] = useState<Tab>('club');

  // Club tab state
  const [clubName, setClubName] = useState(settings.clubName);
  const [teamLabels, setTeamLabels] = useState<string[]>([...settings.teamLabels]);
  const [newLabel, setNewLabel] = useState('');
  const [primaryColor, setPrimaryColor] = useState(settings.branding.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(settings.branding.secondaryColor);
  const [logoUrl, setLogoUrl] = useState(settings.branding.logoUrl);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Season tab state
  const [totalGames, setTotalGames] = useState(settings.season.totalGames.toString());
  const [currentRound, setCurrentRound] = useState((settings.season.currentRound ?? 1).toString());
  const [includeFinals, setIncludeFinals] = useState(settings.season.includeFinals);
  const [finalsRounds, setFinalsRounds] = useState(settings.season.finalsRounds.toString());

  // Caps tab state
  const [salaryCap, setSalaryCap] = useState(settings.salaryCap.toString());
  const [pointsCap, setPointsCap] = useState(settings.pointsCap.toString());
  const [budget, setBudget] = useState(settings.budget.toString());

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be under 2 MB'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
      if (ev.target?.result) setLogoUrl(ev.target.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    if (!clubName.trim()) { toast.error('Club name required'); return; }
    if (teamLabels.length < 1) { toast.error('At least one team label required'); return; }
    updateSettings({
      clubName: clubName.trim(),
      teamLabels,
      salaryCap: Number(salaryCap) || settings.salaryCap,
      pointsCap: Number(pointsCap) || settings.pointsCap,
      budget: Number(budget) || settings.budget,
      branding: {
        primaryColor,
        secondaryColor,
        logoUrl,
      },
      season: {
        totalGames: Math.max(1, Number(totalGames) || 16),
        currentRound: Math.max(1, Number(currentRound) || 1),
        includeFinals,
        finalsRounds: Math.max(1, Number(finalsRounds) || 3),
      },
    });
    toast.success('Settings saved');
    onClose();
  };

  const addLabel = () => {
    if (!newLabel.trim()) return;
    if (teamLabels.includes(newLabel.trim())) { toast.error('Label already exists'); return; }
    setTeamLabels(prev => [...prev, newLabel.trim()]);
    setNewLabel('');
  };

  const removeLabel = (label: string) => {
    if (teamLabels.length <= 1) { toast.error('Must have at least one team'); return; }
    setTeamLabels(prev => prev.filter(l => l !== label));
  };

  const TABS: { id: Tab; label: string }[] = [
    { id: 'club', label: 'Club & Branding' },
    { id: 'season', label: 'Season' },
    { id: 'caps', label: 'Caps & Budget' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border flex-shrink-0">
          <div>
            <h2 className="section-heading text-lg text-foreground">CLUB SETTINGS</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Customise your club details, branding, and season</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-muted transition-colors">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex border-b border-border flex-shrink-0">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'flex-1 px-4 py-3 text-xs font-semibold transition-colors section-heading',
                tab === t.id
                  ? 'border-b-2 text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              style={tab === t.id ? { borderBottomColor: primaryColor } : {}}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          {/* ── CLUB & BRANDING ── */}
          {tab === 'club' && (
            <>
              {/* Club name */}
              <div>
                <label className="block text-xs font-semibold text-muted-foreground section-heading mb-2">CLUB NAME</label>
                <input
                  type="text"
                  value={clubName}
                  onChange={e => setClubName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="e.g. Northside FC"
                />
              </div>

              {/* Club logo */}
              <div>
                <label className="block text-xs font-semibold text-muted-foreground section-heading mb-2">CLUB LOGO</label>
                <div className="flex items-center gap-4">
                  <div
                    className="w-16 h-16 rounded-xl border-2 border-dashed border-border flex items-center justify-center overflow-hidden bg-muted/30 flex-shrink-0"
                    style={logoUrl ? { borderStyle: 'solid' } : {}}
                  >
                    {logoUrl
                      ? <img src={logoUrl} alt="Club logo" className="w-full h-full object-contain" />
                      : <Upload className="w-6 h-6 text-muted-foreground" />
                    }
                  </div>
                  <div className="flex-1">
                    <button
                      onClick={() => logoInputRef.current?.click()}
                      className="px-4 py-2 rounded-lg text-sm font-semibold border border-border hover:bg-muted transition-colors"
                    >
                      {logoUrl ? 'Change Logo' : 'Upload Logo'}
                    </button>
                    {logoUrl && (
                      <button
                        onClick={() => setLogoUrl('')}
                        className="ml-2 px-3 py-2 rounded-lg text-sm text-red-500 hover:bg-red-50 transition-colors"
                      >
                        Remove
                      </button>
                    )}
                    <p className="text-xs text-muted-foreground mt-1.5">PNG or JPG, max 2 MB. Shown in the sidebar and header.</p>
                  </div>
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </div>

              {/* Colours */}
              <div>
                <label className="block text-xs font-semibold text-muted-foreground section-heading mb-2">
                  <Palette className="w-3 h-3 inline mr-1" />
                  CLUB COLOURS
                </label>
                <p className="text-xs text-muted-foreground mb-3">
                  Applied to the sidebar, header accents, and buttons. Choose from presets or pick a custom colour.
                </p>

                {/* Primary colour */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-foreground">Primary Colour</span>
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded border border-border" style={{ background: primaryColor }} />
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={e => setPrimaryColor(e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer border border-border"
                        title="Custom colour"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_COLORS.map(c => (
                      <button
                        key={c}
                        onClick={() => setPrimaryColor(c)}
                        className="w-7 h-7 rounded-md border-2 transition-transform hover:scale-110"
                        style={{
                          background: c,
                          borderColor: primaryColor === c ? 'white' : 'transparent',
                          outline: primaryColor === c ? `2px solid ${c}` : 'none',
                          outlineOffset: '2px',
                        }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>

                {/* Secondary colour */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-foreground">Secondary / Accent Colour <span className="text-muted-foreground font-normal">(optional)</span></span>
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded border border-border" style={{ background: secondaryColor }} />
                      <input
                        type="color"
                        value={secondaryColor}
                        onChange={e => setSecondaryColor(e.target.value)}
                        className="w-8 h-8 rounded cursor-pointer border border-border"
                        title="Custom accent"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Used for active nav indicators and status highlights.</p>
                </div>
              </div>

              {/* Team labels */}
              <div>
                <label className="block text-xs font-semibold text-muted-foreground section-heading mb-2">TEAM LABELS</label>
                <p className="text-xs text-muted-foreground mb-3">These labels appear throughout the app (e.g. Premiers/Reserves, Seniors/Colts, A/B Grade). The first label is always the senior team for points cap purposes.</p>
                <div className="space-y-2 mb-3">
                  {teamLabels.map((label, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className="flex-1 px-3 py-2 text-sm rounded-lg border border-border bg-muted/30 font-medium flex items-center gap-2">
                        {i === 0 && <span className="text-xs px-1.5 py-0.5 rounded font-semibold text-white" style={{ background: primaryColor }}>Senior</span>}
                        {label}
                      </div>
                      <button
                        onClick={() => removeLabel(label)}
                        className="p-2 rounded-lg hover:bg-red-50 hover:text-red-500 text-muted-foreground transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newLabel}
                    onChange={e => setNewLabel(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && addLabel()}
                    placeholder="Add team label..."
                    className="flex-1 px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <button
                    onClick={addLabel}
                    className="px-3 py-2 rounded-lg text-sm font-semibold text-white hover:opacity-90"
                    style={{ background: primaryColor }}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ── SEASON SETTINGS ── */}
          {tab === 'season' && (
            <>
              {/* Current Round */}
              <div>
                <label className="block text-xs font-semibold text-muted-foreground section-heading mb-1">CURRENT ROUND</label>
                <p className="text-xs text-muted-foreground mb-3">
                  The round you are currently in. Used to calculate rounds remaining and projected payments.
                  Round 1 of 16 = 16 rounds remaining. Round 2 = 15 remaining.
                </p>
                <input
                  type="number"
                  onFocus={e => e.target.select()}
                  min={1}
                  max={Number(totalGames) + (includeFinals ? Number(finalsRounds) : 0)}
                  value={currentRound}
                  onChange={e => setCurrentRound(e.target.value)}
                  className="w-32 px-3 py-2.5 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring num-display font-bold text-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground section-heading mb-1">HOME & AWAY GAMES</label>
                <p className="text-xs text-muted-foreground mb-3">Set the number of regular season rounds. This is used to project full-season salary and points impact.</p>
                <input
                  type="number"
                  onFocus={e => e.target.select()}
                  min={1}
                  max={30}
                  value={totalGames}
                  onChange={e => setTotalGames(e.target.value)}
                  className="w-32 px-3 py-2.5 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring num-display font-bold text-lg"
                />
                <span className="ml-2 text-sm text-muted-foreground">rounds</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground section-heading mb-1">FINALS</label>
                <p className="text-xs text-muted-foreground mb-3">Include finals in the season projection. Finals rounds will be added to the total game count for forecasting.</p>
                <div className="flex items-center gap-3 mb-4">
                  <button
                    onClick={() => setIncludeFinals(false)}
                    className={cn(
                      'px-4 py-2 rounded-lg text-sm font-semibold border transition-colors',
                      !includeFinals ? 'text-white border-transparent' : 'bg-white border-border text-muted-foreground hover:bg-muted'
                    )}
                    style={!includeFinals ? { background: primaryColor } : {}}
                  >
                    No Finals
                  </button>
                  <button
                    onClick={() => setIncludeFinals(true)}
                    className={cn(
                      'px-4 py-2 rounded-lg text-sm font-semibold border transition-colors',
                      includeFinals ? 'text-white border-transparent' : 'bg-white border-border text-muted-foreground hover:bg-muted'
                    )}
                    style={includeFinals ? { background: primaryColor } : {}}
                  >
                    Include Finals
                  </button>
                </div>
                {includeFinals && (
                  <div>
                    <label className="block text-xs text-muted-foreground mb-1">Number of finals rounds</label>
                    <input
                      type="number"
                      onFocus={e => e.target.select()}
                      min={1}
                      max={6}
                      value={finalsRounds}
                      onChange={e => setFinalsRounds(e.target.value)}
                      className="w-24 px-3 py-2 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring num-display"
                    />
                  </div>
                )}
              </div>

              {/* Season summary preview */}
              <div className="rounded-xl border border-border p-4 bg-muted/20">
                <div className="text-xs font-semibold text-muted-foreground section-heading mb-3">SEASON SUMMARY PREVIEW</div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div>
                    <div className="num-display text-2xl font-bold text-foreground">{Number(totalGames) || 0}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">H&A Rounds</div>
                  </div>
                  <div>
                    <div className="num-display text-2xl font-bold text-foreground">{includeFinals ? (Number(finalsRounds) || 0) : 0}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">Finals Rounds</div>
                  </div>
                  <div>
                    <div className="num-display text-2xl font-bold" style={{ color: primaryColor }}>
                      {(Number(totalGames) || 0) + (includeFinals ? (Number(finalsRounds) || 0) : 0)}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">Total Games</div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── CAPS & BUDGET ── */}
          {tab === 'caps' && (
            <div>
              <label className="block text-xs font-semibold text-muted-foreground section-heading mb-2">CAPS & BUDGET</label>
              <p className="text-xs text-muted-foreground mb-4">These values are used across the Salary Cap, Points, and Finance modules.</p>
              <div className="space-y-4">
                {[
                  { label: 'Salary Cap ($)', value: salaryCap, onChange: setSalaryCap, hint: 'Total player payment budget for the season' },
                  { label: 'Points Cap', value: pointsCap, onChange: setPointsCap, hint: 'Maximum points allowed for the senior team' },
                  { label: 'Budget ($)', value: budget, onChange: setBudget, hint: 'Overall club operating budget' },
                ].map(f => (
                  <div key={f.label}>
                    <label className="block text-xs font-medium text-foreground mb-1">{f.label}</label>
                    <input
                      type="number"
                      onFocus={e => e.target.select()}
                      value={f.value}
                      onChange={e => f.onChange(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-ring num-display"
                    />
                    <p className="text-xs text-muted-foreground mt-1">{f.hint}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-border flex-shrink-0">
          <button
            onClick={handleSave}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold text-white hover:opacity-90 transition-opacity"
            style={{ background: primaryColor }}
          >
            <Check className="w-4 h-4" />
            Save Settings
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
