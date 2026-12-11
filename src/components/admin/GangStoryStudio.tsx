import React, { useEffect, useMemo, useState } from "react";
import { GitBranch, Plus, Save, Trash2 } from "lucide-react";
import { api } from "../../api/client";
import type { GangOutcomeStory, GangOutcomeStoryNode, GangStageDef } from "../../gang/types";

interface Props { stages: GangStageDef[]; onToast: (message: string) => void; }

const makeNode = (nodeId: string): GangOutcomeStoryNode => ({
  nodeId, characterName: "Narrator", portraitUrl: "", backgroundUrl: "", text: "Enter the scene dialogue...",
  expression: "neutral", animationUrl: "", soundUrl: "", nextNodeId: "", choices: [],
});

const makeStory = (stageId: string): GangOutcomeStory => ({
  storyId: `gang-story-${crypto.randomUUID()}`, stageId, outcome: "victory", trigger: "any",
  title: "New Gang Mode Story", enabled: true, nodes: [makeNode("scene-1")],
});

export const GangStoryStudio: React.FC<Props> = ({ stages, onToast }) => {
  const [stories, setStories] = useState<GangOutcomeStory[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState("scene-1");
  const [draft, setDraft] = useState<GangOutcomeStory | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const result = await api.gang.adminListStories();
      setStories(result.stories);
      if (selectedId) {
        const fresh = result.stories.find((story) => story.storyId === selectedId);
        if (fresh) setDraft(fresh);
      }
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not load Gang Mode stories");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const selectedNode = useMemo(() => draft?.nodes.find((node) => node.nodeId === selectedNodeId) ?? draft?.nodes[0], [draft, selectedNodeId]);
  const updateStory = <K extends keyof GangOutcomeStory>(key: K, value: GangOutcomeStory[K]) => {
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };
  const updateNode = (patch: Partial<GangOutcomeStoryNode>) => {
    if (!draft || !selectedNode) return;
    setDraft({ ...draft, nodes: draft.nodes.map((node) => node.nodeId === selectedNode.nodeId ? { ...node, ...patch } : node) });
  };
  const addNode = () => {
    if (!draft) return;
    const id = `scene-${draft.nodes.length + 1}-${crypto.randomUUID().slice(0, 5)}`;
    setDraft({ ...draft, nodes: [...draft.nodes, makeNode(id)] });
    setSelectedNodeId(id);
  };
  const deleteNode = () => {
    if (!draft || !selectedNode || draft.nodes.length <= 1) return;
    const remaining = draft.nodes.filter((node) => node.nodeId !== selectedNode.nodeId);
    setDraft({ ...draft, nodes: remaining.map((node) => ({
      ...node,
      nextNodeId: node.nextNodeId === selectedNode.nodeId ? "" : node.nextNodeId,
      choices: node.choices.filter((choice) => choice.nextNodeId !== selectedNode.nodeId),
    })) });
    setSelectedNodeId(remaining[0].nodeId);
  };
  const save = async () => {
    if (!draft) return;
    if (!stages.some((stage) => stage.stageId === draft.stageId)) return onToast("Select a saved stage first.");
    const ids = new Set(draft.nodes.map((node) => node.nodeId));
    for (const node of draft.nodes) {
      if (!node.text.trim()) return onToast(`Dialogue is empty in ${node.nodeId}.`);
      if (node.nextNodeId && !ids.has(node.nextNodeId)) return onToast(`Invalid next scene in ${node.nodeId}.`);
      if (node.choices.some((choice) => !choice.label.trim() || !ids.has(choice.nextNodeId))) return onToast(`Check the choices in ${node.nodeId}.`);
    }
    setSaving(true);
    try {
      const { story } = await api.gang.adminSaveStory(draft.storyId, {
        stageId: draft.stageId, outcome: draft.outcome, trigger: draft.trigger, title: draft.title,
        enabled: draft.enabled, nodes: draft.nodes,
      });
      setStories((previous) => [...previous.filter((item) => item.storyId !== story.storyId), story]);
      setSelectedId(story.storyId); setDraft(story); onToast("Gang Mode outcome story saved.");
    } catch (error) { onToast(error instanceof Error ? error.message : "Could not save story"); }
    finally { setSaving(false); }
  };
  const create = () => {
    const stageId = stages[0]?.stageId;
    if (!stageId) return onToast("Create and save a stage before adding its story.");
    const story = makeStory(stageId);
    setDraft(story); setSelectedId(""); setSelectedNodeId("scene-1");
  };
  const choose = (story: GangOutcomeStory) => { setSelectedId(story.storyId); setDraft(story); setSelectedNodeId(story.nodes[0]?.nodeId ?? ""); };
  const remove = async () => {
    if (!draft || !stories.some((story) => story.storyId === draft.storyId)) return;
    if (!window.confirm(`Delete story "${draft.title}"?`)) return;
    try {
      await api.gang.adminDeleteStory(draft.storyId);
      setStories((previous) => previous.filter((story) => story.storyId !== draft.storyId));
      setDraft(null); setSelectedId(""); onToast("Story deleted.");
    } catch (error) { onToast(error instanceof Error ? error.message : "Could not delete story"); }
  };

  if (loading) return <div className="rounded-xl border border-white/10 bg-[#121622] p-5 text-sm text-zinc-400">Loading outcome stories...</div>;
  const field = "w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-amber-400/60";
  const label = "mb-1 block text-[11px] font-bold uppercase tracking-wide text-zinc-400";
  return <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
    <aside className="space-y-3 xl:col-span-4">
      <button onClick={create} className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-3 py-2.5 text-xs font-black uppercase tracking-wider text-black"><Plus size={15}/> New outcome story</button>
      <div className="space-y-2">
        {stories.map((story) => <button key={story.storyId} onClick={() => choose(story)} className={`w-full rounded-xl border p-3 text-left ${selectedId === story.storyId ? "border-amber-400 bg-amber-400/10" : "border-white/10 bg-[#121622]"}`}>
          <div className="flex items-center justify-between gap-2"><span className="text-sm font-bold text-white">{story.title}</span><span className={`text-[9px] font-black uppercase ${story.outcome === "victory" ? "text-emerald-300" : "text-rose-300"}`}>{story.outcome}</span></div>
          <div className="mt-1 text-[10px] text-zinc-400">{stages.find((stage) => stage.stageId === story.stageId)?.name ?? story.stageId} · {story.trigger.replace("_", " ")} · {story.nodes.length} scenes</div>
          {!story.enabled && <div className="mt-1 text-[9px] font-bold uppercase text-amber-300">Disabled</div>}
        </button>)}
        {!stories.length && <div className="rounded-xl border border-dashed border-white/15 p-4 text-xs text-zinc-500">No outcome stories yet. Create one for a saved stage.</div>}
      </div>
    </aside>
    <section className="space-y-4 rounded-xl border border-white/10 bg-[#121622] p-4 xl:col-span-8">
      {!draft ? <div className="py-16 text-center text-sm text-zinc-500">Choose a story or create a new one.</div> : <>
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-black uppercase tracking-wider text-white">Battle Story & Outcomes</h3><p className="text-xs text-zinc-400">Build dialogue scenes and connect branches without code.</p></div><div className="flex gap-2"><button onClick={remove} disabled={!stories.some((story) => story.storyId === draft.storyId)} className="rounded-lg border border-rose-400/30 px-3 py-2 text-xs text-rose-300 disabled:opacity-30"><Trash2 size={14}/></button><button onClick={() => void save()} disabled={saving} className="flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-black text-black disabled:opacity-50"><Save size={14}/>{saving ? "Saving..." : "Save story"}</button></div></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label><span className={label}>Story title</span><input className={field} value={draft.title} onChange={(e) => updateStory("title", e.target.value)}/></label>
          <label><span className={label}>Stage</span><select className={field} value={draft.stageId} onChange={(e) => updateStory("stageId", e.target.value)}>{stages.map((stage) => <option key={stage.stageId} value={stage.stageId}>{stage.areaName} — {stage.name}</option>)}</select></label>
          <label><span className={label}>Outcome</span><select className={field} value={draft.outcome} onChange={(e) => { const outcome = e.target.value as GangOutcomeStory["outcome"]; updateStory("outcome", outcome); const validTrigger = outcome === "victory" ? ["any", "first_clear", "repeat_clear"].includes(draft.trigger) : ["any", "first_defeat", "repeat_defeat"].includes(draft.trigger); if (!validTrigger) updateStory("trigger", "any"); }}><option value="victory">Victory</option><option value="defeat">Defeat</option></select></label>
          <label><span className={label}>Play when</span><select className={field} value={draft.trigger} onChange={(e) => updateStory("trigger", e.target.value as GangOutcomeStory["trigger"])}><option value="any">Every time</option>{draft.outcome === "victory" ? <><option value="first_clear">First clear victory</option><option value="repeat_clear">Repeat victory</option></> : <><option value="first_defeat">First defeat</option><option value="repeat_defeat">Repeat defeat</option></>}</select></label>
          <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={draft.enabled} onChange={(e) => updateStory("enabled", e.target.checked)}/> Story enabled</label>
        </div>
        <div className="border-t border-white/10 pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><div className="text-xs font-black uppercase tracking-wider text-white">Story flow</div><div className="text-[10px] text-zinc-500">Each scene can continue linearly or branch into player choices.</div></div><button onClick={addNode} className="flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-[10px] font-bold text-zinc-200"><Plus size={13}/> Add scene</button></div>
          <div className="flex flex-wrap gap-2">{draft.nodes.map((node, index) => <button key={node.nodeId} onClick={() => setSelectedNodeId(node.nodeId)} className={`rounded-lg border px-3 py-2 text-[10px] font-bold ${selectedNode?.nodeId === node.nodeId ? "border-amber-400 bg-amber-400/10 text-amber-200" : "border-white/10 bg-black/20 text-zinc-300"}`}>Scene {index + 1}</button>)}</div>
        </div>
        {selectedNode && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label><span className={label}>Character / speaker</span><input className={field} value={selectedNode.characterName} onChange={(e) => updateNode({ characterName: e.target.value })}/></label>
          <label><span className={label}>Expression</span><input className={field} value={selectedNode.expression} onChange={(e) => updateNode({ expression: e.target.value })} placeholder="neutral, angry, relieved"/></label>
          <label><span className={label}>Portrait asset URL</span><input className={field} value={selectedNode.portraitUrl} onChange={(e) => updateNode({ portraitUrl: e.target.value })}/></label>
          <label><span className={label}>Background asset URL</span><input className={field} value={selectedNode.backgroundUrl} onChange={(e) => updateNode({ backgroundUrl: e.target.value })}/></label>
          <label><span className={label}>Animation asset URL (GIF / WebP)</span><input className={field} value={selectedNode.animationUrl} onChange={(e) => updateNode({ animationUrl: e.target.value })} placeholder="/gang/story/hero-victory.gif"/></label>
          <label><span className={label}>Sound URL</span><input className={field} value={selectedNode.soundUrl} onChange={(e) => updateNode({ soundUrl: e.target.value })}/></label>
          <label className="sm:col-span-2"><span className={label}>Dialogue</span><textarea className={`${field} min-h-24`} value={selectedNode.text} onChange={(e) => updateNode({ text: e.target.value })}/></label>
          {(selectedNode.backgroundUrl || selectedNode.portraitUrl || selectedNode.animationUrl) && <div className="sm:col-span-2 flex flex-wrap gap-3 rounded-lg border border-white/10 bg-black/20 p-3">{selectedNode.backgroundUrl && <div className="min-w-0 flex-1"><div className={label}>Background preview</div><img src={selectedNode.backgroundUrl} alt="Story background preview" className="h-28 w-full rounded-md object-cover"/></div>}{selectedNode.animationUrl && <div><div className={label}>Animation preview</div><img src={selectedNode.animationUrl} alt="Animation preview" className="h-28 max-w-36 rounded-md bg-black object-contain"/></div>}{selectedNode.portraitUrl && <div><div className={label}>Portrait preview</div><img src={selectedNode.portraitUrl} alt="Portrait preview" className="h-28 w-24 rounded-md bg-black object-contain"/></div>}</div>}
          <label className="sm:col-span-2"><span className={label}>Continue to scene</span><select className={field} value={selectedNode.nextNodeId} onChange={(e) => updateNode({ nextNodeId: e.target.value })}><option value="">End story / use choices</option>{draft.nodes.filter((node) => node.nodeId !== selectedNode.nodeId).map((node, index) => <option key={node.nodeId} value={node.nodeId}>Scene {draft.nodes.findIndex((item) => item.nodeId === node.nodeId) + 1} — {node.characterName || `Scene ${index + 1}`}</option>)}</select></label>
          <div className="sm:col-span-2 rounded-lg border border-white/10 bg-black/20 p-3"><div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-1 text-[10px] font-black uppercase text-zinc-300"><GitBranch size={13}/> Player choices</span><button disabled={draft.nodes.every((node) => node.nodeId === selectedNode.nodeId)} onClick={() => updateNode({ choices: [...selectedNode.choices, { label: "New choice", nextNodeId: draft.nodes.find((node) => node.nodeId !== selectedNode.nodeId)!.nodeId }] })} className="text-[10px] font-bold text-amber-300">+ Add choice</button></div>
            {selectedNode.choices.map((choice, index) => <div key={`${selectedNode.nodeId}-choice-${index}`} className="mb-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]"><input className={field} value={choice.label} onChange={(e) => updateNode({ choices: selectedNode.choices.map((item, i) => i === index ? { ...item, label: e.target.value } : item) })}/><select className={field} value={choice.nextNodeId} onChange={(e) => updateNode({ choices: selectedNode.choices.map((item, i) => i === index ? { ...item, nextNodeId: e.target.value } : item) })}>{draft.nodes.filter((node) => node.nodeId !== selectedNode.nodeId).map((node) => <option key={node.nodeId} value={node.nodeId}>Scene {draft.nodes.findIndex((item) => item.nodeId === node.nodeId) + 1}</option>)}</select><button onClick={() => updateNode({ choices: selectedNode.choices.filter((_, i) => i !== index) })} className="px-2 text-rose-300">Remove</button></div>)}
            {!selectedNode.choices.length && <p className="text-[10px] text-zinc-500">No choices. The scene follows its Continue target.</p>}
          </div>
          <div className="sm:col-span-2 flex justify-end"><button disabled={draft.nodes.length <= 1} onClick={deleteNode} className="text-[10px] font-bold text-rose-300 disabled:opacity-30">Delete this scene</button></div>
        </div>}
        <div className="rounded-lg border border-white/10 bg-black/20 p-3"><div className="mb-1 text-[10px] font-black uppercase text-zinc-400">Flow preview</div><div className="flex flex-wrap items-center gap-2 text-[10px]">{draft.nodes.map((node, index) => <React.Fragment key={node.nodeId}><span className="rounded border border-white/10 px-2 py-1 text-zinc-200">{index + 1}. {node.characterName}</span>{index < draft.nodes.length - 1 && <span className="text-zinc-600">→</span>}</React.Fragment>)}</div></div>
      </>}
    </section>
  </div>;
};
