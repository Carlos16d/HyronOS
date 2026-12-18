import { GameEntry, RomFormat, RomHeaderMetadata } from '../types/skyzu';

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  if (offset + length > bytes.length) return '';
  let out = '';
  for (let i = 0; i < length; i++) {
    const code = bytes[offset + i];
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    } else {
      out += '.';
    }
  }
  return out;
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) return 0;
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readUtf8Trimmed(bytes: Uint8Array, offset: number, length: number): string {
  if (offset + length > bytes.length) return '';
  const slice = bytes.subarray(offset, offset + length);
  const zeroIdx = slice.indexOf(0);
  const clean = zeroIdx >= 0 ? slice.subarray(0, zeroIdx) : slice;
  return new TextDecoder('utf-8', { fatal: false }).decode(clean).trim();
}

function computeFnv1aFingerprint(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  const limit = Math.min(bytes.length, 65536);
  for (let i = 0; i < limit; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).toUpperCase().padStart(8, '0');
}

function detectFormatFromExtension(filename: string): RomFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.nro')) return 'NRO';
  if (lower.endsWith('.nso')) return 'NSO';
  if (lower.endsWith('.nsp')) return 'NSP';
  if (lower.endsWith('.xci')) return 'XCI';
  return 'NRO';
}

export async function parseSwitchRomFile(file: File): Promise<GameEntry> {
  const headerSlice = file.slice(0, Math.min(file.size, 262144));
  const buffer = await headerSlice.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const extFormat = detectFormatFromExtension(file.name);
  const fingerprint = computeFnv1aFingerprint(bytes);

  const magicAt0 = readAscii(bytes, 0, 4);
  const magicAt10 = readAscii(bytes, 0x10, 4);
  const magicAt100 = readAscii(bytes, 0x100, 4);

  let format: RomFormat = extFormat;
  let magic = magicAt0 || 'NONE';
  let validSignature = false;
  let sections: RomHeaderMetadata['sections'];
  let pfsFileCount: number | undefined;
  let assetSectionFound = false;
  let extractedTitle = file.name.replace(/\.(nro|nso|nsp|xci)$/i, '');
  let extractedPublisher = 'User Imported Binary';

  if (magicAt10 === 'NRO0' || extFormat === 'NRO') {
    format = 'NRO';
    magic = magicAt10;
    validSignature = magicAt10 === 'NRO0';
    if (validSignature) {
      const textSize = readUint32LE(bytes, 0x24);
      const roSize = readUint32LE(bytes, 0x34);
      const dataSize = readUint32LE(bytes, 0x44);
      const bssSize = readUint32LE(bytes, 0x50);
      const totalNroSize = readUint32LE(bytes, 0x18);
      sections = [
        { name: '.text', offset: '0x0080', size: textSize },
        { name: '.rodata', offset: `0x${(0x80 + textSize).toString(16)}`, size: roSize },
        { name: '.data', offset: `0x${(0x80 + textSize + roSize).toString(16)}`, size: dataSize },
        { name: '.bss', offset: 'N/A', size: bssSize },
      ];
      // Check for ASET asset section appended after NRO body (within slice)
      if (totalNroSize > 0 && totalNroSize + 0x38 < bytes.length) {
        const asetMagic = readAscii(bytes, totalNroSize, 4);
        if (asetMagic === 'ASET') {
          assetSectionFound = true;
          const nacpOffset = readUint32LE(bytes, totalNroSize + 0x18);
          const absNacp = totalNroSize + nacpOffset;
          if (absNacp + 0x300 <= bytes.length) {
            const title = readUtf8Trimmed(bytes, absNacp, 0x200);
            const author = readUtf8Trimmed(bytes, absNacp + 0x200, 0x100);
            if (title) extractedTitle = title;
            if (author) extractedPublisher = author;
          }
        }
      }
    }
  } else if (magicAt0 === 'NSO0' || extFormat === 'NSO') {
    format = 'NSO';
    magic = magicAt0;
    validSignature = magicAt0 === 'NSO0';
    if (validSignature) {
      sections = [
        { name: '.text', offset: `0x${readUint32LE(bytes, 0x10).toString(16)}`, size: readUint32LE(bytes, 0x18) },
        { name: '.rodata', offset: `0x${readUint32LE(bytes, 0x20).toString(16)}`, size: readUint32LE(bytes, 0x28) },
        { name: '.data', offset: `0x${readUint32LE(bytes, 0x30).toString(16)}`, size: readUint32LE(bytes, 0x38) },
      ];
    }
  } else if (magicAt0 === 'PFS0' || extFormat === 'NSP') {
    format = 'NSP';
    magic = magicAt0;
    validSignature = magicAt0 === 'PFS0';
    if (validSignature) {
      pfsFileCount = readUint32LE(bytes, 0x04);
    }
  } else if (magicAt100 === 'HEAD' || extFormat === 'XCI') {
    format = 'XCI';
    magic = magicAt100;
    validSignature = magicAt100 === 'HEAD';
  }

  return {
    id: `user-${fingerprint}-${Date.now()}`,
    title: extractedTitle,
    publisher:
      extractedPublisher === 'User Imported Binary'
        ? 'Binário importado pelo usuário'
        : extractedPublisher,
    titleId: `0100${fingerprint}0000`,
    version: 'Binário Local',
    format,
    sizeBytes: file.size,
    compatibility: validSignature ? 'Inspected' : 'Diagnostic',
    playtimeMinutes: 0,
    lastPlayed: 'Importado agora',
    favorite: false,
    isUserImported: true,
    virtualCardLoaded: true,
    accentColor: validSignature ? '#00C3E3' : '#F59E0B',
    simulationMode: 'shader',
    headerMeta: {
      magic: magic || 'RAW',
      validSignature,
      architecture: 'AArch64 (ARMv8-A)',
      sections,
      pfsFileCount,
      assetSectionFound,
      fingerprint,
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
