/** How far a pixel may stray from the background colour, per channel. */
const TOLERANCE = 12;
/** Stricter inside the object, where pale snow could pass for background. */
const HOLE_TOLERANCE = 7;
/** Smallest enclosed gap to clear, such as inside a handle, as a share of the picture. */
const MIN_HOLE = 0.001;

/**
 * Clears a plain, even background from RGBA pixels, in place, for models that
 * can't return a transparent one. Answers false, changing nothing, when the
 * edge of the picture isn't one even colour.
 */
export function clearPlainBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): boolean {
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);

  const colour = [0, 1, 2].map((channel) => {
    const values = border.map((i) => data[i * 4 + channel]).sort((a, b) => a - b);
    return values[values.length >> 1];
  });
  const matches = (i: number, tolerance: number) =>
    Math.abs(data[i * 4] - colour[0]) <= tolerance &&
    Math.abs(data[i * 4 + 1] - colour[1]) <= tolerance &&
    Math.abs(data[i * 4 + 2] - colour[2]) <= tolerance;

  const edge = border.filter((i) => matches(i, TOLERANCE));
  if (edge.length < border.length * 0.9) return false;

  const seen = new Uint8Array(width * height);
  /** Collects every pixel connected to the starting ones. */
  const flood = (start: number[], tolerance: number) => {
    const found = start.filter((i) => !seen[i]);
    for (const i of found) seen[i] = 1;
    for (let n = 0; n < found.length; n++) {
      const i = found[n];
      const x = i % width;
      const visit = (next: number) => {
        if (seen[next] || !matches(next, tolerance)) return;
        seen[next] = 1;
        found.push(next);
      };
      if (x > 0) visit(i - 1);
      if (x < width - 1) visit(i + 1);
      if (i >= width) visit(i - width);
      if (i < width * (height - 1)) visit(i + width);
    }
    return found;
  };

  const cleared = new Uint8Array(width * height);
  for (const i of flood(edge, TOLERANCE)) cleared[i] = 1;
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || !matches(i, HOLE_TOLERANCE)) continue;
    const hole = flood([i], HOLE_TOLERANCE);
    if (hole.length >= seen.length * MIN_HOLE) for (const j of hole) cleared[j] = 1;
  }

  // Take one more pixel all round, where the background blends into the edge.
  for (let i = 0; i < cleared.length; i++) {
    const x = i % width;
    if (
      cleared[i] ||
      (x > 0 && cleared[i - 1]) ||
      (x < width - 1 && cleared[i + 1]) ||
      cleared[i - width] ||
      cleared[i + width]
    ) {
      data[i * 4 + 3] = 0;
    }
  }
  return true;
}
