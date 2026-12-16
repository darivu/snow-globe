import * as THREE from "three";

/**
 * Snow suspended in the globe's liquid.
 *
 * The water is modelled as one slowly decaying body rotation (omega) plus a
 * bit of turbulence. Flakes are dragged along by it, sink under gravity and
 * settle on the snow floor until the water moves fast enough to lift them.
 * Everything is simulated in the globe's local space.
 */

export type SnowBounds = {
  centre: THREE.Vector3;
  radius: number;
  floorY: number;
};

const COUNT = 1500;
const DRAG = 3.2;
const SINK_SPEED = 0.115;
/** While it keeps snowing, the share of settled flakes that fall again each second. */
const REFALL_RATE = 0.14;

export class Snow {
  readonly points: THREE.Points;
  /** Keeps fresh snow falling from the top instead of letting it all settle. */
  snowing = false;

  private readonly pos: Float32Array;
  private readonly vel = new Float32Array(COUNT * 3);
  private readonly settled = new Uint8Array(COUNT);
  private readonly seed = new Float32Array(COUNT);
  private readonly material: THREE.ShaderMaterial;
  private readonly geometry = new THREE.BufferGeometry();

  private readonly omega = new THREE.Vector3(0, 0.5, 0);
  private readonly gustAxis = new THREE.Vector3();
  private turbulence = 0.25;
  private shakeLeft = 0;
  private gustLeft = 0;
  private time = 0;

  constructor(private readonly bounds: SnowBounds) {
    const { centre, radius, floorY } = bounds;
    this.pos = new Float32Array(COUNT * 3);
    const size = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      this.seed[i] = Math.random();
      size[i] = 0.007 + Math.random() ** 2 * 0.020;
      // Start mid-fall so the globe feels alive on first paint.
      for (;;) {
        const x = (Math.random() * 2 - 1) * radius;
        const y = (Math.random() * 2 - 1) * radius;
        const z = (Math.random() * 2 - 1) * radius;
        if (x * x + y * y + z * z < radius * radius && centre.y + y > floorY) {
          this.pos.set([centre.x + x, centre.y + y, centre.z + z], i * 3);
          break;
        }
      }
    }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geometry.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    this.geometry.setAttribute("aSeed", new THREE.BufferAttribute(this.seed, 1));
    this.geometry.boundingSphere = new THREE.Sphere(centre.clone(), radius);

    // Alpha-tested flecks render before the translucent glass.
    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 1 }, uTime: { value: 0 } },
      alphaToCoverage: true,
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aSeed;
        uniform float uScale;
        uniform float uTime;
        varying float vShade;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float twinkle = 0.85 + 0.15 * sin(uTime * (1.5 + aSeed * 3.0) + aSeed * 60.0);
          gl_PointSize = max(aSize * twinkle * uScale / -mv.z, 1.25);
          vShade = fract(aSeed * 37.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vShade;
        void main() {
          vec2 p = abs(gl_PointCoord - 0.5);
          float d = max(p.x, p.y) * 0.54 + (p.x + p.y) * 0.40;
          float alpha = smoothstep(0.5, 0.36, d);
          if (alpha < 0.05) discard;
          // Vary the flakes from cool shadow to bright white so a dense flurry
          // keeps some depth instead of turning into a flat white disc.
          vec3 color = mix(vec3(0.22, 0.42, 0.61), vec3(0.93, 0.86, 0.73), vShade * vShade * 0.4 + vShade * 0.6);
          gl_FragColor = vec4(color, alpha);
          #include <colorspace_fragment>
        }
      `,
    });
    this.points = new THREE.Points(this.geometry, this.material);
  }

  /** A hard shake: the water tumbles in every direction and all snow lifts. */
  shake() {
    this.shakeLeft = 0.55;
    this.turbulence = 1.5;
    for (let i = 0; i < COUNT; i++) {
      this.settled[i] = 0;
      this.vel[i * 3] += (Math.random() - 0.5) * 1.6;
      this.vel[i * 3 + 1] += Math.random() * 1.8;
      this.vel[i * 3 + 2] += (Math.random() - 0.5) * 1.6;
    }
  }

  /**
   * A gust: the water rolls over in one direction, sweeping snow off the floor
   * on one side and carrying it up and around.
   * @param direction horizontal wind direction in globe space
   */
  blow(direction: THREE.Vector3) {
    this.gustAxis.set(direction.z, 0, -direction.x).normalize();
    // Tilt the roll a little so the flurry also spirals.
    this.gustAxis.y = 0.35;
    this.gustLeft = 1.5;
  }

  setPointScale(scale: number) {
    this.material.uniforms.uScale.value = scale;
  }

  update(dt: number) {
    const { centre, radius, floorY } = this.bounds;
    const { pos, vel, settled, seed, omega } = this;
    this.time += dt;
    const t = this.time;
    this.material.uniforms.uTime.value = t;

    if (this.shakeLeft > 0) {
      this.shakeLeft -= dt;
      omega.x += (Math.random() - 0.5) * 70 * dt;
      omega.y += (Math.random() - 0.5) * 40 * dt;
      omega.z += (Math.random() - 0.5) * 70 * dt;
      this.turbulence = 1.5;
    }
    if (this.gustLeft > 0) {
      this.gustLeft -= dt;
      const k = Math.min(1, 4 * dt);
      omega.x += (this.gustAxis.x * 6 - omega.x) * k;
      omega.y += (this.gustAxis.y * 6 - omega.y) * k;
      omega.z += (this.gustAxis.z * 6 - omega.z) * k;
      this.turbulence = Math.max(this.turbulence, 0.55);
    }
    omega.multiplyScalar(Math.exp(-dt * 1.1));
    // Keep a whisper of motion so resting water never looks frozen.
    this.turbulence = 0.03 + (this.turbulence - 0.03) * Math.exp(-dt * 0.55);

    const ox = omega.x;
    const oy = omega.y;
    const oz = omega.z;
    const turb = this.turbulence;
    const drag = Math.min(1, DRAG * dt);
    const r2 = radius * radius;

    for (let i = 0; i < COUNT; i++) {
      const ix = i * 3;
      const s = seed[i];
      const x = pos[ix] - centre.x;
      const y = pos[ix + 1] - centre.y;
      const z = pos[ix + 2] - centre.z;

      // Water velocity here: a rotation that slows towards the glass (so
      // flakes are not flung against it) plus cheap swirling noise.
      const f = 1 - (0.65 * (x * x + y * y + z * z)) / r2;
      const ux = (oy * z - oz * y) * f + turb * Math.sin(y * 4.1 + t * 1.3 + s * 6.28);
      const uy = (oz * x - ox * z) * f + turb * Math.sin(z * 3.7 + t * 1.1 + s * 9.4);
      const uz = (ox * y - oy * x) * f + turb * Math.sin(x * 4.3 + t * 1.7 + s * 3.1);

      if (settled[i]) {
        // Heavier flakes need a stronger current to come loose.
        const speed = Math.sqrt(ux * ux + uy * uy + uz * uz);
        if (speed < 0.3 + s * 0.9) {
          if (this.snowing && Math.random() < REFALL_RATE * dt) this.dropFromTop(i);
          continue;
        }
        settled[i] = 0;
        vel[ix] = ux * 0.4;
        vel[ix + 1] = speed * (0.3 + s * 0.5);
        vel[ix + 2] = uz * 0.4;
      }

      const sink = SINK_SPEED * (0.55 + s * 0.9);
      vel[ix] += (ux - vel[ix]) * drag;
      vel[ix + 1] += (uy - sink - vel[ix + 1]) * drag;
      vel[ix + 2] += (uz - vel[ix + 2]) * drag;

      let nx = x + vel[ix] * dt;
      let ny = y + vel[ix + 1] * dt;
      let nz = z + vel[ix + 2] * dt;

      // Glass wall.
      const d2 = nx * nx + ny * ny + nz * nz;
      if (d2 > r2) {
        const d = Math.sqrt(d2);
        const k = radius / d;
        const vn = (vel[ix] * nx + vel[ix + 1] * ny + vel[ix + 2] * nz) / d;
        if (vn > 0) {
          vel[ix] -= (vn * nx) / d;
          vel[ix + 1] -= (vn * ny) / d;
          vel[ix + 2] -= (vn * nz) / d;
        }
        nx *= k;
        ny *= k;
        nz *= k;
      }

      // Snow floor.
      const floor = floorY - centre.y + s * 0.012;
      if (ny < floor) {
        ny = floor;
        const speed = Math.sqrt(ux * ux + uz * uz);
        if (speed < 0.22 + s * 0.5) {
          settled[i] = 1;
          vel[ix] = vel[ix + 1] = vel[ix + 2] = 0;
        } else if (vel[ix + 1] < 0) {
          vel[ix + 1] = 0;
        }
      }

      pos[ix] = nx + centre.x;
      pos[ix + 1] = ny + centre.y;
      pos[ix + 2] = nz + centre.z;
    }
    this.geometry.attributes.position.needsUpdate = true;
  }

  /** Starts a settled flake again, just under the top of the glass. */
  private dropFromTop(i: number) {
    const { centre, radius } = this.bounds;
    const angle = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius * 0.85;
    const top = Math.sqrt(radius * radius - r * r) * (0.85 + Math.random() * 0.13);
    this.pos[i * 3] = centre.x + Math.cos(angle) * r;
    this.pos[i * 3 + 1] = centre.y + top;
    this.pos[i * 3 + 2] = centre.z + Math.sin(angle) * r;
    this.settled[i] = 0;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
