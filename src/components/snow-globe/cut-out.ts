import { clearPlainBackground } from "./plain-background";

/** Alpha at which the scene treats a pixel as solid. */
const SOLID = 128;
/** A row or column needs this many solid pixels to count, so stray specks don't. */
const MIN_PIXELS = 4;
/** Longest side, in pixels, an SVG is drawn at. */
const SVG_SIZE = 1024;

/**
 * Turns a model's picture into a cut-out that can stand on the snow: draws an
 * SVG as pixels, clears a plain background, and trims the empty margin. Throws
 * when the picture has a busy background or is empty.
 */
export async function makeCutOut(picture: Blob): Promise<Blob> {
  const canvas = picture.type.startsWith("image/svg")
    ? await drawSvg(await picture.text())
    : await drawBitmap(picture);
  const { width, height } = canvas;
  const context = canvas.getContext("2d")!;
  const pixels = context.getImageData(0, 0, width, height);

  let bounds = measure(pixels);
  if (bounds.solidBorder > width + height) {
    if (!clearPlainBackground(pixels.data, width, height)) {
      throw new Error("The picture came back with a background, so it can’t stand in the snow.");
    }
    context.putImageData(pixels, 0, 0);
    bounds = measure(pixels);
  }
  if (bounds.width < 1 || bounds.height < 1) throw new Error("The picture came back empty.");

  const trimmed = createCanvas(bounds.width, bounds.height);
  trimmed.getContext("2d")!.drawImage(canvas, -bounds.left, -bounds.top);
  return new Promise((resolve, reject) =>
    trimmed.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The picture couldn’t be prepared."))),
      "image/png",
    ),
  );
}

/** Fetches a saved picture and turns it into a cut-out. */
export async function fetchCutOut(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("That picture couldn’t be loaded.");
  return makeCutOut(await response.blob());
}

/** Finds the solid part of the picture, and how much of the outer edge is solid. */
function measure({ data, width, height }: ImageData) {
  const rows = new Uint32Array(height);
  const columns = new Uint32Array(width);
  let solidBorder = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < SOLID) continue;
      rows[y]++;
      columns[x]++;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) solidBorder++;
    }
  }
  const counts = (count: number) => count >= MIN_PIXELS;
  const top = rows.findIndex(counts);
  const left = columns.findIndex(counts);
  return {
    solidBorder,
    top,
    left,
    width: columns.findLastIndex(counts) - left + 1,
    height: rows.findLastIndex(counts) - top + 1,
  };
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function drawBitmap(picture: Blob) {
  const bitmap = await createImageBitmap(picture);
  const canvas = createCanvas(bitmap.width, bitmap.height);
  canvas.getContext("2d", { willReadFrequently: true })!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

/**
 * Draws an SVG through an image element, where its scripts and outside links
 * can't run. Browsers need a size and namespace, which models often leave out.
 */
async function drawSvg(source: string) {
  const root = new DOMParser().parseFromString(source, "text/html").querySelector("svg");
  if (!root) throw new Error("The SVG couldn’t be read.");
  const box = root.viewBox.baseVal;
  const width = box?.width || parseFloat(root.getAttribute("width") ?? "") || SVG_SIZE;
  const height = box?.height || parseFloat(root.getAttribute("height") ?? "") || SVG_SIZE;
  if (!box?.width) root.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const scale = SVG_SIZE / Math.max(width, height);
  const canvas = createCanvas(Math.round(width * scale), Math.round(height * scale));
  root.setAttribute("width", String(canvas.width));
  root.setAttribute("height", String(canvas.height));

  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error("The SVG couldn’t be drawn.");
    });
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
