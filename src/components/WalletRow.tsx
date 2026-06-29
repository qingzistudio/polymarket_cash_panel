import { useState } from "react";
import type { WalletData, Wallet } from "../types";
import { shortAddr, timeAgo, usd } from "../lib/format";

interface Props {
  wallet: Wallet;
  data?: WalletData;
  onRemove: (address: string) => void;
  onEditLabel: (address: string, label: string) => void;
}

function ActiveCell({ ts }: { ts: number | null }) {
  if (!ts) return <span className="muted">—</span>;
  const mins = (Date.now() - ts) / 60000;
  // <10min: actively trading (likely a bot) · <2d: recent · else: dormant
  const cls = mins < 10 ? "act-hot" : mins < 2880 ? "act-recent" : "act-cold";
  return <span className={`active-tag ${cls}`}>{timeAgo(ts)}</span>;
}

function Pnl({ value }: { value: number }) {
  const cls = value > 0 ? "pos" : value < 0 ? "neg" : "";
  const sign = value > 0 ? "+" : "";
  return <span className={`pnl ${cls}`}>{sign}{usd(value)}</span>;
}

export function WalletRow({ wallet, data, onRemove, onEditLabel }: Props) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(wallet.label);

  const positions = (data?.positions ?? []).filter((p) => p.currentValue > 0.01);

  return (
    <>
      <tr className="wallet-row" onClick={() => setOpen((o) => !o)}>
        <td className="caret">{positions.length ? (open ? "▾" : "▸") : ""}</td>
        <td className="label-cell" onClick={(e) => e.stopPropagation()}>
          {editing ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                onEditLabel(wallet.address, draft.trim() || shortAddr(wallet.address));
                setEditing(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
          ) : (
            <span
              className={`label ${wallet.label ? "" : "label-empty"}`}
              onClick={() => setEditing(true)}
              title="点击编辑备注"
            >
              {wallet.label || data?.pseudonym || "＋ 命名"}
            </span>
          )}
          <a
            className="addr"
            href={`https://polymarket.com/profile/${wallet.address}`}
            target="_blank"
            rel="noreferrer"
            title="在 Polymarket 打开"
          >
            {shortAddr(wallet.address)} ↗
          </a>
        </td>
        <td className="num">{data?.loading ? "…" : data ? usd(data.cash) : "—"}</td>
        <td className="num">{data?.loading ? "…" : data ? usd(data.positionsValue) : "—"}</td>
        <td className="num">
          {data?.loading ? "…" : data ? <Pnl value={data.lifetimePnl} /> : "—"}
        </td>
        <td className="num total">
          {data?.loading ? "…" : data ? <strong>{usd(data.total)}</strong> : "—"}
        </td>
        <td className="num active">
          {data?.loading ? "…" : <ActiveCell ts={data?.lastActive ?? null} />}
        </td>
        <td className="actions" onClick={(e) => e.stopPropagation()}>
          <button className="x" title="移除" onClick={() => onRemove(wallet.address)}>✕</button>
        </td>
      </tr>
      {data?.error && (
        <tr className="error-row">
          <td />
          <td colSpan={7}>⚠ {data.error}</td>
        </tr>
      )}
      {open && positions.length > 0 && (
        <tr className="detail-row">
          <td />
          <td colSpan={7}>
            <table className="positions">
              <thead>
                <tr>
                  <th>市场</th>
                  <th className="num">数量</th>
                  <th className="num">现价</th>
                  <th className="num">市值</th>
                  <th className="num">盈亏</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.asset}>
                    <td className="mkt">
                      {p.icon && <img src={p.icon} alt="" />}
                      <a
                        href={`https://polymarket.com/event/${p.slug}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {p.title}
                        {p.outcome ? ` · ${p.outcome}` : ""}
                      </a>
                      {p.redeemable && <span className="badge">可赎回</span>}
                    </td>
                    <td className="num">{p.size.toLocaleString()}</td>
                    <td className="num">{(p.curPrice * 100).toFixed(1)}¢</td>
                    <td className="num">{usd(p.currentValue)}</td>
                    <td className="num"><Pnl value={p.cashPnl} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}
