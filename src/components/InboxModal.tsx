import React, { useEffect, useState } from "react";
import { Check, Clock3, Gift, Mail, Sparkles, X } from "lucide-react";
import { api, InboxItem } from "../api/client";
import { UserProfile } from "../types/game";

interface Props {
  onClose: () => void;
  onUserUpdated: (user: UserProfile, message?: string) => void;
  onCountChange: (count: number) => void;
  onToast: (message: string) => void;
}
const rewardText = (item: InboxItem) => item.rewards.map((r) =>
  `${r.quantity.toLocaleString()} ${r.type === "gold" ? "G" : r.type.toUpperCase()}`
).join(" · ");

export const InboxModal: React.FC<Props> = ({ onClose, onUserUpdated, onCountChange, onToast }) => {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState("");
  const load = async () => {
    try {
      const result = await api.inbox.list();
      setItems(result.notifications);
      onCountChange(result.unreadCount);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Unable to load inbox");
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const markRead = async (item: InboxItem) => {
    if (item.readAt) return;
    try {
      await api.inbox.markRead(item.id);
      setItems(old => old.map(n => n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n));
      onCountChange(Math.max(0, items.filter(n => !n.readAt).length - 1));
    } catch { /* read state is non-critical */ }
  };
  const claim = async (item: InboxItem) => {
    setClaiming(item.id);
    try {
      const result = await api.inbox.claim(item.id);
      setItems(old => old.map(n => n.id === item.id ? result.notification : n));
      onUserUpdated(result.user, "Season launch gift claimed!");
      onToast("Your season gift has been added to your account.");
      await load();
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Unable to claim gift");
    } finally { setClaiming(""); }
  };
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label="Inbox" className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111419] shadow-2xl">
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)]"><Mail size={19}/></div><div><h2 className="text-lg font-black text-white">Inbox</h2><p className="text-xs text-zinc-500">Club announcements and gifts</p></div></div>
          <button onClick={onClose} aria-label="Close inbox" className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"><X size={18}/></button>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {loading ? <p className="py-12 text-center text-sm text-zinc-500">Loading inbox…</p> : items.length === 0 ? <div className="py-14 text-center"><Mail className="mx-auto mb-3 text-zinc-600" size={30}/><p className="font-bold text-white">You're all caught up</p><p className="mt-1 text-xs text-zinc-500">New season announcements will appear here.</p></div> : items.map(item => (
            <article key={item.id} onClick={() => void markRead(item)} onMouseEnter={() => void markRead(item)} className={`rounded-xl border p-4 ${item.readAt ? "border-white/[0.07] bg-white/[0.02]" : "border-[var(--accent)]/25 bg-[var(--accent)]/[0.035]"}`}>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-[var(--accent)]">{item.kind === "season_launch" ? <Sparkles size={17}/> : <Mail size={17}/>}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold text-white">{item.title}</h3><span className="inline-flex items-center gap-1 text-[10px] text-zinc-500"><Clock3 size={11}/>{new Date(item.createdAt).toLocaleString()}</span></div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{item.message}</p>
                  {item.gifUrl && <img src={item.gifUrl} alt="Announcement animation" loading="lazy" className="mt-3 max-h-64 w-full rounded-lg border border-white/10 object-contain bg-black/20" />}
                  {item.rewards.length > 0 && <div className="mt-3 rounded-lg border border-white/[0.07] bg-black/20 p-3"><div className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-zinc-500"><Gift size={12}/> Included gift</div><p className="text-sm font-bold text-white">{rewardText(item)}</p></div>}
                  {item.rewards.length > 0 && <button disabled={Boolean(item.claimedAt) || claiming === item.id} onClick={() => void claim(item)} className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-xs font-black text-[var(--accent-fg)] disabled:cursor-not-allowed disabled:opacity-45">{item.claimedAt ? <><Check size={14}/> Gift claimed</> : claiming === item.id ? "Claiming…" : <><Gift size={14}/> Claim gift</>}</button>}
                </div>
              </div>
            </article>
          ))}
        </div>
        <footer className="flex justify-end border-t border-white/[0.07] px-5 py-3"><button onClick={onClose} className="rounded-lg bg-white/[0.07] px-4 py-2 text-xs font-bold text-white hover:bg-white/10">Close</button></footer>
      </section>
    </div>
  );
};
