import type { Position } from "../types";

const DATA_API = "https://data-api.polymarket.com";
// Polymarket cash is held as these ERC-20s in the user's proxy wallet.
// Both are 6-decimal, ~$1 stablecoins; we sum them for total cash.
//  - pUSD: the current collateral since the Apr 2026 exchange upgrade.
//  - USDC.e: the legacy collateral (still relevant for older accounts and
//    funds in transit before they convert to pUSD).
const CASH_TOKENS = [
  "0xC011a7E12a19f7B1f670d46F03B03f3342E82DFB", // pUSD (Polymarket USD)
  "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174", // USDC.e (bridged)
];

// Keyless public Polygon RPCs (all verified CORS-enabled). Tried in order;
// public endpoints come and go, so we fall through on any failure.
const RPCS = [
  "https://polygon.drpc.org",
  "https://polygon-bor-rpc.publicnode.com",
  "https://polygon.gateway.tenderly.co",
  "https://polygon.api.onfinality.io/public",
];

async function ethCall(to: string, data: string): Promise<string> {
  let lastErr: unknown;
  for (const rpc of RPCS) {
    try {
      const res = await fetch(rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_call",
          params: [{ to, data }, "latest"],
        }),
      });
      if (!res.ok) throw new Error(`rpc ${res.status}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message || "RPC error");
      if (typeof json.result === "string" && json.result.startsWith("0x")) {
        return json.result;
      }
      throw new Error("bad RPC result");
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(
    `所有 RPC 都失败: ${lastErr instanceof Error ? lastErr.message : lastErr}`
  );
}

// Read the free cash (pUSD + USDC.e, both 6 decimals) sitting in a wallet.
export async function fetchCash(address: string): Promise<number> {
  const data = "0x70a08231" + address.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const balances = await Promise.all(
    CASH_TOKENS.map((token) =>
      ethCall(token, data)
        .then((r) => Number(BigInt(r)) / 1e6)
        .catch(() => 0)
    )
  );
  return balances.reduce((s, b) => s + b, 0);
}

// Fetch open positions for a wallet (already valued by the Data API).
export async function fetchPositions(address: string): Promise<Position[]> {
  const url = `${DATA_API}/positions?user=${address}&limit=500&sizeThreshold=0.1&sortBy=CURRENT&sortDirection=DESC`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`positions ${res.status}`);
  return (await res.json()) as Position[];
}

// Timestamp (epoch ms) of the wallet's most recent Polymarket activity.
// /activity is sorted newest-first, so limit=1 is enough. Null = no activity.
export async function fetchLastActive(address: string): Promise<number | null> {
  const res = await fetch(`${DATA_API}/activity?user=${address}&limit=1`);
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ timestamp?: number }>;
  const ts = rows[0]?.timestamp;
  return typeof ts === "number" ? ts * 1000 : null;
}

// Authoritative lifetime profit + display name from Polymarket's leaderboard
// API — the same number that drives the website's Profit/Loss figure.
export interface Profit {
  lifetimePnl: number;
  pseudonym: string | null;
}
export async function fetchProfit(address: string): Promise<Profit> {
  try {
    const res = await fetch(
      `https://lb-api.polymarket.com/profit?window=all&address=${address}`
    );
    if (!res.ok) return { lifetimePnl: 0, pseudonym: null };
    const rows = (await res.json()) as Array<{
      proxyWallet?: string;
      amount?: number;
      name?: string;
      pseudonym?: string;
    }>;
    const row = rows?.[0];
    // Guard: the endpoint falls back to a leaderboard if it doesn't recognise
    // the address — only trust a row whose wallet matches what we asked for.
    if (!row || row.proxyWallet?.toLowerCase() !== address.toLowerCase()) {
      return { lifetimePnl: 0, pseudonym: null };
    }
    return {
      lifetimePnl: row.amount ?? 0,
      pseudonym: row.name || row.pseudonym || null,
    };
  } catch {
    return { lifetimePnl: 0, pseudonym: null };
  }
}

export interface RawWallet {
  cash: number;
  positions: Position[];
  positionsValue: number;
  lifetimePnl: number;
  pseudonym: string | null;
  lastActive: number | null;
}

// Pull everything for one wallet concurrently and aggregate.
export async function fetchWallet(address: string): Promise<RawWallet> {
  const [cash, positions, lastActive, profit] = await Promise.all([
    fetchCash(address),
    fetchPositions(address),
    fetchLastActive(address),
    fetchProfit(address),
  ]);
  const positionsValue = positions.reduce((s, p) => s + (p.currentValue || 0), 0);
  return {
    cash,
    positions,
    positionsValue,
    lifetimePnl: profit.lifetimePnl,
    pseudonym: profit.pseudonym,
    lastActive,
  };
}
