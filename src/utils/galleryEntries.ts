import type { Performer } from "../types/game";

export interface CharacterSceneItem {
  name: string;
  assetUrl: string | null;
  unlocked: boolean;
  requiredCardLevel: number;
}

export interface CharacterSceneProgress {
  cardId: string;
  scenes: CharacterSceneItem[];
}

export interface GalleryEntry {
  label: string;
  url: string | null;
  isVideo: boolean;
  unlocked: boolean;
  requiredLevel: number;
}

export function buildCardGalleryEntries(
  card: Performer,
  progChar?: CharacterSceneProgress
): {
  entries: GalleryEntry[];
  unlockedEntries: GalleryEntry[];
  unlockedScenesCount: number;
  totalScenesCount: number;
} {
  const cardLv = card.cardLevel ?? 1;
  const progScenes = progChar?.scenes ?? [];
  const winUrls = Array.from(
    new Set(
      [card.winVideoUrl, ...(card.winVideoUrls ?? [])].filter(
        (u): u is string => Boolean(u)
      )
    )
  );
  const loseUrls = Array.from(
    new Set(
      [card.loseVideoUrl, ...(card.loseVideoUrls ?? [])].filter(
        (u): u is string => Boolean(u)
      )
    )
  );
  const winUrlSet = new Set(winUrls);

  let sceneEntries: GalleryEntry[];
  if (progScenes.length > 0) {
    const mapped: GalleryEntry[] = progScenes.map((s) => {
      const isWin = s.assetUrl ? winUrlSet.has(s.assetUrl) : false;
      const req = isWin ? 1 : s.requiredCardLevel;
      const isUnlocked = Boolean((s.unlocked || isWin || cardLv >= req) && s.assetUrl);
      return {
        label: s.name,
        url: isUnlocked ? s.assetUrl : null,
        isVideo: true,
        unlocked: isUnlocked,
        requiredLevel: req,
      };
    });
    const existingUrls = new Set(
      progScenes.map((s) => s.assetUrl).filter((u): u is string => Boolean(u))
    );
    const extraWins: GalleryEntry[] = winUrls
      .filter((u) => !existingUrls.has(u))
      .map((url, idx) => ({
        label: winUrls.length > 1 ? `Win Scene ${idx + 1}` : "Win Scene",
        url,
        isVideo: true,
        unlocked: true,
        requiredLevel: 1,
      }));
    sceneEntries = [...extraWins, ...mapped];
  } else {
    sceneEntries = [
      ...winUrls.map((url, idx) => ({
        label: winUrls.length > 1 ? `Win Scene ${idx + 1}` : "Win Scene",
        url,
        isVideo: true,
        unlocked: true,
        requiredLevel: 1,
      })),
      ...loseUrls.map((url, idx) => {
        const req = idx + 2;
        const unlocked = cardLv >= req;
        return {
          label: `Scene ${idx + 1}`,
          url: unlocked ? url : null,
          isVideo: true,
          unlocked,
          requiredLevel: req,
        };
      }),
    ];
  }

  const entries: GalleryEntry[] = [
    {
      label: "Portrait",
      url: card.portraitUrl,
      isVideo: false,
      unlocked: true,
      requiredLevel: 1,
    },
    ...sceneEntries,
  ];
  const unlockedEntries = entries.filter((e) => e.unlocked && e.url);

  return {
    entries,
    unlockedEntries,
    unlockedScenesCount: sceneEntries.filter((e) => e.unlocked).length,
    totalScenesCount: sceneEntries.length,
  };
}
