const MAX_DIMENSION = 1600;
const SQUARE_OUTPUT = 1080;

export type ProcessedImage = {
  dataUrl: string;
  width: number;
  height: number;
};

export async function readFileAsImage(file: File): Promise<HTMLImageElement> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("read error"));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.decoding = "async";
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("image load error"));
    image.src = dataUrl;
  });
  return image;
}

/**
 * Canvasに描き直してEXIFを除去しつつ、必要に応じて縮小して返す。
 * 出力はwebpの可逆寄り(0.92)で軽量化。webp未対応環境ではjpegにフォールバック。
 */
export async function sanitizeAndCompressImage(file: File): Promise<ProcessedImage> {
  const image = await readFileAsImage(file);

  let { width, height } = image;
  const longest = Math.max(width, height);
  if (longest > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / longest;
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas context unavailable");
  ctx.drawImage(image, 0, 0, width, height);

  const dataUrl = canvas.toDataURL("image/webp", 0.92);
  const finalUrl = dataUrl.startsWith("data:image/webp")
    ? dataUrl
    : canvas.toDataURL("image/jpeg", 0.9);

  return { dataUrl: finalUrl, width, height };
}

/**
 * 中央正方形にトリミングしてDataURLを返す。
 * MVPでは「とりあえず正方形に切る」ためのフォールバック処理として利用する。
 */
export async function cropCenterSquare(dataUrl: string): Promise<string> {
  const image = new Image();
  image.decoding = "async";
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("image load error"));
    image.src = dataUrl;
  });

  const size = Math.min(image.width, image.height);
  const sx = Math.floor((image.width - size) / 2);
  const sy = Math.floor((image.height - size) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = SQUARE_OUTPUT;
  canvas.height = SQUARE_OUTPUT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas context unavailable");
  ctx.drawImage(image, sx, sy, size, size, 0, 0, SQUARE_OUTPUT, SQUARE_OUTPUT);

  const out = canvas.toDataURL("image/webp", 0.92);
  return out.startsWith("data:image/webp")
    ? out
    : canvas.toDataURL("image/jpeg", 0.9);
}
