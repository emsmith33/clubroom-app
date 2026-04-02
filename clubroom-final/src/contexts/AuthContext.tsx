// AuthContext.tsx
// Multi-club authentication using localStorage.
// Each club account is stored as:
//   clubroom_accounts  → ClubAccount[]  (registry of all clubs)
//   clubroom_session   → string (clubId of currently logged-in club)
//
// Club data (players, finance, etc.) is stored per-club in AppContext
// under the key:  clubroom_data_{clubId}
//
// The "Northside FC" demo club is seeded automatically on first load
// so the existing prototype workspace is preserved.

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { nanoid } from 'nanoid';

// ── Types ──────────────────────────────────────────────────────────────────

export interface ClubAccount {
  id: string;
  clubName: string;
  /** bcrypt-style hash is overkill for a prototype; we store a simple hash */
  passwordHash: string;
  createdAt: string;
}

interface AuthContextType {
  currentClubId: string | null;
  currentClubName: string | null;
  isAuthenticated: boolean;
  login: (clubName: string, password: string) => { ok: boolean; error?: string };
  register: (clubName: string, password: string) => { ok: boolean; clubId?: string; error?: string };
  logout: () => void;
  listClubs: () => ClubAccount[];
}

// ── Storage keys ───────────────────────────────────────────────────────────

const ACCOUNTS_KEY = 'clubroom_accounts';
const SESSION_KEY  = 'clubroom_session';

// ── Demo club seed ─────────────────────────────────────────────────────────
// This is the existing prototype workspace. It is seeded once and never reset.
export const DEMO_CLUB_ID   = 'demo_northside_fc';
export const DEMO_CLUB_NAME = 'Northside FC';
const DEMO_PASSWORD_HASH    = simpleHash('demo1234');

// ── Helpers ────────────────────────────────────────────────────────────────

/** Very lightweight deterministic hash — good enough for a prototype. */
function simpleHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function loadAccounts(): ClubAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: ClubAccount[]) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function loadSession(): string | null {
  return localStorage.getItem(SESSION_KEY);
}

function saveSession(clubId: string | null) {
  if (clubId) {
    localStorage.setItem(SESSION_KEY, clubId);
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

/** Ensure the demo club account exists in the registry. */
function ensureDemoClub() {
  const accounts = loadAccounts();
  if (!accounts.find(a => a.id === DEMO_CLUB_ID)) {
    accounts.unshift({
      id: DEMO_CLUB_ID,
      clubName: DEMO_CLUB_NAME,
      passwordHash: DEMO_PASSWORD_HASH,
      createdAt: new Date().toISOString(),
    });
    saveAccounts(accounts);
  }
}

// ── Context ────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Seed demo club on mount
  useEffect(() => { ensureDemoClub(); }, []);

  const [currentClubId, setCurrentClubId] = useState<string | null>(() => loadSession());

  const currentClubName = (() => {
    if (!currentClubId) return null;
    const accounts = loadAccounts();
    return accounts.find(a => a.id === currentClubId)?.clubName ?? null;
  })();

  const login = useCallback((clubName: string, password: string): { ok: boolean; error?: string } => {
    const accounts = loadAccounts();
    const account = accounts.find(
      a => a.clubName.trim().toLowerCase() === clubName.trim().toLowerCase()
    );
    if (!account) return { ok: false, error: 'Club not found. Check the name or register a new club.' };
    if (account.passwordHash !== simpleHash(password)) {
      return { ok: false, error: 'Incorrect password.' };
    }
    saveSession(account.id);
    setCurrentClubId(account.id);
    return { ok: true };
  }, []);

  const register = useCallback((clubName: string, password: string): { ok: boolean; clubId?: string; error?: string } => {
    if (!clubName.trim()) return { ok: false, error: 'Club name is required.' };
    if (password.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' };
    const accounts = loadAccounts();
    if (accounts.find(a => a.clubName.trim().toLowerCase() === clubName.trim().toLowerCase())) {
      return { ok: false, error: 'A club with that name already exists. Please log in instead.' };
    }
    const newAccount: ClubAccount = {
      id: nanoid(),
      clubName: clubName.trim(),
      passwordHash: simpleHash(password),
      createdAt: new Date().toISOString(),
    };
    saveAccounts([...accounts, newAccount]);
    saveSession(newAccount.id);
    setCurrentClubId(newAccount.id);
    return { ok: true, clubId: newAccount.id };
  }, []);

  const logout = useCallback(() => {
    saveSession(null);
    setCurrentClubId(null);
  }, []);

  const listClubs = useCallback((): ClubAccount[] => {
    return loadAccounts();
  }, []);

  return (
    <AuthContext.Provider value={{
      currentClubId,
      currentClubName,
      isAuthenticated: !!currentClubId,
      login,
      register,
      logout,
      listClubs,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

/** Public helper: hash function exposed for tests / seeding */
export { simpleHash };
