import { z } from "zod";

export const mediaSource = z.string().min(1).max(300);
export const mediaType = z.enum(["image/jpeg", "image/png", "image/webp"]);
export const mediaUploadPolicy = {
  types: mediaType.options,
  maxBytes: 8 * 1024 * 1024,
  maxPixels: 32_000_000,
  maxAssets: 100,
};
export const mediaPolicy = z.object({
  types: z.array(mediaType),
  maxBytes: z.number().int().positive(),
  maxPixels: z.number().int().positive(),
  maxAssets: z.number().int().positive(),
});

