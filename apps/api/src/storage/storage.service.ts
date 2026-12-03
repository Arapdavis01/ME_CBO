import { Injectable, Logger } from "@nestjs/common";
import { LocalStorageProvider } from "./local.provider";
import { CloudinaryStorageProvider } from "./cloudinary.provider";
import { S3StorageProvider } from "./s3.provider";
import { SupabaseStorageProvider } from "./supabase.provider";
import type { StorageProvider, UploadInput, UploadResult } from "./storage.interface";

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly provider: StorageProvider;

  constructor(
    local: LocalStorageProvider,
    cloudinary: CloudinaryStorageProvider,
    s3: S3StorageProvider,
    supabase: SupabaseStorageProvider,
  ) {
    let which = (process.env.STORAGE_PROVIDER ?? "local").toLowerCase();
    // Render's disk is wiped on every deploy, so when Supabase is set up and no
    // other cloud provider was chosen, use Supabase instead of the local disk.
    // A leftover Cloudinary setting without a real cloud name ("Invalid cloud_name") is ignored too.
    const cloudinaryReady = Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY);
    if (SupabaseStorageProvider.configured() && (which === "local" || (which === "cloudinary" && !cloudinaryReady))) {
      which = "supabase";
    }
    this.provider =
      which === "cloudinary" ? cloudinary : which === "s3" ? s3 : which === "supabase" ? supabase : local;
    this.logger.log(`Storage provider: ${which}`);
  }

  upload(input: UploadInput): Promise<UploadResult> {
    return this.provider.upload(input);
  }

  delete(key: string): Promise<void> {
    return this.provider.delete(key);
  }
}
