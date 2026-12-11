import "server-only";

export const mediaLimit = 4 * 1024 * 1024;
export const videoLimit = 50 * 1024 * 1024;
export type ImageFormat = "jpg" | "png" | "webp";
export type VideoFormat = "mp4" | "webm";
export type MediaFormat = ImageFormat | VideoFormat;
export type Raster = { format: ImageFormat; width: number; height: number; bytes: Buffer };
export type VideoAsset = { format: VideoFormat; bytes: Buffer };

export function isVideoFormat(value: unknown): value is VideoFormat {
  return value === "mp4" || value === "webm";
}

export function validateAlt(value: unknown) {
  if (typeof value !== "string" || /[<>\p{Cc}]/u.test(value)) return null;
  const alt = value.trim();
  return alt && Array.from(alt).length <= 1000 ? alt : null;
}

export function fileLabel(value: string) {
  return Array.from((value.split(/[/\\]/).pop() ?? "").replace(/[<>\p{Cc}]/gu, "").trim()).slice(0, 160).join("") || "image";
}

function png(bytes: Buffer): [number, number] | undefined {
  if (bytes.length < 45 || !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return;
  let data = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const tag = bytes.toString("ascii", offset + 4, offset + 8);
    const end = offset + 12 + length;
    if (end > bytes.length || (offset === 8 && (tag !== "IHDR" || length !== 13))) return;
    if (tag === "IDAT" && length > 0) data = true;
    if (tag === "IEND") {
      if (data && length === 0 && end === bytes.length) return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
      return;
    }
    offset = end;
  }
}

function jpeg(bytes: Buffer): [number, number] | undefined {
  if (bytes.length < 16 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return;
  let size: [number, number] | undefined;
  for (let offset = 2; offset + 4 < bytes.length;) {
    if (bytes[offset++] !== 255) return;
    while (bytes[offset] === 255) offset++;
    if (offset + 3 > bytes.length) return;
    const marker = bytes[offset++];
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length >= bytes.length) return;
    if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) size = [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)];
    if (marker === 0xda) return offset + length < bytes.length - 2 ? size : undefined;
    offset += length;
  }
}

function webp(bytes: Buffer): [number, number] | undefined {
  if (bytes.length < 26 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) + 8 !== bytes.length) return;
  let dimensions: [number, number] | undefined;
  let canvas: [number, number] | undefined;
  let offset = 12;
  for (; offset + 8 <= bytes.length;) {
    const kind = bytes.toString("ascii", offset, offset + 4);
    const length = bytes.readUInt32LE(offset + 4);
    const data = offset + 8;
    if (data + length + length % 2 > bytes.length) return;
    if (kind === "ANIM" || kind === "ANMF") return;
    if (kind === "VP8X" && length === 10) canvas = [bytes.readUIntLE(data + 4, 3) + 1, bytes.readUIntLE(data + 7, 3) + 1];
    if (kind === "VP8 " && length > 10 && bytes.subarray(data + 3, data + 6).equals(Buffer.from([157, 1, 42]))) {
      dimensions = [bytes.readUInt16LE(data + 6) & 16383, bytes.readUInt16LE(data + 8) & 16383];
    }
    if (kind === "VP8L" && length > 5 && bytes[data] === 47) {
      const size = bytes.readUInt32LE(data + 1);
      dimensions = [(size & 16383) + 1, ((size >>> 14) & 16383) + 1];
    }
    offset = data + length + length % 2;
  }
  if (offset === bytes.length && dimensions && (!canvas || canvas.every((value, i) => value === dimensions?.[i]))) return dimensions;
}

export function raster(bytes: Buffer): Raster | null {
  if (bytes.length === 0 || bytes.length > mediaLimit) return null;
  for (const [format, inspect] of [["jpg", jpeg], ["png", png], ["webp", webp]] as const) {
    const size = inspect(bytes);
    if (!size) continue;
    const [width, height] = size;
    if (width < 1 || height < 1 || width > 12000 || height > 12000 || width * height > 40000000) return null;
    return { format, width, height, bytes };
  }
  return null;
}

/**
 * Validates raw MP4 (ISO BMFF `ftyp` box) or WebM (EBML header) bytes up to `videoLimit`.
 * Never trusts client MIME headers alone.
 */
export function inspectVideo(bytes: Buffer): VideoAsset | null {
  if (bytes.length < 16 || bytes.length > videoLimit) return null;
  // MP4 / ISO BMFF: bytes 4..7 === "ftyp" and box size >= 16 and <= bytes.length
  const boxSize = bytes.readUInt32BE(0);
  if (boxSize >= 16 && boxSize <= bytes.length && bytes.toString("ascii", 4, 8) === "ftyp") {
    return { format: "mp4", bytes };
  }
  // WebM / Matroska EBML header: 0x1A 0x45 0xDF 0xA3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    const header = bytes.subarray(0, Math.min(bytes.length, 64));
    if (header.includes(Buffer.from("webm", "ascii"))) {
      return { format: "webm", bytes };
    }
  }
  return null;
}
