/**
 * Shrinks a photo on the phone before it is sent: at most 1280 px on the long side, JPEG,
 * about 150 KB (doc 02 P-ORD-08 and doc 05 files: proof photos are small). A phone photo of
 * 4 MB becomes a fast upload even on weak internet.
 */
const MAX_SIDE = 1280;
const TARGET_BYTES = 200 * 1024;

export interface ShrunkPhoto {
  mime: 'image/jpeg';
  /** base64 without the "data:" prefix, as the API wants it. */
  base64: string;
  /** For showing the photo on this screen. */
  previewUrl: string;
  bytes: number;
}

export async function shrinkPhoto(file: File): Promise<ShrunkPhoto> {
  if (!file.type.startsWith('image/')) throw new Error('Choose a photo');
  // createImageBitmap turns the photo the right way up (phone cameras save it sideways).
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('This photo can’t be opened. Try another one');
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let blob: Blob | null = null;
  for (const quality of [0.72, 0.6, 0.48, 0.36]) {
    blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', quality));
    if (blob && blob.size <= TARGET_BYTES) break;
  }
  if (!blob) throw new Error('This photo can’t be used. Try another one');
  const dataUrl = await new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => fail(new Error('This photo can’t be read'));
    r.readAsDataURL(blob);
  });
  return {
    mime: 'image/jpeg',
    base64: dataUrl.slice(dataUrl.indexOf(',') + 1),
    previewUrl: URL.createObjectURL(blob),
    bytes: blob.size,
  };
}
