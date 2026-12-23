import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, Clock, Gavel, Search, Sparkles, Tag } from "lucide-react";
import { api } from "../../api/client";
import type { UserProfile } from "../../types/game";

interface ExchangeMarketPanelProps {
  mode: "listings" | "auctions" | "releases";
  currentUserId?: string;
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onRefreshData?: () => Promise<void> | void;
  onToast?: (msg: string) => void;
  onOpenTerminal: (cardId: string) => void;
}

export const ExchangeMarketPanel: React.FC<ExchangeMarketPanelProps> = ({
  mode,
  currentUserId,
  onUserUpdated,
  onRefreshData,
  onToast,
  onOpenTerminal,
}) => {
  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState<any[]>([]);
  const [auctions, setAuctions] = useState<any[]>([]);
  const [releases, setReleases] = useState<any[]>([]);

  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState("");
  const [edition, setEdition] = useState("");
  const [sort, setSort] = useState("newest");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [bidInputs, setBidInputs] = useState<Record<string, string>>({});
  const [auctionDetail, setAuctionDetail] = useState<{ auction: any; bids: any[] } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === "listings") {
        const res = await api.exchange.listings({
          q: query || undefined,
          rarity: rarity || undefined,
          edition: edition || undefined,
          sort,
        });
        setListings(res.listings);
      } else if (mode === "auctions") {
        const res = await api.exchange.auctions({
          rarity: rarity || undefined,
          edition: edition || undefined,
        });
        setAuctions(res.auctions);
      } else {
        const res = await api.exchange.releases();
        setReleases(res.releases);
      }
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Failed to load exchange");
    } finally {
      setLoading(false);
    }
  }, [edition, mode, onToast, query, rarity, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const formatRemaining = (iso: string) => {
    const ms = new Date(iso).getTime() - Date.now();
    if (ms <= 0) return "Ended";
    const h = Math.floor(ms / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  return (
    <div className="space-y-4 px-3 md:px-0">
      {/* Filters */}
      {mode !== "releases" && (
        <div className="flex flex-wrap items-center gap-2 border border-[#252830] bg-[#101216] p-3">
          {mode === "listings" && (
            <div className="relative flex-1 min-w-[180px]">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search character..."
                className="h-8 w-full border border-[#252830] bg-[#15171c] pl-8 pr-2 text-xs text-white outline-none focus:border-[var(--accent)]"
              />
            </div>
          )}
          <select
            value={rarity}
            onChange={(e) => setRarity(e.target.value)}
            className="h-8 border border-[#252830] bg-[#15171c] px-2 text-xs text-white outline-none"
          >
            <option value="">All Rarities</option>
            <option value="Common">Common</option>
            <option value="Rare">Rare</option>
            <option value="Epic">Epic</option>
            <option value="Legendary">Legendary</option>
          </select>
          <input
            type="text"
            value={edition}
            onChange={(e) => setEdition(e.target.value)}
            placeholder="Edition (e.g. Standard)"
            className="h-8 w-36 border border-[#252830] bg-[#15171c] px-2 text-xs text-white outline-none"
          />
          {mode === "listings" && (
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-8 border border-[#252830] bg-[#15171c] px-2 text-xs text-white outline-none"
            >
              <option value="newest">Newest</option>
              <option value="lowest_price">Lowest Price</option>
              <option value="highest_price">Highest Price</option>
            </select>
          )}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-zinc-400">Loading...</div>
      ) : mode === "listings" ? (
        listings.length === 0 ? (
          <div className="border border-[#252830] bg-[#101216] p-8 text-center text-xs text-zinc-400">
            No active player listings match your filters. List cards from your Collection!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {listings.map((l) => {
              const isMine = currentUserId && l.sellerId === currentUserId;
              return (
                <div key={l.id} className="border border-[#252830] bg-[#111319] flex flex-col overflow-hidden">
                  <div className="relative aspect-[9/16] bg-black overflow-hidden">
                    <img
                      src={l.card.portraitUrl}
                      alt={l.card.name}
                      className="h-full w-full object-cover object-top"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent p-2.5">
                      <div className="text-[10px] font-black uppercase text-amber-300">
                        {l.instanceId} {l.serialNumber ? `#${String(l.serialNumber).padStart(3, "0")}/${l.maxSupply}` : ""}
                      </div>
                      <div className="truncate text-sm font-black text-white">{l.card.name}</div>
                      <div className="text-[10px] text-zinc-300">
                        {l.rarity} · {l.edition} · Lv.{l.cardLevel} · {l.stars}★
                      </div>
                    </div>
                  </div>
                  <div className="p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-400 truncate">@{l.sellerUsername}</span>
                      <span className="inline-flex items-center gap-1 text-zinc-400">
                        <Clock size={10} /> {formatRemaining(l.expiresAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isMine ? (
                        <button
                          type="button"
                          disabled={busyId === l.id}
                          onClick={async () => {
                            setBusyId(l.id);
                            try {
                              await api.exchange.cancelListing(l.id);
                              onToast?.(`Cancelled listing ${l.instanceId}`);
                              await load();
                              await onRefreshData?.();
                            } catch (err) {
                              onToast?.(err instanceof Error ? err.message : "Cancel failed");
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="flex-1 h-8 bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[10px] font-black uppercase cursor-pointer"
                        >
                          Cancel
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === l.id}
                          onClick={async () => {
                            setBusyId(l.id);
                            try {
                              const res = await api.exchange.buyListing(l.id, `buy-${l.id}-${Date.now()}`);
                              onUserUpdated?.(res.user, `Purchased ${l.card.name} (${l.instanceId})!`);
                              await load();
                              await onRefreshData?.();
                            } catch (err) {
                              onToast?.(err instanceof Error ? err.message : "Purchase failed");
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="flex-1 h-8 bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-black uppercase cursor-pointer hover:brightness-110 flex items-center justify-center gap-1"
                        >
                          <Tag size={11} /> {busyId === l.id ? "..." : `Buy ${l.price}G`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenTerminal(l.cardId)}
                        title="Market Chart & History"
                        className="h-8 w-8 border border-[#252830] bg-[#161922] text-emerald-400 grid place-items-center cursor-pointer hover:border-emerald-400"
                      >
                        <BarChart3 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : mode === "auctions" ? (
        auctions.length === 0 ? (
          <div className="border border-[#252830] bg-[#101216] p-8 text-center text-xs text-zinc-400">
            No live auctions right now. Start an auction from your Collection!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {auctions.map((a) => {
              const minNext = a.currentBid > 0 ? a.currentBid + a.minBidIncrement : a.startingBid;
              const bidVal = Number(bidInputs[a.id] ?? minNext);
              const isMine = currentUserId && a.sellerId === currentUserId;
              return (
                <div key={a.id} className="border border-[#252830] bg-[#111319] p-3 flex gap-3">
                  <div className="w-24 shrink-0 aspect-[9/16] bg-black overflow-hidden border border-white/10">
                    <img src={a.card.portraitUrl} alt={a.card.name} className="h-full w-full object-cover object-top" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-black uppercase text-amber-300">
                        <span>{a.instanceId}</span>
                        <span>{formatRemaining(a.endsAt)}</span>
                      </div>
                      <div className="truncate text-sm font-black text-white">{a.card.name}</div>
                      <div className="text-[10px] text-zinc-400">
                        @{a.sellerUsername} · {a.bidCount} bids ({a.uniqueBiddersCount} bidders)
                      </div>
                      <div className="mt-1.5 text-xs font-bold">
                        {a.currentBid > 0 ? (
                          <span className="text-emerald-300">Current: {a.currentBid}G ({a.highestBidderUsername})</span>
                        ) : (
                          <span className="text-zinc-300">Start: {a.startingBid}G</span>
                        )}
                      </div>
                      <div className="text-[10px] text-zinc-400">Min next bid: {minNext}G</div>
                    </div>

                    <div className="space-y-1.5">
                      {!isMine && (
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            min={minNext}
                            value={bidInputs[a.id] ?? String(minNext)}
                            onChange={(e) => setBidInputs({ ...bidInputs, [a.id]: e.target.value })}
                            className="h-8 w-20 border border-[#252830] bg-[#15171c] px-2 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={busyId === a.id}
                            onClick={async () => {
                              setBusyId(a.id);
                              try {
                                const res = await api.exchange.bidAuction(a.id, bidVal, `bid-${a.id}-${Date.now()}`);
                                onUserUpdated?.(res.user, `Bid ${res.currentBid}G placed!`);
                                await load();
                              } catch (err) {
                                onToast?.(err instanceof Error ? err.message : "Bid failed");
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="flex-1 h-8 bg-amber-400 text-black text-[10px] font-black uppercase cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Gavel size={11} /> Bid
                          </button>
                        </div>
                      )}
                      <div className="flex gap-1.5">
                        {!isMine && a.buyNowPrice != null && (
                          <button
                            type="button"
                            disabled={busyId === a.id}
                            onClick={async () => {
                              setBusyId(a.id);
                              try {
                                const res = await api.exchange.buyNowAuction(a.id, `bn-${a.id}-${Date.now()}`);
                                onUserUpdated?.(res.user, `Won ${a.card.name} via Buy-Now!`);
                                await load();
                                await onRefreshData?.();
                              } catch (err) {
                                onToast?.(err instanceof Error ? err.message : "Buy-Now failed");
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="flex-1 h-7 bg-emerald-500 text-black text-[10px] font-black uppercase cursor-pointer"
                          >
                            Buy Now {a.buyNowPrice}G
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const d = await api.exchange.getAuction(a.id);
                              setAuctionDetail(d);
                            } catch {}
                          }}
                          className="h-7 px-2 border border-[#252830] bg-[#161922] text-[10px] font-bold text-zinc-300 cursor-pointer"
                        >
                          Bids
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenTerminal(a.cardId)}
                          className="h-7 w-7 border border-[#252830] bg-[#161922] text-emerald-400 grid place-items-center cursor-pointer"
                        >
                          <BarChart3 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : releases.length === 0 ? (
        <div className="border border-[#252830] bg-[#101216] p-8 text-center text-xs text-zinc-400">
          No active limited edition drops right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {releases.map((r) => (
            <div key={r.id} className="border border-amber-500/35 bg-[#12141c] p-3.5 flex gap-3.5">
              <div className="w-24 shrink-0 aspect-[9/16] bg-black overflow-hidden border border-amber-400/30">
                <img src={r.card.portraitUrl} alt={r.title} className="h-full w-full object-cover object-top" />
              </div>
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-amber-300">
                    <Sparkles size={11} /> {r.editionName}
                  </span>
                  <div className="text-sm font-black text-white truncate">{r.title}</div>
                  <div className="text-[11px] text-zinc-400">
                    {r.rarity} · Supply {r.remainingSupply}/{r.totalSupply} left
                  </div>
                  <div className="mt-1 text-[10px] text-zinc-400">
                    Max {r.maxPerPlayer}/player · {r.serialNumbering ? "Serialized" : "Unnumbered"}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === r.id || r.remainingSupply <= 0 || r.status !== "active"}
                  onClick={async () => {
                    setBusyId(r.id);
                    try {
                      const res = await api.exchange.claimRelease(r.id);
                      onUserUpdated?.(
                        res.user,
                        `Claimed ${res.instanceId}${res.serialNumber ? ` (#${res.serialNumber}/${res.totalSupply})` : ""}!`
                      );
                      await load();
                      await onRefreshData?.();
                    } catch (err) {
                      onToast?.(err instanceof Error ? err.message : "Claim failed");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="h-9 w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black text-xs font-black uppercase cursor-pointer"
                >
                  {r.remainingSupply <= 0
                    ? "Sold Out"
                    : r.releasePrice > 0
                    ? `Claim (${r.releasePrice}G)`
                    : "Claim Free Edition"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {auctionDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setAuctionDetail(null)}
        >
          <div
            className="w-full max-w-md border border-white/15 bg-[#101218] p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-white">
                Bid History · {auctionDetail.auction.instanceId}
              </h3>
              <button
                type="button"
                onClick={() => setAuctionDetail(null)}
                className="text-xs font-bold text-zinc-400 hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
            {auctionDetail.bids.length === 0 ? (
              <p className="text-xs text-zinc-500">No bids placed yet.</p>
            ) : (
              <div className="divide-y divide-white/10 max-h-64 overflow-y-auto text-xs">
                {auctionDetail.bids.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2">
                    <span className="font-bold text-white">@{b.bidderUsername} {b.isBuyNow ? "(Buy Now)" : ""}</span>
                    <span className="font-black text-amber-300 tabular-nums">{b.amount}G</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
