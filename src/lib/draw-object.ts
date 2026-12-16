import { readFile } from "node:fs/promises";
import path from "node:path";
import { generateImage } from "ai";
import { MODELS, type ModelKey } from "./drawing-config";

// Both files are read at run time, so next.config.ts lists them for deployment.
const STYLE_GUIDE = path.join(process.cwd(), "docs/object-style-guide.md");
const STYLE_REFERENCE = path.join(process.cwd(), "public/scene/cabin.png");

/** What to draw: an idea in words, or a photo with an optional note about it. */
export type Subject = { idea: string; photo: Uint8Array | null };

const STYLE_ONLY =
  "shows the style only. Match its paper layers, grain, colours and light. Do not draw the cabin, and do not copy its parts or decorations, such as the wreath, bow, door or windows, unless the subject calls for them.";

function describeIdea(idea: string) {
  return `## Reference picture

The attached cabin ${STYLE_ONLY}

## Subject

Draw this one object, and nothing else: ${idea}`;
}

function describePhoto(note: string) {
  return `## Reference picture

The second attached picture, the cabin, ${STYLE_ONLY}

## Subject

The first attached picture is a photo. Find the main thing in it and make a miniature of that one thing, rebuilt from scratch in layered cut card. Do not trace, retouch or cut out the photo: simplify the thing into a few thick, chunky paper layers, and turn fine texture, such as feathers, fur, wood grain or print, into a handful of large raised shapes.

Keep what makes it itself: its overall shape and proportions, its own colours in deep, muted versions, and its most distinctive details, so its owner would recognise it. Show the whole thing, completing any part the photo crops or hides.

Leave out everything else in the photo: the background, the surface it stands on, and anything around or in front of it.${
    note ? `\n\nThe person who took the photo adds: ${note}` : ""
  }`;
}

/** Draws one object in the globe's style, on a transparent background. Server only. */
export async function drawObject(
  model: ModelKey,
  { idea, photo }: Subject,
  abortSignal: AbortSignal,
) {
  const [styleGuide, cabin] = await Promise.all([
    readFile(STYLE_GUIDE, "utf8"),
    readFile(STYLE_REFERENCE),
  ]);

  // Image models take a single prompt with no separate system message, so the
  // style guide leads and the subject follows.
  const { image } = await generateImage({
    model: MODELS[model].id,
    prompt: {
      text: `${styleGuide}\n${photo ? describePhoto(idea) : describeIdea(idea)}`,
      images: photo ? [photo, cabin] : [cabin],
    },
    size: "1024x1024",
    maxRetries: 1,
    abortSignal,
    providerOptions: { azure: { background: "transparent" } },
  });
  return { data: new Uint8Array(image.uint8Array), mediaType: image.mediaType };
}
