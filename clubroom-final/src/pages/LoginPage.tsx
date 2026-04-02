// LoginPage.tsx
// Design: Tactical Board — clean, premium login screen
// Supports: club login, new club registration, and 5-step onboarding flow

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { Eye, EyeOff, ChevronRight, ChevronLeft, Upload, Check, Shield } from 'lucide-react';
import { toast } from 'sonner';

// ── Types ──────────────────────────────────────────────────────────────────

type Screen = 'login' | 'onboarding';

interface OnboardingData {
  clubName: string;
  password: string;
  confirmPassword: string;
  logoDataUrl: string;
  primaryColor: string;
  secondaryColor: string;
  teamLabel0: string;
  teamLabel1: string;
  totalGames: number;
  includeFinals: boolean;
  finalsRounds: number;
  startWithSample: boolean;
}

const COLOUR_PRESETS = [
  { label: 'Navy',    value: '#1e3a5f' },
  { label: 'Royal',   value: '#1a56db' },
  { label: 'Forest',  value: '#166534' },
  { label: 'Crimson', value: '#991b1b' },
  { label: 'Maroon',  value: '#6b1a1a' },
  { label: 'Gold',    value: '#b45309' },
  { label: 'Purple',  value: '#6b21a8' },
  { label: 'Teal',    value: '#0f766e' },
  { label: 'Slate',   value: '#334155' },
  { label: 'Black',   value: '#111827' },
];

const TEAM_LABEL_PRESETS = [
  { label0: 'Premiers', label1: 'Reserves' },
  { label0: 'Seniors',  label1: 'Reserves' },
  { label0: 'Firsts',   label1: 'Seconds'  },
  { label0: 'A Grade',  label1: 'B Grade'  },
  { label0: 'Open',     label1: 'U18s'     },
];

const EMPTY_ONBOARDING: OnboardingData = {
  clubName: '',
  password: '',
  confirmPassword: '',
  logoDataUrl: '',
  primaryColor: '#1e3a5f',
  secondaryColor: '#b45309',
  teamLabel0: 'Premiers',
  teamLabel1: 'Reserves',
  totalGames: 16,
  includeFinals: false,
  finalsRounds: 3,
  startWithSample: true,
};

// ── Main component ─────────────────────────────────────────────────────────

export default function LoginPage() {
  const { login, register } = useAuth();
  const [screen, setScreen] = useState<Screen>('login');

  // Login form state
  const [loginClubName, setLoginClubName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Onboarding state
  const [step, setStep] = useState(1);
  const [data, setData] = useState<OnboardingData>(EMPTY_ONBOARDING);
  const [showPw, setShowPw] = useState(false);
  const [onboardError, setOnboardError] = useState('');

  // ── Login handler ──────────────────────────────────────────────────────

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    setTimeout(() => {
      const result = login(loginClubName, loginPassword);
      if (!result.ok) {
        setLoginError(result.error ?? 'Login failed.');
      }
      setLoginLoading(false);
    }, 300);
  };

  // ── Onboarding handlers ────────────────────────────────────────────────

  const update = (patch: Partial<OnboardingData>) => setData(d => ({ ...d, ...patch }));

  const validateStep = (): boolean => {
    setOnboardError('');
    if (step === 1) {
      if (!data.clubName.trim()) { setOnboardError('Club name is required.'); return false; }
      if (data.password.length < 4) { setOnboardError('Password must be at least 4 characters.'); return false; }
      if (data.password !== data.confirmPassword) { setOnboardError('Passwords do not match.'); return false; }
    }
    return true;
  };

  const nextStep = () => {
    if (!validateStep()) return;
    setStep(s => Math.min(s + 1, 5));
  };

  const prevStep = () => { setOnboardError(''); setStep(s => Math.max(s - 1, 1)); };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be under 2 MB'); return; }
    const reader = new FileReader();
    reader.onload = ev => update({ logoDataUrl: ev.target?.result as string });
    reader.readAsDataURL(file);
  };

  const handleFinish = () => {
    setOnboardError('');
    const result = register(data.clubName, data.password);
    if (!result.ok) { setOnboardError(result.error ?? 'Registration failed.'); return; }
    // Persist onboarding settings into the new club's data store
    if (result.clubId) {
      const storageKey = `clubroom_data_${result.clubId}`;
      const existing = localStorage.getItem(storageKey);
      if (!existing) {
        // Build initial workspace from onboarding choices
        const workspace = buildInitialWorkspace(data, result.clubId);
        localStorage.setItem(storageKey, JSON.stringify(workspace));
      }
    }
    toast.success(`Welcome to Clubroom, ${data.clubName}!`);
  };

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: 'oklch(0.97 0.003 240)' }}
    >
      <div className="w-full max-w-md">
        {/* Logo / brand */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4 shadow-lg"
            style={{ background: '#1e3a5f' }}
          >
            <Shield className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight" style={{ fontFamily: 'DM Sans, sans-serif' }}>
            Clubroom
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Operations Playbook</p>
        </div>

        {screen === 'login' ? (
          <LoginForm
            clubName={loginClubName}
            setClubName={setLoginClubName}
            password={loginPassword}
            setPassword={setLoginPassword}
            showPw={showLoginPw}
            setShowPw={setShowLoginPw}
            error={loginError}
            loading={loginLoading}
            onSubmit={handleLogin}
            onRegister={() => { setScreen('onboarding'); setStep(1); setData(EMPTY_ONBOARDING); }}
          />
        ) : (
          <OnboardingFlow
            step={step}
            data={data}
            update={update}
            showPw={showPw}
            setShowPw={setShowPw}
            error={onboardError}
            onNext={nextStep}
            onBack={prevStep}
            onFinish={handleFinish}
            onLogoUpload={handleLogoUpload}
            onBackToLogin={() => setScreen('login')}
          />
        )}
      </div>
    </div>
  );
}

// ── Login form ─────────────────────────────────────────────────────────────

function LoginForm({
  clubName, setClubName, password, setPassword,
  showPw, setShowPw, error, loading, onSubmit, onRegister,
}: {
  clubName: string; setClubName: (v: string) => void;
  password: string; setPassword: (v: string) => void;
  showPw: boolean; setShowPw: (v: boolean) => void;
  error: string; loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onRegister: () => void;
}) {
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-border p-8">
      <h2 className="text-lg font-bold text-foreground mb-1">Sign in to your club</h2>
      <p className="text-sm text-muted-foreground mb-6">Enter your club name and password to continue.</p>

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Club Name</label>
          <input
            type="text"
            value={clubName}
            onChange={e => setClubName(e.target.value)}
            placeholder="e.g. Northside FC"
            className="w-full px-4 py-2.5 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            autoFocus
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Password</label>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-4 py-2.5 pr-10 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
            <button
              type="button"
              onClick={() => setShowPw(!showPw)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-opacity disabled:opacity-60"
          style={{ background: '#1e3a5f' }}
        >
          {loading ? 'Signing in…' : 'Sign In'}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-border text-center">
        <p className="text-sm text-muted-foreground mb-3">New to Clubroom?</p>
        <button
          onClick={onRegister}
          className="w-full py-2.5 rounded-lg text-sm font-semibold border border-border bg-white text-foreground hover:bg-muted transition-colors"
        >
          Register Your Club
        </button>
      </div>

      {/* Demo hint */}
      <div className="mt-4 px-4 py-3 rounded-lg bg-blue-50 border border-blue-200">
        <p className="text-xs text-blue-700">
          <strong>Demo club:</strong> Club name <code className="font-mono">Northside FC</code> · Password <code className="font-mono">demo1234</code>
        </p>
      </div>
    </div>
  );
}

// ── Onboarding flow ────────────────────────────────────────────────────────

const STEP_LABELS = ['Account', 'Branding', 'Teams', 'Season', 'Data'];

function OnboardingFlow({
  step, data, update, showPw, setShowPw, error,
  onNext, onBack, onFinish, onLogoUpload, onBackToLogin,
}: {
  step: number;
  data: OnboardingData;
  update: (patch: Partial<OnboardingData>) => void;
  showPw: boolean;
  setShowPw: (v: boolean) => void;
  error: string;
  onNext: () => void;
  onBack: () => void;
  onFinish: () => void;
  onLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBackToLogin: () => void;
}) {
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-border overflow-hidden">
      {/* Step indicator */}
      <div className="px-8 pt-6 pb-0">
        <div className="flex items-center gap-2 mb-6">
          {STEP_LABELS.map((label, i) => {
            const n = i + 1;
            const done = n < step;
            const active = n === step;
            return (
              <div key={label} className="flex items-center gap-2 flex-1 min-w-0">
                <div className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors',
                  done ? 'bg-green-500 text-white' : active ? 'text-white' : 'bg-muted text-muted-foreground'
                )} style={active ? { background: '#1e3a5f' } : {}}>
                  {done ? <Check className="w-3.5 h-3.5" /> : n}
                </div>
                <span className={cn('text-xs font-medium truncate hidden sm:block', active ? 'text-foreground' : 'text-muted-foreground')}>
                  {label}
                </span>
                {i < STEP_LABELS.length - 1 && (
                  <div className={cn('h-px flex-1 mx-1', done ? 'bg-green-400' : 'bg-border')} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="px-8 pb-8">
        {/* Step content */}
        {step === 1 && <StepAccount data={data} update={update} showPw={showPw} setShowPw={setShowPw} />}
        {step === 2 && <StepBranding data={data} update={update} onLogoUpload={onLogoUpload} />}
        {step === 3 && <StepTeams data={data} update={update} />}
        {step === 4 && <StepSeason data={data} update={update} />}
        {step === 5 && <StepData data={data} update={update} />}

        {error && (
          <div className="mt-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
            {error}
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
          <button
            onClick={step === 1 ? onBackToLogin : onBack}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-muted transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            {step === 1 ? 'Back to Login' : 'Back'}
          </button>
          {step < 5 ? (
            <button
              onClick={onNext}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-sm font-semibold text-white transition-opacity"
              style={{ background: '#1e3a5f' }}
            >
              Continue
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onFinish}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-sm font-semibold text-white transition-opacity"
              style={{ background: '#16a34a' }}
            >
              <Check className="w-4 h-4" />
              Create Club
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Step 1: Account ────────────────────────────────────────────────────────

function StepAccount({ data, update, showPw, setShowPw }: {
  data: OnboardingData; update: (p: Partial<OnboardingData>) => void;
  showPw: boolean; setShowPw: (v: boolean) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-foreground mb-0.5">Create your club account</h3>
        <p className="text-sm text-muted-foreground">Your club name and password keep your workspace private.</p>
      </div>
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Club Name</label>
        <input
          type="text"
          value={data.clubName}
          onChange={e => update({ clubName: e.target.value })}
          placeholder="e.g. Westside United FC"
          className="w-full px-4 py-2.5 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          autoFocus
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Password</label>
        <div className="relative">
          <input
            type={showPw ? 'text' : 'password'}
            value={data.password}
            onChange={e => update({ password: e.target.value })}
            placeholder="At least 4 characters"
            className="w-full px-4 py-2.5 pr-10 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Confirm Password</label>
        <input
          type="password"
          value={data.confirmPassword}
          onChange={e => update({ confirmPassword: e.target.value })}
          placeholder="Re-enter password"
          className="w-full px-4 py-2.5 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
    </div>
  );
}

// ── Step 2: Branding ───────────────────────────────────────────────────────

function StepBranding({ data, update, onLogoUpload }: {
  data: OnboardingData; update: (p: Partial<OnboardingData>) => void;
  onLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-foreground mb-0.5">Club branding</h3>
        <p className="text-sm text-muted-foreground">Upload your logo and choose your club colours.</p>
      </div>

      {/* Logo upload */}
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Club Logo (optional)</label>
        <label className="flex items-center gap-3 px-4 py-3 rounded-lg border-2 border-dashed border-border hover:border-ring cursor-pointer transition-colors">
          {data.logoDataUrl ? (
            <img src={data.logoDataUrl} alt="Logo" className="w-10 h-10 object-contain rounded" />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
              <Upload className="w-5 h-5 text-muted-foreground" />
            </div>
          )}
          <div>
            <div className="text-sm font-medium text-foreground">{data.logoDataUrl ? 'Change logo' : 'Upload logo'}</div>
            <div className="text-xs text-muted-foreground">PNG or JPG, max 2 MB</div>
          </div>
          <input type="file" accept="image/*" className="hidden" onChange={onLogoUpload} />
        </label>
      </div>

      {/* Primary colour */}
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Primary Colour</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {COLOUR_PRESETS.map(c => (
            <button
              key={c.value}
              onClick={() => update({ primaryColor: c.value })}
              className={cn(
                'w-8 h-8 rounded-lg border-2 transition-transform hover:scale-110',
                data.primaryColor === c.value ? 'border-foreground scale-110' : 'border-transparent'
              )}
              style={{ background: c.value }}
              title={c.label}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={data.primaryColor}
            onChange={e => update({ primaryColor: e.target.value })}
            className="w-8 h-8 rounded cursor-pointer border border-border"
          />
          <span className="text-xs text-muted-foreground">Custom colour</span>
          <span className="num-display text-xs text-muted-foreground ml-auto">{data.primaryColor}</span>
        </div>
      </div>

      {/* Secondary colour */}
      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Secondary / Accent Colour (optional)</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {COLOUR_PRESETS.map(c => (
            <button
              key={c.value}
              onClick={() => update({ secondaryColor: c.value })}
              className={cn(
                'w-8 h-8 rounded-lg border-2 transition-transform hover:scale-110',
                data.secondaryColor === c.value ? 'border-foreground scale-110' : 'border-transparent'
              )}
              style={{ background: c.value }}
              title={c.label}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={data.secondaryColor}
            onChange={e => update({ secondaryColor: e.target.value })}
            className="w-8 h-8 rounded cursor-pointer border border-border"
          />
          <span className="text-xs text-muted-foreground">Custom colour</span>
        </div>
      </div>

      {/* Preview */}
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-xl"
        style={{ background: data.primaryColor }}
      >
        {data.logoDataUrl ? (
          <img src={data.logoDataUrl} alt="Logo" className="w-8 h-8 object-contain rounded" />
        ) : (
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
            <Shield className="w-4 h-4 text-white" />
          </div>
        )}
        <div>
          <div className="text-sm font-bold text-white">{data.clubName || 'Your Club'}</div>
          <div className="text-xs text-white/70">Operations Playbook</div>
        </div>
        <div className="ml-auto w-3 h-3 rounded-full" style={{ background: data.secondaryColor }} />
      </div>
    </div>
  );
}

// ── Step 3: Teams ──────────────────────────────────────────────────────────

function StepTeams({ data, update }: { data: OnboardingData; update: (p: Partial<OnboardingData>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-foreground mb-0.5">Team labels</h3>
        <p className="text-sm text-muted-foreground">Choose how you refer to your teams. The first label is your senior/top team.</p>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-2 gap-2">
        {TEAM_LABEL_PRESETS.map(p => {
          const active = data.teamLabel0 === p.label0 && data.teamLabel1 === p.label1;
          return (
            <button
              key={p.label0}
              onClick={() => update({ teamLabel0: p.label0, teamLabel1: p.label1 })}
              className={cn(
                'px-4 py-3 rounded-xl border-2 text-sm font-semibold text-left transition-colors',
                active ? 'border-transparent text-white' : 'border-border bg-white text-foreground hover:bg-muted'
              )}
              style={active ? { background: data.primaryColor } : {}}
            >
              {p.label0} / {p.label1}
            </button>
          );
        })}
      </div>

      {/* Custom */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Senior Team</label>
          <input
            type="text"
            value={data.teamLabel0}
            onChange={e => update({ teamLabel0: e.target.value })}
            placeholder="e.g. Premiers"
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Second Team</label>
          <input
            type="text"
            value={data.teamLabel1}
            onChange={e => update({ teamLabel1: e.target.value })}
            placeholder="e.g. Reserves"
            className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-blue-50 border border-blue-200">
        <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
        <p className="text-xs text-blue-700">
          The <strong>{data.teamLabel0 || 'Senior'}</strong> team is used for the points cap calculation. The <strong>{data.teamLabel1 || 'Second'}</strong> team is tracked separately.
        </p>
      </div>
    </div>
  );
}

// ── Step 4: Season ─────────────────────────────────────────────────────────

function StepSeason({ data, update }: { data: OnboardingData; update: (p: Partial<OnboardingData>) => void }) {
  const total = data.totalGames + (data.includeFinals ? data.finalsRounds : 0);
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-foreground mb-0.5">Season length</h3>
        <p className="text-sm text-muted-foreground">Set the number of rounds so projections are accurate.</p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">
          Home &amp; Away Rounds
        </label>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={6}
            max={30}
            value={data.totalGames}
            onChange={e => update({ totalGames: Number(e.target.value) })}
            className="flex-1"
          />
          <span className="num-display text-lg font-bold text-foreground w-8 text-right">{data.totalGames}</span>
        </div>
      </div>

      <div>
        <label className="flex items-center gap-3 cursor-pointer">
          <div
            onClick={() => update({ includeFinals: !data.includeFinals })}
            className={cn(
              'w-10 h-6 rounded-full transition-colors relative flex-shrink-0',
              data.includeFinals ? 'bg-green-500' : 'bg-muted'
            )}
          >
            <div className={cn(
              'w-4 h-4 rounded-full bg-white shadow absolute top-1 transition-transform',
              data.includeFinals ? 'translate-x-5' : 'translate-x-1'
            )} />
          </div>
          <span className="text-sm font-medium text-foreground">Include finals</span>
        </label>
      </div>

      {data.includeFinals && (
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Finals Rounds</label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                onClick={() => update({ finalsRounds: n })}
                className={cn(
                  'w-10 h-10 rounded-lg text-sm font-bold border transition-colors',
                  data.finalsRounds === n ? 'text-white border-transparent' : 'border-border bg-white text-foreground hover:bg-muted'
                )}
                style={data.finalsRounds === n ? { background: data.primaryColor } : {}}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="px-4 py-3 rounded-xl bg-muted/50 border border-border">
        <div className="text-xs text-muted-foreground mb-1">Total season games</div>
        <div className="num-display text-2xl font-bold text-foreground">{total}</div>
        <div className="text-xs text-muted-foreground mt-0.5">
          {data.totalGames} H&A{data.includeFinals ? ` + ${data.finalsRounds} finals` : ''}
        </div>
      </div>
    </div>
  );
}

// ── Step 5: Data ───────────────────────────────────────────────────────────

function StepData({ data, update }: { data: OnboardingData; update: (p: Partial<OnboardingData>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-bold text-foreground mb-0.5">Starting data</h3>
        <p className="text-sm text-muted-foreground">Choose how you want to start your workspace.</p>
      </div>

      <div className="space-y-3">
        {[
          {
            value: true,
            title: 'Start with sample data',
            desc: 'Load a small set of example players, volunteers, inventory and budget entries. Easy to edit or delete.',
          },
          {
            value: false,
            title: 'Start with a blank workspace',
            desc: 'A completely empty workspace. Add your own players, volunteers and data from scratch.',
          },
        ].map(opt => (
          <button
            key={String(opt.value)}
            onClick={() => update({ startWithSample: opt.value })}
            className={cn(
              'w-full text-left px-5 py-4 rounded-xl border-2 transition-colors',
              data.startWithSample === opt.value
                ? 'border-transparent text-white'
                : 'border-border bg-white text-foreground hover:bg-muted'
            )}
            style={data.startWithSample === opt.value ? { background: data.primaryColor } : {}}
          >
            <div className="font-semibold text-sm mb-0.5">{opt.title}</div>
            <div className={cn('text-xs', data.startWithSample === opt.value ? 'text-white/80' : 'text-muted-foreground')}>
              {opt.desc}
            </div>
          </button>
        ))}
      </div>

      <div className="px-4 py-3 rounded-xl bg-green-50 border border-green-200">
        <p className="text-xs text-green-700">
          <strong>Ready to go!</strong> Your club workspace will be created and you can start using Clubroom immediately. All data is saved privately to your club account.
        </p>
      </div>
    </div>
  );
}

// ── Build initial workspace from onboarding data ───────────────────────────

function buildInitialWorkspace(data: OnboardingData, _clubId: string) {
  const { teamLabel0, teamLabel1, primaryColor, secondaryColor, logoDataUrl,
          clubName, totalGames, includeFinals, finalsRounds, startWithSample } = data;

  const settings = {
    clubName,
    salaryCap: 50000,
    pointsCap: 100,
    budget: 80000,
    teamLabels: [teamLabel0 || 'Premiers', teamLabel1 || 'Reserves'],
    branding: {
      primaryColor: primaryColor || '#1e3a5f',
      secondaryColor: secondaryColor || '#b45309',
      logoUrl: logoDataUrl || '',
    },
    season: {
      totalGames: totalGames || 16,
      includeFinals: includeFinals || false,
      finalsRounds: finalsRounds || 3,
    },
  };

  if (!startWithSample) {
    return { settings, players: [], financeEntries: [], inventoryItems: [], volunteers: [] };
  }

  // Generic sample data — no club-specific names
  const t0 = settings.teamLabels[0];
  const t1 = settings.teamLabels[1];

  const players = [
    { id: 's1', name: 'Alex Morgan',   mobile: '', number: '1', jumperSize: 'M',  registrationStatus: 'Registered'   as const, team: t0, paid: true,  paymentAmount: 3200, points: 8, gamesPlayed: 8, gamesMissed: 0, missedReason: '' as const },
    { id: 's2', name: 'Jordan Smith',  mobile: '', number: '2', jumperSize: 'L',  registrationStatus: 'Registered'   as const, team: t0, paid: true,  paymentAmount: 2800, points: 7, gamesPlayed: 7, gamesMissed: 1, missedReason: 'Not Selected' as const },
    { id: 's3', name: 'Riley Chen',    mobile: '', number: '3', jumperSize: 'S',  registrationStatus: 'Registered'   as const, team: t0, paid: false, paymentAmount: 2400, points: 6, gamesPlayed: 5, gamesMissed: 3, missedReason: 'Injured' as const },
    { id: 's4', name: 'Casey Brown',   mobile: '', number: '4', jumperSize: 'XL', registrationStatus: 'Unregistered' as const, team: t0, paid: true,  paymentAmount: 2000, points: 5, gamesPlayed: 8, gamesMissed: 0, missedReason: '' as const },
    { id: 's5', name: 'Taylor Davis',  mobile: '', number: '5', jumperSize: 'M',  registrationStatus: 'Registered'   as const, team: t0, paid: false, paymentAmount: 1600, points: 4, gamesPlayed: 6, gamesMissed: 2, missedReason: 'Unavailable / Other' as const },
    { id: 's6', name: 'Sam Wilson',    mobile: '', number: '6', jumperSize: 'L',  registrationStatus: 'Registered'   as const, team: t1, paid: true,  paymentAmount: 1200, points: 3, gamesPlayed: 7, gamesMissed: 1, missedReason: 'Not Selected' as const },
    { id: 's7', name: 'Jamie Lee',     mobile: '', number: '7', jumperSize: 'M',  registrationStatus: 'Unregistered' as const, team: t1, paid: false, paymentAmount: 1000, points: 2, gamesPlayed: 4, gamesMissed: 4, missedReason: 'Injured' as const },
    { id: 's8', name: 'Drew Parker',   mobile: '', number: '8', jumperSize: 'S',  registrationStatus: 'Registered'   as const, team: t1, paid: true,  paymentAmount: 800,  points: 2, gamesPlayed: 8, gamesMissed: 0, missedReason: '' as const },
  ];

  const financeEntries = [
    { id: 'f1', description: 'Registration fees',  amount: 12000, type: 'income',  category: 'Registrations', date: '2025-03-01' },
    { id: 'f2', description: 'Sponsorship — Main', amount: 8000,  type: 'income',  category: 'Sponsorship',   date: '2025-03-10' },
    { id: 'f3', description: 'Ground hire',        amount: 3500,  type: 'expense', category: 'Facilities',    date: '2025-03-05' },
    { id: 'f4', description: 'Equipment purchase', amount: 2200,  type: 'expense', category: 'Equipment',     date: '2025-03-12' },
    { id: 'f5', description: 'Canteen supplies',   amount: 900,   type: 'expense', category: 'Canteen',       date: '2025-03-15' },
  ];

  const inventoryItems = [
    { id: 'i1', name: 'Match Balls',     category: 'Equipment', quantity: 12, issued: 4, returned: 0, notes: '',                           status: 'OK'      as const },
    { id: 'i2', name: 'Training Bibs',   category: 'Apparel',   quantity: 20, issued: 0, returned: 0, notes: '',                           status: 'OK'      as const },
    { id: 'i3', name: 'First Aid Kit',   category: 'Medical',   quantity: 2,  issued: 0, returned: 0, notes: 'Check expiry dates',          status: 'OK'      as const },
    { id: 'i4', name: 'Cones (set)',     category: 'Equipment', quantity: 3,  issued: 0, returned: 0, notes: 'Order more',                  status: 'Low'     as const },
    { id: 'i5', name: 'Portable Goals',  category: 'Equipment', quantity: 0,  issued: 0, returned: 0, notes: 'Not returned from last game', status: 'Missing' as const },
  ];

  const volunteers = [
    { id: 'v1', role: 'Team Manager',    week: 'Round 1', assignedTo: 'Pat Johnson',  status: 'Filled'   as const },
    { id: 'v2', role: 'Trainer',         week: 'Round 1', assignedTo: 'Chris Taylor', status: 'Filled'   as const },
    { id: 'v3', role: 'Canteen Manager', week: 'Round 1', assignedTo: '',             status: 'Unfilled' as const },
    { id: 'v4', role: 'Boundary Umpire', week: 'Round 1', assignedTo: '',             status: 'Unfilled' as const },
    { id: 'v5', role: 'Timekeeper',      week: 'Round 1', assignedTo: 'Avery White',  status: 'Filled'   as const },
  ];

  return { settings, players, financeEntries, inventoryItems, volunteers };
}
