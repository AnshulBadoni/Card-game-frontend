import React, { useCallback, useEffect, useState } from "react";
import { Pause, Play, Plus, RefreshCw, Save, ShieldAlert, XCircle } from "lucide-react";
import { api } from "../../api/client";
import type { Performer } from "../../types/game";

interface CardEconomyAdminStudioProps {
  cards: Performer[];
  onToast: (msg: string) => void;
}

type EconTab = "overview" | "config" | "releases" | "transactions";

export const CardEconomyAdminStudio: React.FC<CardEconomyAdminStudioProps> = ({
  cards,
  onToast,
}) => {
  const [tab, setTab] = useState<EconTab>("overview");
  const [overview, setOverview] = useState<any>(null);
  const [config, setConfig] = useState<Record<string, any> | null>(null);
  const [releases, setReleases] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [txQuery, setTxQuery] = useState("");
  const [saving, setSaving] = useState(false);

  const [newRelease, setNewRelease] = useState({
    title: "",
    cardId: cards[0]?.id ?? "",
    editionName: "First Edition",
    rarity: "Legendary",
    editionArtworkUrl: "",
    totalSupply: 100,
    releasePrice: 500,
    maxPerPlayer: 1,
    serialNumbering: true,
    earlyAccessEnabled: false,
    tradableInMarketplace: true,
    giftable: true,
    tradableInAuction: true,
    acquisitionMethod: "gold_purchase",
  });

  const [grantForm, setGrantForm] = useState({
    userId: "",
    cardId: cards[0]?.id ?? "",
    edition: "Promotional",
    tradable: true,
  });

  const loadAll = useCallback(async () => {
    try {
      const [ov, cfg, rel, txs] = await Promise.all([
        api.exchange.adminOverview(),
        api.exchange.adminGetConfig(),
        api.exchange.adminReleases(),
        api.exchange.adminTransactions({ q: txQuery }),
      ]);
      setOverview(ov.overview);
      setConfig(cfg.config);
      setReleases(rel.releases);
      setTransactions(txs.transactions);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to load Card Economy data");
    }
  }, [onToast, txQuery]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const res = await api.exchange.adminSaveConfig(config);
      setConfig(res.config);
      onToast("Card Economy configuration saved!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save config");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRelease.title.trim() || !newRelease.cardId) return;
    try {
      await api.exchange.adminCreateRelease(newRelease);
      onToast("Limited card release created!");
      setNewRelease((p) => ({ ...p, title: "" }));
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to create release");
    }
  };

  const handleGrantCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantForm.userId.trim() || !grantForm.cardId) return;
    try {
      const res = await api.exchange.adminGrantCard(grantForm);
      onToast(`Granted ${res.instanceId}!`);
      setGrantForm((p) => ({ ...p, userId: "" }));
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to grant card");
    }
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="text-lg font-black uppercase tracking-wider text-white">
            Card Economy &amp; Exchange
          </h2>
          <p className="text-zinc-400">
            Manage player marketplace, auctions, gifting, limited releases, supply, and anti-fraud moderation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "overview" as const, label: "A. Economy Overview" },
          { id: "config" as const, label: "B. Market & Auction Config" },
          { id: "releases" as const, label: "C. Supply & Limited Releases" },
          { id: "transactions" as const, label: "D. Transactions & Moderation" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              tab === t.id ? "bg-amber-400 text-black" : "bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && overview && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Cards in Circulation", val: overview.totalInstances },
              { label: "Unique Card Owners", val: overview.uniqueOwners },
              { label: "Active Listings", val: overview.activeListings },
              { label: "Active Auctions", val: overview.activeAuctions },
              { label: "Completed Trades", val: overview.completedTrades },
              { label: "Completed Gifts", val: overview.completedGifts },
              { label: "Total Market Volume", val: `${overview.totalVolume?.toLocaleString() ?? 0}G` },
              { label: "Fees Removed (Gold Sink)", val: `${overview.totalFeesBurned?.toLocaleString() ?? 0}G` },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-white/10 bg-[#121622] p-3">
                <div className="text-[10px] font-bold uppercase text-zinc-400">{s.label}</div>
                <div className="mt-1 text-lg font-black text-white tabular-nums">{s.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/10 bg-[#121622] p-4 space-y-2">
              <div className="font-bold text-white">Top Traded Cards</div>
              {(overview.topTradedCards ?? []).length === 0 ? (
                <p className="text-zinc-500">No completed market sales yet.</p>
              ) : (
                overview.topTradedCards.map((c: any) => (
                  <div key={c.cardId} className="flex items-center justify-between border-b border-white/5 py-1.5">
                    <span className="font-bold text-white">{c.name} ({c.rarity})</span>
                    <span className="text-emerald-300 font-bold tabular-nums">
                      {c.volume}G · {c.salesCount} sales · Avg {c.avgPrice}G
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#121622] p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-rose-300">
                <ShieldAlert size={14} /> Suspicious Transaction Alerts
              </div>
              {(overview.suspiciousAlerts ?? []).length === 0 ? (
                <p className="text-zinc-500">No suspicious trading patterns flagged.</p>
              ) : (
                overview.suspiciousAlerts.map((a: any) => (
                  <div key={a.txId} className="border border-rose-500/25 bg-rose-500/10 p-2 rounded-lg">
                    <div className="font-bold text-rose-200">{a.txId} · {a.instanceId} ({a.goldAmount}G)</div>
                    <div className="text-[11px] text-rose-300">{a.sellerUsername} → {a.buyerUsername}: {a.reason}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "config" && config && (
        <div className="rounded-xl border border-white/10 bg-[#121622] p-4 space-y-4">
          <div className="flex flex-wrap gap-4">
            {[
              { key: "marketplaceEnabled", label: "Marketplace Enabled" },
              { key: "auctionsEnabled", label: "Auctions Enabled" },
              { key: "giftingEnabled", label: "Gifting Enabled" },
            ].map((t) => (
              <label key={t.key} className="inline-flex items-center gap-2 font-bold text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(config[t.key])}
                  onChange={(e) => setConfig({ ...config, [t.key]: e.target.checked })}
                  className="accent-amber-400"
                />
                <span>{t.label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { key: "minListingPrice", label: "Min Listing Price (G)" },
              { key: "maxListingPrice", label: "Max Listing Price (G)" },
              { key: "marketplaceFeePct", label: "Market Fee (%)" },
              { key: "maxActiveListingsPerUser", label: "Max Listings / Player" },
              { key: "auctionFeePct", label: "Auction Fee (%)" },
              { key: "auctionListingFee", label: "Auction Listing Fee (G)" },
              { key: "minBidIncrement", label: "Min Bid Increment (G)" },
              { key: "maxAuctionDurationHours", label: "Max Auction Hours" },
              { key: "antiSnipingWindowSeconds", label: "Anti-Sniping Window (s)" },
              { key: "antiSnipingExtendSeconds", label: "Anti-Sniping Extend (s)" },
              { key: "giftFeeCoins", label: "Gift Fee (G)" },
              { key: "maxGiftsPerDay", label: "Max Gifts / Day" },
              { key: "tradingCooldownMinutes", label: "Trade Cooldown (min)" },
              { key: "minAccountLevelToTrade", label: "Min Account Level" },
              { key: "minAccountAgeHoursToTrade", label: "Min Account Age (h)" },
              { key: "marketPriceWindowDays", label: "Valuation Window (days)" },
            ].map((f) => (
              <label key={f.key} className="space-y-1">
                <span className="text-zinc-400">{f.label}</span>
                <input
                  type="number"
                  value={config[f.key] ?? 0}
                  onChange={(e) => setConfig({ ...config, [f.key]: Number(e.target.value) })}
                  className="input-admin"
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveConfig()}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black uppercase flex items-center gap-2 cursor-pointer"
          >
            <Save size={14} /> {saving ? "Saving..." : "Save Economy Config"}
          </button>
        </div>
      )}

      {tab === "releases" && (
        <div className="space-y-4">
          <form onSubmit={handleCreateRelease} className="rounded-xl border border-white/10 bg-[#121622] p-4 space-y-3">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Plus size={14} /> Create Limited Edition Release
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Release Title (e.g. Sunny Leone - First Edition)"
                value={newRelease.title}
                onChange={(e) => setNewRelease({ ...newRelease, title: e.target.value })}
                className="input-admin"
              />
              <select
                value={newRelease.cardId}
                onChange={(e) => setNewRelease({ ...newRelease, cardId: e.target.value })}
                className="input-admin"
              >
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.rarity})</option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Edition Name"
                value={newRelease.editionName}
                onChange={(e) => setNewRelease({ ...newRelease, editionName: e.target.value })}
                className="input-admin"
              />
              <input
                type="number"
                min={1}
                placeholder="Total Supply"
                value={newRelease.totalSupply}
                onChange={(e) => setNewRelease({ ...newRelease, totalSupply: Number(e.target.value) })}
                className="input-admin"
              />
              <input
                type="number"
                min={0}
                placeholder="Release Price (G)"
                value={newRelease.releasePrice}
                onChange={(e) => setNewRelease({ ...newRelease, releasePrice: Number(e.target.value) })}
                className="input-admin"
              />
              <input
                type="url"
                placeholder="Optional Edition Artwork URL"
                value={newRelease.editionArtworkUrl}
                onChange={(e) => setNewRelease({ ...newRelease, editionArtworkUrl: e.target.value })}
                className="input-admin"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-amber-400 text-black font-black uppercase cursor-pointer">
              Launch Release
            </button>
          </form>

          <form onSubmit={handleGrantCard} className="rounded-xl border border-white/10 bg-[#121622] p-4 space-y-3">
            <div className="font-bold text-white">Grant Promotional / Manual Card Instance</div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                required
                placeholder="Player User ID"
                value={grantForm.userId}
                onChange={(e) => setGrantForm({ ...grantForm, userId: e.target.value })}
                className="input-admin"
              />
              <select
                value={grantForm.cardId}
                onChange={(e) => setGrantForm({ ...grantForm, cardId: e.target.value })}
                className="input-admin"
              >
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Edition Label"
                value={grantForm.edition}
                onChange={(e) => setGrantForm({ ...grantForm, edition: e.target.value })}
                className="input-admin"
              />
              <button type="submit" className="rounded-lg bg-emerald-500 text-black font-black uppercase cursor-pointer">
                Grant Copy
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {releases.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121622] p-3">
                <div>
                  <div className="font-bold text-white">{r.title} · {r.editionName}</div>
                  <div className="text-zinc-400">
                    {r.cardName} · Claimed {r.claimedCount}/{r.totalSupply} · Remaining {r.remainingSupply} · Price {r.releasePrice}G · Status: <strong className="text-amber-300">{r.status}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {r.status === "active" && (
                    <button
                      type="button"
                      onClick={() => void api.exchange.adminUpdateRelease(r.id, "paused").then(loadAll)}
                      className="px-2.5 py-1 rounded bg-white/10 text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Pause size={12} /> Pause
                    </button>
                  )}
                  {r.status === "paused" && (
                    <button
                      type="button"
                      onClick={() => void api.exchange.adminUpdateRelease(r.id, "active").then(loadAll)}
                      className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Play size={12} /> Resume
                    </button>
                  )}
                  {r.status !== "cancelled" && (
                    <button
                      type="button"
                      onClick={() => void api.exchange.adminUpdateRelease(r.id, "cancelled").then(loadAll)}
                      className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle size={12} /> Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "transactions" && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Search txId, CARD-xxxxx, or username..."
              value={txQuery}
              onChange={(e) => setTxQuery(e.target.value)}
              className="input-admin flex-1"
            />
          </div>
          <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
            {transactions.map((t) => (
              <div key={t.txId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#121622] px-3 py-2">
                <div>
                  <div className="font-bold text-white">
                    {t.txId} · {t.txType.toUpperCase()} · {t.cardName} ({t.instanceId})
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {t.sellerUsername} → {t.buyerUsername} · {t.goldAmount}G (Fee {t.marketplaceFee}G) · {new Date(t.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void api.exchange
                      .adminFreezeInstance(t.instanceId, true, `Moderation review (${t.txId})`)
                      .then(() => onToast(`Froze ${t.instanceId}`))
                  }
                  className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 font-bold cursor-pointer hover:bg-rose-500/30"
                >
                  Freeze {t.instanceId}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
