import type { Snapshot, Wallet } from "../types";

const WALLETS_KEY = "pm_wallets";
const SNAPSHOTS_KEY = "pm_snapshots";
const MAX_SNAPSHOTS = 2000;

export function loadWallets(): Wallet[] {
  try {
    const raw = localStorage.getItem(WALLETS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Wallet[];
  } catch {
    return [];
  }
}

export function saveWallets(wallets: Wallet[]): void {
  localStorage.setItem(WALLETS_KEY, JSON.stringify(wallets));
}

export function loadSnapshots(): Snapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Snapshot[];
  } catch {
    return [];
  }
}

// Append a total-equity point, throttled to at most one per ~minute.
export function pushSnapshot(total: number): Snapshot[] {
  const snaps = loadSnapshots();
  const now = Date.now();
  const last = snaps[snaps.length - 1];
  if (last && now - last.t < 60_000) return snaps;
  snaps.push({ t: now, total });
  const trimmed = snaps.slice(-MAX_SNAPSHOTS);
  localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(trimmed));
  return trimmed;
}

export function clearSnapshots(): void {
  localStorage.removeItem(SNAPSHOTS_KEY);
}
