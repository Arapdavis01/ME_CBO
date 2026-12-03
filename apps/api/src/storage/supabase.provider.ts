import { Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import * as path from "node:path";
import type { StorageProvider, UploadInput, UploadResult } from "./storage.interface";

/**
 * Stores files in Supabase Storage (public bucket) using its HTTPS API.
 * Needs on Render: SUPABASE_URL (https://xxxx.supabase.co) and SUPABASE_SERVICE_ROLE_KEY.
 * Optional: SUPABASE_BUCKET (default "blog").
 */
@Injectable()
export class SupabaseStorageProvider implements StorageProvider {
  private readonly logger = new Logger(SupabaseStorageProvider.name);

  static configured(): boolean {
    return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  }

  private get base() {
    return (process.env.SUPABASE_URL ?? "").replace(/\/+$/, "");
  }
  private get key() {
    return process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  }
  private get bucket() {
    return process.env.SUPABASE_BUCKET || "blog";
  }

  async upload(input: UploadInput): Promise<UploadResult> {
    if (!SupabaseStorageProvider.configured()) {
      throw new Error("Image storage is not set up (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing)");
    }
    const ext = path.extname(input.filename).toLowerCase() || this.extFor(input.mimeType);
    const objectKey = `${input.folder}/${new Date().getFullYear()}/${randomUUID()}${ext}`;

    const res = await fetch(`${this.base}/storage/v1/object/${this.bucket}/${objectKey}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.key}`,
        apikey: this.key,
        "Content-Type": input.mimeType,
        "Cache-Control": "public, max-age=31536000",
        "x-upsert": "false",
      },
      body: input.buffer,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      this.logger.error(`Supabase upload failed (${res.status}): ${text.slice(0, 200)}`);
      throw new Error(
        res.status === 404 || /bucket/i.test(text)
          ? `Storage bucket "${this.bucket}" was not found. Run the SQL file that creates it.`
          : "Could not store the image",
      );
    }
    return {
      url: `${this.base}/storage/v1/object/public/${this.bucket}/${objectKey}`,
      key: objectKey,
      provider: "supabase",
      mimeType: input.mimeType,
      size: input.buffer.length,
    };
  }

  async delete(key: string): Promise<void> {
    try {
      await fetch(`${this.base}/storage/v1/object/${this.bucket}/${key}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${this.key}`, apikey: this.key },
      });
    } catch {
      /* ignore */
    }
  }

  private extFor(mime: string): string {
    return ({ "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" } as Record<string, string>)[mime] ?? "";
  }
}
