// AppContext.tsx
// Per-club data store with localStorage persistence.
// All data is stored under the key:  clubroom_data_{clubId}
// The Northside FC demo club (DEMO_CLUB_ID) is seeded once on first load.
//
// IMPORTANT: Points cap applies ONLY to the senior/top team (teamLabels[0]).
//            Do NOT change this behaviour.
//
// PAYMENT MODEL (v2):
//   paymentPerGame = amount paid to the player per game they play
//   paidSoFar      = paymentPerGame × gamesPlayed
//   roundsRemaining = totalSeasonGames - (currentRound - 1)
//   i.e. the current round itself is NOT yet played, so it counts as a remaining round.
//   Example: Round 1 of 16 → 16 remaining. Round 2 of 16 → 15 remaining.
//   projectedRemaining = paymentPerGame × roundsRemaining  (if player is Available)
//   projectedSeasonTotal = paidSoFar + projectedRemaining
//
// VOLUNTEER MODEL (v2):
//   GameDayRole  = a named role that must be filled each round (e.g. Runner, Water, Trainer)
//   RoundAssignment = who filled a GameDayRole in a specific round (stored as history)
//   SeasonVolunteer = a general season-long volunteer (no weekly reset)

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { nanoid } from 'nanoid';
import { DEMO_CLUB_ID, DEMO_CLUB_NAME } from './AuthContext';

// ============================================================
// DATA MODELS
// ============================================================

export type Team = string;
export type MissedGameReason = 'Injured' | 'Not Selected' | 'Unavailable / Other';
export type PaymentType = 'Per Game Player' | 'Playing Coach';
export type AvailabilityStatus = 'Available' | 'Injured' | 'Unavailable' | 'Not Selected';

export interface Player {
  id: string;
  name: string;
  mobile: string;
  number: string;
  jumperSize: string;
  registrationStatus: 'Registered' | 'Unregistered';
  paid: boolean;
  /** Amount paid to the player PER GAME they play (not a season total). */
  paymentPerGame: number;
  /** Payment type: standard per-game player, or playing coach (dual payment). */
  paymentType: PaymentType;
  /**
   * For Playing Coach only: the coaching payment per game (or fixed amount).
   * This does NOT count toward the salary cap — budget only.
   */
  coachingPayment: number;
  points: number;
  team: Team;
  gamesPlayed: number;
  /** Availability status — used for projection logic */
  availability: AvailabilityStatus;
}

export interface FinanceEntry {
  id: string;
  description: string;
  category: string;
  /** For expenses: 'on-field' | 'off-field'. For income: 'income'. */
  group: 'on-field' | 'off-field' | 'income';
  amount: number;
  type: 'expense' | 'income';
  date: string;
}

// ── Per-game payment calculation helpers ─────────────────────────────────────

/**
 * Amount already paid = paymentPerGame × gamesPlayed
 */
export function paidSoFar(paymentPerGame: number, gamesPlayed: number): number {
  return paymentPerGame * gamesPlayed;
}

/**
 * Rounds remaining in the season from the current round onward.
 * roundsRemaining = totalSeasonGames - (currentRound - 1)
 * The current round is treated as unplayed (not yet started), so it is included in remaining.
 * Example: Round 1 of 16 → 16 remaining. Round 2 of 16 → 15 remaining.
 * Clamped to 0 so it never goes negative.
 */
export function roundsRemaining(totalSeasonGames: number, currentRound: number): number {
  return Math.max(0, totalSeasonGames - (currentRound - 1));
}

/**
 * Projected remaining value for an Available player.
 * = paymentPerGame × roundsRemaining
 * For Injured / Unavailable / Not Selected players this returns 0.
 */
export function projectedRemaining(
  paymentPerGame: number,
  totalSeasonGames: number,
  currentRound: number,
  availability: AvailabilityStatus,
): number {
  if (availability !== 'Available') return 0;
  return paymentPerGame * roundsRemaining(totalSeasonGames, currentRound);
}

/**
 * Cap-counted payment per game for a player.
 * For Playing Coach: only the playing payment counts toward the cap.
 * For Per Game Player: full paymentPerGame counts.
 */
export function capPaymentPerGame(player: Pick<Player, 'paymentType' | 'paymentPerGame'>): number {
  return player.paymentPerGame; // paymentPerGame is always the cap-counted amount
}

/**
 * Total budget payment per game (cap + coaching).
 * For Playing Coach: paymentPerGame + coachingPayment.
 * For Per Game Player: just paymentPerGame.
 */
export function budgetPaymentPerGame(player: Pick<Player, 'paymentType' | 'paymentPerGame' | 'coachingPayment'>): number {
  if (player.paymentType === 'Playing Coach') return player.paymentPerGame + player.coachingPayment;
  return player.paymentPerGame;
}

/**
 * Full projected season total for a player.
 * = paidSoFar + projectedRemaining
 */
export function projectedSeasonTotal(
  paymentPerGame: number,
  gamesPlayed: number,
  totalSeasonGames: number,
  currentRound: number,
  availability: AvailabilityStatus,
): number {
  return (
    paidSoFar(paymentPerGame, gamesPlayed) +
    projectedRemaining(paymentPerGame, totalSeasonGames, currentRound, availability)
  );
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  issued: number;
  returned: number;
  notes: string;
  status: 'OK' | 'Low' | 'Missing';
}

// ── Legacy volunteer shape (kept for migration) ───────────────────────────────
export interface VolunteerRole {
  id: string;
  role: string;
  week: string;
  assignedTo: string;
  status: 'Filled' | 'Unfilled';
}

// ── New volunteer model (v2) ──────────────────────────────────────────────────

/**
 * A named game day role that must be filled each round.
 * e.g. Runner, Water Carrier, Boundary Umpire
 */
export interface GameDayRole {
  id: string;
  name: string;
  /** Optional notes / description */
  notes: string;
}

/**
 * Who filled a GameDayRole in a specific round.
 * One record per (roleId, round) pair.
 */
export interface RoundAssignment {
  id: string;
  roleId: string;
  round: number;
  assignedTo: string;
}

/**
 * A general season-long volunteer — no weekly reset.
 */
export interface SeasonVolunteer {
  id: string;
  name: string;
  role: string;
  contact: string;
  notes: string;
}

export interface ClubBranding {
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string;
}

export interface SeasonSettings {
  totalGames: number;
  currentRound: number;
  includeFinals: boolean;
  finalsRounds: number;
}

export interface ClubSettings {
  clubName: string;
  teamLabels: string[];
  salaryCap: number;
  pointsCap: number;
  budget: number;
  branding: ClubBranding;
  season: SeasonSettings;
}

/** Returns the label of the senior / top team (always teamLabels[0]). */
export function seniorTeamLabel(settings: ClubSettings): string {
  return settings.teamLabels[0] ?? 'Premiers';
}

/** Returns the total number of games in the season (H&A + finals). */
export function totalSeasonGames(settings: ClubSettings): number {
  return settings.season.totalGames + (settings.season.includeFinals ? settings.season.finalsRounds : 0);
}

// ============================================================
// NORTHSIDE FC DEMO DATA  (preserved prototype workspace)
// ============================================================

const DEMO_PLAYERS: Player[] = [
  { id: 'p1',  name: 'Jake Morrison',  mobile: '0412 345 678', number: '1',  jumperSize: 'L',   registrationStatus: 'Registered',   paid: true,  paymentPerGame: 75,  paymentType: 'Playing Coach', coachingPayment: 50, points: 8,  team: 'Premiers', gamesPlayed: 4, availability: 'Available' },
  { id: 'p2',  name: 'Tom Hargreaves', mobile: '0423 456 789', number: '2',  jumperSize: 'XL',  registrationStatus: 'Registered',   paid: true,  paymentPerGame: 60,  paymentType: 'Per Game Player', coachingPayment: 0, points: 6,  team: 'Premiers', gamesPlayed: 5, availability: 'Available' },
  { id: 'p3',  name: 'Sam Nguyen',     mobile: '0434 567 890', number: '3',  jumperSize: 'M',   registrationStatus: 'Registered',   paid: false, paymentPerGame: 50,  paymentType: 'Per Game Player', coachingPayment: 0, points: 5,  team: 'Premiers', gamesPlayed: 3, availability: 'Not Selected' },
  { id: 'p4',  name: 'Liam Chen',      mobile: '0445 678 901', number: '4',  jumperSize: 'L',   registrationStatus: 'Unregistered', paid: false, paymentPerGame: 80,  paymentType: 'Per Game Player', coachingPayment: 0, points: 7,  team: 'Premiers', gamesPlayed: 5, availability: 'Available' },
  { id: 'p5',  name: 'Ryan Walsh',     mobile: '0456 789 012', number: '5',  jumperSize: 'S',   registrationStatus: 'Registered',   paid: true,  paymentPerGame: 40,  paymentType: 'Per Game Player', coachingPayment: 0, points: 4,  team: 'Premiers', gamesPlayed: 4, availability: 'Injured' },
  { id: 'p6',  name: 'Connor Bell',    mobile: '0467 890 123', number: '6',  jumperSize: 'XL',  registrationStatus: 'Registered',   paid: true,  paymentPerGame: 100, paymentType: 'Per Game Player', coachingPayment: 0, points: 9,  team: 'Premiers', gamesPlayed: 5, availability: 'Available' },
  { id: 'p7',  name: 'Dylan Park',     mobile: '0478 901 234', number: '7',  jumperSize: 'M',   registrationStatus: 'Unregistered', paid: false, paymentPerGame: 35,  paymentType: 'Per Game Player', coachingPayment: 0, points: 3,  team: 'Reserves', gamesPlayed: 4, availability: 'Not Selected' },
  { id: 'p8',  name: 'Ethan Brooks',   mobile: '0489 012 345', number: '8',  jumperSize: 'L',   registrationStatus: 'Registered',   paid: true,  paymentPerGame: 50,  paymentType: 'Per Game Player', coachingPayment: 0, points: 5,  team: 'Reserves', gamesPlayed: 5, availability: 'Available' },
  { id: 'p9',  name: 'Marcus Hill',    mobile: '0490 123 456', number: '9',  jumperSize: 'XXL', registrationStatus: 'Registered',   paid: false, paymentPerGame: 60,  paymentType: 'Per Game Player', coachingPayment: 0, points: 6,  team: 'Reserves', gamesPlayed: 3, availability: 'Injured' },
  { id: 'p10', name: 'James Turner',   mobile: '0401 234 567', number: '10', jumperSize: 'L',   registrationStatus: 'Registered',   paid: true,  paymentPerGame: 90,  paymentType: 'Per Game Player', coachingPayment: 0, points: 10, team: 'Reserves', gamesPlayed: 5, availability: 'Available' },
  { id: 'p11', name: 'Oliver Reed',    mobile: '0412 345 670', number: '11', jumperSize: 'M',   registrationStatus: 'Registered',   paid: true,  paymentPerGame: 45,  paymentType: 'Per Game Player', coachingPayment: 0, points: 4,  team: 'Reserves', gamesPlayed: 4, availability: 'Unavailable' },
  { id: 'p12', name: 'Noah Carter',    mobile: '0423 456 781', number: '12', jumperSize: 'L',   registrationStatus: 'Unregistered', paid: false, paymentPerGame: 30,  paymentType: 'Per Game Player', coachingPayment: 0, points: 3,  team: 'Reserves', gamesPlayed: 2, availability: 'Injured' },
];

const DEMO_FINANCE: FinanceEntry[] = [
  { id: 'f1', description: 'Ground hire — Round 5',        category: 'Venue',        group: 'off-field', amount: 800,  type: 'expense', date: '2025-03-15' },
  { id: 'f2', description: 'Coaching fees — March',        category: 'Coaching',     group: 'on-field',  amount: 1200, type: 'expense', date: '2025-03-10' },
  { id: 'f3', description: 'Equipment — training balls',   category: 'Equipment',    group: 'on-field',  amount: 350,  type: 'expense', date: '2025-03-08' },
  { id: 'f4', description: 'Registration fees collected',  category: 'Registration', group: 'income',    amount: 3600, type: 'income',  date: '2025-03-01' },
  { id: 'f5', description: 'Canteen revenue — Round 4',    category: 'Canteen',      group: 'income',    amount: 420,  type: 'income',  date: '2025-03-14' },
  { id: 'f6', description: 'Sponsorship — Local Hardware', category: 'Sponsorship',  group: 'income',    amount: 2000, type: 'income',  date: '2025-02-28' },
  { id: 'f7', description: 'First aid supplies',           category: 'Medical',      group: 'on-field',  amount: 180,  type: 'expense', date: '2025-03-12' },
  { id: 'f8', description: 'Jumpers — new set',            category: 'Equipment',    group: 'on-field',  amount: 960,  type: 'expense', date: '2025-02-20' },
];

const DEMO_INVENTORY: InventoryItem[] = [
  { id: 'i1',  name: 'Match Jumpers',        category: 'Apparel',   quantity: 22, issued: 18, returned: 4,  notes: 'Numbers 1–22',               status: 'OK'  },
  { id: 'i2',  name: 'Training Bibs',        category: 'Apparel',   quantity: 20, issued: 20, returned: 0,  notes: 'All out on loan',             status: 'OK'  },
  { id: 'i3',  name: 'Match Footballs',      category: 'Equipment', quantity: 6,  issued: 6,  returned: 0,  notes: 'Check inflation before game', status: 'OK'  },
  { id: 'i4',  name: 'Training Footballs',   category: 'Equipment', quantity: 8,  issued: 5,  returned: 3,  notes: '',                            status: 'OK'  },
  { id: 'i5',  name: 'Runner Uniform',       category: 'Apparel',   quantity: 2,  issued: 1,  returned: 1,  notes: 'One set missing',             status: 'Low' },
  { id: 'i6',  name: 'Trainer Bibs',         category: 'Apparel',   quantity: 4,  issued: 4,  returned: 0,  notes: '',                            status: 'OK'  },
  { id: 'i7',  name: 'Umpire Escort Gear',   category: 'Apparel',   quantity: 2,  issued: 0,  returned: 2,  notes: 'In storage room',             status: 'OK'  },
  { id: 'i8',  name: 'First Aid Kit',        category: 'Medical',   quantity: 2,  issued: 2,  returned: 0,  notes: 'Restock bandages',            status: 'Low' },
  { id: 'i9',  name: 'Witches Hats / Cones', category: 'Equipment', quantity: 20, issued: 20, returned: 0,  notes: '',                            status: 'OK'  },
  { id: 'i10', name: 'Water Bottles',        category: 'Equipment', quantity: 15, issued: 12, returned: 3,  notes: '3 missing lids',              status: 'OK'  },
  { id: 'i11', name: 'Medical Tape',         category: 'Medical',   quantity: 10, issued: 8,  returned: 0,  notes: '',                            status: 'OK'  },
  { id: 'i12', name: 'Boundary Flags',       category: 'Equipment', quantity: 4,  issued: 4,  returned: 0,  notes: '',                            status: 'OK'  },
];

// Demo game day roles
const DEMO_GAME_DAY_ROLES: GameDayRole[] = [
  { id: 'gdr1', name: 'Runner — Premiers',           notes: '' },
  { id: 'gdr2', name: 'Runner — Reserves',           notes: '' },
  { id: 'gdr3', name: 'Water Carrier — Premiers',    notes: '' },
  { id: 'gdr4', name: 'Water Carrier — Reserves',    notes: '' },
  { id: 'gdr5', name: 'Boundary Umpire',             notes: '' },
  { id: 'gdr6', name: 'Goal Umpire',                 notes: '' },
  { id: 'gdr7', name: 'Timekeeper',                  notes: '' },
  { id: 'gdr8', name: 'First Aid / Trainer',         notes: '' },
  { id: 'gdr9', name: 'Canteen — Morning',           notes: '' },
  { id: 'gdr10', name: 'Canteen — Afternoon',        notes: '' },
  { id: 'gdr11', name: 'Umpire Escort',              notes: '' },
  { id: 'gdr12', name: 'Social Media / Photographer', notes: '' },
];

// Demo round assignments for round 5 (some filled, some not)
const DEMO_ROUND_ASSIGNMENTS: RoundAssignment[] = [
  { id: 'ra1',  roleId: 'gdr1', round: 5, assignedTo: 'Mike Donnelly'   },
  { id: 'ra2',  roleId: 'gdr2', round: 5, assignedTo: ''                },
  { id: 'ra3',  roleId: 'gdr3', round: 5, assignedTo: 'Sarah Walsh'     },
  { id: 'ra4',  roleId: 'gdr4', round: 5, assignedTo: ''                },
  { id: 'ra5',  roleId: 'gdr5', round: 5, assignedTo: 'Dave Chen'       },
  { id: 'ra6',  roleId: 'gdr6', round: 5, assignedTo: 'Lisa Park'       },
  { id: 'ra7',  roleId: 'gdr7', round: 5, assignedTo: ''                },
  { id: 'ra8',  roleId: 'gdr8', round: 5, assignedTo: 'Nurse Kim Reed'  },
  { id: 'ra9',  roleId: 'gdr9', round: 5, assignedTo: 'Jenny Morrison'  },
  { id: 'ra10', roleId: 'gdr10', round: 5, assignedTo: ''               },
  { id: 'ra11', roleId: 'gdr11', round: 5, assignedTo: 'Tom Hargreaves' },
  { id: 'ra12', roleId: 'gdr12', round: 5, assignedTo: ''               },
  // Round 4 history
  { id: 'ra13', roleId: 'gdr1', round: 4, assignedTo: 'Pete Williams'   },
  { id: 'ra14', roleId: 'gdr3', round: 4, assignedTo: 'Sarah Walsh'     },
  { id: 'ra15', roleId: 'gdr5', round: 4, assignedTo: 'Dave Chen'       },
  { id: 'ra16', roleId: 'gdr8', round: 4, assignedTo: 'Nurse Kim Reed'  },
];

const DEMO_SEASON_VOLUNTEERS: SeasonVolunteer[] = [
  { id: 'sv1', name: 'Jenny Morrison',  role: 'Canteen Coordinator', contact: '0412 111 222', notes: 'Available most Saturdays' },
  { id: 'sv2', name: 'Dave Chen',       role: 'Boundary Umpire',     contact: '0423 222 333', notes: 'Qualified Level 1' },
  { id: 'sv3', name: 'Lisa Park',       role: 'Goal Umpire',         contact: '0434 333 444', notes: '' },
  { id: 'sv4', name: 'Nurse Kim Reed',  role: 'Club Trainer',        contact: '0445 444 555', notes: 'First aid certified' },
  { id: 'sv5', name: 'Mike Donnelly',   role: 'Runner',              contact: '0456 555 666', notes: 'Premiers only' },
];

const DEMO_SETTINGS: ClubSettings = {
  clubName: DEMO_CLUB_NAME,
  teamLabels: ['Premiers', 'Reserves'],
  salaryCap: 8000,
  pointsCap: 100,
  budget: 15000,
  branding: {
    primaryColor: '#1e3a5f',
    secondaryColor: '#22c55e',
    logoUrl: '',
  },
  season: {
    totalGames: 16,
    currentRound: 5,
    includeFinals: false,
    finalsRounds: 3,
  },
};

// ============================================================
// STORAGE HELPERS
// ============================================================

interface ClubData {
  settings: ClubSettings;
  players: Player[];
  financeEntries: FinanceEntry[];
  inventoryItems: InventoryItem[];
  /** Legacy flat volunteer list — kept for migration only */
  volunteers?: VolunteerRole[];
  /** New v2 volunteer model */
  gameDayRoles: GameDayRole[];
  roundAssignments: RoundAssignment[];
  seasonVolunteers: SeasonVolunteer[];
}

function storageKey(clubId: string): string {
  return `clubroom_data_${clubId}`;
}

function loadClubData(clubId: string): ClubData | null {
  try {
    const raw = localStorage.getItem(storageKey(clubId));
    if (!raw) return null;
    const data = JSON.parse(raw) as ClubData;

    // ── Migration: paymentAmount → paymentPerGame ──────────────────────────
    if (data.players) {
      data.players = data.players.map((p: any) => {
        if ('paymentAmount' in p && !('paymentPerGame' in p)) {
          const seasonGames = data.settings?.season?.totalGames ?? 16;
          return {
            ...p,
            paymentPerGame: Math.round((p.paymentAmount ?? 0) / Math.max(1, seasonGames)),
            availability: p.availability ?? (p.missedReason === 'Injured' ? 'Injured' : p.missedReason === 'Not Selected' ? 'Not Selected' : p.missedReason === 'Unavailable / Other' ? 'Unavailable' : 'Available'),
          };
        }
        if (!('availability' in p)) {
          return { ...p, availability: 'Available' as AvailabilityStatus };
        }
        return p;
      });
    }

    // ── Migration: add currentRound if missing ─────────────────────────────
    if (data.settings?.season && !('currentRound' in (data.settings.season as any))) {
      (data.settings.season as any).currentRound = 1;
    }

    // ── Migration: v1 volunteers → v2 gameDayRoles ────────────────────────
    if (!data.gameDayRoles) {
      data.gameDayRoles = [];
      data.roundAssignments = [];
      data.seasonVolunteers = [];
      // Convert old flat list into game day roles + round assignments
      if (data.volunteers && data.volunteers.length > 0) {
        const roleMap = new Map<string, string>(); // role name → id
        data.volunteers.forEach((v: VolunteerRole) => {
          if (!roleMap.has(v.role)) {
            const id = nanoid();
            roleMap.set(v.role, id);
            data.gameDayRoles.push({ id, name: v.role, notes: '' });
          }
          const roleId = roleMap.get(v.role)!;
          // Parse round number from week string like "Round 5"
          const roundMatch = v.week.match(/\d+/);
          const round = roundMatch ? parseInt(roundMatch[0]) : (data.settings?.season?.currentRound ?? 1);
          data.roundAssignments.push({
            id: nanoid(),
            roleId,
            round,
            assignedTo: v.assignedTo,
          });
        });
      }
    }

    return data;
  } catch {
    return null;
  }
}

function saveClubData(clubId: string, data: ClubData) {
  try {
    localStorage.setItem(storageKey(clubId), JSON.stringify(data));
  } catch {
    // localStorage quota exceeded — silently ignore
  }
}

/** Seed the Northside FC demo workspace on first load (never overwrites). */
function ensureDemoData() {
  const existing = loadClubData(DEMO_CLUB_ID);
  if (!existing) {
    saveClubData(DEMO_CLUB_ID, {
      settings: DEMO_SETTINGS,
      players: DEMO_PLAYERS,
      financeEntries: DEMO_FINANCE,
      inventoryItems: DEMO_INVENTORY,
      gameDayRoles: DEMO_GAME_DAY_ROLES,
      roundAssignments: DEMO_ROUND_ASSIGNMENTS,
      seasonVolunteers: DEMO_SEASON_VOLUNTEERS,
    });
  }
}

// ============================================================
// CONTEXT
// ============================================================

interface AppContextType {
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  addPlayer: (p: Omit<Player, 'id'>) => void;
  updatePlayer: (id: string, updates: Partial<Player>) => void;
  deletePlayer: (id: string) => void;

  finance: FinanceEntry[];
  setFinance: React.Dispatch<React.SetStateAction<FinanceEntry[]>>;
  addFinanceEntry: (e: Omit<FinanceEntry, 'id'>) => void;
  updateFinanceEntry: (id: string, updates: Partial<FinanceEntry>) => void;
  deleteFinanceEntry: (id: string) => void;

  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => void;
  updateInventoryItem: (id: string, updates: Partial<InventoryItem>) => void;
  deleteInventoryItem: (id: string) => void;

  // ── New v2 volunteer model ──────────────────────────────────────────────
  gameDayRoles: GameDayRole[];
  addGameDayRole: (r: Omit<GameDayRole, 'id'>) => void;
  updateGameDayRole: (id: string, updates: Partial<GameDayRole>) => void;
  deleteGameDayRole: (id: string) => void;

  roundAssignments: RoundAssignment[];
  setRoundAssignment: (roleId: string, round: number, assignedTo: string) => void;
  clearRoundAssignments: (round: number) => void;

  seasonVolunteers: SeasonVolunteer[];
  addSeasonVolunteer: (v: Omit<SeasonVolunteer, 'id'>) => void;
  updateSeasonVolunteer: (id: string, updates: Partial<SeasonVolunteer>) => void;
  deleteSeasonVolunteer: (id: string) => void;

  settings: ClubSettings;
  updateSettings: (updates: Partial<ClubSettings>) => void;

  /** Convenience: players who belong to the senior / top team only */
  seniorPlayers: Player[];
}

const AppContext = createContext<AppContextType | null>(null);

interface AppProviderProps {
  children: React.ReactNode;
  clubId: string;
}

export function AppProvider({ children, clubId }: AppProviderProps) {
  // Seed demo data on first mount (safe to call every time — it's a no-op if data exists)
  useEffect(() => { ensureDemoData(); }, []);

  // Load initial data from localStorage for this club
  const initial = (() => {
    const stored = loadClubData(clubId);
    if (stored) return stored;
    return {
      settings: {
        ...DEMO_SETTINGS,
        clubName: 'My Club',
        branding: { primaryColor: '#1e3a5f', secondaryColor: '#b45309', logoUrl: '' },
      },
      players: [],
      financeEntries: [],
      inventoryItems: [],
      gameDayRoles: [],
      roundAssignments: [],
      seasonVolunteers: [],
    };
  })();

  const [players,           setPlayers]           = useState<Player[]>(initial.players);
  const [finance,           setFinance]           = useState<FinanceEntry[]>(initial.financeEntries);
  const [inventory,         setInventory]         = useState<InventoryItem[]>(initial.inventoryItems);
  const [gameDayRoles,      setGameDayRoles]      = useState<GameDayRole[]>(initial.gameDayRoles ?? []);
  const [roundAssignments,  setRoundAssignments]  = useState<RoundAssignment[]>(initial.roundAssignments ?? []);
  const [seasonVolunteers,  setSeasonVolunteers]  = useState<SeasonVolunteer[]>(initial.seasonVolunteers ?? []);
  const [settings,          setSettings]          = useState<ClubSettings>(initial.settings);

  // ── Persist to localStorage on every change ──────────────────────────────
  const saveRef = useRef({ players, finance, inventory, gameDayRoles, roundAssignments, seasonVolunteers, settings });
  saveRef.current = { players, finance, inventory, gameDayRoles, roundAssignments, seasonVolunteers, settings };

  useEffect(() => {
    saveClubData(clubId, {
      settings,
      players,
      financeEntries: finance,
      inventoryItems: inventory,
      gameDayRoles,
      roundAssignments,
      seasonVolunteers,
    });
  }, [clubId, players, finance, inventory, gameDayRoles, roundAssignments, seasonVolunteers, settings]);

  // ── CRUD helpers ──────────────────────────────────────────────────────────

  const addPlayer = useCallback((p: Omit<Player, 'id'>) => {
    setPlayers(prev => [...prev, { ...p, id: nanoid() }]);
  }, []);
  const updatePlayer = useCallback((id: string, updates: Partial<Player>) => {
    setPlayers(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  }, []);
  const deletePlayer = useCallback((id: string) => {
    setPlayers(prev => prev.filter(p => p.id !== id));
  }, []);

  const addFinanceEntry = useCallback((e: Omit<FinanceEntry, 'id'>) => {
    setFinance(prev => [...prev, { ...e, id: nanoid() }]);
  }, []);
  const updateFinanceEntry = useCallback((id: string, updates: Partial<FinanceEntry>) => {
    setFinance(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  }, []);
  const deleteFinanceEntry = useCallback((id: string) => {
    setFinance(prev => prev.filter(e => e.id !== id));
  }, []);

  const addInventoryItem = useCallback((item: Omit<InventoryItem, 'id'>) => {
    setInventory(prev => [...prev, { ...item, id: nanoid() }]);
  }, []);
  const updateInventoryItem = useCallback((id: string, updates: Partial<InventoryItem>) => {
    setInventory(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
  }, []);
  const deleteInventoryItem = useCallback((id: string) => {
    setInventory(prev => prev.filter(i => i.id !== id));
  }, []);

  // ── Game Day Roles ────────────────────────────────────────────────────────
  const addGameDayRole = useCallback((r: Omit<GameDayRole, 'id'>) => {
    setGameDayRoles(prev => [...prev, { ...r, id: nanoid() }]);
  }, []);
  const updateGameDayRole = useCallback((id: string, updates: Partial<GameDayRole>) => {
    setGameDayRoles(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
  }, []);
  const deleteGameDayRole = useCallback((id: string) => {
    setGameDayRoles(prev => prev.filter(r => r.id !== id));
    // Also remove all assignments for this role
    setRoundAssignments(prev => prev.filter(a => a.roleId !== id));
  }, []);

  // ── Round Assignments ─────────────────────────────────────────────────────
  /**
   * Upsert an assignment: if a record for (roleId, round) exists, update it;
   * otherwise create a new one.
   */
  const setRoundAssignment = useCallback((roleId: string, round: number, assignedTo: string) => {
    setRoundAssignments(prev => {
      const existing = prev.find(a => a.roleId === roleId && a.round === round);
      if (existing) {
        return prev.map(a => a.id === existing.id ? { ...a, assignedTo } : a);
      }
      return [...prev, { id: nanoid(), roleId, round, assignedTo }];
    });
  }, []);

  const clearRoundAssignments = useCallback((round: number) => {
    setRoundAssignments(prev => prev.filter(a => a.round !== round));
  }, []);

  // ── Season Volunteers ─────────────────────────────────────────────────────
  const addSeasonVolunteer = useCallback((v: Omit<SeasonVolunteer, 'id'>) => {
    setSeasonVolunteers(prev => [...prev, { ...v, id: nanoid() }]);
  }, []);
  const updateSeasonVolunteer = useCallback((id: string, updates: Partial<SeasonVolunteer>) => {
    setSeasonVolunteers(prev => prev.map(v => v.id === id ? { ...v, ...updates } : v));
  }, []);
  const deleteSeasonVolunteer = useCallback((id: string) => {
    setSeasonVolunteers(prev => prev.filter(v => v.id !== id));
  }, []);

  const updateSettings = useCallback((updates: Partial<ClubSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...updates };
      // When team labels change, migrate player team assignments
      if (updates.teamLabels && updates.teamLabels[0] !== prev.teamLabels[0]) {
        const oldSenior = prev.teamLabels[0];
        const newSenior = updates.teamLabels[0];
        setPlayers(ps => ps.map(p => p.team === oldSenior ? { ...p, team: newSenior } : p));
      }
      if (updates.teamLabels && updates.teamLabels[1] !== prev.teamLabels[1] && prev.teamLabels[1]) {
        const oldRes = prev.teamLabels[1];
        const newRes = updates.teamLabels[1];
        if (newRes) {
          setPlayers(ps => ps.map(p => p.team === oldRes ? { ...p, team: newRes } : p));
        }
      }
      return next;
    });
  }, []);

  // Derived: only players on the senior / top team (teamLabels[0])
  const seniorPlayers = players.filter(p => p.team === (settings.teamLabels[0] ?? 'Premiers'));

  return (
    <AppContext.Provider value={{
      players, setPlayers, addPlayer, updatePlayer, deletePlayer,
      finance, setFinance, addFinanceEntry, updateFinanceEntry, deleteFinanceEntry,
      inventory, setInventory, addInventoryItem, updateInventoryItem, deleteInventoryItem,
      gameDayRoles, addGameDayRole, updateGameDayRole, deleteGameDayRole,
      roundAssignments, setRoundAssignment, clearRoundAssignments,
      seasonVolunteers, addSeasonVolunteer, updateSeasonVolunteer, deleteSeasonVolunteer,
      settings, updateSettings,
      seniorPlayers,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
