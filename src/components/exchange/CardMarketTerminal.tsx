import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownRight, ArrowUpRight, BarChart3, X } from "lucide-react";
import { api } from "../../api/client";
import type { UserProfile } from "../../types/game";

interface CardMarketTerminalProps {
  cardId: string;
  onClose: () => void;
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onToast?: (msg: string) => void;
}

type RangeKey = "24h" | "7d" | "30d" | "90d" | "1y" | "all";

export const CardMarketTerminal: React.FC<CardMarketTerminalProps> = ({
  cardId,
  onClose,
  onUserUpdated,
  onToast,
}) => {
  const [range, setRange] = useState<RangeKey>("30d");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Awaited<ReturnType<typeof api.exchange.cardMarket>> | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const load = async (r: RangeKey) => {
    setLoading(true);
    try {
      const res = await api.exchange.cardMarket(cardId, r);
      setData(res);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Failed to load market terminal");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(range);
  }, [cardId, range]);

  const handleBuyListing = async (listingId: string) => {
    setBuyingId(listingId);
    try {
      const res = await api.exchange.buyListing(listingId, `buy-${listingId}-${Date.now()}`);
      onUserUpdated?.(res.user, `Purchased ${res.instanceId} for ${res.pricePaid}G!`);
      await load(range);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Purchase failed");
    } finally {
      setBuyingId(null);
    }
  };

  const renderDelta = (pct: number | null, label: string) => {
    if (pct == null) {
      return (
        <div className="border border-white/10 bg-[#0d1017] px-2.5 py-2">
          <div className="text-[9px] font-bold uppercase text-zinc-500">{label}</div>
          <div className="mt-0.5 text-xs font-black text-zinc-500">—</div>
        </div>
      );
    }
    const up = pct >= 0;
    return (
      <div className="border border-white/10 bg-[#0d1017] px-2.5 py-2">
        <div className="text-[9px] font-bold uppercase text-zinc-400">{label}</div>
        <div className={`mt-0.5 flex items-center gap-0.5 text-xs font-black tabular-nums ${up ? "text-emerald-400" : "text-rose-400"}`}>
          {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
          <span>{up ? `+${pct}%` : `${pct}%`}</span>
        </div>
      </div>
    );
  };

  const chartPoints = data?.chart ?? [];
  const maxChartPrice = Math.max(1, ...chartPoints.map((c) => c.avgPrice));
  const minChartPrice = chartPoints.length > 0 ? Math.min(...chartPoints.map((c) => c.avgPrice)) : 0;
  const maxChartVol = Math.max(1, ...chartPoints.map((c) => c.volume));

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto border border-white/15 bg-[#090b10] text-white p-4 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 size={18} className="text-emerald-400" />
            <h2 className="font-display text-lg font-black uppercase italic tracking-wide">
              Card Market Terminal
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center border border-white/15 bg-white/5 text-zinc-300 hover:text-white cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {loading || !data ? (
          <div className="py-16 text-center text-xs text-zinc-400">
            Loading market data...
          </div>
        ) : (
          <>
            {/* Top Header: Portrait Card + Valuation */}
            <div className="grid grid-cols-1 md:grid-cols-[160px_1fr] gap-4 items-start">
              <div className="mx-auto w-36 md:w-full aspect-[9/16] overflow-hidden border border-white/15 bg-black">
                <img
                  src={data.card.portraitUrl}
                  alt={data.card.name}
                  className="h-full w-full object-cover object-top"
                />
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">
                      {data.card.rarity} · {data.card.series} · OVR {data.card.overall}
                    </div>
                    <h3 className="font-display text-2xl font-black uppercase italic">
                      {data.card.name}
                    </h3>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Estimated Market Value ({data.profile.valuationConfidence})
                    </div>
                    <div className="font-display text-3xl font-black italic text-emerald-400 tabular-nums">
                      {data.profile.estimatedMarketValue != null
                        ? `${data.profile.estimatedMarketValue.toLocaleString()}G`
                        : "Insufficient Data"}
                    </div>
                  </div>
                </div>

                {/* Separated Key Market Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="border border-white/10 bg-[#0d1017] p-2.5">
                    <div className="text-[9px] font-bold uppercase text-zinc-400">Last Sale</div>
                    <div className="mt-0.5 text-sm font-black tabular-nums">
                      {data.profile.lastSalePrice != null ? `${data.profile.lastSalePrice.toLocaleString()}G` : "—"}
                    </div>
                  </div>
                  <div className="border border-white/10 bg-[#0d1017] p-2.5">
                    <div className="text-[9px] font-bold uppercase text-zinc-400">Lowest Listing</div>
                    <div className="mt-0.5 text-sm font-black tabular-nums text-amber-300">
                      {data.profile.lowestListing != null ? `${data.profile.lowestListing.toLocaleString()}G` : "None"}
                    </div>
                  </div>
                  <div className="border border-white/10 bg-[#0d1017] p-2.5">
                    <div className="text-[9px] font-bold uppercase text-zinc-400">Avg Sale Price</div>
                    <div className="mt-0.5 text-sm font-black tabular-nums">
                      {data.profile.averageSalePrice != null ? `${data.profile.averageSalePrice.toLocaleString()}G` : "—"}
                    </div>
                  </div>
                  <div className="border border-white/10 bg-[#0d1017] p-2.5">
                    <div className="text-[9px] font-bold uppercase text-zinc-400">Total Volume</div>
                    <div className="mt-0.5 text-sm font-black tabular-nums">
                      {data.profile.totalVolume.toLocaleString()}G
                    </div>
                  </div>
                </div>

                {/* Price Change & Supply Grid */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {renderDelta(data.profile.change24hPct, "24H")}
                  {renderDelta(data.profile.change7dPct, "7D")}
                  {renderDelta(data.profile.change30dPct, "30D")}
                  <div className="border border-white/10 bg-[#0d1017] px-2.5 py-2">
                    <div className="text-[9px] font-bold uppercase text-zinc-400">ATH / ATL</div>
                    <div className="mt-0.5 text-[11px] font-black tabular-nums">
                      {data.profile.allTimeHigh ?? "—"} / {data.profile.allTimeLow ?? "—"}
                    </div>
                  </div>
                  <div className="border border-white/10 bg-[#0d1017] px-2.5 py-2">
                    <div className="text-[9px] font-bold uppercase text-zinc-400">Sales</div>
                    <div className="mt-0.5 text-xs font-black tabular-nums">
                      {data.profile.totalSales}
                    </div>
                  </div>
                  <div className="border border-white/10 bg-[#0d1017] px-2.5 py-2">
                    <div className="text-[9px] font-bold uppercase text-zinc-400">Owners / Copies</div>
                    <div className="mt-0.5 text-xs font-black tabular-nums">
                      {data.profile.uniqueOwners} / {data.profile.totalCopies}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Historical Price & Volume Chart */}
            <div className="border border-white/10 bg-[#0d1017] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black uppercase tracking-wider">
                    Historical Sale Price &amp; Volume
                  </div>
                  {hoverIdx != null && chartPoints[hoverIdx] ? (
                    <div className="text-[11px] text-emerald-300 font-bold tabular-nums">
                      {chartPoints[hoverIdx].date} · Avg {chartPoints[hoverIdx].avgPrice}G · Vol {chartPoints[hoverIdx].volume}G ({chartPoints[hoverIdx].salesCount} sales)
                    </div>
                  ) : (
                    <div className="text-[11px] text-zinc-400">
                      Based strictly on completed marketplace &amp; auction sales
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(["24h", "7d", "30d", "90d", "1y", "all"] as RangeKey[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRange(r)}
                      className={`px-2.5 py-1 text-[10px] font-black uppercase cursor-pointer ${
                        range === r
                          ? "bg-emerald-500 text-black"
                          : "bg-white/5 text-zinc-300 hover:bg-white/10"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {chartPoints.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No completed market sales in this timeframe yet.
                </div>
              ) : (
                <div className="relative h-44 w-full">
                  <svg viewBox="0 0 600 160" className="h-full w-full overflow-visible">
                    {chartPoints.map((pt, idx) => {
                      const x = chartPoints.length === 1 ? 300 : (idx / (chartPoints.length - 1)) * 580 + 10;
                      const barH = Math.max(2, (pt.volume / maxChartVol) * 40);
                      return (
                        <rect
                          key={`vol-${pt.date}`}
                          x={x - 4}
                          y={155 - barH}
                          width={8}
                          height={barH}
                          fill="rgba(52, 211, 153, 0.22)"
                        />
                      );
                    })}
                    <polyline
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="2.5"
                      points={chartPoints
                        .map((pt, idx) => {
                          const x = chartPoints.length === 1 ? 300 : (idx / (chartPoints.length - 1)) * 580 + 10;
                          const span = Math.max(1, maxChartPrice - minChartPrice);
                          const y = 115 - ((pt.avgPrice - minChartPrice) / span) * 95;
                          return `${x},${y}`;
                        })
                        .join(" ")}
                    />
                    {chartPoints.map((pt, idx) => {
                      const x = chartPoints.length === 1 ? 300 : (idx / (chartPoints.length - 1)) * 580 + 10;
                      const span = Math.max(1, maxChartPrice - minChartPrice);
                      const y = 115 - ((pt.avgPrice - minChartPrice) / span) * 95;
                      return (
                        <circle
                          key={`pt-${pt.date}`}
                          cx={x}
                          cy={y}
                          r={hoverIdx === idx ? 5.5 : 3.5}
                          fill={hoverIdx === idx ? "#ffffff" : "#34d399"}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoverIdx(idx)}
                          onMouseLeave={() => setHoverIdx(null)}
                        />
                      );
                    })}
                  </svg>
                </div>
              )}
            </div>

            {/* Active Listings & Recent Transactions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-white/10 bg-[#0d1017] p-3.5 space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider">
                  Active Listings ({data.activeListings.length})
                </div>
                {data.activeListings.length === 0 ? (
                  <p className="text-xs text-zinc-500">No active player listings right now.</p>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto">
                    {data.activeListings.map((l) => (
                      <div key={l.id} className="flex items-center justify-between gap-2 border border-white/10 bg-black/40 px-2.5 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold truncate">
                            {l.instanceId} · {l.edition} · Lv.{l.cardLevel}
                          </div>
                          <div className="text-[10px] text-zinc-400">Seller: {l.sellerUsername}</div>
                        </div>
                        <button
                          type="button"
                          disabled={buyingId === l.id}
                          onClick={() => void handleBuyListing(l.id)}
                          className="shrink-0 bg-amber-400 px-2.5 py-1 text-[10px] font-black uppercase text-black cursor-pointer hover:bg-amber-300 disabled:opacity-50"
                        >
                          {buyingId === l.id ? "..." : `Buy ${l.price}G`}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-white/10 bg-[#0d1017] p-3.5 space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider">
                  Recent Transactions ({data.recentTransactions.length})
                </div>
                {data.recentTransactions.length === 0 ? (
                  <p className="text-xs text-zinc-500">No recorded transactions for this card.</p>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto">
                    {data.recentTransactions.map((tx) => (
                      <div key={tx.txId} className="flex items-center justify-between gap-2 border border-white/10 bg-black/40 px-2.5 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold truncate">
                            {tx.txType.replace(/_/g, " ").toUpperCase()} · {tx.instanceId}
                          </div>
                          <div className="text-[10px] text-zinc-400 truncate">
                            {tx.sellerUsername} → {tx.buyerUsername} · {new Date(tx.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <span className="shrink-0 font-black tabular-nums text-emerald-300">
                          {tx.goldAmount > 0 ? `${tx.goldAmount}G` : "Gift"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};
