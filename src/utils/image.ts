/**
 * Photos chosen from the device (specs/stage-1.md §14.4): scaled so the longest side is at most
 * 1280px and re-encoded as JPEG, aiming at about 300 KB, then kept as a data URL in the demo store.
 * Browser only (canvas); not run in unit tests.
 */
export const MAX_PHOTO_SIDE = 1280;
const TARGET_BYTES = 300 * 1024;

export interface ScaledPhoto {
  url: string;
  width: number;
  height: number;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file isn’t a photo we can open.'));
    };
    image.src = url;
  });
}

/** The size of a data URL's payload in bytes. */
function dataUrlBytes(url: string): number {
  const base64 = url.slice(url.indexOf(',') + 1);
  return Math.floor((base64.length * 3) / 4);
}

export async function scalePhoto(file: File): Promise<ScaledPhoto> {
  if (!file.type.startsWith('image/')) throw new Error('Choose a photo (JPEG, PNG, WebP or GIF).');
  const image = await loadImage(file);
  const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser can’t prepare the photo.');
  // JPEG has no transparency: paint a light background first.
  context.fillStyle = '#fffdf7';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  let url = canvas.toDataURL('image/jpeg', 0.82);
  for (const quality of [0.7, 0.55, 0.4]) {
    if (dataUrlBytes(url) <= TARGET_BYTES) break;
    url = canvas.toDataURL('image/jpeg', quality);
  }
  return { url, width, height };
}
