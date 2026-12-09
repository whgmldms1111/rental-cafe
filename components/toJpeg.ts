// Shrink a picked photo in the browser so the data URL fits the 1MB server-action body (db.ts MAX_PHOTO).
export async function toJpeg(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1080 / img.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const q of [0.82, 0.7, 0.55, 0.4]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= 900_000) return url;
  }
  throw new Error("too big");
}
