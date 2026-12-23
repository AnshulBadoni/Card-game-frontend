import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BarChart3, Gavel, Gift, Tag, X } from "lucide-react";
import { api } from "../../api/client";
import type { UserProfile } from "../../types/game";

interface CollectionExchangePanelProps {
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onRefreshData?: () => Promise<void> | void;
  onToast?: (msg: string) => void;
  onOpenTerminal: (cardId: string) => void;
}

export const CollectionExchangePanel: React.FC<CollectionExchangePanelProps> = ({
  onUserUpdated,
  onRefreshData,
  onToast,
  onOpenTerminal,
}) => {
  const [loading, setLoading] = useState(true);
  const [instances, setInstances] = useState<any[]>([]);
  const [portfolio, setPortfolio] = useState<any>(null);

  const [listModal, setListModal] = useState<any | null>(null);
  const [listPrice, setListPrice] = useState("150");
  const [listHours, setListHours] = useState("48");

  const [auctionModal, setAuctionModal] = useState<any | null>(null);
  const [startBid, setStartBid] = useState("100");
  const [reserveBid, setReserveBid] = useState("");
  const [buyNowBid, setBuyNowBid] = useState("");
  const [auctionHours, setAuctionHours] = useState("24");

  const [giftModal, setGiftModal] = useState<any | null>(null);
  const [playerQuery, setPlayerQuery] = useState("");
  const [playerResults, setPlayerResults] = useState<any[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<any | null>(null);
  const [giftMessage, setGiftMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.exchange.myInstances();
      setInstances(res.instances);
      setPortfolio(res.portfolio);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Failed to load card instances");
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!giftModal || playerQuery.trim().length < 2) {
      setPlayerResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      api.exchange
        .searchPlayers(playerQuery.trim())
        .then((r) => setPlayerResults(r.players))
        .catch(() => setPlayerResults([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [giftModal, playerQuery]);

  if (loading) {
    return <div className="py-10 text-center text-xs text-zinc-400">Loading your card instances...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Portfolio Summary */}
      {portfolio && (
        <div className="border border-[#252830] bg-[#101216] p-3.5 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Est. Value</div>
              <div className="font-black text-emerald-400 text-base tabular-nums">
                {portfolio.totalEstimatedValue.toLocaleString()}G
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Acq. Cost</div>
              <div className="font-black text-white text-base tabular-nums">
                {portfolio.totalAcquisitionCost.toLocaleString()}G
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Copies Owned</div>
              <div className="font-black text-white text-base tabular-nums">{portfolio.totalInstances}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Limited Ed.</div>
              <div className="font-black text-amber-300 text-base tabular-nums">{portfolio.limitedEditionsCount}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Listed</div>
              <div className="font-black text-sky-300 text-base tabular-nums">{portfolio.listedCount}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">In Auction</div>
              <div className="font-black text-fuchsia-300 text-base tabular-nums">{portfolio.inAuctionCount}</div>
            </div>
          </div>
          <p className="text-[10px] text-zinc-500">
            Estimated collection value is derived from recent completed market sales and is not a guaranteed sale price.
          </p>
        </div>
      )}

      {/* Individual Instances Grid */}
      {instances.length === 0 ? (
        <div className="border border-[#252830] bg-[#101216] p-8 text-center text-xs text-zinc-400">
          No individual card instances found yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {instances.map((inst) => (
            <div key={inst.id} className="border border-[#252830] bg-[#111319] flex flex-col overflow-hidden">
              <div className="relative aspect-[9/16] bg-black overflow-hidden">
                <img
                  src={inst.card.portraitUrl}
                  alt={inst.card.name}
                  className="h-full w-full object-cover object-top"
                />
                <span className="absolute top-2 left-2 bg-black/75 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-300">
                  {inst.instanceId}
                </span>
                {inst.status !== "owned" && (
                  <span className="absolute top-2 right-2 bg-sky-500 px-1.5 py-0.5 text-[9px] font-black uppercase text-black">
                    {inst.status.replace("_", " ")}
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent p-2.5">
                  <div className="truncate text-sm font-black text-white">{inst.card.name}</div>
                  <div className="text-[10px] text-zinc-300">
                    {inst.edition}
                    {inst.serialNumber ? ` #${String(inst.serialNumber).padStart(3, "0")}/${inst.maxSupply}` : ""}
                    {` · Lv.${inst.cardLevel} · ${inst.stars}★`}
                  </div>
                </div>
              </div>

              <div className="p-2.5 space-y-2 text-[11px]">
                <div className="flex items-center justify-between text-zinc-400">
                  <span>Est: {inst.estimatedMarketValue != null ? `${inst.estimatedMarketValue}G` : "—"}</span>
                  <span className="uppercase text-[9px]">{inst.acquisitionSource.replace("_", " ")}</span>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  <button
                    type="button"
                    disabled={inst.status !== "owned"}
                    onClick={() => {
                      setListPrice(String(inst.estimatedMarketValue ?? inst.card.price ?? 150));
                      setListModal(inst);
                    }}
                    title="List for Sale"
                    className="h-8 border border-[#252830] bg-[#161922] text-amber-300 grid place-items-center cursor-pointer disabled:opacity-35"
                  >
                    <Tag size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={inst.status !== "owned"}
                    onClick={() => {
                      setStartBid(String(Math.max(50, Math.round((inst.estimatedMarketValue ?? inst.card.price ?? 100) * 0.7))));
                      setAuctionModal(inst);
                    }}
                    title="Start Auction"
                    className="h-8 border border-[#252830] bg-[#161922] text-fuchsia-300 grid place-items-center cursor-pointer disabled:opacity-35"
                  >
                    <Gavel size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={inst.status !== "owned"}
                    onClick={() => {
                      setPlayerQuery("");
                      setSelectedRecipient(null);
                      setGiftMessage("");
                      setGiftModal(inst);
                    }}
                    title="Gift Card"
                    className="h-8 border border-[#252830] bg-[#161922] text-sky-300 grid place-items-center cursor-pointer disabled:opacity-35"
                  >
                    <Gift size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTerminal(inst.cardId)}
                    title="Market Chart"
                    className="h-8 border border-[#252830] bg-[#161922] text-emerald-400 grid place-items-center cursor-pointer"
                  >
                    <BarChart3 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* List for Sale Modal */}
      {listModal &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4" onClick={() => setListModal(null)}>
          <div className="w-full max-w-sm border border-white/15 bg-[#111319] p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-white">List {listModal.instanceId}</h3>
              <button type="button" onClick={() => setListModal(null)} className="text-zinc-400 cursor-pointer"><X size={15} /></button>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Sale Price (Gold)</span>
              <input type="number" min={1} value={listPrice} onChange={(e) => setListPrice(e.target.value)} className="h-9 w-full border border-[#252830] bg-[#161922] px-3 text-white" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Duration (Hours)</span>
              <input type="number" min={1} max={168} value={listHours} onChange={(e) => setListHours(e.target.value)} className="h-9 w-full border border-[#252830] bg-[#161922] px-3 text-white" />
            </label>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  await api.exchange.createListing({
                    cardInstanceId: listModal.id,
                    price: Number(listPrice),
                    durationHours: Number(listHours),
                  });
                  onToast?.(`Listed ${listModal.instanceId} for ${listPrice}G!`);
                  setListModal(null);
                  await load();
                  await onRefreshData?.();
                } catch (err) {
                  onToast?.(err instanceof Error ? err.message : "Failed to list");
                } finally {
                  setSubmitting(false);
                }
              }}
              className="h-9 w-full bg-amber-400 text-black text-xs font-black uppercase cursor-pointer"
            >
              {submitting ? "Listing..." : "Confirm Listing"}
            </button>
          </div>
          </div>,
          document.body
        )}

      {/* Start Auction Modal */}
      {auctionModal &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4" onClick={() => setAuctionModal(null)}>
          <div className="w-full max-w-sm border border-white/15 bg-[#111319] p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-white">Auction {auctionModal.instanceId}</h3>
              <button type="button" onClick={() => setAuctionModal(null)} className="text-zinc-400 cursor-pointer"><X size={15} /></button>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Starting Bid (Gold)</span>
              <input type="number" min={1} value={startBid} onChange={(e) => setStartBid(e.target.value)} className="h-9 w-full border border-[#252830] bg-[#161922] px-3 text-white" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Reserve Price (Optional)</span>
              <input type="number" min={1} value={reserveBid} onChange={(e) => setReserveBid(e.target.value)} placeholder="Leave empty for no reserve" className="h-9 w-full border border-[#252830] bg-[#161922] px-3 text-white" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Buy-Now Price (Optional)</span>
              <input type="number" min={1} value={buyNowBid} onChange={(e) => setBuyNowBid(e.target.value)} placeholder="Optional instant buy price" className="h-9 w-full border border-[#252830] bg-[#161922] px-3 text-white" />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Duration (Hours)</span>
              <input type="number" min={1} max={168} value={auctionHours} onChange={(e) => setAuctionHours(e.target.value)} className="h-9 w-full border border-[#252830] bg-[#161922] px-3 text-white" />
            </label>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                try {
                  const res = await api.exchange.createAuction({
                    cardInstanceId: auctionModal.id,
                    startingBid: Number(startBid),
                    reservePrice: reserveBid ? Number(reserveBid) : null,
                    buyNowPrice: buyNowBid ? Number(buyNowBid) : null,
                    durationHours: Number(auctionHours),
                  });
                  onUserUpdated?.(res.user, `Auction started for ${auctionModal.instanceId}!`);
                  setAuctionModal(null);
                  await load();
                  await onRefreshData?.();
                } catch (err) {
                  onToast?.(err instanceof Error ? err.message : "Failed to start auction");
                } finally {
                  setSubmitting(false);
                }
              }}
              className="h-9 w-full bg-fuchsia-500 text-white text-xs font-black uppercase cursor-pointer"
            >
              {submitting ? "Starting..." : "Start Auction"}
            </button>
          </div>
          </div>,
          document.body
        )}

      {/* Gift Card Modal */}
      {giftModal &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4" onClick={() => setGiftModal(null)}>
          <div className="w-full max-w-sm border border-white/15 bg-[#111319] p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase text-white">Gift {giftModal.instanceId}</h3>
              <button type="button" onClick={() => setGiftModal(null)} className="text-zinc-400 cursor-pointer"><X size={15} /></button>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Find Recipient (Username or ID)</span>
              <input
                type="text"
                value={playerQuery}
                onChange={(e) => {
                  setPlayerQuery(e.target.value);
                  setSelectedRecipient(null);
                }}
                placeholder="Type at least 2 characters..."
                className="h-9 w-full border border-[#252830] bg-[#161922] px-3 text-white"
              />
            </label>
            {playerResults.length > 0 && !selectedRecipient && (
              <div className="border border-[#252830] bg-[#0b0d12] divide-y divide-white/5 max-h-32 overflow-y-auto text-xs">
                {playerResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedRecipient(p)}
                    className="w-full px-3 py-2 text-left hover:bg-white/5 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-bold text-white">{p.username}</span>
                    <span className="text-zinc-400">Lv.{p.level} · {p.rating} RTG</span>
                  </button>
                ))}
              </div>
            )}
            {selectedRecipient && (
              <div className="border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 flex items-center justify-between">
                <span>Sending to: <strong>{selectedRecipient.username}</strong></span>
                <button type="button" onClick={() => setSelectedRecipient(null)} className="underline cursor-pointer">Change</button>
              </div>
            )}
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Gift Message (Optional)</span>
              <input type="text" maxLength={240} value={giftMessage} onChange={(e) => setGiftMessage(e.target.value)} placeholder="Enjoy this card!" className="h-9 w-full border border-[#252830] bg-[#161922] px-3 text-white" />
            </label>
            <button
              type="button"
              disabled={submitting || !selectedRecipient}
              onClick={async () => {
                if (!selectedRecipient) return;
                setSubmitting(true);
                try {
                  const res = await api.exchange.sendGift({
                    cardInstanceId: giftModal.id,
                    recipientId: selectedRecipient.id,
                    message: giftMessage,
                    idempotencyKey: `gift-${giftModal.id}-${selectedRecipient.id}-${Date.now()}`,
                  });
                  onUserUpdated?.(res.user, `Gifted ${giftModal.instanceId} to ${res.recipientUsername}!`);
                  setGiftModal(null);
                  await load();
                  await onRefreshData?.();
                } catch (err) {
                  onToast?.(err instanceof Error ? err.message : "Gift failed");
                } finally {
                  setSubmitting(false);
                }
              }}
              className="h-9 w-full bg-sky-400 disabled:opacity-40 text-black text-xs font-black uppercase cursor-pointer"
            >
              {submitting ? "Sending..." : "Confirm Gift Transfer"}
            </button>
          </div>
          </div>,
          document.body
        )}
    </div>
  );
};
