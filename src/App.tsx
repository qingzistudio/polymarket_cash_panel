import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Snapshot, Wallet, WalletData } from "./types";
import { fetchWallet } from "./lib/api";
import {
  loadSnapshots,
  loadWallets,
  pushSnapshot,
  saveWallets,
  clearSnapshots,
} from "./lib/storage";
import { isValidAddress, shortAddr, timeAgo, usd } from "./lib/format";
import { WalletRow } from "./components/WalletRow";
import { TrendChart } from "./components/TrendChart";

const REFRESH_OPTIONS = [
  { label: "关闭", ms: 0 },
  { label: "30秒", ms: 30_000 },
  { label: "1分钟", ms: 60_000 },
  { label: "5分钟", ms: 300_000 },
];

export default function App() {
  const [wallets, setWallets] = useState<Wallet[]>(() => loadWallets());
  const [data, setData] = useState<Record<string, WalletData>>({});
  const [snapshots, setSnapshots] = useState<Snapshot[]>(() => loadSnapshots());
  const [input, setInput] = useState("");
  const [refreshMs, setRefreshMs] = useState(60_000);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(0);
  const [, forceTick] = useState(0);

  useEffect(() => saveWallets(wallets), [wallets]);

  // Re-render once a second so "x分钟前" timers stay live.
  useEffect(() => {
    const id = setInterval(() => forceTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const refresh = useCallback(async () => {
    const current = loadWallets();
    if (current.length === 0) return;
    setRefreshing(true);
    setData((prev) => {
      const next = { ...prev };
      for (const w of current) {
        next[w.address] = {
          ...(next[w.address] ?? {
            address: w.address,
            cash: 0,
            positionsValue: 0,
            total: 0,
            lifetimePnl: 0,
            pseudonym: null,
            positions: [],
            lastActive: null,
            fetchedAt: 0,
          }),
          loading: true,
          error: undefined,
        };
      }
      return next;
    });

    const results = await Promise.all(
      current.map(async (w): Promise<WalletData> => {
        try {
          const r = await fetchWallet(w.address);
          return {
            address: w.address,
            cash: r.cash,
            positionsValue: r.positionsValue,
            total: r.cash + r.positionsValue,
            lifetimePnl: r.lifetimePnl,
            pseudonym: r.pseudonym,
            positions: r.positions,
            lastActive: r.lastActive,
            loading: false,
            fetchedAt: Date.now(),
          };
        } catch (e) {
          return {
            address: w.address,
            cash: 0,
            positionsValue: 0,
            total: 0,
            lifetimePnl: 0,
            pseudonym: null,
            positions: [],
            lastActive: null,
            loading: false,
            error: e instanceof Error ? e.message : "加载失败",
            fetchedAt: Date.now(),
          };
        }
      })
    );

    const map: Record<string, WalletData> = {};
    let grandTotal = 0;
    let anyOk = false;
    for (const r of results) {
      map[r.address] = r;
      if (!r.error) {
        grandTotal += r.total;
        anyOk = true;
      }
    }
    setData(map);
    setRefreshing(false);
    setLastRefresh(Date.now());
    if (anyOk) setSnapshots(pushSnapshot(grandTotal));
  }, []);

  // Auto-refresh on an interval.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!refreshMs) return;
    const id = setInterval(() => refreshRef.current(), refreshMs);
    return () => clearInterval(id);
  }, [refreshMs]);

  const addWallet = () => {
    const raw = input.trim();
    // Support pasting many addresses at once (newline / comma / space separated).
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    const valid = parts.filter(isValidAddress).map((a) => a.toLowerCase());
    if (valid.length === 0) return;
    setWallets((prev) => {
      const existing = new Set(prev.map((w) => w.address));
      const additions = valid
        .filter((a) => !existing.has(a))
        .map((a) => ({ address: a, label: "" }));
      return [...prev, ...additions];
    });
    setInput("");
    setTimeout(() => refreshRef.current(), 50);
  };

  const removeWallet = (address: string) => {
    setWallets((prev) => prev.filter((w) => w.address !== address));
    setData((prev) => {
      const n = { ...prev };
      delete n[address];
      return n;
    });
  };

  const editLabel = (address: string, label: string) => {
    setWallets((prev) =>
      prev.map((w) => (w.address === address ? { ...w, label } : w))
    );
  };

  const totals = useMemo(() => {
    let cash = 0, positionsValue = 0, pnl = 0, total = 0, loaded = 0;
    for (const w of wallets) {
      const d = data[w.address];
      if (d && !d.error && !d.loading) {
        cash += d.cash;
        positionsValue += d.positionsValue;
        pnl += d.lifetimePnl;
        total += d.total;
        loaded++;
      }
    }
    return { cash, positionsValue, pnl, total, loaded };
  }, [wallets, data]);

  return (
    <div className="app">
      <header>
        <h1>Polymarket 钱包面板</h1>
        <div className="controls">
          <span className="muted">
            {refreshing
              ? "刷新中…"
              : lastRefresh
              ? `更新于 ${timeAgo(lastRefresh)}`
              : ""}
          </span>
          <select
            value={refreshMs}
            onChange={(e) => setRefreshMs(Number(e.target.value))}
            title="自动刷新间隔"
          >
            {REFRESH_OPTIONS.map((o) => (
              <option key={o.ms} value={o.ms}>
                自动: {o.label}
              </option>
            ))}
          </select>
          <button onClick={refresh} disabled={refreshing}>
            ↻ 刷新
          </button>
        </div>
      </header>

      <section className="cards">
        <Card title="总资产" value={usd(totals.total)} accent />
        <Card title="可用现金" value={usd(totals.cash)} />
        <Card title="持仓市值" value={usd(totals.positionsValue)} />
        <Card
          title="终身盈亏"
          value={`${totals.pnl >= 0 ? "+" : ""}${usd(totals.pnl)}`}
          tone={totals.pnl > 0 ? "pos" : totals.pnl < 0 ? "neg" : undefined}
        />
        <Card
          title="钱包数"
          value={`${totals.loaded}/${wallets.length}`}
          sub="已加载/总数"
        />
      </section>

      <section className="chart-card">
        <div className="chart-head">
          <h2>总资产趋势</h2>
          {snapshots.length > 1 && (
            <button
              className="ghost"
              onClick={() => {
                clearSnapshots();
                setSnapshots([]);
              }}
            >
              清空历史
            </button>
          )}
        </div>
        <TrendChart snapshots={snapshots} />
      </section>

      <section className="add">
        <input
          placeholder="粘贴一个或多个地址 (0x…),支持换行/逗号批量"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addWallet()}
        />
        <button onClick={addWallet}>+ 添加</button>
      </section>

      <table className="wallets">
        <thead>
          <tr>
            <th />
            <th>钱包 / 备注</th>
            <th className="num">现金 (pUSD)</th>
            <th className="num">持仓市值</th>
            <th className="num">盈亏(终身)</th>
            <th className="num">Portfolio</th>
            <th className="num">最近活跃</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {wallets.length === 0 ? (
            <tr>
              <td colSpan={8} className="empty">
                还没有钱包。在上面粘贴 Polymarket 地址开始。
              </td>
            </tr>
          ) : (
            wallets.map((w) => (
              <WalletRow
                key={w.address}
                wallet={w}
                data={data[w.address]}
                onRemove={removeWallet}
                onEditLabel={editLabel}
              />
            ))
          )}
        </tbody>
      </table>

      <footer className="muted">
        数据源: Polymarket Data API + Polygon RPC · 全部本地存储在浏览器,
        不上传任何地址。
      </footer>
    </div>
  );
}

function Card({
  title,
  value,
  sub,
  accent,
  tone,
}: {
  title: string;
  value: string;
  sub?: string;
  accent?: boolean;
  tone?: "pos" | "neg";
}) {
  return (
    <div className={`card ${accent ? "accent" : ""}`}>
      <div className="card-title">{title}</div>
      <div className={`card-value ${tone ?? ""}`}>{value}</div>
      {sub && <div className="card-sub">{sub}</div>}
    </div>
  );
}
