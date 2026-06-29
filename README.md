# Polymarket 钱包面板

把几十个 Polymarket deposit/proxy 地址集成到一个面板,一眼看完所有钱包的
**现金 / 持仓市值 / 盈亏 / 总资产**,无需逐个导入钱包。

## 架构

纯前端 Vite + React SPA,**零后端**。浏览器并发直连:

- **Polymarket Data API**(`data-api.polymarket.com`)— 持仓明细 + 账户价值,公开免 key
- **Polygon 公共 RPC**(多个 keyless 节点,自动 fallback)— 读 USDC.e `balanceOf` 拿钱包里的可用现金

地址清单、备注、历史快照全部存浏览器 `localStorage`,**不上传任何地址**。

```
浏览器 ──┬─→ Polymarket Data API   (持仓/价值)
         └─→ Polygon RPC ×4 fallback (USDC.e 现金)
       localStorage: 地址 + 备注 + 资产历史
```

## 运行

```bash
npm install
npm run dev      # http://localhost:5173
```

打开后在输入框粘贴地址即可,支持换行/逗号批量粘贴几十个。

## 功能

- 汇总卡片:总资产 / 可用现金 / 持仓市值 / 持仓盈亏(cashPnl 合计)/ 已加载钱包数
- 每行钱包:点开展开持仓明细(市场、数量、现价、市值、盈亏、可赎回标记)
- 点击备注可编辑;地址链接直达 Polymarket profile
- 总资产趋势图(每次刷新累积快照,每分钟最多记一点)
- 自动刷新:关闭 / 30秒 / 1分钟 / 5分钟

## 数据口径说明

- **现金** = 该地址(proxy 钱包)在 Polygon 上的 **pUSD + USDC.e** 余额(没投进市场的钱)。
  Polymarket 2026-04 交易所升级后,现金改以 **pUSD**(`0xC011…E82DFB`,USDC 1:1 背书)
  持有;USDC.e(`0x2791…`)为旧版/在途资金,两者都查并相加。
- **持仓市值** = Data API 各持仓 `currentValue` 之和
- **盈亏(终身)** = Polymarket 官方 profit 接口(`lb-api.polymarket.com/profit?window=all`)
  返回的全时段盈亏,和网页同口径(权威值,不是从持仓估的)。该接口同时返回账户
  昵称,未命名钱包会自动用昵称显示。
- **总价值 / Portfolio** = 现金 + 持仓市值(等于网页顶部的 Portfolio)
- **最近活跃** = `/activity` 最新一条的时间,用来区分活跃 bot / 普通号 / 沉寂号

> 注:Polymarket 的 deposit 地址通常就是你的 **proxy wallet** 地址。如果某地址
> 显示 0,先确认它确实是 Polymarket 用的那个代理地址(可点行内链接到
> profile 页核对)。

## 可选的后续增强

- 持久化到 SQLite/文件:跨浏览器同步、更长的历史趋势
- 按分组(group 字段已预留)汇总
- 接入 Data API 的 `/activity` 看出入金/成交流水
