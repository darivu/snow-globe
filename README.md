# Snow Globe

An interactive 3D snow globe you can play with in the browser: a paper-relief
globe on a desk under a moonlit winter window, with a little cabin inside.
Shake it and the snow whirls up, blow on it and the flakes drift, and a quiet
soundtrack plays while you watch them settle.

**Try it: [snow-globe-original.vercel.app](https://snow-globe-original.vercel.app)**

## How to use it

| To | Do this |
| --- | --- |
| Look around | Drag the scene |
| Shake the globe | Click **Shake**, or press `Space` |
| Blow the snow about | Click **Blow**, or press `B` |
| Blow for real | Click **Camera** (or press `C`), allow the camera, and blow at your screen |
| Turn the music off or on | Click **Music**, or press `M` |

The music starts with your first click or key press, as browsers don't let
sound play before then. If you turn it off, it stays off next time.

Blowing into the camera works by watching your mouth: the face tracking
([MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker))
runs entirely in your browser. No video is sent anywhere.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or later.

```bash
git clone https://github.com/Anna-Arteeva/snow-globe-original.git
cd snow-globe-original
npm install
npm run dev
```

Then open [localhost:3000](http://localhost:3000). No API keys or accounts
are needed.

## How it's made

- [Next.js](https://nextjs.org) and React for the page
- [three.js](https://threejs.org) for the 3D scene: the globe model, the
  paper-cut window and desk, and the snow, drawn as particles that settle on
  the snow bed
- The cabin is a single cut-out picture standing inside the glass
  (`public/scene/cabin.webp`)

| Path | What's there |
| --- | --- |
| `src/components/snow-globe/SnowGlobe.tsx` | The page: the scene, the toolbar and the camera preview |
| `src/components/snow-globe/scene.ts` | Sets up three.js: camera, lights, the globe and the cabin |
| `src/components/snow-globe/snow.ts` | The falling snow, shaking and blowing |
| `src/components/snow-globe/interior.ts` | The window, the winter landscape, the desk and the lantern |
| `src/components/snow-globe/blow-detector.ts` | Blowing into the camera |
| `src/components/snow-globe/music.ts` | The soundtrack |
| `public/models/snow-globe.glb` | The globe's 3D model |
