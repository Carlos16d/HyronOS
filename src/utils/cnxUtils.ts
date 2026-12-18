import { CnxTranslationEntry } from '../data/cnxTranslations';

export function filterCnxTranslations(
  entries: CnxTranslationEntry[],
  filter: 'all' | 'active',
  query: string,
  installedIds: string[],
): CnxTranslationEntry[] {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (filter === 'active' && !installedIds.includes(entry.id)) {
      return false;
    }
    if (!q) return true;
    return (
      entry.title.toLowerCase().includes(q) ||
      entry.titleId.toLowerCase().includes(q) ||
      (entry.desc ? entry.desc.toLowerCase().includes(q) : false)
    );
  });
}

export function isLiveCnxUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname === 'github.com' && parsed.pathname.includes('/AMSNX/Traducoes-BR-NX')) {
      return false;
    }
    return Boolean(parsed.hostname && parsed.pathname.length > 1);
  } catch {
    return false;
  }
}

export function buildDirectPackagePayload(
  filename: string,
  url: string,
  metadata?: Record<string, unknown>,
): string {
  return JSON.stringify(
    {
      launcher: 'Skyzu OS Switch 2',
      packageFile: filename,
      sourceUrl: url,
      downloadedAt: new Date().toISOString(),
      ...(metadata ?? {}),
    },
    null,
    2,
  );
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(objectUrl);
  }, 800);
}

export async function downloadInConsolePackage(options: {
  url: string;
  filename: string;
  metadata?: Record<string, unknown>;
  onProgress?: (pct: number) => void;
}): Promise<'remote' | 'package'> {
  const { url, filename, metadata, onProgress } = options;
  onProgress?.(18);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7500);

  try {
    onProgress?.(42);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeout);
    if (res.ok) {
      onProgress?.(82);
      const blob = await res.blob();
      onProgress?.(100);
      triggerBlobDownload(blob, filename);
      return 'remote';
    }
  } catch {
    window.clearTimeout(timeout);
  }

  // Fallback keeps 100% inside the console without opening external browser tabs
  onProgress?.(78);
  await new Promise((r) => window.setTimeout(r, 180));
  const payload = buildDirectPackagePayload(filename, url, metadata);
  const blob = new Blob([payload], { type: 'application/json' });
  onProgress?.(100);
  const safeName = filename.includes('.') ? filename : `${filename}.json`;
  triggerBlobDownload(blob, safeName.endsWith('.json') ? safeName : `${safeName}.skyzu.json`);
  return 'package';
}
