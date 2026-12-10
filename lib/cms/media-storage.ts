import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { mediaLimit, type ImageFormat, type Raster } from "./media-image";

export type StoredImage = {
  asset_id: string;
  public_id: string;
  cloud_name: string;
  url: string;
  format: ImageFormat;
  width: number;
  height: number;
  byte_size: number;
};

export type StorageIdentity = Pick<StoredImage, "asset_id" | "public_id" | "cloud_name" | "url">;
export interface MediaStorage {
  readonly account: string;
  upload(image: Raster): Promise<StoredImage>;
  retrieve(id: string): Promise<StoredImage | null>;
  remove(asset: StorageIdentity): Promise<void>;
}

const assetFolder = "royal-castellane";
const publicId = /^royal-castellane\/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const assetId = /^[a-zA-Z0-9_-]{16,128}$/;
const dimensions = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 12000;
const isFormat = (value: unknown): value is ImageFormat => value === "jpg" || value === "png" || value === "webp";
const providerFailure = () => new Error("Image storage request failed");

export function cloudinaryStorage(env: NodeJS.ProcessEnv = process.env, fetcher: typeof fetch = fetch): MediaStorage | null {
  const cloud = env.CLOUDINARY_CLOUD_NAME;
  const key = env.CLOUDINARY_API_KEY;
  const secret = env.CLOUDINARY_API_SECRET;
  if (!cloud || !/^[a-z0-9_-]{1,64}$/.test(cloud) || !key?.trim() || !secret?.trim()) return null;
  const base = "https://api.cloudinary.com/v1_1/" + cloud;
  const adminHeaders = { Authorization: "Basic " + Buffer.from(key + ":" + secret).toString("base64") };

  function metadata(value: unknown, expectedPublicId?: string): StoredImage {
    if (!value || typeof value !== "object") throw providerFailure();
    const data = value as Record<string, unknown>;
    const { asset_id, asset_folder, public_id, resource_type, secure_url, version, format, width, height, bytes } = data;
    if (typeof asset_id !== "string" || !assetId.test(asset_id) || typeof public_id !== "string" || !publicId.test(public_id) ||
        (expectedPublicId !== undefined && (asset_folder !== assetFolder || public_id !== expectedPublicId)) ||
        resource_type !== "image" || data.type !== "upload" || !isFormat(format) || typeof version !== "number" ||
        !Number.isSafeInteger(version) || version <= 0 || !dimensions(width) || !dimensions(height) || width * height > 40000000 ||
        typeof bytes !== "number" || !Number.isInteger(bytes) || bytes <= 0 || bytes > mediaLimit ||
        secure_url !== "https://res.cloudinary.com/" + cloud + "/image/upload/v" + version + "/" + public_id + "." + format) {
      throw providerFailure();
    }
    return { asset_id, public_id, cloud_name: cloud!, url: secure_url, format, width, height, byte_size: bytes };
  }

  async function request(path: string, init: RequestInit, allowMissing = false) {
    try {
      const response = await fetcher(base + path, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000) });
      if (allowMissing && response.status === 404) return null;
      if (!response.ok) throw providerFailure();
      return await response.json();
    } catch {
      throw providerFailure();
    }
  }

  function signed(parameters: Record<string, string>) {
    const params: Record<string, string> = { ...parameters, timestamp: String(Math.floor(Date.now() / 1000)) };
    const message = Object.keys(params).sort().map((name) => name + "=" + params[name]).join("&");
    return { ...params, api_key: key!, signature: createHash("sha256").update(message + secret).digest("hex") };
  }

  async function retrieve(id: string) {
    if (!assetId.test(id)) throw providerFailure();
    const value = await request("/resources/" + id, {
      method: "GET", headers: adminHeaders,
    }, true);
    if (value === null) return null;
    const asset = metadata(value);
    if (asset.asset_id !== id) throw providerFailure();
    return asset;
  }

  return {
    account: cloud,
    async upload(image) {
      const id = assetFolder + "/" + randomUUID();
      const form = new FormData();
      for (const [name, value] of Object.entries(signed({ public_id: id, asset_folder: assetFolder, overwrite: "false" }))) {
        form.set(name, value);
      }
      form.set("file", new Blob([Uint8Array.from(image.bytes)], { type: "image/" + (image.format === "jpg" ? "jpeg" : image.format) }), "upload." + image.format);
      const asset = metadata(await request("/image/upload", { method: "POST", body: form }), id);
      if (asset.format !== image.format || asset.width !== image.width || asset.height !== image.height ||
          asset.byte_size !== image.bytes.length) throw providerFailure();
      return asset;
    },
    retrieve,
    async remove(asset) {
      if (asset.cloud_name !== cloud || !publicId.test(asset.public_id)) throw providerFailure();
      const current = await retrieve(asset.asset_id);
      if (!current) return;
      if (current.public_id !== asset.public_id || current.url !== asset.url) throw providerFailure();
      const params = new URLSearchParams({ "asset_ids[]": asset.asset_id, invalidate: "true" });
      await request("/resources?" + params, { method: "DELETE", headers: adminHeaders });
      if (await retrieve(asset.asset_id)) throw providerFailure();
    },
  };
}
