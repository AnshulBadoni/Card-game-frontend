import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronsLeft,
  ChevronsRight,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../api/client";
import { MediaUrlField } from "./MediaUrlField";
import {
  BotOpponent,
  DialogueTemplateItem,
  FetishItem,
  PersonalityItem,
  PerformerAttributes,
  StoryChapter,
  StoryNode,
  StorySpecialDialogue,
} from "../../types/game";

interface StoryDialogueBuilderProps {
  bots: BotOpponent[];
  fetishes: FetishItem[];
  onRefreshData: () => Promise<void>;
  onToast: (msg: string) => void;
}

type Section = "story" | "battle" | "traits";
type InspectorTab = "line" | "chapter" | "special";
type Trigger = DialogueTemplateItem["trigger"];
type Choice = NonNullable<StoryNode["choices"]>[number];
type NodeType = NonNullable<StoryNode["type"]>;
type Position = NonNullable<StoryNode["speakerPosition"]>;
type Entrance = NonNullable<StoryNode["entranceAnimation"]>;

interface ChapterForm {
  chapterNumber: number;
  title: string;
  subtitle: string;
  thumbnailUrl: string;
  backgroundUrl: string;
  botId: string;
  unlockLevel: number;
  rewardCoins: number;
  rewardExp: number;
  nodes: StoryNode[];
  specialDialogues: StorySpecialDialogue[];
}

/** Space kept free under the editor for the floating bottom nav. */
const BOTTOM_GAP = 14;
const NEW_NODE = "__new__";

const TRIGGERS: { value: Trigger; label: string }[] = [
  { value: "match_start", label: "Match start" },
  { value: "round_win", label: "Round win" },
  { value: "round_loss", label: "Round loss" },
  { value: "round_draw", label: "Round draw" },
  { value: "card_destroyed", label: "Card destroyed" },
  { value: "match_win", label: "Match win" },
  { value: "match_loss", label: "Match loss" },
  { value: "end_story_win", label: "End story (win)" },
  { value: "end_story_loss", label: "End story (loss)" },
];

const STATS: { value: keyof PerformerAttributes; label: string }[] = [
  { value: "face", label: "FACE" },
  { value: "ass", label: "ASS" },
  { value: "kink", label: "KINK" },
  { value: "breasts", label: "BUST" },
  { value: "nasty", label: "NASTY" },
  { value: "pop", label: "POP" },
];

const ENTRANCES: { value: Entrance; label: string }[] = [
  { value: "slide-left", label: "Slide from left" },
  { value: "slide-right", label: "Slide from right" },
  { value: "fade", label: "Fade in" },
  { value: "none", label: "None" },
];

const PLACEHOLDERS = [
  "{bot}", "{playerCard}", "{aiCard}", "{attr}", "{playerVal}", "{aiVal}",
  "{relation_1}", "{relation_2}", "{relation_3}",
  "{relation_1_role}", "{relation_2_role}", "{relation_3_role}",
];

/* ───────── node helpers ───────── */

const nodeType = (n: StoryNode): NodeType => n.type ?? "dialogue";

const outgoing = (n: StoryNode) =>
  nodeType(n) === "end"
    ? []
    : [...(n.autoNextNodeId ? [n.autoNextNodeId] : []), ...(n.choices ?? []).map((c) => c.nextNodeId)];

/** No way forward yet, and allowed to have one. */
const canLink = (n: StoryNode) => nodeType(n) !== "end" && outgoing(n).length === 0;

const defaultEntrance = (p: Position): Entrance =>
  p === "right" ? "slide-right" : p === "center" ? "fade" : "slide-left";

/** Ids of nodes that auto-continue straight into the line below them. */
const linearIds = (nodes: StoryNode[]) => {
  const set = new Set<string>();
  nodes.forEach((n, i) => {
    if (nodes[i + 1] && n.autoNextNodeId === nodes[i + 1].id && !(n.choices ?? []).length) set.add(n.id);
  });
  return set;
};

/** Keep linear lines pointing at whatever is now directly below them. */
const relink = (nodes: StoryNode[], linear: Set<string>) =>
  nodes.map((n, i) => (linear.has(n.id) ? { ...n, autoNextNodeId: nodes[i + 1]?.id ?? "" } : n));

const insertAfter = (nodes: StoryNode[], idx: number, fresh: StoryNode) => {
  const lin = linearIds(nodes);
  const prev = nodes[idx];
  const next = [...nodes];
  next.splice(idx + 1, 0, fresh);
  if (prev) {
    if (lin.has(prev.id)) {
      if (nodeType(fresh) !== "end" && next[idx + 2]) lin.add(fresh.id);
    } else if (canLink(prev)) {
      lin.add(prev.id);
    }
  }
  return relink(next, lin);
};

const moveNode = (nodes: StoryNode[], from: number, to: number) => {
  if (to < 0 || to >= nodes.length) return nodes;
  const lin = linearIds(nodes);
  const last = nodes[nodes.length - 1];
  if (canLink(last)) lin.add(last.id);
  const next = [...nodes];
  const [m] = next.splice(from, 1);
  next.splice(to, 0, m);
  return relink(next, lin);
};

const removeAt = (nodes: StoryNode[], idx: number) => {
  const removedId = nodes[idx].id;
  const lin = linearIds(nodes);
  return relink(nodes.filter((_, i) => i !== idx), lin).map((n) =>
    n.autoNextNodeId === removedId ? { ...n, autoNextNodeId: "" } : n
  );
};

const linkAllInOrder = (nodes: StoryNode[]) =>
  nodes.map((n, i) => (canLink(n) && nodes[i + 1] ? { ...n, autoNextNodeId: nodes[i + 1].id } : n));

const makeNodeId = (list: StoryNode[]) => {
  let i = list.length + 1;
  while (list.some((n) => n.id === `n${i}`)) i++;
  return `n${i}`;
};

const defaultNodes = (speaker: string): StoryNode[] => [
  {
    id: "n1",
    type: "dialogue",
    speaker,
    mood: "confident",
    text: "Welcome to the stage. Ready to test your deck?",
    speakerPosition: "left",
    entranceAnimation: "slide-left",
    autoNextNodeId: "",
    choices: [{ label: "Let's battle!", nextNodeId: "n2", fetish: "any" }],
  },
  {
    id: "n2",
    type: "dialogue",
    speaker,
    mood: "excited",
    text: "Show me your strongest card!",
    speakerPosition: "left",
    entranceAnimation: "none",
    autoNextNodeId: "",
    choices: [],
  },
];

const blankForm = (chapterNumber: number, bot?: BotOpponent): ChapterForm => ({
  chapterNumber,
  title: "",
  subtitle: "",
  thumbnailUrl: "",
  backgroundUrl: "",
  botId: bot?.id ?? "",
  unlockLevel: 1,
  rewardCoins: 150,
  rewardExp: 100,
  nodes: defaultNodes(bot?.name ?? "Rival"),
  specialDialogues: [],
});

const nextChapterNumber = (list: StoryChapter[]) =>
  list.reduce((m, s) => Math.max(m, s.chapterNumber), 0) + 1;

/* ───────── styles (theme variables only) ───────── */

const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg-surface)]";
const fieldBase =
  "w-full min-w-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--accent)]";
const field = `${fieldBase} h-9`;
const area = `${fieldBase} resize-none py-2 leading-relaxed`;
const inline =
  "min-w-0 rounded border border-transparent bg-transparent px-1.5 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition hover:border-[var(--border-subtle)] focus:border-[var(--accent)] focus:bg-[var(--bg-app)]";
const labelCls =
  "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]";
const pane = "flex min-h-0 flex-col border-[var(--border-subtle)] bg-[var(--bg-surface)]";
const paneHead = "flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] px-3";
const btnPrimary = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;
const btnGhost = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-40 ${focus}`;
const iconBtn = `grid h-7 w-7 shrink-0 place-items-center rounded-md text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-30 ${focus}`;
const iconBtnDanger = `grid h-7 w-7 shrink-0 place-items-center rounded-md text-[var(--text-muted)] transition hover:bg-red-500/10 hover:text-red-500 ${focus}`;
const sectionTitle =
  "mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]";

/* ───────── hooks & small components ───────── */

/** Fits the editor between its top edge and the bottom of the window. */
function useFitHeight(bottomGap: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    const calc = () => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(480, window.innerHeight - top - bottomGap));
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, [bottomGap]);
  return { ref, height };
}

const AutoTextarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  (props, ref) => {
    const inner = useRef<HTMLTextAreaElement>(null);
    useImperativeHandle(ref, () => inner.current as HTMLTextAreaElement);
    useLayoutEffect(() => {
      const el = inner.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }, [props.value]);
    return <textarea ref={inner} rows={1} {...props} />;
  }
);
AutoTextarea.displayName = "AutoTextarea";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className={labelCls}>{label}</span>
      {children}
    </label>
  );
}

function Chip({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        strong ? "bg-[var(--accent)] text-[var(--accent-fg)]" : "bg-[var(--bg-hover)] text-[var(--text-secondary)]"
      }`}
    >
      {children}
    </span>
  );
}

function DeleteButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return armed ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setArmed(false);
        onConfirm();
      }}
      className={`h-7 shrink-0 rounded-md bg-red-600 px-2 text-[11px] font-bold text-white hover:bg-red-700 ${focus}`}
    >
      Confirm
    </button>
  ) : (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        setArmed(true);
      }}
      className={iconBtnDanger}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { id: T; label: string; count?: number; warn?: boolean }[];
}) {
  return (
    <div role="tablist" className="flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5">
      {items.map((it) => {
        const active = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.id)}
            className={`flex h-8 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded px-3 text-xs font-semibold transition ${focus} ${
              active
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {it.label}
            {it.count !== undefined && <span className="tabular-nums text-[var(--text-muted)]">{it.count}</span>}
            {it.warn && <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-label="Has issues" />}
          </button>
        );
      })}
    </div>
  );
}

/** Small in-game preview of the selected line. */
function StagePreview({
  node,
  background,
  opponentName,
}: {
  node: StoryNode;
  background: string;
  opponentName?: string;
}) {
  const t = nodeType(node);
  const spriteRef = useRef<HTMLImageElement>(null);
  const [replay, setReplay] = useState(0);
  const pos = node.speakerPosition ?? "left";
  const anim = node.entranceAnimation ?? "slide-left";
  const sprite = t === "dialogue" ? node.speakerImageUrl ?? "" : "";

  useEffect(() => {
    const el = spriteRef.current;
    if (!el || anim === "none" || typeof el.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const from: Keyframe =
      anim === "fade"
        ? { opacity: 0 }
        : { opacity: 0, transform: `translateX(${anim === "slide-left" ? "-60%" : "60%"})` };
    const a = el.animate([from, { opacity: 1, transform: "translateX(0)" }], {
      duration: 450,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
    return () => a.cancel();
  }, [node.id, anim, pos, sprite, replay]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
      {background ? (
        <img src={background} alt="" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span className="absolute left-2 top-2 text-[10px] text-[var(--text-muted)]">No background</span>
      )}

      {sprite && (
        <div
          className={`absolute inset-0 flex items-end px-[6%] ${
            pos === "left" ? "justify-start" : pos === "right" ? "justify-end" : "justify-center"
          }`}
        >
          <img
            ref={spriteRef}
            src={sprite}
            alt=""
            referrerPolicy="no-referrer"
            className="h-[88%] w-auto object-contain object-bottom"
          />
        </div>
      )}

      {t === "dialogue" ? (
        <div className="absolute inset-x-2 bottom-2 rounded bg-black/5 px-2 py-1.5 text-white">
          <div className="truncate text-[10px] font-bold">{node.speaker || "Speaker"}</div>
          <p className="line-clamp-2 text-[11px] leading-snug">{node.text || "…"}</p>
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-black/55 text-white">
          <div className="text-center">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em]">
              {t === "battle" ? "Battle" : "Chapter end"}
            </div>
            {t === "battle" && <div className="text-sm font-black">vs {opponentName ?? "Rival"}</div>}
          </div>
        </div>
      )}

      {sprite && anim !== "none" && (
        <button
          type="button"
          aria-label="Replay entrance"
          title="Replay entrance"
          onClick={() => setReplay((r) => r + 1)}
          className={`absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded bg-black/55 text-white hover:bg-black/75 ${focus}`}
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

const renderTemplate = (text: string) =>
  text.split(/(\{[A-Za-z0-9_]+\})/g).map((part, i) =>
    /^\{[A-Za-z0-9_]+\}$/.test(part) ? (
      <span key={i} className="rounded bg-[var(--bg-hover)] px-1 font-mono text-[0.85em] text-[var(--accent)]">
        {part}
      </span>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );

function TraitPane({
  title,
  description,
  items,
  descPlaceholder,
  descRequired,
  onSave,
  onDelete,
}: {
  title: string;
  description: string;
  items: { id: string; name: string; description: string }[];
  descPlaceholder: string;
  descRequired?: boolean;
  onSave: (id: string | null, data: { name: string; description: string }) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setEditingId(null);
    setName("");
    setDesc("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || (descRequired && !desc.trim())) return;
    setSaving(true);
    const ok = await onSave(editingId, { name: name.trim(), description: desc.trim() });
    setSaving(false);
    if (ok) reset();
  };

  return (
    <section className={`${pane} rounded-lg border`}>
      <header className="shrink-0 border-b border-[var(--border-subtle)] px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold">
          {title}
          <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">{items.length}</span>
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">{description}</p>
      </header>

      <ul className="min-h-0 flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto">
        {items.length === 0 && <li className="p-4 text-xs text-[var(--text-muted)]">Nothing added yet.</li>}
        {items.map((item) => (
          <li
            key={item.id}
            className={`flex items-center gap-2 px-4 py-2.5 ${editingId === item.id ? "bg-[var(--bg-hover)]" : ""}`}
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{item.name}</div>
              {item.description && (
                <div className="truncate text-xs text-[var(--text-secondary)]">{item.description}</div>
              )}
            </div>
            <button
              type="button"
              aria-label={`Edit ${item.name}`}
              onClick={() => {
                setEditingId(item.id);
                setName(item.name);
                setDesc(item.description ?? "");
                nameRef.current?.focus();
              }}
              className={iconBtn}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <DeleteButton
              label={`Delete ${item.name}`}
              onConfirm={() => {
                if (editingId === item.id) reset();
                void onDelete(item.id);
              }}
            />
          </li>
        ))}
      </ul>

      <form onSubmit={submit} className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
        {editingId && (
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
            Editing {items.find((i) => i.id === editingId)?.name}
            <button type="button" onClick={reset} className="hover:text-[var(--text-primary)]">
              Cancel
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <input
            ref={nameRef}
            className={`${field} w-40 shrink-0`}
            aria-label="Name"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className={field}
            aria-label="Description"
            placeholder={descPlaceholder}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <button type="submit" disabled={saving || !name.trim()} className={btnPrimary}>
            {saving ? "Saving…" : editingId ? "Save" : "Add"}
          </button>
        </div>
      </form>
    </section>
  );
}

/* ───────── main ───────── */

export const StoryDialogueBuilder: React.FC<StoryDialogueBuilderProps> = ({
  bots,
  fetishes,
  onRefreshData,
  onToast,
}) => {
  const { ref: rootRef, height } = useFitHeight(BOTTOM_GAP);

  const [section, setSection] = useState<Section>("story");
  const [stories, setStories] = useState<StoryChapter[]>([]);
  const [templates, setTemplates] = useState<DialogueTemplateItem[]>([]);
  const [personalities, setPersonalities] = useState<PersonalityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const initialized = useRef(false);

  /* story editor */
  const [railOpen, setRailOpen] = useState(true);
  const [chapterSearch, setChapterSearch] = useState("");
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [form, setForm] = useState<ChapterForm>(() => blankForm(1, bots[0]));
  const [snapshot, setSnapshot] = useState(() => JSON.stringify(blankForm(1, bots[0])));
  const [selectedIdx, setSelectedIdx] = useState(1);
  const [inspector, setInspector] = useState<InspectorTab>("line");
  const [savingStory, setSavingStory] = useState(false);
  const [draftSpeaker, setDraftSpeaker] = useState(bots[0]?.name ?? "Player");
  const [draftMood, setDraftMood] = useState("neutral");
  const [draftText, setDraftText] = useState("");
  const [specFetish, setSpecFetish] = useState("any");
  const [specPersonality, setSpecPersonality] = useState("any");
  const [specText, setSpecText] = useState("");
  const scriptRef = useRef<HTMLOListElement>(null);
  const focusLine = useRef<string | null>(null);

  /* battle lines */
  const [trigger, setTrigger] = useState<Trigger>("round_win");
  const [personality, setPersonality] = useState("any");
  const [attribute, setAttribute] = useState<"any" | keyof PerformerAttributes>("any");
  const [fetish, setFetish] = useState("any");
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [templateText, setTemplateText] = useState("");
  const [tplSearch, setTplSearch] = useState("");
  const [tplTrigger, setTplTrigger] = useState<"all" | Trigger>("all");
  const [savingTpl, setSavingTpl] = useState(false);
  const tplRef = useRef<HTMLTextAreaElement>(null);

  const dirty = JSON.stringify(form) !== snapshot;
  const rival = bots.find((b) => b.id === form.botId);
  const botName = (id?: string) => bots.find((b) => b.id === (id || form.botId))?.name;

  const applyForm = (next: ChapterForm) => {
    setForm(next);
    setSnapshot(JSON.stringify(next));
    setSelectedIdx(Math.max(0, next.nodes.length - 1));
    setDraftSpeaker(bots.find((b) => b.id === next.botId)?.name ?? next.nodes[0]?.speaker ?? "Player");
  };
  const patch = (p: Partial<ChapterForm>) => setForm((f) => ({ ...f, ...p }));
  const setNodes = (fn: (n: StoryNode[]) => StoryNode[]) => setForm((f) => ({ ...f, nodes: fn(f.nodes) }));

  const loadBuilderData = async (): Promise<StoryChapter[] | null> => {
    try {
      const [sRes, dRes, pRes] = await Promise.all([
        api.admin.listStories(),
        api.dialogue.list(),
        api.dialogue.personalities(),
      ]);
      setStories(sRes.stories);
      setTemplates(dRes.templates);
      setPersonalities(pRes.personalities);
      if (!initialized.current) {
        initialized.current = true;
        applyForm(blankForm(nextChapterNumber(sRes.stories), bots[0]));
      }
      return sRes.stories;
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to load admin data");
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBuilderData();
  }, []);

  useEffect(() => {
    if (!form.botId && bots[0] && !editingStoryId && !dirty) {
      applyForm(blankForm(form.chapterNumber, bots[0]));
    }
  }, [bots]);

  /* ── analysis ── */

  const flow = useMemo(() => {
    const nodes = form.nodes;
    const idxById = new Map<string, number>();
    nodes.forEach((n, i) => {
      if (!idxById.has(n.id)) idxById.set(n.id, i);
    });

    const reached = new Set<number>();
    const queue = nodes.length ? [0] : [];
    while (queue.length) {
      const i = queue.shift() as number;
      if (reached.has(i)) continue;
      reached.add(i);
      for (const id of outgoing(nodes[i])) {
        const j = idxById.get(id);
        if (j !== undefined) queue.push(j);
      }
    }

    const dead = nodes.map((n, i) => canLink(n) && i < nodes.length - 1);
    const deadCount = dead.filter(Boolean).length;

    const issues = nodes.map((n, i) => {
      const out: string[] = [];
      const t = nodeType(n);
      const ch = n.choices ?? [];
      if (t === "dialogue" && !n.text.trim()) out.push("No text");
      if (t !== "end" && n.autoNextNodeId && !idxById.has(n.autoNextNodeId)) out.push("Broken auto link");
      if (t !== "end" && ch.some((c) => !idxById.has(c.nextNodeId))) out.push("Broken choice link");
      if (t !== "end" && ch.some((c) => !c.label.trim())) out.push("Empty choice");
      if (t !== "end" && n.autoNextNodeId && ch.length) out.push("Auto + choices");
      if (t === "battle" && !(n.battleBotId || form.botId)) out.push("No opponent");
      // Dead ends explain unreachable lines, so only flag them once those are fixed.
      if (!reached.has(i) && deadCount === 0) out.push("Unreachable");
      return out;
    });

    return { idxById, dead, deadCount, issues, linear: linearIds(nodes) };
  }, [form.nodes, form.botId]);

  const issueCount = flow.issues.reduce((s, a) => s + a.length, 0) + flow.deadCount;
  const firstIssue = form.nodes.findIndex((_, i) => flow.issues[i].length > 0 || flow.dead[i]);
  const curIdx = Math.min(selectedIdx, Math.max(0, form.nodes.length - 1));
  const node = form.nodes[curIdx];
  const lastIdx = form.nodes.length - 1;

  const speakerOptions = useMemo(() => {
    const names = ["Player", ...bots.map((b) => b.name)];
    const known = new Set(names);
    form.nodes.forEach((n) => {
      if (n.speaker && !names.includes(n.speaker)) names.push(n.speaker);
    });
    return { names, known };
  }, [bots, form.nodes]);

  const quickSpeakers = useMemo(() => {
    const list: string[] = [];
    const push = (s?: string) => s && !list.includes(s) && list.push(s);
    push(rival?.name);
    push("Player");
    [...form.nodes].reverse().forEach((n) => nodeType(n) === "dialogue" && push(n.speaker));
    return list.slice(0, 5);
  }, [form.nodes, rival?.name]);

  const moods = useMemo(
    () => Array.from(new Set(form.nodes.map((n) => (n.mood ?? "").trim()).filter(Boolean))),
    [form.nodes]
  );

  /* keep selected line visible, focus newly inserted line */
  useEffect(() => {
    const root = scriptRef.current;
    if (!root) return;
    if (focusLine.current) {
      root.querySelector<HTMLTextAreaElement>(`[data-line="${focusLine.current}"]`)?.focus();
      focusLine.current = null;
    }
    root.querySelector(`[data-row="${curIdx}"]`)?.scrollIntoView({ block: "nearest" });
  }, [curIdx, form.nodes.length]);

  /* ── line actions ── */

  const updateNode = (idx: number, p: Partial<StoryNode>) =>
    setNodes((ns) => ns.map((n, i) => (i === idx ? { ...n, ...p } : n)));

  const updateChoices = (idx: number, fn: (c: Choice[]) => Choice[]) =>
    setNodes((ns) => ns.map((n, i) => (i === idx ? { ...n, choices: fn(n.choices ?? []) } : n)));

  /** New node that inherits the speaker's last staging so you don't repeat setup. */
  const freshNode = (kind: NodeType, text: string, afterIdx: number, speakerOverride?: string): StoryNode => {
    const speaker =
      kind === "dialogue" ? speakerOverride || draftSpeaker || rival?.name || "Player" : rival?.name ?? "Rival";
    const before = form.nodes.slice(0, afterIdx + 1).reverse();
    const lastSame = before.find((n) => nodeType(n) === "dialogue" && n.speaker === speaker);
    const prev = before[0];
    const position: Position = lastSame?.speakerPosition ?? "left";
    const sameAsPrev = !!prev && nodeType(prev) === "dialogue" && prev.speaker === speaker;
    const lastEntrance = before.find(
      (n) => n.speaker === speaker && n.entranceAnimation && n.entranceAnimation !== "none"
    )?.entranceAnimation;

    return {
      id: makeNodeId(form.nodes),
      type: kind,
      speaker,
      mood: draftMood.trim() || "neutral",
      text,
      speakerPosition: position,
      entranceAnimation: sameAsPrev ? "none" : lastEntrance ?? defaultEntrance(position),
      speakerImageUrl: lastSame?.speakerImageUrl ?? "",
      autoNextNodeId: "",
      choices: [],
      ...(kind === "battle" ? { battleBotId: form.botId } : {}),
    };
  };

  const addFromComposer = (kind: NodeType = "dialogue") => {
    if (kind === "dialogue" && !draftText.trim()) return;
    const fresh = freshNode(kind, kind === "dialogue" ? draftText.trim() : "", curIdx);
    if (kind !== "dialogue") focusLine.current = fresh.id;
    setNodes((ns) => insertAfter(ns, curIdx, fresh));
    setSelectedIdx(curIdx + 1);
    if (kind === "dialogue") setDraftText("");
    else setInspector("line");
  };

  const insertBlankAfter = (idx: number) => {
    const fresh = freshNode("dialogue", "", idx);
    focusLine.current = fresh.id;
    setNodes((ns) => insertAfter(ns, idx, fresh));
    setSelectedIdx(idx + 1);
  };

  const move = (idx: number, dir: -1 | 1) => {
    setNodes((ns) => moveNode(ns, idx, idx + dir));
    setSelectedIdx(idx + dir);
  };

  const removeLine = (idx: number) => {
    if (form.nodes.length <= 1) return;
    setNodes((ns) => removeAt(ns, idx));
    setSelectedIdx(Math.max(0, idx - 1));
  };

  const makeStart = (idx: number) => {
    setNodes((ns) => moveNode(ns, idx, 0));
    setSelectedIdx(0);
  };

  const changeType = (idx: number, kind: NodeType) => {
    const n = form.nodes[idx];
    if (kind === "end" && (n.choices ?? []).length && !window.confirm("End lines can't have choices. Remove them?")) return;
    updateNode(idx, {
      type: kind,
      ...(kind === "battle" && !n.battleBotId ? { battleBotId: form.botId } : {}),
      ...(kind === "end" ? { autoNextNodeId: "", choices: [] } : {}),
    });
  };

  const setPosition = (idx: number, p: Position) => {
    const n = form.nodes[idx];
    const old = n.speakerPosition ?? "left";
    const followDefault = (n.entranceAnimation ?? defaultEntrance(old)) === defaultEntrance(old);
    updateNode(idx, { speakerPosition: p, ...(followDefault ? { entranceAnimation: defaultEntrance(p) } : {}) });
  };

  const addChoice = (idx: number) => {
    const target = form.nodes[idx + 1]?.id ?? form.nodes.find((n) => n.id !== form.nodes[idx].id)?.id ?? form.nodes[idx].id;
    setNodes((ns) =>
      ns.map((n, i) =>
        i === idx
          ? { ...n, autoNextNodeId: "", choices: [...(n.choices ?? []), { label: "", nextNodeId: target, fetish: "any" }] }
          : n
      )
    );
  };

  const branchToNewNode = (idx: number, ci: number) => {
    const fresh = freshNode("dialogue", "", lastIdx);
    focusLine.current = fresh.id;
    setNodes((ns) => [
      ...ns.map((n, i) =>
        i === idx ? { ...n, choices: (n.choices ?? []).map((c, j) => (j === ci ? { ...c, nextNodeId: fresh.id } : c)) } : n
      ),
      fresh,
    ]);
    setSelectedIdx(form.nodes.length);
  };

  const selectLine = (i: number) => {
    setSelectedIdx(i);
    setInspector("line");
  };

  /* ── chapter actions ── */

  const confirmDiscard = () => !dirty || window.confirm("Discard unsaved changes to this chapter?");

  const newChapter = () => {
    if (!confirmDiscard()) return;
    setEditingStoryId(null);
    applyForm(blankForm(nextChapterNumber(stories), bots[0]));
    setInspector("chapter");
  };

  const openChapter = (s: StoryChapter) => {
    if (s.id === editingStoryId || !confirmDiscard()) return;
    const botId = s.botId ?? s.bot?.id ?? bots[0]?.id ?? "";
    setEditingStoryId(s.id);
    applyForm({
      chapterNumber: s.chapterNumber,
      title: s.title,
      subtitle: s.subtitle ?? "",
      thumbnailUrl: s.thumbnailUrl ?? "",
      backgroundUrl: s.backgroundUrl ?? "",
      botId,
      unlockLevel: s.unlockLevel,
      rewardCoins: s.rewardCoins,
      rewardExp: s.rewardExp,
      nodes: s.nodes?.length ? s.nodes : defaultNodes(bots.find((b) => b.id === botId)?.name ?? "Rival"),
      specialDialogues: s.specialDialogues ?? [],
    });
    setInspector("line");
  };

  const saveStory = async () => {
    if (savingStory) return;
    if (!form.title.trim() || !form.subtitle.trim() || !form.botId) {
      setInspector("chapter");
      onToast("Add a title, subtitle and rival before saving.");
      return;
    }
    const empty = form.nodes.findIndex((n) => nodeType(n) === "dialogue" && !n.text.trim());
    if (empty !== -1) {
      selectLine(empty);
      focusLine.current = form.nodes[empty].id;
      onToast(`Line ${form.nodes[empty].id} is empty.`);
      return;
    }
    const payload = {
      ...form,
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      thumbnailUrl: form.thumbnailUrl.trim(),
      backgroundUrl: form.backgroundUrl.trim(),
      nodes: form.nodes.map((n) =>
        nodeType(n) === "battle" ? { ...n, battleBotId: n.battleBotId || form.botId } : n
      ),
      published: true,
    };
    setSavingStory(true);
    try {
      if (editingStoryId) {
        await api.admin.updateStory(editingStoryId, payload);
        setSnapshot(JSON.stringify(form));
        onToast("Chapter saved.");
        await loadBuilderData();
      } else {
        await api.admin.createStory(payload);
        onToast("Chapter published.");
        const list = await loadBuilderData();
        const created = list?.find((s) => s.chapterNumber === payload.chapterNumber && s.title === payload.title);
        if (created) {
          setEditingStoryId(created.id);
          setSnapshot(JSON.stringify(form));
        } else {
          applyForm(blankForm(nextChapterNumber(list ?? stories), bots[0]));
        }
      }
      await onRefreshData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save story");
    } finally {
      setSavingStory(false);
    }
  };

  const deleteStory = async (id: string) => {
    try {
      await api.admin.deleteStory(id);
      const list = await loadBuilderData();
      if (editingStoryId === id) {
        setEditingStoryId(null);
        applyForm(blankForm(nextChapterNumber(list ?? stories), bots[0]));
      }
      await onRefreshData();
      onToast("Chapter deleted.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete story");
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && section === "story") {
        e.preventDefault();
        if (dirty || !editingStoryId) void saveStory();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const addSpecial = () => {
    if (!specText.trim()) return;
    patch({
      specialDialogues: [...form.specialDialogues, { fetish: specFetish, personality: specPersonality, text: specText.trim() }],
    });
    setSpecText("");
  };

  /* ── battle lines ── */

  const resetTpl = () => {
    setEditingTplId(null);
    setTemplateText("");
  };

  const saveTemplate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!templateText.trim() || savingTpl) return;
    const payload = { trigger, personality, attribute, fetish, templateText: templateText.trim() };
    setSavingTpl(true);
    try {
      if (editingTplId) await api.admin.updateDialogue(editingTplId, payload);
      else await api.admin.createDialogue(payload);
      onToast(editingTplId ? "Line updated." : "Line added.");
      resetTpl();
      await loadBuilderData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save dialogue template");
    } finally {
      setSavingTpl(false);
    }
  };

  const editTemplate = (t: DialogueTemplateItem) => {
    setEditingTplId(t.id);
    setTrigger(t.trigger);
    setPersonality(t.personality);
    setAttribute(t.attribute);
    setFetish(t.fetish ?? "any");
    setTemplateText(t.templateText);
    tplRef.current?.focus();
  };

  const deleteTemplate = async (id: string) => {
    try {
      await api.admin.deleteDialogue(id);
      if (editingTplId === id) resetTpl();
      await loadBuilderData();
      onToast("Line deleted.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete template");
    }
  };

  const insertToken = (token: string) => {
    const el = tplRef.current;
    const start = el?.selectionStart ?? templateText.length;
    const end = el?.selectionEnd ?? start;
    setTemplateText(templateText.slice(0, start) + token + templateText.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const triggerCounts = useMemo(() => {
    const m = new Map<string, number>();
    templates.forEach((t) => m.set(t.trigger, (m.get(t.trigger) ?? 0) + 1));
    return m;
  }, [templates]);

  const visibleTemplates = templates.filter((t) => {
    if (tplTrigger !== "all" && t.trigger !== tplTrigger) return false;
    const q = tplSearch.trim().toLowerCase();
    return (
      !q ||
      t.templateText.toLowerCase().includes(q) ||
      t.personality.toLowerCase().includes(q) ||
      (t.fetish ?? "any").toLowerCase().includes(q)
    );
  });

  /* ── traits ── */

  const savePersonality = async (id: string | null, data: { name: string; description: string }) => {
    try {
      if (id) await api.admin.updatePersonality(id, data);
      else await api.admin.createPersonality(data);
      onToast(id ? "Personality updated." : "Personality added.");
      await loadBuilderData();
      return true;
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save personality");
      return false;
    }
  };

  const deletePersonality = async (id: string) => {
    try {
      await api.admin.deletePersonality(id);
      await loadBuilderData();
      onToast("Personality removed.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to remove personality");
    }
  };

  const saveFetish = async (id: string | null, data: { name: string; description: string }) => {
    try {
      if (id) await api.admin.updateFetish(id, data);
      else await api.admin.createFetish(data);
      onToast(id ? "Fetish updated." : "Fetish added.");
      await onRefreshData();
      return true;
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save fetish");
      return false;
    }
  };

  const deleteFetish = async (id: string) => {
    try {
      await api.admin.deleteFetish(id);
      await onRefreshData();
      onToast("Fetish deleted.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete fetish");
    }
  };

  const visibleStories = [...stories]
    .sort((a, b) => a.chapterNumber - b.chapterNumber)
    .filter((s) => {
      const q = chapterSearch.trim().toLowerCase();
      return !q || s.title.toLowerCase().includes(q) || String(s.chapterNumber) === q;
    });

  const triggerLabel = (v: string) => TRIGGERS.find((t) => t.value === v)?.label ?? v;
  const statLabel = (v: string) => STATS.find((s) => s.value === v)?.label ?? v;

  const willAutoLink = !!node && (flow.linear.has(node.id) || canLink(node));

  /* ── one script row (plain function, not a component, so inputs keep focus) ── */

  const renderRow = (n: StoryNode, i: number) => {
    const t = nodeType(n);
    const selected = i === curIdx;
    const ch = n.choices ?? [];
    const isLast = i === lastIdx;
    const nextId = form.nodes[i + 1]?.id;
    const isLinear = flow.linear.has(n.id);
    const autoTarget = n.autoNextNodeId ? flow.idxById.get(n.autoNextNodeId) : undefined;

    return (
      <li key={`${n.id}-${i}`} data-row={i} className="group/row">
        <div
          onClick={() => selectLine(i)}
          onFocusCapture={() => setSelectedIdx(i)}
          className={`flex gap-3 rounded-md border px-2 py-1.5 transition ${
            t !== "dialogue" ? "bg-[var(--bg-elevated)]" : ""
          } ${
            selected
              ? "border-[var(--accent)] bg-[var(--bg-surface)]"
              : "border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)]"
          }`}
        >
          {/* gutter */}
          <div className="flex w-10 shrink-0 flex-col items-center gap-1 pt-1">
            {t === "dialogue" && n.speakerImageUrl && (
              <img
                src={n.speakerImageUrl}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded object-cover object-top"
              />
            )}
            <span className="rounded bg-[var(--bg-hover)] px-1.5 font-mono text-[11px] font-semibold">{n.id}</span>
            {i === 0 && <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--accent)]">Start</span>}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              {t === "dialogue" && (
                <>
                  <select
                    aria-label={`Speaker for ${n.id}`}
                    className={`${inline} h-7 w-40 cursor-pointer text-sm font-semibold`}
                    value={n.speaker}
                    onChange={(e) => updateNode(i, { speaker: e.target.value })}
                  >
                    {speakerOptions.names.map((s) => (
                      <option key={s} value={s}>
                        {s}
                        {speakerOptions.known.has(s) ? "" : " (custom)"}
                      </option>
                    ))}
                  </select>
                  <input
                    list="sb-moods"
                    aria-label={`Mood for ${n.id}`}
                    placeholder="mood"
                    className={`${inline} h-7 w-28 text-xs text-[var(--text-secondary)]`}
                    value={n.mood ?? ""}
                    onChange={(e) => updateNode(i, { mood: e.target.value })}
                  />
                </>
              )}
              {t === "battle" && (
                <>
                  <Chip strong>Battle</Chip>
                  <span className="pl-1 text-xs text-[var(--text-secondary)]">vs</span>
                  <select
                    aria-label={`Opponent for ${n.id}`}
                    className={`${inline} h-7 w-44 cursor-pointer text-sm font-semibold`}
                    value={n.battleBotId || form.botId}
                    onChange={(e) => updateNode(i, { battleBotId: e.target.value })}
                  >
                    {bots.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </>
              )}
              {t === "end" && <Chip strong>End of chapter</Chip>}

              <div className="ml-auto flex items-center opacity-0 transition group-hover/row:opacity-100 focus-within:opacity-100">
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={(e) => { e.stopPropagation(); move(i, -1); }} className={iconBtn}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" aria-label="Move down" disabled={isLast} onClick={(e) => { e.stopPropagation(); move(i, 1); }} className={iconBtn}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                {form.nodes.length > 1 && <DeleteButton label={`Delete ${n.id}`} onConfirm={() => removeLine(i)} />}
              </div>
            </div>

            <AutoTextarea
              data-line={n.id}
              aria-label={`Line ${n.id}`}
              placeholder={
                t === "dialogue" ? "Write the line…" : t === "battle" ? "Intro line before the battle (optional)" : "Closing line (optional)"
              }
              className={`${inline} block w-full resize-none py-1 text-sm leading-relaxed`}
              value={n.text}
              onChange={(e) => updateNode(i, { text: e.target.value })}
            />

            {/* connection */}
            {t !== "end" &&
              (flow.dead[i] ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateNode(i, { autoNextNodeId: nextId });
                  }}
                  className="mx-1.5 mt-0.5 rounded bg-red-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-red-500 hover:bg-red-500/20"
                >
                  Stops here · continue to {nextId}
                </button>
              ) : outgoing(n).length === 0 && isLast ? (
                <div className="px-1.5 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Chapter ends here
                </div>
              ) : (
                !isLinear && (
                  <div className="flex flex-wrap gap-1 px-1.5 pt-0.5">
                    {n.autoNextNodeId && (
                      <button
                        type="button"
                        disabled={autoTarget === undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (autoTarget !== undefined) selectLine(autoTarget);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[11px] hover:border-[var(--accent)]"
                      >
                        Auto
                        <span className={`font-mono font-semibold ${autoTarget === undefined ? "text-red-500" : "text-[var(--accent)]"}`}>
                          → {n.autoNextNodeId}
                        </span>
                      </button>
                    )}
                    {ch.map((c, ci) => {
                      const target = flow.idxById.get(c.nextNodeId);
                      return (
                        <button
                          key={ci}
                          type="button"
                          disabled={target === undefined}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (target !== undefined) selectLine(target);
                          }}
                          className="inline-flex max-w-full items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] px-1.5 py-0.5 text-[11px] hover:border-[var(--accent)]"
                        >
                          <span className="truncate">{c.label || <em className="text-[var(--text-muted)]">Empty</em>}</span>
                          {c.fetish && c.fetish !== "any" && <span className="text-[var(--text-muted)]">· {c.fetish}</span>}
                          <span className={`font-mono font-semibold ${target === undefined ? "text-red-500" : "text-[var(--accent)]"}`}>
                            → {c.nextNodeId}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )
              ))}

            {flow.issues[i].length > 0 && (
              <div className="flex flex-wrap gap-1 px-1.5 pt-1">
                {flow.issues[i].map((x) => (
                  <span key={x} className="rounded bg-red-500/10 px-1 text-[10px] font-semibold text-red-500">{x}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* insert between */}
        <div className="relative h-2">
          <button
            type="button"
            onClick={() => insertBlankAfter(i)}
            className={`absolute left-1/2 top-1/2 z-10 inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)] opacity-0 shadow-sm transition hover:text-[var(--accent)] group-hover/row:opacity-100 focus-visible:opacity-100 ${focus}`}
          >
            <Plus className="h-3 w-3" />
            Insert line
          </button>
        </div>
      </li>
    );
  };

  /* ───────── render ───────── */

  return (
    <div ref={rootRef} style={{ height }} className="flex min-h-0 flex-col gap-2 text-[var(--text-primary)]">
      <datalist id="sb-moods">{moods.map((m) => <option key={m} value={m} />)}</datalist>

      <div className="w-full max-w-[560px] shrink-0">
        <Segmented
          value={section}
          onChange={setSection}
          items={[
            { id: "story", label: "Story chapters", count: stories.length },
            { id: "battle", label: "Battle lines", count: templates.length },
            { id: "traits", label: "Personalities & fetishes", count: personalities.length + fetishes.length },
          ]}
        />
      </div>

      {/* ═════════ STORY ═════════ */}
      {section === "story" && (
        <div className="flex min-h-0 flex-1 overflow-hidden rounded-lg border border-[var(--border-subtle)]">
          {/* Chapter rail */}
          <aside className={`${pane} shrink-0 border-r transition-[width] ${railOpen ? "w-56" : "w-14"}`}>
            <div className={paneHead}>
              {railOpen && (
                <input
                  className={field}
                  placeholder="Search"
                  aria-label="Search chapters"
                  value={chapterSearch}
                  onChange={(e) => setChapterSearch(e.target.value)}
                />
              )}
              <button
                type="button"
                onClick={() => setRailOpen((o) => !o)}
                aria-label={railOpen ? "Collapse chapter list" : "Expand chapter list"}
                className={iconBtn}
              >
                {railOpen ? <ChevronsLeft className="h-4 w-4" /> : <ChevronsRight className="h-4 w-4" />}
              </button>
            </div>

            <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {loading && railOpen && <li className="p-2 text-xs text-[var(--text-muted)]">Loading…</li>}
              {!loading && railOpen && visibleStories.length === 0 && (
                <li className="p-2 text-xs text-[var(--text-muted)]">{stories.length ? "No matches." : "No chapters yet."}</li>
              )}
              {visibleStories.map((s) => {
                const active = editingStoryId === s.id;
                return (
                  <li key={s.id} className={`group relative flex items-center rounded-md ${active ? "bg-[var(--bg-hover)]" : "hover:bg-[var(--bg-hover)]"}`}>
                    {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[var(--accent)]" />}
                    <button
                      type="button"
                      title={s.title}
                      onClick={() => openChapter(s)}
                      className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-md py-2 ${railOpen ? "pl-3" : "justify-center"} ${focus}`}
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded bg-[var(--bg-elevated)] text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                        {s.chapterNumber}
                      </span>
                      {railOpen && (
                        <span className="min-w-0 text-left">
                          <span className="block truncate text-sm font-semibold">{s.title}</span>
                          <span className="block truncate text-[11px] text-[var(--text-muted)]">
                            Lv {s.unlockLevel} · {s.nodes?.length ?? 0} lines
                          </span>
                        </span>
                      )}
                    </button>
                    {railOpen && (
                      <span className="pr-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                        <DeleteButton label={`Delete chapter ${s.chapterNumber}`} onConfirm={() => void deleteStory(s.id)} />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="shrink-0 border-t border-[var(--border-subtle)] p-2">
              <button type="button" onClick={newChapter} title="New chapter" className={`${btnGhost} w-full ${railOpen ? "" : "px-0"}`}>
                <Plus className="h-3.5 w-3.5" />
                {railOpen && "New chapter"}
              </button>
            </div>
          </aside>

          {/* Script */}
          <section className="flex min-w-0 flex-1 flex-col bg-[var(--bg-app)]">
            <div className={`${paneHead} bg-[var(--bg-surface)]`}>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{form.title.trim() || "Untitled chapter"}</div>
                <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                  <span>{editingStoryId ? `Chapter ${form.chapterNumber}` : "New chapter"} · {form.nodes.length} lines</span>
                  <span className={`h-1.5 w-1.5 rounded-full ${dirty ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"}`} />
                  <span>{dirty ? "Unsaved" : editingStoryId ? "Saved" : "Draft"}</span>
                  {issueCount > 0 && (
                    <button
                      type="button"
                      onClick={() => firstIssue >= 0 && selectLine(firstIssue)}
                      className="inline-flex items-center gap-1 font-semibold text-red-500 hover:underline"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {issueCount} issue{issueCount === 1 ? "" : "s"}
                    </button>
                  )}
                </div>
              </div>
              {dirty && (
                <button type="button" onClick={() => setForm(JSON.parse(snapshot) as ChapterForm)} className={btnGhost}>
                  Discard
                </button>
              )}
              <button
                type="button"
                onClick={() => void saveStory()}
                disabled={savingStory || (!!editingStoryId && !dirty)}
                title="Ctrl/⌘ + S"
                className={btnPrimary}
              >
                {savingStory ? "Saving…" : editingStoryId ? "Save" : "Publish"}
              </button>
            </div>

            {flow.deadCount > 0 && (
              <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border-subtle)] bg-red-500/5 px-3 py-2 text-xs">
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                <span className="min-w-0 flex-1">
                  {flow.deadCount} line{flow.deadCount === 1 ? "" : "s"} stop the conversation early. Players never see what comes after.
                </span>
                <button type="button" onClick={() => setNodes(linkAllInOrder)} className={`${btnPrimary} h-8`}>
                  Link in order
                </button>
              </div>
            )}

            <ol ref={scriptRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
              {form.nodes.map(renderRow)}
            </ol>

            {/* Composer */}
            <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <span>
                  Adding after <span className="font-mono font-semibold text-[var(--text-primary)]">{node?.id}</span>
                  {!willAutoLink && (
                    <span className="text-[var(--text-muted)]">
                      {" "}· {node && nodeType(node) === "end" ? "it's an End line" : "it branches"}, so the new line won't be linked automatically
                    </span>
                  )}
                </span>
                {curIdx !== lastIdx && (
                  <button type="button" onClick={() => setSelectedIdx(lastIdx)} className="font-semibold text-[var(--accent)] hover:underline">
                    Go to end
                  </button>
                )}
                <span className="ml-auto flex flex-wrap gap-1">
                  {quickSpeakers.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDraftSpeaker(s)}
                      className={`rounded px-1.5 py-0.5 text-[11px] font-semibold transition ${focus} ${
                        draftSpeaker === s
                          ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </span>
              </div>
              <div className="flex items-end gap-2">
                <select
                  aria-label="Speaker"
                  className={`${field} w-36 shrink-0`}
                  value={draftSpeaker}
                  onChange={(e) => setDraftSpeaker(e.target.value)}
                >
                  {!speakerOptions.names.includes(draftSpeaker) && <option value={draftSpeaker}>{draftSpeaker}</option>}
                  {speakerOptions.names.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input list="sb-moods" aria-label="Mood" className={`${field} w-24 shrink-0`} placeholder="Mood" value={draftMood} onChange={(e) => setDraftMood(e.target.value)} />
                <AutoTextarea
                  aria-label="Next line"
                  className={`${area} max-h-32 min-h-9 py-1.5`}
                  placeholder="Write the next line… Enter to add · Shift+Enter for new line"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      addFromComposer("dialogue");
                    }
                  }}
                />
                <button type="button" onClick={() => addFromComposer("dialogue")} disabled={!draftText.trim()} className={btnPrimary}>
                  Add
                </button>
                <button type="button" onClick={() => addFromComposer("battle")} title="Insert a battle" className={btnGhost}>
                  Battle
                </button>
                <button type="button" onClick={() => addFromComposer("end")} title="Insert an end" className={btnGhost}>
                  End
                </button>
              </div>
            </div>
          </section>

          {/* Inspector */}
          <aside className={`${pane} w-[340px] shrink-0 border-l`}>
            <div className="shrink-0 border-b border-[var(--border-subtle)] p-2">
              <Segmented
                value={inspector}
                onChange={setInspector}
                items={[
                  { id: "line", label: "Line", warn: !!node && (flow.issues[curIdx]?.length > 0 || flow.dead[curIdx]) },
                  { id: "chapter", label: "Chapter" },
                  { id: "special", label: "Special", count: form.specialDialogues.length },
                ]}
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {inspector === "line" && node && (() => {
                const t = nodeType(node);
                const ch = node.choices ?? [];
                const both = !!node.autoNextNodeId && ch.length > 0;
                return (
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[var(--bg-hover)] px-1.5 py-0.5 font-mono text-xs font-bold">{node.id}</span>
                      <span className="min-w-0 truncate text-xs text-[var(--text-secondary)]">
                        {t === "dialogue" ? node.speaker : t === "battle" ? `Battle vs ${botName(node.battleBotId) ?? "rival"}` : "End"}
                      </span>
                      {curIdx !== 0 && (
                        <button type="button" onClick={() => makeStart(curIdx)} className={`${btnGhost} ml-auto h-7 px-2`}>
                          Make start
                        </button>
                      )}
                    </div>

                    <StagePreview
                      node={node}
                      background={node.sceneImageUrl || form.backgroundUrl}
                      opponentName={botName(node.battleBotId)}
                    />

                    <div>
                      <div className={sectionTitle}>Type</div>
                      <Segmented
                        value={t}
                        onChange={(v) => changeType(curIdx, v)}
                        items={[
                          { id: "dialogue" as NodeType, label: "Dialogue" },
                          { id: "battle" as NodeType, label: "Battle" },
                          { id: "end" as NodeType, label: "End" },
                        ]}
                      />
                      {t === "battle" && (
                        <div className="mt-2">
                          <Field label="Opponent">
                            <select className={field} value={node.battleBotId || form.botId} onChange={(e) => updateNode(curIdx, { battleBotId: e.target.value })}>
                              {bots.map((b) => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                              ))}
                            </select>
                          </Field>
                        </div>
                      )}
                    </div>

                    {t !== "end" && (
                      <div>
                        <div className={sectionTitle}>{t === "battle" ? "After the battle" : "After this line"}</div>
                        <select
                          aria-label="Continue to"
                          className={field}
                          value={node.autoNextNodeId ?? ""}
                          onChange={(e) => updateNode(curIdx, { autoNextNodeId: e.target.value })}
                        >
                          <option value="">
                            {ch.length ? "Show player choices" : curIdx === lastIdx ? "End chapter" : "Stop here"}
                          </option>
                          {form.nodes.map((target, j) =>
                            j === curIdx ? null : (
                              <option key={target.id} value={target.id}>
                                Continue → {target.id}
                                {j === curIdx + 1 ? " (next line)" : target.text ? ` · ${target.text.slice(0, 20)}` : ""}
                              </option>
                            )
                          )}
                        </select>

                        {both && (
                          <div className="mt-2 rounded-md border border-red-500/30 bg-red-500/5 p-2 text-[11px]">
                            <p className="text-red-500">Auto-continue and choices are both set. Pick one.</p>
                            <div className="mt-1.5 flex gap-1.5">
                              <button type="button" onClick={() => updateNode(curIdx, { autoNextNodeId: "" })} className={`${btnGhost} h-7 flex-1 px-2`}>
                                Use choices
                              </button>
                              <button type="button" onClick={() => updateNode(curIdx, { choices: [] })} className={`${btnGhost} h-7 flex-1 px-2`}>
                                Clear choices
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="mt-3 flex items-center justify-between">
                          <span className={`${labelCls} mb-0`}>Player choices</span>
                          <button type="button" onClick={() => addChoice(curIdx)} className="text-xs font-semibold text-[var(--accent)] hover:underline">
                            + Choice
                          </button>
                        </div>
                        {ch.length === 0 && (
                          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                            Continue automatically, or add choices so the player picks a path.
                          </p>
                        )}

                        <div className="mt-2 flex flex-col gap-2">
                          {ch.map((choice, ci) => {
                            const exists = flow.idxById.has(choice.nextNodeId);
                            return (
                              <div key={ci} className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2">
                                <div className="flex gap-1.5">
                                  <input
                                    className={field}
                                    aria-label="Choice text"
                                    placeholder="What the player says"
                                    value={choice.label}
                                    onChange={(e) => updateChoices(curIdx, (c) => c.map((it, i) => (i === ci ? { ...it, label: e.target.value } : it)))}
                                  />
                                  <button
                                    type="button"
                                    aria-label="Remove choice"
                                    onClick={() => updateChoices(curIdx, (c) => c.filter((_, i) => i !== ci))}
                                    className={iconBtnDanger}
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                                  <select
                                    aria-label="Leads to"
                                    className={`${field} ${exists ? "" : "border-red-500 text-red-500"}`}
                                    value={choice.nextNodeId}
                                    onChange={(e) => {
                                      if (e.target.value === NEW_NODE) return branchToNewNode(curIdx, ci);
                                      updateChoices(curIdx, (c) => c.map((it, i) => (i === ci ? { ...it, nextNodeId: e.target.value } : it)));
                                    }}
                                  >
                                    {!exists && <option value={choice.nextNodeId}>Missing: {choice.nextNodeId}</option>}
                                    {form.nodes.map((target) => (
                                      <option key={target.id} value={target.id}>
                                        → {target.id}{target.text ? ` · ${target.text.slice(0, 20)}` : ""}
                                      </option>
                                    ))}
                                    <option value={NEW_NODE}>+ New line at end…</option>
                                  </select>
                                  <select
                                    aria-label="Who sees this choice"
                                    className={field}
                                    value={choice.fetish ?? "any"}
                                    onChange={(e) => updateChoices(curIdx, (c) => c.map((it, i) => (i === ci ? { ...it, fetish: e.target.value } : it)))}
                                  >
                                    <option value="any">Everyone</option>
                                    {fetishes.map((f) => (
                                      <option key={f.id} value={f.name}>{f.name} only</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {t === "dialogue" && (
                      <div>
                        <div className={sectionTitle}>Staging</div>
                        <Segmented
                          value={(node.speakerPosition ?? "left") as Position}
                          onChange={(p) => setPosition(curIdx, p)}
                          items={[
                            { id: "left" as Position, label: "Left" },
                            { id: "center" as Position, label: "Center" },
                            { id: "right" as Position, label: "Right" },
                          ]}
                        />
                        <div className="mt-2">
                          <Field label="Entrance">
                            <select
                              className={field}
                              value={node.entranceAnimation ?? "slide-left"}
                              onChange={(e) => updateNode(curIdx, { entranceAnimation: e.target.value as Entrance })}
                            >
                              {ENTRANCES.map((en) => (
                                <option key={en.value} value={en.value}>{en.label}</option>
                              ))}
                            </select>
                          </Field>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col gap-3">
                      <div className={`${sectionTitle} mb-0`}>Images</div>
                      {t === "dialogue" && (
                        <MediaUrlField
                          label="Character sprite / expression"
                          kind="image"
                          value={node.speakerImageUrl ?? ""}
                          onChange={(v) => updateNode(curIdx, { speakerImageUrl: v })}
                        />
                      )}
                      <MediaUrlField
                        label="Scene background"
                        kind="image"
                        value={node.sceneImageUrl ?? ""}
                        onChange={(v) => updateNode(curIdx, { sceneImageUrl: v })}
                      />
                    </div>
                  </div>
                );
              })()}

              {inspector === "chapter" && (
                <div className="flex flex-col gap-3">
                  <Field label="Title">
                    <input className={field} value={form.title} placeholder="Chapter title" onChange={(e) => patch({ title: e.target.value })} />
                  </Field>
                  <Field label="Subtitle / scene summary">
                    <input className={field} value={form.subtitle} placeholder="One line about the scene" onChange={(e) => patch({ subtitle: e.target.value })} />
                  </Field>
                  <Field label="Rival">
                    <select className={field} value={form.botId} onChange={(e) => patch({ botId: e.target.value })}>
                      {bots.length === 0 && <option value="">No rivals available</option>}
                      {bots.map((b) => (
                        <option key={b.id} value={b.id}>{b.name} ({b.personality})</option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Chapter #">
                      <input type="number" min={1} className={field} value={form.chapterNumber} onChange={(e) => patch({ chapterNumber: Number(e.target.value) })} />
                    </Field>
                    <Field label="Unlock level">
                      <input type="number" min={1} className={field} value={form.unlockLevel} onChange={(e) => patch({ unlockLevel: Number(e.target.value) })} />
                    </Field>
                    <Field label="Gold reward">
                      <input type="number" min={0} className={field} value={form.rewardCoins} onChange={(e) => patch({ rewardCoins: Number(e.target.value) })} />
                    </Field>
                    <Field label="EXP reward">
                      <input type="number" min={0} className={field} value={form.rewardExp} onChange={(e) => patch({ rewardExp: Number(e.target.value) })} />
                    </Field>
                  </div>
                  <MediaUrlField label="Thumbnail" kind="image" value={form.thumbnailUrl} onChange={(v) => patch({ thumbnailUrl: v })} />
                  <MediaUrlField label="Background" kind="image" value={form.backgroundUrl} onChange={(v) => patch({ backgroundUrl: v })} />
                </div>
              )}

              {inspector === "special" && (
                <div className="flex flex-col gap-3">
                  <p className="text-xs text-[var(--text-secondary)]">Shown when the player's fetish and the rival's personality match.</p>
                  <div className="flex flex-col gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <select className={field} aria-label="Fetish" value={specFetish} onChange={(e) => setSpecFetish(e.target.value)}>
                        <option value="any">Any fetish</option>
                        {fetishes.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
                      </select>
                      <select className={field} aria-label="Personality" value={specPersonality} onChange={(e) => setSpecPersonality(e.target.value)}>
                        <option value="any">Any personality</option>
                        {personalities.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      className={area}
                      placeholder="Special line… Enter to add"
                      value={specText}
                      onChange={(e) => setSpecText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          addSpecial();
                        }
                      }}
                    />
                    <button type="button" onClick={addSpecial} disabled={!specText.trim()} className={btnPrimary}>
                      Add line
                    </button>
                  </div>
                  {form.specialDialogues.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">No special lines yet.</p>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {form.specialDialogues.map((sd, i) => (
                        <li key={i} className="flex items-start gap-2 rounded-md border border-[var(--border-subtle)] p-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap gap-1">
                              <Chip>{sd.fetish === "any" ? "Any fetish" : sd.fetish}</Chip>
                              <Chip>{sd.personality === "any" ? "Any personality" : sd.personality}</Chip>
                            </div>
                            <p className="mt-1 text-sm">{sd.text}</p>
                          </div>
                          <button
                            type="button"
                            aria-label="Remove line"
                            onClick={() => patch({ specialDialogues: form.specialDialogues.filter((_, j) => j !== i) })}
                            className={iconBtnDanger}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ═════════ BATTLE LINES ═════════ */}
      {section === "battle" && (
        <div className="flex min-h-0 flex-1 overflow-hidden rounded-lg border border-[var(--border-subtle)]">
          <aside className={`${pane} w-52 shrink-0 border-r`}>
            <div className={paneHead}>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">Triggers</span>
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto p-1.5">
              {[{ value: "all" as const, label: "All lines" }, ...TRIGGERS].map((t) => {
                const active = tplTrigger === t.value;
                const count = t.value === "all" ? templates.length : triggerCounts.get(t.value) ?? 0;
                return (
                  <li key={t.value}>
                    <button
                      type="button"
                      onClick={() => {
                        setTplTrigger(t.value);
                        if (t.value !== "all" && !editingTplId) setTrigger(t.value);
                      }}
                      className={`flex h-9 w-full items-center justify-between rounded-md px-3 text-sm transition ${focus} ${
                        active ? "bg-[var(--bg-hover)] font-semibold" : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      {t.label}
                      <span className="text-xs tabular-nums text-[var(--text-muted)]">{count}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <section className="flex min-w-0 flex-1 flex-col bg-[var(--bg-surface)]">
            <div className={paneHead}>
              <input className={field} placeholder="Search lines" aria-label="Search lines" value={tplSearch} onChange={(e) => setTplSearch(e.target.value)} />
              <span className="shrink-0 text-xs tabular-nums text-[var(--text-muted)]">{visibleTemplates.length} lines</span>
            </div>

            <ul className="min-h-0 flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto">
              {visibleTemplates.length === 0 && (
                <li className="p-4 text-xs text-[var(--text-muted)]">{templates.length ? "No lines match." : "No battle lines yet. Write one below."}</li>
              )}
              {visibleTemplates.map((t) => (
                <li key={t.id} className={`flex items-start gap-2 px-4 py-2.5 ${editingTplId === t.id ? "bg-[var(--bg-hover)]" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap gap-1">
                      {tplTrigger === "all" && <Chip strong>{triggerLabel(t.trigger)}</Chip>}
                      {t.personality !== "any" && <Chip>{t.personality}</Chip>}
                      {t.attribute !== "any" && <Chip>{statLabel(t.attribute)}</Chip>}
                      {t.fetish && t.fetish !== "any" && <Chip>{t.fetish}</Chip>}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed">{renderTemplate(t.templateText)}</p>
                  </div>
                  <button type="button" aria-label="Edit line" onClick={() => editTemplate(t)} className={iconBtn}>
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <DeleteButton label="Delete line" onConfirm={() => void deleteTemplate(t.id)} />
                </li>
              ))}
            </ul>

            <form onSubmit={saveTemplate} className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <select className={`${field} w-40`} aria-label="Trigger" value={trigger} onChange={(e) => setTrigger(e.target.value as Trigger)}>
                  {TRIGGERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <select className={`${field} w-36`} aria-label="Personality" value={personality} onChange={(e) => setPersonality(e.target.value)}>
                  <option value="any">Any personality</option>
                  {personalities.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
                <select className={`${field} w-28`} aria-label="Stat" value={attribute} onChange={(e) => setAttribute(e.target.value as "any" | keyof PerformerAttributes)}>
                  <option value="any">Any stat</option>
                  {STATS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <select className={`${field} w-36`} aria-label="Fetish" value={fetish} onChange={(e) => setFetish(e.target.value)}>
                  <option value="any">Any fetish</option>
                  {fetishes.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
                </select>
                {editingTplId && (
                  <span className="ml-auto flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    Editing line
                    <button type="button" onClick={resetTpl} className="text-[var(--text-primary)] hover:underline">Cancel</button>
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <textarea
                  ref={tplRef}
                  rows={2}
                  className={area}
                  placeholder="{playerCard} crushes {bot} on {attr} ({playerVal} vs {aiVal})! · Enter to save"
                  value={templateText}
                  onChange={(e) => setTemplateText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void saveTemplate();
                    }
                  }}
                />
                <button type="submit" disabled={savingTpl || !templateText.trim()} className={`${btnPrimary} h-auto`}>
                  {savingTpl ? "Saving…" : editingTplId ? "Save" : "Add"}
                </button>
              </div>
              <div className="mt-2 flex gap-1 overflow-x-auto pb-0.5">
                {PLACEHOLDERS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => insertToken(p)}
                    className={`shrink-0 rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] ${focus}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ═════════ TRAITS ═════════ */}
      {section === "traits" && (
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
          <TraitPane
            title="Personalities"
            description="Rival temperaments used to match battle and story lines."
            items={personalities}
            descPlaceholder="Short description"
            onSave={savePersonality}
            onDelete={deletePersonality}
          />
          <TraitPane
            title="Fetishes"
            description="Player preferences that unlock matching choices and lines."
            items={fetishes}
            descPlaceholder="Description shown to players"
            descRequired
            onSave={saveFetish}
            onDelete={deleteFetish}
          />
        </div>
      )}
    </div>
  );
};
