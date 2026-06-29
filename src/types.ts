// A wallet the user wants to track (stored in localStorage).
export interface Wallet {
  address: string;   // lowercased 0x… proxy / deposit address
  label: string;     // user note
  group?: string;    // optional grouping tag
}

// One position as returned by the Polymarket Data API /positions endpoint.
export interface Position {
  proxyWallet: string;
  conditionId: string;
  asset: string;
  title: string;
  slug: string;
  icon?: string;
  outcome?: string;
  size: number;
  avgPrice: number;
  curPrice: number;
  initialValue: number;
  currentValue: number;
  cashPnl: number;
  percentPnl: number;
  realizedPnl: number;
  redeemable: boolean;
}

// Aggregated, computed snapshot for a single wallet.
export interface WalletData {
  address: string;
  cash: number;            // free USDC.e sitting in the wallet
  positionsValue: number;  // sum of currentValue across open positions
  total: number;           // cash + positionsValue
  lifetimePnl: number;     // authoritative all-time profit (Polymarket lb-api)
  pseudonym: string | null; // account display name from Polymarket
  positions: Position[];
  lastActive: number | null;  // epoch ms of most recent on-Polymarket activity
  loading: boolean;
  error?: string;
  fetchedAt: number;
}

// A point in the persisted total-equity history (for the trend chart).
export interface Snapshot {
  t: number;       // epoch ms
  total: number;   // total equity across all tracked wallets
}
