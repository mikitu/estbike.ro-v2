import type { Media, Workspace } from "./types";

export const mediaRoles = {
  product: "Fotografie produs",
  colour: "Fotografie de culoare",
  banner: "Banner descriere",
} satisfies Record<Media["role"], string>;

export const mediaFormats: Record<Workspace["uploadPolicy"]["types"][number], string> = {
  "image/jpeg": "JPEG",
  "image/png": "PNG",
  "image/webp": "WebP",
};

export function mediaName(image: Media, uploads: Workspace["uploads"]) {
  return uploads.find((item) => item.src === image.src)?.filename ?? image.src.split("/").at(-1) ?? image.src;
}

export function moveMedia(media: Media[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= media.length || to >= media.length) return media;
  const next = [...media];
  const [image] = next.splice(from, 1);
  next.splice(to, 0, image);
  return next;
}

export function normalizeMediaSearch(value: string) {
  return value
    .trim()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("ro");
}

export function fileSize(bytes: number) {
  return bytes < 1024
    ? bytes + " B"
    : bytes < 1024 * 1024
      ? Math.ceil(bytes / 1024) + " KB"
      : (bytes / (1024 * 1024)).toLocaleString("ro-RO", { maximumFractionDigits: 1 }) + " MB";
}
