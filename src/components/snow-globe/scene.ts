import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createInterior } from "./interior";
import { createGlobeArt } from "./globe-art";
import { palette } from "./paper";
import { Snow } from "./snow";

/**
 * Measurements of public/models/snow-globe.glb (see scripts/ma_to_glb.py):
 * the base rests on y = 0 and the glass is a sphere of radius 1.
 */
const GLASS_CENTRE = new THREE.Vector3(0, 1.2531, 0);
const FLOOR_Y = 0.962;
const BASE_FOV = 32;

export type SnowGlobeHandle = {
  /**
   * Stands an image inside the globe, or empties it when given null. Settles
   * once the image is in place, and rejects if it can't be loaded.
   */
  setObject: (src: string | null) => Promise<void>;
  /** Keeps snow falling, rather than settling, until turned off. */
  setSnowing: (snowing: boolean) => void;
  shake: () => void;
  blow: () => void;
  dispose: () => void;
};

export function createSnowGlobe(
  canvas: HTMLCanvasElement,
  onReady: () => void,
): SnowGlobeHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.ink);

  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 60);
  camera.position.set(0.14, 1.83, 6.50);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1.08, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 3.6;
  controls.maxDistance = 9;
  controls.minPolarAngle = Math.PI * 0.3;
  controls.maxPolarAngle = Math.PI * 0.492;
  controls.minAzimuthAngle = -Math.PI * 0.3;
  controls.maxAzimuthAngle = Math.PI * 0.3;
  controls.rotateSpeed = 0.5;
  controls.update();

  const interior = createInterior();
  scene.add(interior.group);

  // The globe pivots around the middle of its base when shaken.
  const globe = new THREE.Group();
  scene.add(globe);
  const contents = new THREE.Group();
  globe.add(contents);

  const snow = new Snow({ centre: GLASS_CENTRE, radius: 0.955, floorY: FLOOR_Y });
  globe.add(snow.points);

  const art = createGlobeArt(FLOOR_Y);
  globe.add(art.group);
  const geometries: THREE.BufferGeometry[] = [];

  let disposed = false;
  let ready = false;

  new GLTFLoader().load("/models/snow-globe.glb", (gltf) => {
    gltf.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material) => material.dispose());
      if (disposed) {
        mesh.geometry.dispose();
        return;
      }
      geometries.push(mesh.geometry);
      if (mesh.name === "glass") {
        mesh.material = art.glass;
        mesh.renderOrder = 3;
      } else if (mesh.name === "snow_floor") {
        mesh.visible = false;
      } else {
        mesh.material = art.base;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    if (disposed) return;
    globe.add(gltf.scene);

    ready = true;
    onReady();
  });

  // --- The object inside ------------------------------------------------------
  // An upright cut-out standing on the snow, scaled to stay inside the glass.
  const MAX_HEIGHT = 0.88;
  const MAX_WIDTH = 1.25;
  const textureLoader = new THREE.TextureLoader();
  let objectRequest = 0;

  function clearObject() {
    for (const child of [...contents.children]) {
      const mesh = child as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
      contents.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
    art.setWindowLight(false);
  }

  async function setObject(src: string | null) {
    const request = ++objectRequest;
    if (!src) return clearObject();
    const texture = await textureLoader.loadAsync(src);
    // Ignore images that finish loading after another choice was made.
    if (disposed || request !== objectRequest) return texture.dispose();
    clearObject();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const aspect = texture.image.width / texture.image.height;
    const height = Math.min(MAX_HEIGHT, MAX_WIDTH / aspect);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(height * aspect, height),
      new THREE.MeshBasicMaterial({
        map: texture,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    mesh.position.set(0, FLOOR_Y + height / 2 - 0.012, 0);
    mesh.castShadow = true;
    contents.add(mesh);
    art.setWindowLight(src === "/scene/cabin.webp");
  }

  // --- Sizing ----------------------------------------------------------------
  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    // On tall screens widen the view so the whole globe still fits.
    const half = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
    camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(half * Math.max(1, 0.71 / aspect)),
    );
    camera.updateProjectionMatrix();
    const pointScale =
      renderer.domElement.height /
      (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    snow.setPointScale(pointScale);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // --- Interactions ------------------------------------------------------------
  let wobble = -1;
  let wobbleSign = 1;
  let gustSign = 1;
  const wind = new THREE.Vector3();

  function shake() {
    wobble = 0;
    wobbleSign = -wobbleSign;
    snow.shake();
  }

  function blow() {
    // Wind crosses the view from alternating sides.
    camera.getWorldDirection(wind);
    wind.set(-wind.z * gustSign, 0, wind.x * gustSign).normalize();
    gustSign = -gustSign;
    snow.blow(wind);
  }

  // --- Loop --------------------------------------------------------------------
  const timer = new THREE.Timer();
  timer.connect(document);
  let frame = 0;

  function tick(timestamp: number) {
    frame = requestAnimationFrame(tick);
    timer.update(timestamp);
    const dt = Math.min(timer.getDelta(), 1 / 30);

    if (wobble >= 0) {
      wobble += dt;
      const decay = Math.exp(-wobble * 3.4);
      globe.rotation.z = wobbleSign * 0.2 * decay * Math.sin(wobble * 21);
      globe.rotation.x = 0.07 * decay * Math.sin(wobble * 17 + 1);
      globe.position.x = wobbleSign * 0.1 * decay * Math.sin(wobble * 21 + 0.6);
      globe.position.y = 0.09 * decay * Math.abs(Math.sin(wobble * 10.5));
      if (wobble > 2.4) {
        wobble = -1;
        globe.rotation.set(0, 0, 0);
        globe.position.set(0, 0, 0);
      }
    }

    controls.update();
    if (ready) snow.update(dt);
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(tick);

  return {
    setObject,
    setSnowing(snowing) {
      snow.snowing = snowing;
    },
    shake,
    blow,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      timer.dispose();
      clearObject();
      snow.dispose();
      interior.dispose();
      art.dispose();
      for (const geometry of geometries) geometry.dispose();
      renderer.dispose();
    },
  };
}
