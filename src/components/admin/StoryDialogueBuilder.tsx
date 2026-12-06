import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Edit3,
  Heart,
  MessageSquarePlus,
  Plus,
  Sparkles,
  Trash2,
  UserCog,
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

type BuilderTab = "chapters" | "dialogues" | "traits";

const DEFAULT_NODES = (botName: string): StoryNode[] => [
  {
    id: "n1",
    speaker: botName || "Rival",
    mood: "confident",
    text: "Welcome to the stage. Ready to test your deck?",
    choices: [{ label: "Let's battle!", nextNodeId: "n2" }],
  },
  {
    id: "n2",
    speaker: botName || "Rival",
    mood: "excited",
    text: "Show me your strongest card!",
    choices: [],
  },
];

export const StoryDialogueBuilder: React.FC<StoryDialogueBuilderProps> = ({
  bots,
  fetishes,
  onRefreshData,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<BuilderTab>("chapters");
  const [stories, setStories] = useState<StoryChapter[]>([]);
  const [templates, setTemplates] = useState<DialogueTemplateItem[]>([]);
  const [personalities, setPersonalities] = useState<PersonalityItem[]>([]);

  // Story chapter create / edit form
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [chapterNumber, setChapterNumber] = useState(3);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [backgroundUrl, setBackgroundUrl] = useState("");
  const [botId, setBotId] = useState(bots[0]?.id ?? "");
  const [unlockLevel, setUnlockLevel] = useState(1);
  const [rewardCoins, setRewardCoins] = useState(150);
  const [rewardExp, setRewardExp] = useState(100);
  const [nodes, setNodes] = useState<StoryNode[]>(() =>
    DEFAULT_NODES(bots[0]?.name ?? "Rival")
  );
  const [specialDialogues, setSpecialDialogues] = useState<
    StorySpecialDialogue[]
  >([]);
  const [specFetish, setSpecFetish] = useState("any");
  const [specPersonality, setSpecPersonality] = useState("any");
  const [specText, setSpecText] = useState("");

  // Dialogue template form
  const [trigger, setTrigger] =
    useState<DialogueTemplateItem["trigger"]>("round_win");
  const [personality, setPersonality] = useState<string>("any");
  const [attribute, setAttribute] = useState<
    "any" | keyof PerformerAttributes
  >("any");
  const [fetish, setFetish] = useState<string>("any");
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [templateText, setTemplateText] = useState("");
  const [tplFilter, setTplFilter] = useState("");

  // Personality form
  const [persName, setPersName] = useState("");
  const [persDesc, setPersDesc] = useState("");
  const [editingPersonalityId, setEditingPersonalityId] = useState<string | null>(null);

  // Fetish form
  const [editingFetishId, setEditingFetishId] = useState<string | null>(null);
  const [fetishName, setFetishName] = useState("");
  const [fetishDesc, setFetishDesc] = useState("");

  const loadBuilderData = async () => {
    try {
      const [sRes, dRes, pRes] = await Promise.all([
        api.admin.listStories(),
        api.dialogue.list(),
        api.dialogue.personalities(),
      ]);
      setStories(sRes.stories);
      setTemplates(dRes.templates);
      setPersonalities(pRes.personalities);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to load admin data");
    }
  };

  useEffect(() => {
    void loadBuilderData();
  }, []);

  useEffect(() => {
    if (!botId && bots[0]?.id) setBotId(bots[0].id);
  }, [bots, botId]);

  const resetStoryForm = () => {
    setEditingStoryId(null);
    setChapterNumber(stories.length + 1);
    setTitle("");
    setSubtitle("");
    setThumbnailUrl("");
    setBackgroundUrl("");
    setBotId(bots[0]?.id ?? "");
    setUnlockLevel(1);
    setRewardCoins(150);
    setRewardExp(100);
    setNodes(DEFAULT_NODES(bots[0]?.name ?? "Rival"));
    setSpecialDialogues([]);
    setSpecFetish("any");
    setSpecPersonality("any");
    setSpecText("");
  };

  const startEditStory = (s: StoryChapter) => {
    setEditingStoryId(s.id);
    setChapterNumber(s.chapterNumber);
    setTitle(s.title);
    setSubtitle(s.subtitle);
    setThumbnailUrl(s.thumbnailUrl ?? "");
    setBackgroundUrl(s.backgroundUrl ?? "");
    setBotId(s.botId ?? s.bot?.id ?? bots[0]?.id ?? "");
    setUnlockLevel(s.unlockLevel);
    setRewardCoins(s.rewardCoins);
    setRewardExp(s.rewardExp);
    setNodes(s.nodes?.length ? s.nodes : DEFAULT_NODES("Rival"));
    setSpecialDialogues(s.specialDialogues ?? []);
  };

  const addNode = () => {
    const nextNum = nodes.length + 1;
    setNodes((prev) => [
      ...prev,
      {
        id: `n${nextNum}`,
        speaker: bots.find((b) => b.id === botId)?.name ?? "Character",
        mood: "confident",
        text: "",
        choices: [],
      },
    ]);
  };

  const updateNode = (idx: number, patch: Partial<StoryNode>) => {
    setNodes((prev) =>
      prev.map((n, i) => (i === idx ? { ...n, ...patch } : n))
    );
  };

  const removeNode = (idx: number) => {
    if (nodes.length <= 1) return;
    setNodes((prev) => prev.filter((_, i) => i !== idx));
  };

  const addSpecialDialogue = () => {
    if (!specText.trim()) return;
    setSpecialDialogues((prev) => [
      ...prev,
      {
        fetish: specFetish,
        personality: specPersonality,
        text: specText.trim(),
      },
    ]);
    setSpecText("");
  };

  const removeSpecialDialogue = (idx: number) => {
    setSpecialDialogues((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveStory = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      chapterNumber,
      title,
      subtitle,
      thumbnailUrl: thumbnailUrl.trim(),
      backgroundUrl: backgroundUrl.trim(),
      botId,
      unlockLevel,
      rewardCoins,
      rewardExp,
      nodes,
      specialDialogues,
      published: true,
    };
    try {
      if (editingStoryId) {
        await api.admin.updateStory(editingStoryId, payload);
        onToast("Updated Story Chapter!");
      } else {
        await api.admin.createStory(payload);
        onToast("Published new Story Chapter!");
      }
      resetStoryForm();
      await loadBuilderData();
      await onRefreshData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save story");
    }
  };

  const handleDeleteStory = async (id: string) => {
    try {
      await api.admin.deleteStory(id);
      if (editingStoryId === id) resetStoryForm();
      await loadBuilderData();
      await onRefreshData();
      onToast("Deleted story chapter.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete story");
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingTplId) {
        await api.admin.updateDialogue(editingTplId, {
          trigger,
          personality,
          attribute,
          fetish,
          templateText,
        });
        setEditingTplId(null);
        onToast("Updated dialogue template!");
      } else {
        await api.admin.createDialogue({
          trigger,
          personality,
          attribute,
          fetish,
          templateText,
        });
        onToast("Added dynamic battle dialogue template!");
      }
      setTemplateText("");
      await loadBuilderData();
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Failed to save dialogue template"
      );
    }
  };

  const startEditTemplate = (t: DialogueTemplateItem) => {
    setEditingTplId(t.id);
    setTrigger(t.trigger);
    setPersonality(t.personality);
    setAttribute(t.attribute);
    setFetish(t.fetish ?? "any");
    setTemplateText(t.templateText);
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await api.admin.deleteDialogue(id);
      await loadBuilderData();
      onToast("Deleted dialogue template.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete template");
    }
  };

  const handleAddPersonality = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!persName.trim()) return;
    try {
      if (editingPersonalityId) {
        await api.admin.updatePersonality(editingPersonalityId, {
          name: persName.trim(), description: persDesc.trim(),
        });
        onToast("Updated personality!");
      } else {
        await api.admin.createPersonality({
          name: persName.trim(), description: persDesc.trim(),
        });
        onToast("Added personality!");
      }
      setEditingPersonalityId(null);
      setPersName("");
      setPersDesc("");
      await loadBuilderData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save personality");
    }
  };

  const startEditPersonality = (p: PersonalityItem) => {
    setEditingPersonalityId(p.id);
    setPersName(p.name);
    setPersDesc(p.description);
  };

  const handleDeletePersonality = async (id: string) => {
    try {
      await api.admin.deletePersonality(id);
      if (editingPersonalityId === id) { setEditingPersonalityId(null); setPersName(""); setPersDesc(""); }
      await loadBuilderData();
      onToast("Removed personality.");
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Failed to remove personality"
      );
    }
  };

  const handleSaveFetish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingFetishId) {
        await api.admin.updateFetish(editingFetishId, {
          name: fetishName,
          description: fetishDesc,
        });
        setEditingFetishId(null);
        onToast("Updated fetish preference!");
      } else {
        await api.admin.createFetish({
          name: fetishName,
          description: fetishDesc,
        });
        onToast("Created new fetish preference!");
      }
      setFetishName("");
      setFetishDesc("");
      await onRefreshData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save fetish");
    }
  };

  const handleDeleteFetish = async (id: string) => {
    try {
      await api.admin.deleteFetish(id);
      await onRefreshData();
      onToast("Deleted fetish.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete fetish");
    }
  };

  const filteredTemplates = templates.filter((t) => {
    const q = tplFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      t.templateText.toLowerCase().includes(q) ||
      t.trigger.toLowerCase().includes(q) ||
      t.personality.toLowerCase().includes(q) ||
      (t.fetish ?? "any").toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Clean Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            {
              id: "chapters",
              label: `Story Chapters (${stories.length})`,
              icon: BookOpen,
            },
            {
              id: "dialogues",
              label: `Battle Dialogues (${templates.length})`,
              icon: MessageSquarePlus,
            },
            {
              id: "traits",
              label: `Personalities & Fetishes`,
              icon: UserCog,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                active
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "bg-[#15171c]/90 text-[#d1d5db] hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: STORY CHAPTERS BUILDER */}
      {activeTab === "chapters" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Existing Chapters List */}
          <aside className="lg:col-span-4 rounded-xl bg-[#15171c]/90 p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">
                Chapters ({stories.length})
              </h2>
              <button
                type="button"
                onClick={resetStoryForm}
                className="px-2.5 py-1 rounded-lg bg-[#1e222b] text-[11px] font-bold text-[var(--accent)] flex items-center gap-1 cursor-pointer hover:bg-[#262b36]"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            </div>

            <div className="flex flex-col gap-2 max-h-[600px] overflow-y-auto pr-1">
              {stories.map((s) => {
                const isEditing = editingStoryId === s.id;
                return (
                  <div
                    key={s.id}
                    className={`p-3.5 rounded-xl flex items-start justify-between gap-2 text-xs transition ${
                      isEditing
                        ? "bg-[var(--accent)]/15 ring-1 ring-[var(--accent)]"
                        : "bg-[#0e1014]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase text-[var(--accent)]">
                        Chapter {s.chapterNumber} · Lv.{s.unlockLevel}
                      </div>
                      <div className="font-bold text-white truncate mt-0.5">
                        {s.title}
                      </div>
                      <div className="text-[11px] text-[#9ca3af] truncate">
                        {s.nodes?.length ?? 0} nodes ·{" "}
                        {s.specialDialogues?.length ?? 0} special dialogues
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditStory(s)}
                        className="p-1.5 rounded-lg text-[#9ca3af] hover:text-[var(--accent)] hover:bg-[#1a1d24] cursor-pointer"
                        title="Edit chapter"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteStory(s.id)}
                        className="p-1.5 rounded-lg text-[#9ca3af] hover:text-red-400 hover:bg-[#1a1d24] cursor-pointer"
                        title="Delete chapter"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right: Create / Edit Chapter Form */}
          <section className="lg:col-span-8 rounded-xl bg-[#15171c]/90 p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--accent)]" />
                <h2 className="font-display text-lg font-bold text-white">
                  {editingStoryId
                    ? `Editing Chapter ${chapterNumber}`
                    : "Create New Chapter"}
                </h2>
              </div>
              {editingStoryId && (
                <button
                  type="button"
                  onClick={resetStoryForm}
                  className="text-xs font-semibold text-[#9ca3af] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Cancel Edit
                </button>
              )}
            </div>

            <form onSubmit={handleSaveStory} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">
                    Chapter #
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={chapterNumber}
                    onChange={(e) => setChapterNumber(Number(e.target.value))}
                    className="input-admin"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">
                    Unlock Level
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={unlockLevel}
                    onChange={(e) => setUnlockLevel(Number(e.target.value))}
                    className="input-admin"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">
                    Gold Reward
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rewardCoins}
                    onChange={(e) => setRewardCoins(Number(e.target.value))}
                    className="input-admin"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9ca3af] mb-1">
                    EXP Reward
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rewardExp}
                    onChange={(e) => setRewardExp(Number(e.target.value))}
                    className="input-admin"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Chapter Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input-admin"
                />
                <input
                  type="text"
                  required
                  placeholder="Subtitle / Scene Summary"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="input-admin"
                />
                <select
                  value={botId}
                  onChange={(e) => setBotId(e.target.value)}
                  className="input-admin"
                >
                  {bots.map((b) => (
                    <option key={b.id} value={b.id}>
                      Rival: {b.name} ({b.personality})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <MediaUrlField label="Chapter thumbnail" kind="image" value={thumbnailUrl} onChange={setThumbnailUrl}/>
                <MediaUrlField label="Chapter background" kind="image" value={backgroundUrl} onChange={setBackgroundUrl}/>
              </div>

              {/* Dialogue Nodes */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9ca3af]">
                    Story Dialogue Nodes ({nodes.length})
                  </span>
                  <button
                    type="button"
                    onClick={addNode}
                    className="text-xs font-bold text-[var(--accent)] flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Node
                  </button>
                </div>

                {nodes.map((node, idx) => (
                  <div
                    key={node.id}
                    className="p-3 rounded-xl bg-[#0e1014] flex flex-col gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[var(--accent)] w-8">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        placeholder="Speaker"
                        value={node.speaker}
                        onChange={(e) =>
                          updateNode(idx, { speaker: e.target.value })
                        }
                        className="input-admin flex-1"
                      />
                      <input
                        type="text"
                        placeholder="Mood"
                        value={node.mood}
                        onChange={(e) =>
                          updateNode(idx, { mood: e.target.value })
                        }
                        className="input-admin w-32"
                      />
                      {nodes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeNode(idx)}
                          className="p-1.5 text-[#9ca3af] hover:text-red-400 cursor-pointer"
                          title="Remove node"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      required
                      placeholder="Dialogue text... Use relation_1, relation_2 or relation_3 for player-specific characters."
                      value={node.text}
                      onChange={(e) => updateNode(idx, { text: e.target.value })}
                      className="input-admin"
                    />
                    <div className="rounded-lg border border-white/10 bg-black/20 p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#9ca3af]">Player response choices</span>
                        <button type="button" onClick={() => updateNode(idx, { choices: [...(node.choices ?? []), { label: "", nextNodeId: nodes.find((n) => n.id !== node.id)?.id ?? node.id, fetish: "any" }] })} className="text-[10px] font-bold text-[var(--accent)]">+ Add choice</button>
                      </div>
                      {(node.choices ?? []).map((choice, choiceIdx) => (
                        <div key={`${node.id}-choice-${choiceIdx}`} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <input className="input-admin sm:col-span-5" value={choice.label} placeholder="What the player says" onChange={(e) => updateNode(idx, { choices: (node.choices ?? []).map((item, i) => i === choiceIdx ? { ...item, label: e.target.value } : item) })}/>
                          <select className="input-admin sm:col-span-3" value={choice.nextNodeId} onChange={(e) => updateNode(idx, { choices: (node.choices ?? []).map((item, i) => i === choiceIdx ? { ...item, nextNodeId: e.target.value } : item) })}>
                            {nodes.map((target) => <option key={target.id} value={target.id}>Next: {target.id}</option>)}
                          </select>
                          <select className="input-admin sm:col-span-3" value={choice.fetish ?? "any"} onChange={(e) => updateNode(idx, { choices: (node.choices ?? []).map((item, i) => i === choiceIdx ? { ...item, fetish: e.target.value } : item) })}>
                            <option value="any">Common · everyone</option>
                            {fetishes.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
                          </select>
                          <button type="button" title="Remove choice" onClick={() => updateNode(idx, { choices: (node.choices ?? []).filter((_, i) => i !== choiceIdx) })} className="sm:col-span-1 p-2 text-zinc-500 hover:text-red-400"><Trash2 className="h-3.5 w-3.5"/></button>
                        </div>
                      ))}
                      <p className="text-[10px] text-zinc-500">Common choices appear for everyone. Fetish-specific choices appear only to players with that selected preference. Connect each response to its next dialogue node.</p>
                    </div>
                    <MediaUrlField label="Scene image for this node (optional)" kind="image" value={node.sceneImageUrl ?? ""} onChange={(value) => updateNode(idx, { sceneImageUrl: value })}/>
                  </div>
                ))}
              </div>

              {/* Special Chapter Dialogues based on Fetish & Personality */}
              <div className="p-4 rounded-xl bg-[#0e1014] flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-white">
                    Special Dialogue (by Fetish &amp; Personality)
                  </span>
                </div>
                <p className="text-[11px] text-[#9ca3af]">
                  Shown to players during this chapter when their selected fetish and the rival&apos;s personality match.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <select
                    value={specFetish}
                    onChange={(e) => setSpecFetish(e.target.value)}
                    className="sm:col-span-3 input-admin"
                  >
                    <option value="any">Any Fetish</option>
                    {fetishes.map((f) => (
                      <option key={f.id} value={f.name}>
                        {f.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={specPersonality}
                    onChange={(e) => setSpecPersonality(e.target.value)}
                    className="sm:col-span-3 input-admin"
                  >
                    <option value="any">Any Personality</option>
                    {personalities.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    placeholder="Special chapter dialogue text..."
                    value={specText}
                    onChange={(e) => setSpecText(e.target.value)}
                    className="sm:col-span-4 input-admin"
                  />

                  <button
                    type="button"
                    onClick={addSpecialDialogue}
                    className="sm:col-span-2 h-9 rounded-lg bg-[#1e222b] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] text-white text-xs font-bold transition cursor-pointer"
                  >
                    + Add
                  </button>
                </div>

                {specialDialogues.length > 0 && (
                  <div className="flex flex-col gap-1.5 mt-1">
                    {specialDialogues.map((sd, i) => (
                      <div
                        key={i}
                        className="px-3 py-2 rounded-lg bg-[#15171c] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-[var(--accent)] mr-2">
                            {sd.fetish} · {sd.personality}
                          </span>
                          <span className="text-[#e5e7eb]">{sd.text}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSpecialDialogue(i)}
                          className="p-1 text-[#9ca3af] hover:text-red-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="h-10 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer"
              >
                {editingStoryId ? "Save Chapter Changes" : "Publish Story Chapter"}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: BATTLE DIALOGUES BUILDER */}
      {activeTab === "dialogues" && (
        <section className="rounded-xl bg-[#15171c]/90 p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Battle Dialogue Templates ({templates.length})
              </h2>
              <p className="text-[11px] text-[#9ca3af] mt-0.5">
                Placeholders: <code>{"{bot}"}</code>, <code>{"{playerCard}"}</code>,{" "}
                <code>{"{aiCard}"}</code>, <code>{"{attr}"}</code>,{" "}
                <code>{"{playerVal}"}</code>, <code>{"{aiVal}"}</code>,{" "}
                <code>{"{relation_1}"}</code>, <code>{"{relation_2}"}</code>, <code>{"{relation_3}"}</code>,{" "}
                <code>{"{relation_1_role}"}</code>, <code>{"{relation_2_role}"}</code>, <code>{"{relation_3_role}"}</code>
              </p>
            </div>
            <input
              type="text"
              placeholder="Filter templates..."
              value={tplFilter}
              onChange={(e) => setTplFilter(e.target.value)}
              className="input-admin w-56"
            />
          </div>

          <form onSubmit={handleCreateTemplate} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select
                value={trigger}
                onChange={(e) =>
                  setTrigger(e.target.value as DialogueTemplateItem["trigger"])
                }
                className="input-admin"
              >
                <option value="match_start">Match Start</option>
                <option value="round_win">Round Win</option>
                <option value="round_loss">Round Loss</option>
                <option value="round_draw">Round Draw</option>
                <option value="card_destroyed">Card Destroyed</option>
                <option value="match_win">Match Win</option>
                <option value="match_loss">Match Loss</option>
                <option value="end_story_win">End Story (Win)</option>
                <option value="end_story_loss">End Story (Loss)</option>
              </select>

              <select
                value={personality}
                onChange={(e) => setPersonality(e.target.value)}
                className="input-admin"
              >
                <option value="any">Any Personality</option>
                {personalities.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>

              <select
                value={attribute}
                onChange={(e) =>
                  setAttribute(
                    e.target.value as "any" | keyof PerformerAttributes
                  )
                }
                className="input-admin"
              >
                <option value="any">Any Stat</option>
                <option value="face">FACE</option>
                <option value="ass">ASS</option>
                <option value="kink">KINK</option>
                <option value="breasts">BUST</option>
                <option value="nasty">NASTY</option>
                <option value="pop">POP</option>
              </select>

              <select
                value={fetish}
                onChange={(e) => setFetish(e.target.value)}
                className="input-admin"
              >
                <option value="any">Any Fetish</option>
                {fetishes.map((f) => (
                  <option key={f.id} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                placeholder="e.g. {playerCard} crushes {bot} on {attr} ({playerVal} vs {aiVal})!"
                value={templateText}
                onChange={(e) => setTemplateText(e.target.value)}
                className="input-admin flex-1 min-w-[260px]"
              />
              <button
                type="submit"
                className="px-5 h-10 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer"
              >
                {editingTplId ? "Save Edit" : "Add Template"}
              </button>
              {editingTplId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTplId(null);
                    setTemplateText("");
                  }}
                  className="px-3 h-10 rounded-lg bg-[#1b1e25] text-xs text-[#d1d5db] cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
            {filteredTemplates.map((t) => (
              <div
                key={t.id}
                className="px-3.5 py-2.5 rounded-xl bg-[#0e1014] flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-[var(--accent)]">
                    {t.trigger} · {t.personality} · {t.attribute} ·{" "}
                    {t.fetish ?? "any"}
                  </div>
                  <div className="text-[#e5e7eb] mt-0.5">{t.templateText}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditTemplate(t)}
                    className="p-1 text-[#9ca3af] hover:text-[var(--accent)] cursor-pointer"
                    title="Edit dialogue"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteTemplate(t.id)}
                    className="p-1 text-[#9ca3af] hover:text-red-400 cursor-pointer"
                    title="Delete dialogue"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: PERSONALITIES & FETISHES */}
      {activeTab === "traits" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Personalities Manager */}
          <section className="rounded-xl bg-[#15171c]/90 p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <UserCog className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="font-display text-lg font-bold text-white">
                Personalities ({personalities.length})
              </h2>
            </div>

            <form
              onSubmit={handleAddPersonality}
              className="flex flex-col gap-2.5"
            >
              <input
                type="text"
                required
                placeholder="Personality name (e.g. dominant, playful)"
                value={persName}
                onChange={(e) => setPersName(e.target.value)}
                className="input-admin"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Short description..."
                  value={persDesc}
                  onChange={(e) => setPersDesc(e.target.value)}
                  className="input-admin flex-1"
                />
                <button
                  type="submit"
                  className="px-4 h-9 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer"
                >
                  {editingPersonalityId ? "Save Changes" : "Add Personality"}
                </button>
                {editingPersonalityId && <button type="button" onClick={() => { setEditingPersonalityId(null); setPersName(""); setPersDesc(""); }} className="px-3 h-9 rounded-lg bg-white/[0.06] text-zinc-300 text-xs font-bold">Cancel</button>}
              </div>
            </form>

            <div className="flex flex-col gap-2">
              {personalities.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-[#0e1014] flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-white uppercase">
                      {p.name}
                    </div>
                    {p.description && (
                      <div className="text-[11px] text-[#9ca3af] mt-0.5">
                        {p.description}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditPersonality(p)}
                    className="p-1.5 rounded-lg text-[#9ca3af] hover:text-[var(--accent)] hover:bg-[#1a1d24] cursor-pointer"
                    title="Edit personality"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeletePersonality(p.id)}
                    className="p-1.5 rounded-lg text-[#9ca3af] hover:text-red-400 hover:bg-[#1a1d24] cursor-pointer"
                    title="Remove personality"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Fetishes Manager */}
          <section className="rounded-xl bg-[#15171c]/90 p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="font-display text-lg font-bold text-white">
                Fetishes ({fetishes.length})
              </h2>
            </div>

            <form onSubmit={handleSaveFetish} className="flex flex-col gap-2.5">
              <input
                type="text"
                required
                placeholder="Fetish Name (e.g. Glamour)"
                value={fetishName}
                onChange={(e) => setFetishName(e.target.value)}
                className="input-admin"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Short description shown to players..."
                  value={fetishDesc}
                  onChange={(e) => setFetishDesc(e.target.value)}
                  className="input-admin flex-1"
                />
                <button
                  type="submit"
                  className="px-4 h-9 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer"
                >
                  {editingFetishId ? "Save" : "Add Fetish"}
                </button>
              </div>
            </form>

            <div className="flex flex-col gap-2">
              {fetishes.map((f) => (
                <div
                  key={f.id}
                  className="p-3 rounded-xl bg-[#0e1014] flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{f.name}</div>
                    <div className="text-[11px] text-[#9ca3af] mt-0.5">
                      {f.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFetishId(f.id);
                        setFetishName(f.name);
                        setFetishDesc(f.description);
                      }}
                      className="p-1.5 rounded-lg text-[#9ca3af] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteFetish(f.id)}
                      className="p-1.5 rounded-lg text-[#9ca3af] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
