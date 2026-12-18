export interface GameBananaGamePreset {
  id: number;
  label: string;
  shortLabel: string;
}

export const GAMEBANANA_SWITCH_GAMES: GameBananaGamePreset[] = [
  { id: 0, label: 'Todos Switch', shortLabel: 'Todos' },
  { id: 7617, label: 'Zelda: Tears of the Kingdom', shortLabel: 'Zelda TotK' },
  { id: 5866, label: 'Zelda: Breath of the Wild', shortLabel: 'Zelda BotW' },
  { id: 6507, label: 'Mario Kart 8 Deluxe', shortLabel: 'Mario Kart 8' },
  { id: 6376, label: 'Super Mario Odyssey', shortLabel: 'Mario Odyssey' },
  { id: 18874, label: 'Super Mario Bros. Wonder', shortLabel: 'Mario Wonder' },
  { id: 17393, label: 'Pokémon Scarlet & Violet', shortLabel: 'Pokémon S/V' },
  { id: 6498, label: 'Super Smash Bros. Ultimate', shortLabel: 'Smash Ultimate' },
  { id: 17782, label: 'Metroid Prime Remastered', shortLabel: 'Metroid Prime' },
];

export interface GameBananaModSummary {
  id: number;
  name: string;
  profileUrl: string;
  thumbUrl: string | null;
  fullImageUrl: string | null;
  imageUrls: string[];
  authorName: string;
  gameName: string;
  categoryName: string;
  likeCount: number;
  viewCount: number;
  hasFiles: boolean;
  tags: string[];
}

export interface GameBananaModFile {
  id: number;
  fileName: string;
  fileSize: number;
  downloadUrl: string;
  downloadCount: number;
  description: string;
}

export interface GameBananaVideoItem {
  url: string;
  youtubeId: string | null;
  thumbUrl: string | null;
}

export interface GameBananaModDetail extends GameBananaModSummary {
  version: string;
  descriptionText: string;
  downloadCount: number;
  videos: GameBananaVideoItem[];
  files: GameBananaModFile[];
}

interface RawGbImage {
  _sBaseUrl?: string;
  _sFile?: string;
  _sFile530?: string;
  _sFile220?: string;
}

interface RawGbRecord {
  _idRow?: number;
  _sName?: string;
  _sProfileUrl?: string;
  _bHasFiles?: boolean;
  _aTags?: unknown[];
  _nLikeCount?: number;
  _nViewCount?: number;
  _nDownloadCount?: number;
  _sVersion?: string;
  _sText?: string;
  _aSubmitter?: { _sName?: string };
  _aGame?: { _sName?: string };
  _aRootCategory?: { _sName?: string };
  _aCategory?: { _sName?: string };
  _aPreviewMedia?: { _aImages?: RawGbImage[] };
  _aEmbeddedMedia?: unknown[];
  _aFiles?: {
    _idRow?: number;
    _sFile?: string;
    _nFilesize?: number;
    _sDownloadUrl?: string;
    _nDownloadCount?: number;
    _sDescription?: string;
  }[];
}

function parseImages(raw?: RawGbImage[]): {
  thumbUrl: string | null;
  fullImageUrl: string | null;
  imageUrls: string[];
} {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { thumbUrl: null, fullImageUrl: null, imageUrls: [] };
  }
  const imageUrls = raw
    .map((img) => {
      if (!img._sBaseUrl) return null;
      const file = img._sFile530 || img._sFile || img._sFile220;
      return file ? `${img._sBaseUrl}/${file}` : null;
    })
    .filter((u): u is string => Boolean(u));

  const first = raw[0];
  const thumbFile = first._sFile220 || first._sFile530 || first._sFile;
  const fullFile = first._sFile || first._sFile530 || first._sFile220;
  return {
    thumbUrl: first._sBaseUrl && thumbFile ? `${first._sBaseUrl}/${thumbFile}` : imageUrls[0] ?? null,
    fullImageUrl:
      first._sBaseUrl && fullFile ? `${first._sBaseUrl}/${fullFile}` : imageUrls[0] ?? null,
    imageUrls,
  };
}

export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      return id || null;
    }
    if (url.hostname.includes('youtube.com')) {
      const v = url.searchParams.get('v');
      if (v) return v;
      const parts = url.pathname.split('/');
      const embedIdx = parts.indexOf('embed');
      if (embedIdx >= 0 && parts[embedIdx + 1]) return parts[embedIdx + 1];
      const shortsIdx = parts.indexOf('shorts');
      if (shortsIdx >= 0 && parts[shortsIdx + 1]) return parts[shortsIdx + 1];
    }
  } catch {
    return null;
  }
  return null;
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function mapSummary(rec: RawGbRecord, fallbackGameLabel: string): GameBananaModSummary {
  const imgs = parseImages(rec._aPreviewMedia?._aImages);
  const tags = Array.isArray(rec._aTags)
    ? rec._aTags.map((t) => (typeof t === 'string' ? t : '')).filter(Boolean)
    : [];
  return {
    id: rec._idRow ?? 0,
    name: rec._sName ?? 'Mod sem título',
    profileUrl: rec._sProfileUrl ?? `https://gamebanana.com/mods/${rec._idRow ?? ''}`,
    thumbUrl: imgs.thumbUrl,
    fullImageUrl: imgs.fullImageUrl,
    imageUrls: imgs.imageUrls,
    authorName: rec._aSubmitter?._sName ?? 'Comunidade',
    gameName: rec._aGame?._sName ?? fallbackGameLabel,
    categoryName: rec._aRootCategory?._sName ?? rec._aCategory?._sName ?? 'Mod',
    likeCount: rec._nLikeCount ?? 0,
    viewCount: rec._nViewCount ?? 0,
    hasFiles: Boolean(rec._bHasFiles),
    tags,
  };
}

export function guessGameBananaPresetForTitle(gameTitle?: string): number {
  if (!gameTitle) return 7617;
  const q = gameTitle.toLowerCase();
  if (q.includes('kart')) return 6507;
  if (q.includes('odyssey') || q.includes('starburst')) return 6376;
  if (q.includes('wonder')) return 18874;
  if (q.includes('metroid')) return 17782;
  if (q.includes('skyward') || q.includes('zelda') || q.includes('kingdom')) return 7617;
  if (q.includes('pokemon') || q.includes('pokémon')) return 17393;
  if (q.includes('smash')) return 6498;
  return 7617;
}

export async function fetchGameBananaMods(params: {
  gameId: number;
  query?: string;
  page?: number;
  signal?: AbortSignal;
}): Promise<GameBananaModSummary[]> {
  const { gameId, query = '', page = 1, signal } = params;
  const trimmed = query.trim();

  let url = '';
  if (gameId > 0) {
    const qs = new URLSearchParams({
      _nPage: String(page),
      _nPerpage: '18',
      _csvModelInclusions: 'Mod',
    });
    if (trimmed) {
      qs.set('_sName', trimmed);
    }
    url = `https://gamebanana.com/apiv11/Game/${gameId}/Subfeed?${qs.toString()}`;
  } else {
    const searchStr = trimmed || 'Switch 60fps cheat';
    const qs = new URLSearchParams({
      _sSearchString: searchStr,
      _nPage: String(page),
      _nPerpage: '18',
      _sModelName: 'Mod',
    });
    url = `https://gamebanana.com/apiv11/Util/Search/Results?${qs.toString()}`;
  }

  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`GameBanana HTTP ${res.status}`);
  }
  const data = (await res.json()) as { _aRecords?: RawGbRecord[] };
  const presetLabel =
    GAMEBANANA_SWITCH_GAMES.find((g) => g.id === gameId)?.shortLabel ?? 'Switch';
  const records = Array.isArray(data._aRecords) ? data._aRecords : [];
  return records
    .filter((r) => Boolean(r._idRow && r._sName))
    .map((r) => mapSummary(r, presetLabel));
}

export async function fetchGameBananaModDetail(
  modId: number,
  signal?: AbortSignal,
): Promise<GameBananaModDetail> {
  const res = await fetch(`https://gamebanana.com/apiv11/Mod/${modId}/ProfilePage`, {
    signal,
  });
  if (!res.ok) {
    throw new Error(`GameBanana Detail HTTP ${res.status}`);
  }
  const raw = (await res.json()) as RawGbRecord;
  const base = mapSummary(raw, raw._aGame?._sName ?? 'Nintendo Switch');

  const rawVideos = Array.isArray(raw._aEmbeddedMedia) ? raw._aEmbeddedMedia : [];
  const videos: GameBananaVideoItem[] = rawVideos
    .filter((v): v is string => typeof v === 'string' && v.startsWith('http'))
    .map((url) => {
      const ytId = extractYouTubeId(url);
      return {
        url,
        youtubeId: ytId,
        thumbUrl: ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null,
      };
    });

  const files: GameBananaModFile[] = Array.isArray(raw._aFiles)
    ? raw._aFiles
        .filter((f) => Boolean(f._sDownloadUrl && f._sFile))
        .map((f) => ({
          id: f._idRow ?? 0,
          fileName: f._sFile ?? 'mod.zip',
          fileSize: f._nFilesize ?? 0,
          downloadUrl: f._sDownloadUrl ?? '',
          downloadCount: f._nDownloadCount ?? 0,
          description: f._sDescription ?? '',
        }))
    : [];

  return {
    ...base,
    version: raw._sVersion ?? '',
    descriptionText: stripHtml(raw._sText ?? '').slice(0, 600),
    downloadCount: raw._nDownloadCount ?? 0,
    videos,
    files,
  };
}
