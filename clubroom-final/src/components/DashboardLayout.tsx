// DashboardLayout.tsx
// Design: Tactical Board — Deep navy sidebar, off-white main area
// Branding: primary/secondary colour and logo from settings.branding are applied to sidebar + header
// Auth: shows club name from auth context, logout button, and switch club option

import { useState, useRef, useEffect } from 'react';
import SettingsPanel from './SettingsPanel';
import { Link, useLocation } from 'wouter';
import {
  LayoutDashboard, Users, DollarSign, TrendingUp, Star,
  Package, Heart, Menu, X, Settings, Bell, Shield,
  LogOut, ChevronDown, Building2
} from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { label: 'Dashboard', icon: LayoutDashboard, path: '/' },
  { label: 'Players',   icon: Users,           path: '/players' },
  { label: 'Finance',   icon: DollarSign,      path: '/finance' },
  { label: 'Salary Cap',icon: TrendingUp,      path: '/salary-cap' },
  { label: 'Points',    icon: Star,            path: '/points' },
  { label: 'Inventory', icon: Package,         path: '/inventory' },
  { label: 'Volunteers',icon: Heart,           path: '/volunteers' },
];

/** Darken a hex colour slightly for sidebar background */
function hexToSidebarBg(hex: string): string {
  try {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const factor = 0.55;
    return `rgb(${Math.round(r * factor)}, ${Math.round(g * factor)}, ${Math.round(b * factor)})`;
  } catch {
    return 'oklch(0.15 0.04 245)';
  }
}

/** Get initials from a club name */
function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [location] = useLocation();
  const { settings } = useApp();
  const { currentClubName, logout } = useAuth();
  const userMenuRef = useRef<HTMLDivElement>(null);

  const { primaryColor, secondaryColor, logoUrl } = settings.branding;
  const sidebarBg = hexToSidebarBg(primaryColor);
  const activeNavBg = `${primaryColor}33`;

  // Close user menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const displayName = settings.clubName || currentClubName || 'My Club';
  const avatarInitials = initials(displayName);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 flex flex-col w-60 transition-transform duration-200 lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        style={{
          background: sidebarBg,
          backgroundImage: 'url(https://d2xsxph8kpxj0f.cloudfront.net/310519663463010626/WV8nk9t9fvqDCmuj4euymk/clubroom-sidebar-texture-L8uKU8dySBHBjXsAVJUEmK.webp)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {/* Logo / Brand */}
        <div
          className="flex items-center gap-3 px-5 py-5 border-b"
          style={{ borderColor: 'rgba(255,255,255,0.1)' }}
        >
          <div
            className="flex items-center justify-center w-8 h-8 rounded-lg overflow-hidden flex-shrink-0"
            style={{ background: logoUrl ? 'white' : secondaryColor || '#22c55e' }}
          >
            {logoUrl
              ? <img src={logoUrl} alt="Club logo" className="w-full h-full object-contain" />
              : <Shield className="w-4 h-4 text-white" />
            }
          </div>
          <div className="min-w-0">
            <div
              className="text-white font-bold text-sm leading-tight truncate"
              style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.04em' }}
            >
              CLUBROOM
            </div>
            <div
              className="text-xs leading-tight truncate"
              style={{ color: 'rgba(255,255,255,0.5)', fontFamily: "'DM Mono', monospace" }}
            >
              Operations Playbook
            </div>
          </div>
          <button
            className="ml-auto lg:hidden text-white/60 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Club name */}
        <div className="px-5 py-3 border-b" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
          <div className="flex items-center gap-2">
            <div
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ background: secondaryColor || '#22c55e' }}
            />
            <span className="text-xs font-semibold truncate" style={{ color: 'rgba(255,255,255,0.65)' }}>
              {displayName}
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          <div className="mb-3 px-2">
            <span
              className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: 'rgba(255,255,255,0.3)', fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              Modules
            </span>
          </div>
          {NAV_ITEMS.map(item => {
            const isActive = location === item.path;
            return (
              <Link key={item.path} href={item.path}>
                <div
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 cursor-pointer',
                    isActive ? '' : 'hover:opacity-80'
                  )}
                  style={{
                    background: isActive ? activeNavBg : 'transparent',
                    color: isActive ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.55)',
                    borderLeft: isActive ? `3px solid ${secondaryColor || '#22c55e'}` : '3px solid transparent',
                    paddingLeft: 'calc(0.75rem - 3px)',
                  }}
                  onClick={() => setSidebarOpen(false)}
                >
                  <item.icon className="w-4 h-4 flex-shrink-0" />
                  <span>{item.label}</span>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Bottom: Settings + Switch Club */}
        <div className="px-3 py-4 border-t space-y-0.5" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
          <div
            className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium cursor-pointer transition-all duration-150 hover:opacity-80"
            style={{ color: 'rgba(255,255,255,0.4)' }}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings className="w-4 h-4 flex-shrink-0" />
            <span>Settings</span>
          </div>
          <div
            className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium cursor-pointer transition-all duration-150 hover:opacity-80"
            style={{ color: 'rgba(255,255,255,0.4)' }}
            onClick={() => { logout(); setSidebarOpen(false); }}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <span>Switch Club / Log Out</span>
          </div>
        </div>
      </aside>

      {/* Settings Panel */}
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top header */}
        <header className="flex-shrink-0 flex items-center gap-4 px-6 py-3.5 bg-white border-b border-border z-10">
          <button
            className="lg:hidden p-1.5 rounded-md hover:bg-muted transition-colors"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Club logo in header (small) */}
          {logoUrl && (
            <div className="w-7 h-7 rounded overflow-hidden flex-shrink-0 border border-border">
              <img src={logoUrl} alt="Club logo" className="w-full h-full object-contain" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <h1
              className="text-sm font-semibold text-foreground truncate"
              style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.04em', fontSize: '1rem' }}
            >
              {displayName}
            </h1>
          </div>

          {/* Clubroom product wordmark — subtle branding in header */}
          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border/60 bg-muted/40 flex-shrink-0">
            <Shield className="w-3.5 h-3.5" style={{ color: primaryColor }} />
            <span
              className="text-xs font-bold tracking-widest"
              style={{ fontFamily: "'Barlow Condensed', sans-serif", color: primaryColor, letterSpacing: '0.08em' }}
            >
              CLUBROOM
            </span>
            <span
              className="text-xs"
              style={{ color: 'oklch(0.6 0.01 286)', fontFamily: "'DM Mono', monospace", fontSize: '0.65rem' }}
            >
              OPS
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button className="relative p-2 rounded-md hover:bg-muted transition-colors">
              <Bell className="w-4 h-4 text-muted-foreground" />
              <span
                className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
                style={{ background: 'oklch(0.62 0.22 27)' }}
              />
            </button>

            {/* User / club menu */}
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen(v => !v)}
                className="flex items-center gap-2 pl-3 border-l border-border hover:opacity-80 transition-opacity"
              >
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                  style={{ background: primaryColor }}
                >
                  {avatarInitials}
                </div>
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold text-foreground truncate max-w-[120px]">{displayName}</div>
                  <div className="text-xs text-muted-foreground">Club Manager</div>
                </div>
                <ChevronDown className="w-3 h-3 text-muted-foreground hidden sm:block" />
              </button>

              {/* Dropdown */}
              {userMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-lg border border-border overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-border">
                    <div className="text-xs font-semibold text-foreground truncate">{displayName}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">Club Manager</div>
                  </div>
                  <button
                    onClick={() => { setSettingsOpen(true); setUserMenuOpen(false); }}
                    className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <Settings className="w-4 h-4 text-muted-foreground" />
                    Club Settings
                  </button>
                  <button
                    onClick={() => { logout(); setUserMenuOpen(false); }}
                    className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-foreground hover:bg-muted transition-colors border-t border-border"
                  >
                    <Building2 className="w-4 h-4 text-muted-foreground" />
                    Switch Club
                  </button>
                  <button
                    onClick={() => { logout(); setUserMenuOpen(false); }}
                    className="flex items-center gap-3 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Log Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
