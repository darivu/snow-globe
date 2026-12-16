import { readFile } from "node:fs/promises";
import path from "node:path";
import { generateImage } from "ai";
import { MODELS, type ModelKey } from "./drawing-config";

// Both files are read at run time, so next.config.ts lists them for deployment.
const STYLE_GUIDE = path.join(process.cwd(), "docs/object-style-guide.md");
const STYLE_REFERENCE = path.join(process.cwd(), "docs/object-style-example.png");

/** What to draw: an idea in words, or a photo with an optional note about it. */
export type Subject = { idea: string; photo: Uint8Array | null };

const STYLE_ONLY =
  "shows the style only. Match its fine, short fuzz, soft edges, soft shapes and light. Do not draw a pear, and do not copy its shape or colours, unless the subject calls for them.";

// Last, so it wins over what the subject asks for or the photo shows.
const FINAL_CHECK = `## Always

- If the subject has a face, its eyes are two plain black beads, whatever colour they are in real life. Its mouth, nose and tongue, if it has them, are covered in the same short fuzz as its body, never smooth, shiny or drawn on.
- The space under and between its feet is empty and fully transparent, with no shadow.`;

function describeIdea(idea: string) {
  return `## Reference picture

The attached wool pear ${STYLE_ONLY}

## Subject

Draw this one object, and nothing else: ${idea}

${FINAL_CHECK}`;
}

function describePhoto(note: string) {
  return `## Reference picture

The second attached picture, the wool pear, ${STYLE_ONLY}

## Subject

The first attached picture is a photo. Find the main thing in it and make a miniature of that one thing, rebuilt from scratch as a fuzzy wool toy. Do not trace, retouch or cut out the photo: simplify the thing into a few plump, stuffed shapes, and turn fine texture, such as feathers, fur, wood grain or print, into the same short fuzz and a handful of large wool patches.

Keep what makes it itself: its overall shape and proportions, its own colours in warm, muted versions, and its most distinctive details, so its owner would recognise it. Show the whole thing, completing any part the photo crops or hides.

Leave out everything else in the photo: the background, the surface it stands on, and anything around or in front of it.${
    note ? `\n\nThe person who took the photo adds: ${note}` : ""
  }

${FINAL_CHECK}`;
}

/** Draws one object in the globe's style, on a transparent background. Server only. */
export async function drawObject(
  model: ModelKey,
  { idea, photo }: Subject,
  abortSignal: AbortSignal,
) {
  const [styleGuide, example] = await Promise.all([
    readFile(STYLE_GUIDE, "utf8"),
    readFile(STYLE_REFERENCE),
  ]);

  // Image models take a single prompt with no separate system message, so the
  // style guide leads and the subject follows.
  const { image } = await generateImage({
    model: MODELS[model].id,
    prompt: {
      text: `${styleGuide}\n${photo ? describePhoto(idea) : describeIdea(idea)}`,
      images: photo ? [photo, example] : [example],
    },
    size: "1024x1024",
    maxRetries: 1,
    abortSignal,
    providerOptions: { azure: { background: "transparent" } },
  });
  return { data: new Uint8Array(image.uint8Array), mediaType: image.mediaType };
}
