import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Swords,
  X,
} from "lucide-react";
import { API_BASE } from "../api/client";
import type { BotOpponent, StoryChapter } from "../types/game";

interface StoryScreenProps {
  stories: StoryChapter[];
  playerLevel: number;
  selectedFetish?: string;
  onStartStoryBattle: (story: StoryChapter, bot: BotOpponent) => void;
  onCompleteStory: (storyId: string) => void;
}

type StoryNode = StoryChapter["nodes"][number];

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

const QUIET =
  `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-sm ` +
  `px-2 text-xs font-medium text-zinc-300 hover:text-white ` +
  `disabled:cursor-default disabled:opacity-35 ${FOCUS}`;

const PRIMARY =
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-md ` +
  `bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-fg)] ` +
  `enabled:hover:brightness-105 disabled:opacity-50 ${FOCUS}`;

/*
  Optional local art, discovered by Vite. No new StoryChapter fields needed.

  src/assets/story/<story.id>/background.webp
  src/assets/story/<story.id>/scenes/<node.id>.webp
  src/assets/story/<story.id>/cast/<speaker>.png
  src/assets/story/<story.id>/cast/<speaker>-<mood>.png
  src/assets/story/<story.id>/ambience.ogg

  Without custom art, the screen uses your existing hero banner and
  public/assets/bots/<bot.id>.png.
*/
const STORY_ASSETS = import.meta.glob<string>(
  "/src/assets/story/**/*.{webp,png,jpg,jpeg,ogg,mp3}",
  { eager: true, query: "?url", import: "default" }
);

const PUBLIC = import.meta.env.BASE_URL;

function picture(stem: string): string | undefined {
  for (const ext of ["webp", "png", "jpg", "jpeg"]) {
    const url = STORY_ASSETS[`${stem}.${ext}`];
    if (url) return url;
  }
  return undefined;
}

function slug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function ArtImage({ src, className }: { src?: string; className: string }) {
  const [failed, setFailed] = useState("");

  if (!src || failed === src) return null;

  return (
    <img
      src={src}
      alt=""
      draggable={false}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(src)}
      className={className}
    />
  );
}

/*
  Backgrounds persist along the chosen path until another node provides
  a new location. Rewinding also restores the previous location.
*/
const SceneArt = React.memo(function SceneArt({
  story,
  node,
  path,
  cover = false,
}: {
  story: StoryChapter;
  node?: StoryNode;
  path?: string[];
  cover?: boolean;
}) {
  const folder = `/src/assets/story/${story.id}`;

  let background: string | undefined;
  if (cover && story.thumbnailUrl) {
    background = story.thumbnailUrl;
  }
  if (!background && path) {
    for (let i = path.length - 1; i >= 0 && !background; i--) {
      const pathNode = story.nodes.find((n) => n.id === path[i]);
      if (pathNode?.sceneImageUrl) {
        background = pathNode.sceneImageUrl;
        break;
      }
      background = picture(`${folder}/scenes/${path[i]}`);
    }
  }
  background ??= story.backgroundUrl || undefined;
  background ??= picture(`${folder}/background`);
  background ??= `${PUBLIC}assets/nav/banner1.png`;

  const speaker = slug(node?.speaker ?? "");
  const mood = slug(node?.mood ?? "");

  const expression =
    speaker && mood ? picture(`${folder}/cast/${speaker}-${mood}`) : undefined;
  const castSprite = speaker ? picture(`${folder}/cast/${speaker}`) : undefined;
  const rawBotImg = (story.bot?.avatarUrl || story.bot?.bannerUrl || "").trim();
  const rivalSprite = rawBotImg
    ? rawBotImg.replace(
        /^https?:\/\/(127\.0\.0\.1|localhost):4000\/api\//,
        `${API_BASE}/`
      )
    : undefined;

  const sprite = node?.speakerImageUrl || expression || castSprite || rivalSprite;
  const position = node?.speakerPosition ?? "left";
  const animation = node?.entranceAnimation ?? "slide-left";
  const spritePosition = position === "right" ? "right-[3%] sm:right-[6%]" : position === "center" ? "left-1/2 -translate-x-1/2" : "left-0 sm:left-[6%]";
  const entrance = animation === "fade" ? "vn-art-fade" : animation === "slide-right" ? "vn-art-from-right" : animation === "slide-left" ? "vn-art-from-left" : "";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#272b30]"
    >
      <ArtImage
        key={background}
        src={background}
        className="vn-art-in absolute inset-0 h-full w-full select-none object-cover"
      />

      <div className="absolute inset-0 bg-black/15" />

      <ArtImage
        key={sprite}
        src={sprite}
        className={
          cover
            ? `vn-art-in absolute right-0 top-[5%] h-[103%] w-[87%] select-none object-contain object-top sm:right-[3%] sm:w-[62%]`
            : `${entrance} absolute ${spritePosition} top-[5%] h-[108%] w-full select-none object-contain object-top sm:w-[64%]`
        }
      />

      {cover ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-[#101216] via-[#101216]/35 to-transparent" />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-[#101216]/90 via-[#101216]/35 to-transparent sm:block" />
        </>
      ) : (
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/65 to-transparent" />
      )}
    </div>
  );
});

function StoryDialog({
  label,
  full = false,
  onDismiss,
  children,
}: {
  label: string;
  full?: boolean;
  onDismiss: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (!dialog.open) dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }}
      onClick={(event) => {
        if (!full && event.target === event.currentTarget) onDismiss();
      }}
      className={
        full
          ? `fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none
             overflow-hidden border-0 bg-[#202328] p-0 text-white
             backdrop:bg-black`
          : `fixed inset-0 m-auto max-h-[82dvh] w-[calc(100%-2rem)]
             max-w-lg overflow-y-auto overscroll-contain rounded-xl
             border-0 bg-[#24262b] p-0 text-[#f1eee7]
             shadow-xl backdrop:bg-black/65`
      }
    >
      {children}
    </dialog>
  );
}

function useDialogueLine(
  text: string,
  visit: number,
  immediate: boolean,
  paused: boolean
) {
  const letters = useMemo(() => Array.from(text), [text]);
  const lineKey = `${visit}:${text}`;
  const [progress, setProgress] = useState({ key: "", count: 0 });
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const count =
    immediate || reducedMotion
      ? letters.length
      : progress.key === lineKey
        ? progress.count
        : 0;

  const typing = count < letters.length;

  useEffect(() => {
    if (!typing || paused) return;

    const timer = window.setInterval(() => {
      setProgress((previous) => ({
        key: lineKey,
        count: Math.min(
          letters.length,
          (previous.key === lineKey ? previous.count : 0) + 2
        ),
      }));
    }, 32);

    return () => window.clearInterval(timer);
  }, [lineKey, letters.length, typing, paused]);

  return {
    typing,
    visible: typing ? letters.slice(0, count).join("") : text,
    reveal: () => setProgress({ key: lineKey, count: letters.length }),
  };
}

function StoryReader({
  story,
  selectedFetish = "any",
  onExit,
  onStartStoryBattle,
  onCompleteStory,
}: {
  story: StoryChapter;
  selectedFetish?: string;
  onExit: () => void;
  onStartStoryBattle: StoryScreenProps["onStartStoryBattle"];
  onCompleteStory: StoryScreenProps["onCompleteStory"];
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [run, setRun] = useState(() => ({
    path: [story.nodes[0].id],
    visit: 0,
    immediate: false,
  }));

  const [historyOpen, setHistoryOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [auto, setAuto] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [soundFailed, setSoundFailed] = useState(false);

  const nodes = useMemo(
    () => new Map(story.nodes.map((node) => [node.id, node] as const)),
    [story.nodes]
  );

  const node = nodes.get(run.path[run.path.length - 1]) ?? story.nodes[0];
  const text = node.text ?? "";
  const choices = (node.choices ?? []).filter((choice) => !choice.fetish || choice.fetish.toLowerCase() === "any" || choice.fetish.toLowerCase() === selectedFetish.toLowerCase());
  const nextId = node.autoNextNodeId && nodes.has(node.autoNextNodeId) ? node.autoNextNodeId : null;
  const terminal = choices.length === 0 && !nextId;
  const battleNode = node.type === "battle";
  const rival = story.bot;

  const folder = `/src/assets/story/${story.id}`;
  const ambience =
    STORY_ASSETS[`${folder}/ambience.ogg`] ??
    STORY_ASSETS[`${folder}/ambience.mp3`];

  const { typing, visible, reveal } = useDialogueLine(
    text,
    run.visit,
    run.immediate,
    historyOpen || hidden
  );

  useEffect(() => {
    if (!historyOpen) stageRef.current?.focus({ preventScroll: true });
  }, [run.visit, hidden, historyOpen]);

  const go = useCallback(
    (id: string) => {
      if (!nodes.has(id)) return;
      setRun((previous) => ({
        path: [...previous.path, id],
        visit: previous.visit + 1,
        immediate: false,
      }));
    },
    [nodes]
  );

  const back = () => {
    setAuto(false);
    setRun((previous) =>
      previous.path.length < 2
        ? previous
        : {
            path: previous.path.slice(0, -1),
            visit: previous.visit + 1,
            immediate: true,
          }
    );
  };

  const replay = () => {
    setAuto(false);
    setRun((previous) => ({
      path: [story.nodes[0].id],
      visit: previous.visit + 1,
      immediate: false,
    }));
  };

  const advance = () => {
    if (hidden) setHidden(false);
    else if (typing) reveal();
    else if (nextId) go(nextId);
  };

  // Auto only follows a single valid path. Never pick a branch,
  // loop indefinitely, launch a battle, or claim a reward for the player.
  useEffect(() => {
    if (
      !auto || typing || hidden || historyOpen ||
      !nextId || run.path.includes(nextId)
    ) return;

    const delay = Math.max(1800, Math.min(10000, text.length * 48));
    const timer = window.setTimeout(() => go(nextId), delay);
    return () => window.clearTimeout(timer);
  }, [auto, typing, hidden, historyOpen, battleNode, choices.length, nextId, run.path, text.length, go]);

  const changeSound = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
    } else {
      audio.volume = 0.35;
      void audio.play().catch(() => setSoundFailed(true));
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      historyOpen || event.repeat || event.defaultPrevented ||
      event.altKey || event.ctrlKey || event.metaKey
    ) return;

    if (event.key.toLowerCase() === "h") {
      event.preventDefault();
      setHidden((value) => !value);
      return;
    }

    if (event.key === "Backspace" && !hidden) {
      event.preventDefault();
      back();
      return;
    }

    if (!typing && !hidden && choices.length > 0 && /^[1-9]$/.test(event.key)) {
      const choice = choices[Number(event.key) - 1];
      if (choice && nodes.has(choice.nextNodeId)) {
        event.preventDefault();
        go(choice.nextNodeId);
      }
      return;
    }

    // Focused buttons keep their native Enter/Space behavior.
    if (event.target instanceof Element && event.target.closest("button")) return;

    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      advance();
    }
  };

  const advanceLabel = "Show line";
  const canAdvance = typing;

  return (
    <>
      <StoryDialog
        full
        label={story.title}
        onDismiss={() => hidden ? setHidden(false) : onExit()}
      >
        <div
          ref={stageRef}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          className="relative isolate h-full w-full overflow-hidden outline-none"
        >
          <SceneArt story={story} node={node} path={run.path} />

          {ambience && (
            <audio
              ref={audioRef}
              src={ambience}
              preload="none"
              loop
              onPlay={() => setSoundOn(true)}
              onPause={() => setSoundOn(false)}
              onError={() => setSoundFailed(true)}
            />
          )}

          {hidden ? (
            <button
              type="button"
              onClick={() => setHidden(false)}
              aria-label="Show dialogue"
              className="absolute inset-0 flex items-end justify-end p-5"
            >
              <span className="rounded bg-black/60 px-3 py-2 text-xs text-white">
                Show dialogue
              </span>
            </button>
          ) : (
            <div className="absolute inset-0 overflow-y-auto overscroll-contain">
              <div className="flex min-h-full flex-col">
                {/* Only scene navigation stays above the artwork. */}
                <header className="flex shrink-0 items-center justify-between gap-4 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-8">
                  <button type="button" onClick={onExit} className={QUIET}>
                    <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                    Story menu
                  </button>
                  <span className="truncate text-right text-xs text-zinc-200">
                    Chapter {story.chapterNumber} · {story.title}
                  </span>
                </header>

                {/* Open stage. Decisions appear here, rather than below the text box. */}
                <div className="relative flex min-h-[18dvh] flex-1 items-end justify-end px-4 pb-6 sm:px-[8vw]">
                  {canAdvance && (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={advanceLabel}
                      onClick={advance}
                      className="absolute inset-0 cursor-pointer"
                    />
                  )}

                  {!typing && choices.length > 0 && (
                    <div
                      role="group"
                      aria-label="Choose a response"
                      className="vn-art-in relative ml-auto flex max-h-[40dvh] w-full max-w-sm flex-col gap-1.5 overflow-y-auto overscroll-contain p-1"
                    >
                      {choices.map((choice, index) => {
                        const available = nodes.has(choice.nextNodeId);
                        return (
                          <button
                            key={`${node.id}-${index}`}
                            type="button"
                            disabled={!available}
                            onClick={() => go(choice.nextNodeId)}
                            className={`
                              flex min-h-12 items-center gap-3 bg-[#22242b]/95
                              px-4 py-3 text-left text-sm text-[#f4f0e7]
                              enabled:hover:bg-[#363940] disabled:opacity-55
                              ${FOCUS}
                            `}
                          >
                            <span aria-hidden="true" className="text-xs tabular-nums text-zinc-400">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="flex-1 break-words">{choice.label}</span>
                            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Fixed visual position; the complete line reserves its height. */}
                <section
                  aria-label="Dialogue"
                  className="shrink-0 bg-[#181a20]/95 px-5 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-10"
                >
                  <div className="mx-auto w-full max-w-[1080px]">
                    <div className="-mt-3 flex flex-wrap items-baseline gap-3">
                      {node.speaker && (
                        <span className="bg-[#e9e4d8] px-3 py-1 text-sm font-bold text-[#24252a]">
                          {node.speaker}
                        </span>
                      )}
                      {node.mood && (
                        <span className="bg-[#181a20] px-1.5 text-xs italic text-zinc-300">
                          {node.mood}
                        </span>
                      )}
                    </div>

                    <div className="relative mt-3">
                      {/* Announce a line once, not on every typewriter tick. */}
                      <p className="sr-only" aria-live="polite" aria-atomic="true">
                        {node.speaker ? `${node.speaker}: ` : ""}{text}
                      </p>

                      <p
                        aria-hidden="true"
                        className="grid min-h-[3.3em] whitespace-pre-wrap break-words font-serif text-[19px] leading-relaxed text-[#f5f1e8] sm:text-[23px]"
                      >
                        <span className="invisible col-start-1 row-start-1">{text}</span>
                        <span className="col-start-1 row-start-1">{visible}</span>
                      </p>

                      {canAdvance && (
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label={advanceLabel}
                          onClick={advance}
                          className="absolute inset-0 cursor-pointer"
                        />
                      )}
                    </div>

                    {!typing && nextId && choices.length === 0 && (
                      <button type="button" onClick={() => go(nextId)} className={`${PRIMARY} mt-4`}>
                        Continue <ChevronRight aria-hidden="true" className="h-4 w-4" />
                      </button>
                    )}

                    {story.activeSpecialDialogue && (
                      <p className="mt-2 whitespace-pre-line text-sm italic leading-relaxed text-zinc-300">
                        {story.activeSpecialDialogue}
                      </p>
                    )}

                    {!typing && (battleNode || terminal) && (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {rival && (
                          <button
                            type="button"
                            onClick={() => onStartStoryBattle(story, node.battleBot ?? rival)}
                            className={PRIMARY}
                          >
                            <Swords aria-hidden="true" className="h-4 w-4" />
                            {battleNode ? `Start battle · ${(node.battleBot ?? rival).name}` : `Battle ${rival.name}`}
                          </button>
                        )}
                        {!story.completed && (
                          <button
                            type="button"
                            onClick={() => onCompleteStory(story.id)}
                            className={rival ? `${QUIET} bg-white/[0.07] px-4` : PRIMARY}
                          >
                            Claim chapter clear
                          </button>
                        )}
                        <button type="button" onClick={replay} className={QUIET}>
                          Replay
                        </button>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 border-t border-white/[0.08]">
                      <nav aria-label="Reading controls" className="flex flex-wrap items-center">
                        <button type="button" disabled={run.path.length < 2} onClick={back} className={QUIET}>
                          Back
                        </button>
                        <button type="button" onClick={() => setHistoryOpen(true)} className={QUIET}>
                          History
                        </button>
                        <button
                          type="button"
                          aria-pressed={auto}
                          onClick={() => setAuto((value) => !value)}
                          className={`${QUIET} ${auto ? "!text-[var(--accent)]" : ""}`}
                        >
                          Auto{auto ? " · on" : ""}
                        </button>
                        <button type="button" onClick={() => setHidden(true)} className={QUIET}>
                          Hide
                        </button>
                        {ambience && (
                          <button
                            type="button"
                            aria-pressed={soundOn}
                            disabled={soundFailed}
                            onClick={changeSound}
                            className={QUIET}
                          >
                            {soundFailed ? "Sound unavailable" : soundOn ? "Sound on" : "Sound off"}
                          </button>
                        )}
                      </nav>

                      {canAdvance ? (
                        <button
                          type="button"
                          onClick={advance}
                          className={`${QUIET} ml-auto max-w-full !text-[#f4efe4]`}
                        >
                          <span className="break-words text-right">{advanceLabel}</span>
                          <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                        </button>
                      ) : Boolean(node.autoNextNodeId) && !nextId ? (
                        <span className="py-2 text-xs text-zinc-400">
                          The next scene is unavailable.
                        </span>
                      ) : null}
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      </StoryDialog>

      {historyOpen && (
        <StoryDialog label="Dialogue history" onDismiss={() => setHistoryOpen(false)}>
          <div className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-serif text-2xl">History</h2>
              <button type="button" onClick={() => setHistoryOpen(false)} aria-label="Close history" className={QUIET}>
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <ol className="space-y-5">
              {run.path.map((id, index) => {
                const entry = nodes.get(id);
                return entry ? (
                  <li key={`${index}-${id}`}>
                    <p className="text-xs font-semibold text-zinc-400">{entry.speaker}</p>
                    <p className="mt-1 whitespace-pre-line font-serif text-base leading-relaxed">
                      {entry.text}
                    </p>
                  </li>
                ) : null;
              })}
            </ol>
          </div>
        </StoryDialog>
      )}
    </>
  );
}

export const StoryScreen: React.FC<StoryScreenProps> = ({
  stories,
  playerLevel,
  selectedFetish = "any",
  onStartStoryBattle,
  onCompleteStory,
}) => {
  const [featuredId, setFeaturedId] = useState<string | null>(null);
  const [readingId, setReadingId] = useState<string | null>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const swipeStart = useRef<number | null>(null);

  const chapters = useMemo(
    () => [...stories].sort((a, b) => a.chapterNumber - b.chapterNumber),
    [stories]
  );

  const readable = (story: StoryChapter) =>
    playerLevel >= story.unlockLevel && story.nodes.length > 0;

  // Priority:
  // 1. A chapter the player explicitly opened stays featured until cleared.
  // 2. Otherwise show the next unlocked, uncleared chapter (current progress).
  // 3. Everything cleared → newest chapter.
  const featured =
    chapters.find((story) => story.id === featuredId) ??
    chapters.find((story) => readable(story) && !story.completed) ??
    chapters.find(readable) ??
    chapters[chapters.length - 1];

  const reading = chapters.find(
    (story) => story.id === readingId && readable(story)
  );
  const cleared = chapters.filter((story) => story.completed).length;

  const featuredIndex = featured ? chapters.indexOf(featured) : -1;

  const showChapterAt = (index: number) => {
    const story = chapters[index];
    if (!story || index === featuredIndex) return;
    setSlideDir(index > featuredIndex ? 1 : -1);
    setFeaturedId(story.id);
  };

  const start = (story: StoryChapter) => {
    if (!readable(story)) return;
    setFeaturedId(story.id);
    setIndexOpen(false);
    setReadingId(story.id);
  };

  // Arrow keys flip chapters on the title screen.
  useEffect(() => {
    if (readingId || indexOpen || featuredIndex < 0) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;

      let target = -1;
      if (event.key === "ArrowLeft") target = featuredIndex - 1;
      if (event.key === "ArrowRight") target = featuredIndex + 1;
      if (target < 0 || target >= chapters.length) return;

      event.preventDefault();
      setSlideDir(target > featuredIndex ? 1 : -1);
      setFeaturedId(chapters[target].id);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [featuredIndex, chapters, readingId, indexOpen]);

  // Horizontal swipe / drag to change chapters.
  const onPointerDown = (event: React.PointerEvent) => {
    swipeStart.current =
      event.target instanceof Element && event.target.closest("button")
        ? null
        : event.clientX;
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (swipeStart.current === null) return;
    const delta = event.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(delta) < 56) return;
    showChapterAt(featuredIndex + (delta < 0 ? 1 : -1));
  };

  if (!featured) {
    return (
      <main className="flex min-h-0 flex-1 items-center justify-center px-5 pb-24 text-center text-white">
        <div>
          <BookOpen aria-hidden="true" className="mx-auto mb-3 h-6 w-6 text-zinc-400" />
          <h1 className="font-serif text-3xl">Story Mode</h1>
          <p className="mt-2 text-sm text-zinc-400">No chapters have been published yet.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative  isolate flex min-h-0 flex-1 flex-col overflow-y-auto text-[#f5f1e8]">
      <style>{`
        @keyframes vn-art-enter { from { opacity: 0; } to { opacity: 1; } }
        @keyframes vn-from-left { from { opacity: 0; transform: translateX(-8vw); } to { opacity: 1; transform: translateX(0); } }
        @keyframes vn-from-right { from { opacity: 0; transform: translateX(8vw); } to { opacity: 1; transform: translateX(0); }
        @keyframes vn-slide-next { from { opacity: 0; transform: translateX(44px); } to { opacity: 1; transform: none; } }
        @keyframes vn-slide-prev { from { opacity: 0; transform: translateX(-44px); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: no-preference) {
          .vn-art-in { animation: vn-art-enter 220ms ease-out both; }
          .vn-art-fade { animation: vn-art-enter 320ms ease-out both; }
          .vn-art-from-left { animation: vn-from-left 360ms cubic-bezier(.2,.7,.2,1) both; }
          .vn-art-from-right { animation: vn-from-right 360ms cubic-bezier(.2,.7,.2,1) both; }
          .vn-slide-next { animation: vn-slide-next 240ms ease-out both; }
          .vn-slide-prev { animation: vn-slide-prev 240ms ease-out both; }
        }
      `}</style>

      <div
        className="relative isolate flex min-h-full flex-1 touch-pan-y select-none flex-col overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeStart.current = null)}
      >
        <SceneArt story={featured} cover />

        <div className="relative mt-16 z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between gap-20 px-5 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-10 sm:pt-6 lg:px-16">
          <header className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold">Story Mode</span>
            <button
              type="button"
              onClick={() => setIndexOpen(true)}
              className={`${QUIET} bg-[#191b20]/85 px-3 !text-white`}
            >
              <BookOpen aria-hidden="true" className="h-4 w-4" />
              Chapters
            </button>
          </header>

          <section
            key={featured.id}
            className={`${slideDir === 1 ? "vn-slide-next" : "vn-slide-prev"} max-w-xl pb-3 sm:pb-8`}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#ded9cc]">
              Chapter {String(featured.chapterNumber).padStart(2, "0")}
              {featured.completed && " · Cleared"}
            </p>

            <h1 className="mt-3 max-w-[16ch] break-words font-serif text-4xl leading-[1.05] sm:text-6xl">
              {featured.title}
            </h1>

            {featured.subtitle && (
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#e4e0d8] sm:text-base">
                {featured.subtitle}
              </p>
            )}

            <div className="mt-6">
              <button
                type="button"
                disabled={!readable(featured)}
                onClick={() => start(featured)}
                className={PRIMARY}
              >
                {playerLevel < featured.unlockLevel
                  ? `Unlocks at level ${featured.unlockLevel}`
                  : !featured.nodes.length
                    ? "No dialogue yet"
                    : featured.completed
                      ? "Replay chapter"
                      : "Read chapter"}
                {readable(featured) && (
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                )}
              </button>
            </div>

            <p className="mt-3 text-xs text-zinc-300">
              First clear: {featured.rewardCoins} G · {featured.rewardExp} EXP
            </p>

            {/* Chapter slider indicator */}
            {chapters.length > 1 && (
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-xs tabular-nums text-zinc-300">
                  {String(featuredIndex + 1).padStart(2, "0")} /{" "}
                  {String(chapters.length).padStart(2, "0")}
                </span>

                {chapters.length <= 8 && (
                  <span className="flex items-center">
                    {chapters.map((story, index) => (
                      <button
                        key={story.id}
                        type="button"
                        onClick={() => showChapterAt(index)}
                        aria-label={`Show chapter ${story.chapterNumber}`}
                        aria-current={index === featuredIndex}
                        className="p-2"
                      >
                        <span
                          className={`block h-1.5 rounded-full transition-all ${
                            index === featuredIndex
                              ? "w-5 bg-[var(--accent)]"
                              : story.completed
                                ? "w-1.5 bg-white/55 hover:bg-white/80"
                                : "w-1.5 bg-white/25 hover:bg-white/50"
                          }`}
                        />
                      </button>
                    ))}
                  </span>
                )}

                <span className="text-[11px] text-zinc-400 sm:hidden">
                  Swipe to browse
                </span>
              </div>
            )}
          </section>
        </div>

        {/* Prev / Next arrows */}
        {chapters.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => showChapterAt(featuredIndex - 1)}
              disabled={featuredIndex <= 0}
              aria-label="Previous chapter"
              className={`absolute left-2 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/70 disabled:cursor-default disabled:opacity-30 sm:left-4 ${FOCUS}`}
            >
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => showChapterAt(featuredIndex + 1)}
              disabled={featuredIndex >= chapters.length - 1}
              aria-label="Next chapter"
              className={`absolute right-2 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/70 disabled:cursor-default disabled:opacity-30 sm:right-4 ${FOCUS}`}
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {indexOpen && (
        <StoryDialog label="Chapter index" onDismiss={() => setIndexOpen(false)}>
          <div className="p-5 sm:p-6">
            <header className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl">Chapters</h2>
                <p className="mt-1 text-xs text-zinc-400">
                  {cleared} of {chapters.length} cleared
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIndexOpen(false)}
                aria-label="Close chapters"
                className={QUIET}
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </header>

            <ol className="divide-y divide-white/[0.07]">
              {chapters.map((story) => {
                const locked = playerLevel < story.unlockLevel;
                return (
                  <li key={story.id}>
                    <button
                      type="button"
                      disabled={!readable(story)}
                      onClick={() => start(story)}
                      className={`flex w-full items-center gap-4 py-4 text-left enabled:hover:text-white disabled:opacity-55 ${FOCUS}`}
                    >
                      <span className="w-8 shrink-0 font-serif text-xl text-zinc-400 tabular-nums">
                        {String(story.chapterNumber).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{story.title}</span>
                        <span className="mt-1 block text-xs text-zinc-400">
                          {locked
                            ? `Unlocks at level ${story.unlockLevel}`
                            : !story.nodes.length
                              ? "No dialogue yet"
                              : story.completed
                                ? "Cleared · Replay"
                                : story.subtitle}
                        </span>
                      </span>
                      {locked ? (
                        <Lock aria-hidden="true" className="h-4 w-4 shrink-0" />
                      ) : story.completed ? (
                        <Check aria-hidden="true" className="h-4 w-4 shrink-0" />
                      ) : (
                        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </StoryDialog>
      )}

      {reading && (
        <StoryReader
          key={reading.id}
          story={reading}
          selectedFetish={selectedFetish}
          onExit={() => setReadingId(null)}
          onStartStoryBattle={onStartStoryBattle}
          // Clearing a chapter releases it as "featured", so the title
          // screen advances to the next uncleared chapter.
          onCompleteStory={(storyId) => {
            setFeaturedId(null);
            onCompleteStory(storyId);
          }}
        />
      )}
    </main>
  );

};
