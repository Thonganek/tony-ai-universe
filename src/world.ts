import * as T from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import face from "three/examples/fonts/helvetiker_bold.typeface.json";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { Photo } from "./data";
import { slam } from "./player";
const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
export type State = {
  zone: number;
  mode: string;
  photos: Photo[];
  index: number;
  quality: string;
  reduce: boolean;
  clock: () => number;
  select: (n: number) => void;
};
export function createWorld(el: HTMLCanvasElement, s: State, fail: () => void) {
  const gl = el.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) {
    fail();
    return () => {};
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const r = new T.WebGLRenderer({
    canvas: el,
    context: gl,
    alpha: true,
    antialias: true,
  });
  let lite = s.quality === "low" || (s.quality === "auto" && innerWidth < 740);
  // With bloom on, neon parts are pushed above 1.0 so only they glow; photos stay below the threshold.
  const hdr = lite ? 1 : 1.8;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(46, 1, 0.05, 120),
    root = new T.Group(),
    core = new T.Group();
  const z = s.zone,
    home = s.mode === "home",
    film = s.mode === "film",
    end = s.mode === "end",
    final = (z === 7 && film) || end;
  const blue = 0x53eaff,
    purple = 0xa380ff,
    gold = 0xffcc8c;
  const color =
    [blue, 0x39ffda, purple, gold, blue, 0x6688ff, blue, purple, gold][z] ||
    blue;
  const add = (o: T.Object3D, p: T.Object3D = root) => {
    p.add(o);
    return o;
  };
  scene.add(root);
  root.add(core);
  const loader = new T.TextureLoader(),
    textures: T.Texture[] = [];
  let dead = false;
  function texture(url: string, cb?: (t: T.Texture) => void) {
    const t = loader.load(url, (t) => {
      if (!dead) cb?.(t);
    });
    t.colorSpace = T.SRGBColorSpace;
    textures.push(t);
    return t;
  }
  function mesh(g: T.BufferGeometry, m: T.Material, p: T.Object3D = core) {
    const a = new T.Mesh(g, m);
    p.add(a);
    return a;
  }
  function ink(c: number, a = 1, glow = true) {
    const m = new T.MeshBasicMaterial({
      color: c,
      transparent: a < 1,
      opacity: a,
      side: T.DoubleSide,
      depthWrite: a >= 1,
    });
    if (glow) m.color.multiplyScalar(hdr);
    return m;
  }
  function glow(c: number, a: number, map: T.Texture, p: T.Object3D = root) {
    const m = new T.SpriteMaterial({
      map,
      color: new T.Color(c).multiplyScalar(lite ? 1 : 2.6),
      transparent: true,
      opacity: a,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const o = new T.Sprite(m);
    p.add(o);
    return o;
  }
  function line(
    pts: T.Vector3[],
    c = color,
    opacity = 0.5,
    p: T.Object3D = core,
  ) {
    const o = new T.Line(
      new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({ color: c, transparent: true, opacity }),
    );
    o.material.color.multiplyScalar(hdr);
    p.add(o);
    return o;
  }
  const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  const lights = new T.PointLight(blue, 66);
  lights.position.set(3, 4, 4);
  scene.add(lights, new T.AmbientLight(0x8899ff, 0.55));
  const sun = new T.DirectionalLight(0xaadfff, 3.3);
  sun.position.set(5, 2, -3);
  scene.add(sun);
  const env = texture("./sky.webp");
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  const rock = texture("./rock.webp");
  function planet(radius: number, p: T.Object3D = core) {
    const a = mesh(
      new T.SphereGeometry(radius, 56, 40),
      new T.MeshStandardMaterial({
        map: rock,
        bumpMap: rock,
        bumpScale: 0.16,
        roughness: 0.87,
        color: 0x6066a0,
      }),
      p,
    );
    mesh(
      new T.SphereGeometry(radius * 1.012, 48, 36),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader:
          "varying float edge;void main(){vec4 v=modelViewMatrix*vec4(position,1.);edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}",
        fragmentShader:
          `varying float edge;void main(){gl_FragColor=vec4(vec3(.18,.51,1.)*${hdr.toFixed(2)},pow(max(edge,0.),3.)*.97);}`,
      }),
      a,
    );
    return a;
  }
  let seed = 531 + z;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const starG = new T.BufferGeometry(),
    points = [];
  for (let i = 0; i < 3400; i++)
    points.push(random() * 36 - 18, random() * 21 - 10.5, random() * 30 - 24);
  starG.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const stars = new T.Points(
    starG,
    new T.PointsMaterial({
      size: 0.024,
      color: 0x99eaff,
      transparent: true,
      opacity: 0.8,
      blending: T.AdditiveBlending,
    }),
  );
  scene.add(stars);
  // ---- cinematic layer: light-speed streaks, shockwaves, embers, lens flare ----
  const cine = !home && !s.reduce;
  function sprite(streak: boolean) {
    const c = document.createElement("canvas"),
      x = c.getContext("2d")!;
    c.width = streak ? 512 : 256;
    c.height = streak ? 64 : 256;
    if (streak) {
      const g = x.createLinearGradient(0, 0, 512, 0);
      g.addColorStop(0, "#0000");
      g.addColorStop(0.5, "#fff");
      g.addColorStop(1, "#0000");
      x.fillStyle = g;
      x.fillRect(0, 0, 512, 64);
      const v = x.createLinearGradient(0, 0, 0, 64);
      v.addColorStop(0, "#0000");
      v.addColorStop(0.5, "#000");
      v.addColorStop(1, "#0000");
      x.globalCompositeOperation = "destination-in";
      x.fillStyle = v;
      x.fillRect(0, 0, 512, 64);
    } else {
      const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, "#ffff");
      g.addColorStop(0.16, "#fff8");
      g.addColorStop(0.5, "#fff2");
      g.addColorStop(1, "#fff0");
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
    }
    const t = new T.CanvasTexture(c);
    textures.push(t);
    return t;
  }
  const halo = sprite(false),
    flareMap = sprite(true);
  const aura = glow(color, home ? 0 : 0.28, halo);
  aura.position.set(0, film ? -0.2 : 0, -0.6);
  aura.scale.setScalar(7.5);
  const flare = glow(0x9fe8ff, 0, flareMap);
  const warpPts: number[] = [],
    tails: number[] = [];
  for (let i = 0; i < (cine && film ? 900 : 0); i++) {
    const a = random() * Math.PI * 2,
      d = 0.9 + random() * 11,
      q = random() * 44 - 36;
    warpPts.push(Math.cos(a) * d, Math.sin(a) * d * 0.72, q);
    warpPts.push(Math.cos(a) * d, Math.sin(a) * d * 0.72, q);
    tails.push(0, 1);
  }
  const warpG = new T.BufferGeometry();
  warpG.setAttribute("position", new T.Float32BufferAttribute(warpPts, 3));
  warpG.setAttribute("tail", new T.Float32BufferAttribute(tails, 1));
  const warpM = new T.ShaderMaterial({
    uniforms: {
      shift: { value: 0 },
      stretch: { value: 0 },
      strength: { value: 0 },
      tint: { value: new T.Color(0xc4f4ff).multiplyScalar(lite ? 1 : 2.2) },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader:
      "attribute float tail;uniform float shift,stretch;varying float f;void main(){vec3 p=position;p.z=mod(p.z+shift+36.,44.)-36.;p.z-=tail*stretch;f=1.-tail;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
    fragmentShader:
      "uniform vec3 tint;uniform float strength;varying float f;void main(){gl_FragColor=vec4(tint,strength*(.12+.88*f));}",
  });
  const warp = new T.LineSegments(warpG, warpM);
  warp.frustumCulled = false;
  scene.add(warp);
  const shock = (c: number, p: T.Object3D) => {
    const o = mesh(
      new T.RingGeometry(0.9, 1, 160),
      new T.MeshBasicMaterial({
        color: new T.Color(c).multiplyScalar(lite ? 1 : 2.4),
        transparent: true,
        opacity: 0,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      p,
    );
    o.visible = false;
    return o;
  };
  const wave = shock(0xd2f6ff, scene),
    floorWave = shock(color, root);
  floorWave.rotation.x = -Math.PI / 2;
  floorWave.position.y = -2.1;
  const emberN = s.reduce ? 0 : lite ? 160 : 560,
    emberPts: number[] = [],
    seeds: number[] = [];
  for (let i = 0; i < emberN; i++) {
    emberPts.push(random() * 18 - 9, random() * 8 - 4, random() * 12 - 8);
    seeds.push(random());
  }
  const emberG = new T.BufferGeometry();
  emberG.setAttribute("position", new T.Float32BufferAttribute(emberPts, 3));
  emberG.setAttribute("seed", new T.Float32BufferAttribute(seeds, 1));
  const emberM = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      px: { value: 600 },
      a: { value: new T.Color(color).multiplyScalar(lite ? 1 : 2) },
      b: { value: new T.Color(gold).multiplyScalar(lite ? 1 : 2.4) },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader:
      "attribute float seed;uniform float time,px;varying float s,v;void main(){vec3 p=position;p.y=mod(p.y+time*(.1+.28*seed)+4.,8.)-4.;p.x+=sin(time*.4+seed*40.)*.35;vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=px*(.03+.07*seed)/-m.z;s=seed;v=.45+.55*sin(time*(1.3+seed*3.)+seed*90.);gl_Position=projectionMatrix*m;}",
    fragmentShader:
      "uniform vec3 a,b;varying float s,v;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d)*4.;if(r>1.)discard;gl_FragColor=vec4(mix(a,b,step(.72,s)),pow(max(1.-r,0.),2.)*max(v,0.)*.85);}",
  });
  const embers = new T.Points(emberG, emberM);
  embers.frustumCulled = false;
  scene.add(embers);
  let logo: T.Mesh | undefined, sweep: T.PointLight | undefined;
  if (final && film) {
    const text = new TextGeometry("TONY AI UNIVERSE", {
      font: new FontLoader().parse(face as any),
      size: 0.39,
      depth: 0.08,
      curveSegments: 4,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.007,
      bevelSegments: 2,
    });
    text.center();
    logo = mesh(
      text,
      new T.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x7cc4ff,
        emissiveIntensity: 0.62,
        roughness: 0.22,
        metalness: 0.6,
        envMapIntensity: 3,
      }),
      root,
    );
    logo.position.set(0, 0, 2.82);
    // a light that sweeps across the chrome letters after they land
    sweep = new T.PointLight(0xffffff, 0, 7);
    scene.add(sweep);
  }
  const beams: T.ShaderMaterial[] = [];
  if (!home) {
    for (const side of [-1, 1]) {
      const light = new T.ShaderMaterial({
        uniforms: {
          clock: { value: 0 },
          tint: { value: new T.Color(side === 1 ? color : purple) },
        },
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 v;uniform float clock;uniform vec3 tint;
 void main(){float x=(v.x-.5)/(.9-v.y*.72);float ray=exp(-x*x*14.)*(.68+.18*sin(x*44.+clock)+.14*cos(x*99.-clock));gl_FragColor=vec4(tint,max(ray,0.)*.3*pow(max(v.y,0.),.64));}`,
      });
      beams.push(light);
      const plane = mesh(new T.PlaneGeometry(6, 9), light, root);
      plane.position.set(side * 2.6, 1, -2.6);
      plane.rotation.z = -side * 0.52;
    }
  }
  const moons: T.Mesh[] = [],
    frames: T.Group[] = [],
    rotors: T.Object3D[] = [];
  function ring(rad: number, c: number, opacity: number, p: T.Object3D = core) {
    return mesh(new T.RingGeometry(rad, rad + 0.009, 160), ink(c, opacity), p);
  }
  if (home) {
    moons.push(planet(0.55), planet(0.135), planet(0.255));
    const belt = ring(0.84, blue, 0.5, moons[0]);
    belt.rotation.x = 1.36;
    belt.rotation.y = 0.34;
    for (let j = 0; j < 3; j++) {
      const o = ring(6 + j * 0.14, j === 0 ? gold : blue, 0.24);
      o.rotation.x = 1.19 + j * 0.023;
      o.rotation.y = -0.28;
      o.position.z = -1;
    }
  } else {
    const floor = new T.GridHelper(38, 38, color, 0x315597);
    floor.position.y = -2.18;
    floor.material.transparent = true;
    floor.material.opacity = 0.22;
    if (z !== 7 && z !== 6) add(floor, root);
    for (let j = 0; j < 5; j++) {
      const a = ring(
        1.75 + j * 0.23,
        j % 2 ? purple : color,
        0.64 - j * 0.08,
        root,
      );
      a.position.y = -2.12 + j * 0.025;
      a.rotation.x = Math.PI / 2;
    }
    const metal = new T.MeshStandardMaterial({
      metalness: 0.85,
      roughness: 0.18,
      color: 0x93dfff,
      envMapIntensity: 2.5,
    });
    if (z === 0 || z === 8 || z === 3 || z === 6) {
      for (let j = 0; j < 4; j++) {
        const b = mesh(
          new T.TorusGeometry(
            1.83 + j * 0.16,
            0.018,
            8,
            128,
            Math.PI * (1.18 + j * 0.19),
          ),
          j % 2 ? metal : ink(color, 0.69),
        );
        b.rotation.set(0.22, j * 0.35, j);
        rotors.push(b);
      }
      if (z === 8) {
        mesh(new T.OctahedronGeometry(1), metal);
        mesh(
          new T.OctahedronGeometry(1.13),
          new T.MeshBasicMaterial({ wireframe: true, color: gold }),
        );
      }
    }
    if (z === 1) {
      const h = (x: number, y: number) =>
        0.24 * Math.sin(3 * x + y) +
        0.27 * Math.cos(3 * y - x * 0.5) +
        0.4 * Math.sin(2 * x - 2 * y) -
        0.69;
      for (let j = -32; j <= 32; j++) {
        let y = j * 0.075;
        line(
          Array.from({ length: 81 }, (_, i) =>
            V(i * 0.075 - 3, h(i * 0.075 - 3, y), y),
          ),
          color,
          0.36,
        );
      }
      for (let i = 0; i < 25; i++) {
        const x = 2.7 * Math.sin(i * 7),
          y = 1.9 * Math.cos(i * 3),
          v = h(x, y);
        const b = mesh(
          new T.BoxGeometry(0.16, 0.42, 0.16),
          i % 5 ? ink(color, 0.7) : metal,
        );
        b.userData.project = i % 4;
        b.position.set(x, v + 0.21, y);
        line([V(x, v + 0.42, y), V(0, 0.91, 0)], blue, 0.35);
      }
      for (let i = 0; i < 2; i++)
        mesh(
          new T.BoxGeometry(i ? 0.17 : 0.6, i ? 0.6 : 0.17, 0.16),
          ink(0xffffff),
        ).position.y = 0.91;
    }
    if (z === 2) {
      for (let j = 0; j < 2; j++) {
        let pts = [];
        for (let i = 0; i < 90; i++) {
          let k = i / 13 + Math.PI * j;
          const v = V(
            Math.cos(k * 2) * 0.78,
            i * 0.047 - 2.1,
            Math.sin(k * 2) * 0.78,
          );
          pts.push(v);
          if (i % 3 === 0) {
            const b = mesh(
              new T.SphereGeometry(0.067, 10, 8),
              ink(j ? purple : blue),
            );
            b.position.copy(v);
            if (j) line([v, V(-v.x, v.y, -v.z)], color, 0.65);
          }
        }
        line(pts, j ? purple : blue, 1);
      }
      for (let j = 0; j < 28; j++) {
        const h = 0.15 + 1.7 * Math.exp(-(((j - 14) / 6) ** 2));
        mesh(new T.BoxGeometry(0.108, h, 0.13), ink(blue, 0.55)).position.set(
          j * 0.16 - 2.2,
          h / 2 - 1.88,
          1.16,
        );
      }
      core.rotation.z = -0.34;
    }
    if (z === 4 || z === 5 || z === 7) {
      if (z === 5)
        for (let i = 0; i < 6; i++) {
          let b = mesh(
            new T.BoxGeometry(2.2 - i * 0.18, 2.2 - i * 0.18, 2.2 - i * 0.18),
            new T.MeshBasicMaterial({
              wireframe: true,
              color: i % 2 ? blue : purple,
            }),
          );
          b.rotation.y = i * 0.29;
          rotors.push(b);
        }
      else if (z === 7) planet(1.16);
      else mesh(new T.IcosahedronGeometry(0.86, 1), metal);
      const pts = Array.from({ length: 78 }, (_, i) =>
        V(Math.sin(i * 19), Math.cos(i * 4), Math.sin(i * 5))
          .normalize()
          .multiplyScalar(1.5 + random() * 0.8),
      );
      let links: T.Vector3[] = [];
      for (const [i, v] of pts.entries()) {
        const b = mesh(
          new T.SphereGeometry(i % 6 ? 0.04 : 0.085, 9, 8),
          ink(i % 3 ? color : gold),
        );
        b.position.copy(v);
        b.userData.project = i % (z === 4 ? 10 : z === 5 ? 3 : 2);
        for (const u of pts.slice(0, i))
          if (v.distanceTo(u) < 1.2) links.push(v, u);
      }
      add(
        new T.LineSegments(
          new T.BufferGeometry().setFromPoints(links),
          new T.LineBasicMaterial({ color, transparent: true, opacity: 0.42 }),
        ),
        core,
      );
    }
    if (z === 2 || z === 4 || z === 5) {
      // These panels illustrate concepts and contain no patient data.
      const panel = document.createElement("canvas");
      panel.width = 700;
      panel.height = 400;
      const ctx = panel.getContext("2d")!;
      ctx.fillStyle = "#041833";
      ctx.fillRect(0, 0, 700, 400);
      ctx.strokeStyle = "#67dafc";
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 696, 396);
      ctx.fillStyle = "#6ef3ff";
      ctx.font = "bold 27px monospace";
      ctx.fillText(
        z === 2 ? "SEM   /   PATH MODEL" : "AI AGENT  /  WORKFLOW",
        32,
        55,
      );
      if (z === 2) {
        const nodes = [
          [125, 155, "TRAIN"],
          [125, 305, "SKILL"],
          [350, 223, "TRUST"],
          [564, 223, "ADOPTION"],
        ] as const;
        for (const [a, b] of [
          [0, 2],
          [1, 2],
          [2, 3],
        ]) {
          ctx.beginPath();
          ctx.moveTo(nodes[a][0], nodes[a][1]);
          ctx.lineTo(nodes[b][0], nodes[b][1]);
          ctx.stroke();
        }
        for (const [x, y, name] of nodes) {
          ctx.beginPath();
          ctx.ellipse(x, y, 89, 50, 0, 0, 7);
          ctx.fillStyle = "#0d2754";
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "white";
          ctx.textAlign = "center";
          ctx.fillText(name, x, y + 9);
        }
      } else
        [
          "async function analyze(data) {",
          "  const plan = await agent.plan(data)",
          "  const report = await run(plan)",
          "  return humanReview(report)",
          "}",
        ].forEach((a, i) => {
          ctx.fillStyle = i % 2 ? "#c9a0ff" : "white";
          ctx.fillText(a, 31, 130 + i * 50);
        });
      const map = new T.CanvasTexture(panel);
      textures.push(map);
      map.colorSpace = T.SRGBColorSpace;
      const o = mesh(
        new T.PlaneGeometry(2.45, 1.4),
        new T.MeshBasicMaterial({
          map,
          transparent: true,
          opacity: 0.93,
          color: new T.Color().setScalar(lite ? 1 : 0.82),
        }),
        root,
      );
      o.position.set(z === 2 ? 2.38 : -1.65, z === 2 ? 0.96 : 1.52, -0.6);
      o.rotation.y = z === 2 ? -0.28 : 0.28;
    }
    const photos = s.photos;
    photos
      .slice(0, final ? 18 : z === 6 ? 9 : z === 0 ? 1 : z === 3 ? 5 : 3)
      .forEach((photo, i) => {
        const f = new T.Group();
        frames.push(f);
        add(f);
        f.userData.pick = i;
        const m = ink(0xffffff, 1, false);
        m.color.setScalar(lite ? 1 : 0.84);
        m.map = texture(photo.url, (t) => {
          let ratio = t.image.width / t.image.height;
          f.scale.set(Math.min(1, ratio), Math.min(1, 1 / ratio), 1);
        });
        const plane = mesh(new T.PlaneGeometry(1, 1), m, f);
        plane.position.z = 0.012;
        mesh(
          new T.PlaneGeometry(1.015, 1.015),
          ink(i % 2 ? blue : color, 0.86),
          f,
        );
      });
  }
  let w = 0,
    h = 0,
    ratio = 1;
  // Post-processing: bloom + chromatic aberration. The bloom is added as light
  // without touching alpha, so the CSS sky behind the transparent canvas still shows.
  let composer: EffectComposer | undefined,
    bloom: UnrealBloomPass | undefined,
    lens: ShaderPass | undefined;
  const passes: { dispose(): void }[] = [];
  if (!lite) {
    composer = new EffectComposer(
      r,
      new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }),
    );
    composer.addPass(new RenderPass(scene, cam));
    bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.85, 0.55, 0.92);
    const b = bloom.blendMaterial;
    b.blending = T.CustomBlending;
    b.blendEquation = T.AddEquation;
    b.blendSrc = b.blendDst = T.OneFactor;
    b.blendSrcAlpha = T.ZeroFactor;
    b.blendDstAlpha = T.OneFactor;
    composer.addPass(bloom);
    lens = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        amount: { value: 0.003 },
        flash: { value: 0 },
      },
      vertexShader:
        "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "uniform sampler2D tDiffuse;uniform float amount,flash;varying vec2 vUv;void main(){vec2 d=vUv-.5;float r=dot(d,d);vec2 o=d*amount*(.5+r*2.5);vec4 c=texture2D(tDiffuse,vUv);c.r=texture2D(tDiffuse,vUv+o).r;c.b=texture2D(tDiffuse,vUv-o).b;c.rgb+=flash*vec3(.8,.93,1.)*max(0.,1.-r*2.2);gl_FragColor=c;}",
    });
    composer.addPass(lens);
    const out = new OutputPass();
    composer.addPass(out);
    passes.push(bloom, lens, out);
  }
  function size() {
    w = el.clientWidth;
    h = el.clientHeight;
    if (!w || !h) return;
    ratio = w / h;
    cam.aspect = ratio;
    cam.updateProjectionMatrix();
    const pr = Math.min(
      devicePixelRatio,
      lite ? 1 : s.quality === "high" ? 2 : 1.5,
    );
    r.setPixelRatio(pr);
    r.setSize(w, h, false);
    composer?.setPixelRatio(pr);
    composer?.setSize(w, h);
    emberM.uniforms.px.value = (h * pr) / (2 * Math.tan((23 * Math.PI) / 180));
    starG.setDrawRange(0, lite ? 800 : 3400);
  }
  const ob = new ResizeObserver(size);
  ob.observe(el);
  size();
  let drag = false,
    px = 0,
    py = 0,
    dx = 0,
    dy = 0,
    yaw = 0,
    tilt = 0,
    zoom = 0,
    moved = 0;
  const ray = new T.Raycaster();
  el.onpointerdown = (e) => {
    drag = true;
    px = e.clientX;
    py = e.clientY;
    moved = 0;
    el.setPointerCapture(e.pointerId);
  };
  el.onpointermove = (e) => {
    if (drag && !home && !film) {
      yaw += (e.clientX - px) * 0.008;
      tilt = T.MathUtils.clamp(tilt + (e.clientY - py) * 0.006, -0.8, 0.8);
      moved += Math.abs(e.clientX - px) + Math.abs(e.clientY - py);
      px = e.clientX;
      py = e.clientY;
    }
    dx = e.clientX / innerWidth - 0.5;
    dy = e.clientY / innerHeight - 0.5;
  };
  el.onpointercancel = () => (drag = false);
  el.onpointerup = (e) => {
    drag = false;
    if (moved > 6 || home || film || end) return;
    const rect = el.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / w) * 2 - 1,
        1 - ((e.clientY - rect.top) / h) * 2,
      ),
      cam,
    );
    const hit = ray.intersectObjects([...frames, core], true)[0];
    if (hit) {
      let p: T.Object3D | null = hit.object;
      while (p && p.userData.pick === undefined) p = p.parent;
      s.select(p?.userData.pick ?? -1 - (hit.object.userData.project ?? 0));
    }
  };
  el.onwheel = (e) => {
    if (!home && !film)
      zoom = T.MathUtils.clamp(zoom + e.deltaY * 0.003, -2, 4);
  };
  function keys(e: KeyboardEvent) {
    if (document.querySelector("dialog[open]")) return;
    if (e.key === "ArrowUp") tilt -= 0.13;
    if (e.key === "ArrowDown") tilt += 0.13;
    if (e.key === "a") yaw -= 0.2;
    if (e.key === "d") yaw += 0.2;
  }
  window.addEventListener("keydown", keys);
  let last = 0,
    slow = 0;
  function draw(now: number) {
    if (now - last < (s.reduce ? 95 : lite ? 32 : 15)) return;
    if (s.quality === "auto" && !lite && now - last > 49 && ++slow > 22) {
      lite = true;
      size();
    }
    last = now;
    let t = s.reduce ? 4 : film ? s.clock() % 10 : now * 0.001;
    let pulse = film && !s.reduce ? Math.pow(Math.abs(t - 5) / 5, 6) : 0;
    const fit = Math.max(1, (z === 0 ? 0.88 : 1.22) / ratio);
    // impact = the hit on the beat at each scene start (and when the title lands);
    // rush = the light-speed jump into and out of every scene
    const hit = (at: number) =>
      cine && film && t >= at ? Math.exp(-(t - at) * 4.2) : 0;
    const land = logo ? hit(slam) : 0,
      impact = Math.max(hit(0), land),
      rush =
        cine && film ? Math.max(smooth(8.55, 10, t), 1 - smooth(0, 0.9, t)) : 0;
    warpM.uniforms.stretch.value = rush * 10;
    warpM.uniforms.strength.value = rush * 0.9;
    warpM.uniforms.shift.value =
      t * 1.5 +
      14 * ease(t / 0.9) +
      34 * Math.pow(Math.max(0, t - 8.55) / 1.45, 3);
    emberM.uniforms.time.value = now * 0.001;
    if (bloom) bloom.strength = 0.85 + impact * 0.9 + rush * 0.4;
    if (lens) {
      lens.uniforms.amount.value = 0.0025 + 0.03 * Math.max(rush, impact);
      lens.uniforms.flash.value = land * 0.9;
    }
    aura.material.opacity = home
      ? 0
      : 0.22 + 0.06 * Math.sin(t * 0.8) + impact * 0.5;
    aura.scale.setScalar(7.5 + impact * 3);
    flare.material.opacity =
      (film || end) && !s.reduce
        ? 0.07 + 0.04 * Math.sin(t * 1.7) + impact * 0.6 + rush * 0.4
        : 0;
    flare.position.set(0, film ? -0.3 : 0, -0.4); // behind the photos and the title
    flare.scale.set(18, 0.32 + impact * 0.5, 1);
    const age = logo && t >= slam ? t - slam : t,
      wv = age / 1.8;
    wave.visible = floorWave.visible = cine && film && wv < 1;
    if (wave.visible) {
      const e = ease(wv),
        fade = (1 - wv) * (1 - wv);
      wave.scale.setScalar(0.3 + e * 11);
      wave.material.opacity = fade * 0.9;
      floorWave.scale.setScalar(0.5 + e * 14);
      floorWave.material.opacity = fade * 0.8;
    }
    if (home) {
      moons[0].position.set(-2.56 * ratio, ratio < 0.82 ? 1.84 : 1.21, -0.4);
      moons[1].position.set(-2.12 * ratio, 1.86, -0.52);
      moons[2].position.set(2.85 * ratio, ratio < 0.82 ? 1.31 : 0.44, -0.55);
      moons.forEach((o) => o.scale.setScalar(Math.min(1, ratio * 0.86)));
      core.rotation.y = 0.025 * Math.sin(t * 0.19);
    }
    stars.rotation.z = t * 0.009;
    stars.position.z = film ? pulse * 6 : 0;
    if (film && z === 0)
      stars.scale.setScalar(0.36 + 0.64 * Math.min(1, Math.abs(2 - t) / 2));
    if (logo) {
      // the title flies in from the lens and slams into place on the beat
      const k = (t - (slam - 0.38)) / 0.38;
      logo.scale.setScalar(
        s.reduce
          ? 1
          : k < 0
            ? 0.001
            : k < 1
              ? 1 + 2.6 * (1 - k * k)
              : 1 + 0.05 * Math.exp(-(t - slam) * 5) * Math.cos((t - slam) * 18),
      );
      logo.rotation.y = Math.sin(t) * 0.13;
      if (sweep) {
        const u = (t - slam - 0.2) / 2.2;
        sweep.intensity = u > 0 && u < 1 && !s.reduce ? 60 * Math.sin(u * Math.PI) : 0;
        sweep.position.set(-5 + u * 10, 0.4, 3.9);
      }
    }
    beams.forEach((b) => (b.uniforms.clock.value = t));
    lights.position.x = 4 * Math.cos(t * 0.51);
    lights.position.z = 3 + Math.sin(t);
    rotors.forEach((a, i) => (a.rotation.z = t * (i % 2 ? 0.21 : -0.16) + i));
    if (!home)
      core.rotation.y =
        t * [0.15, 0.07, 0.36, 0.15, 0.24, 0.33, 0.11, 0.16, 0.24][z];
    const angle = home
      ? 0
      : Math.sin(t * 0.25 + z * 0.67) *
        [0.11, 0.47, 0.29, 0.14, 0.4, 0.35, 0.18, 0.31, 0.23][z];
    const distance = home
      ? 8
      : ((film ? 8.8 - t * 0.17 : 8) + zoom + (final ? t * 0.33 : 0)) * fit -
        pulse * 2;
    const offset = s.reduce ? 0 : dx * 0.45;
    cam.position.set(
      Math.sin(angle) * distance + offset,
      (z === 1 ? 2.9 : 0) +
        (s.reduce ? 0 : dy * 0.32) +
        Math.sin(t * 0.39) * 0.21,
      Math.cos(angle) * distance,
    );
    cam.lookAt(0, film ? -0.48 * fit : 0, 0);
    if (cine && film) {
      const q = impact * 0.09;
      cam.position.x += (Math.sin(t * 93) + Math.sin(t * 57)) * q;
      cam.position.y += Math.cos(t * 81) * q * 1.4;
      cam.rotateZ(Math.sin(t * 0.31 + z) * 0.022 + Math.sin(t * 70) * impact * 0.012);
    }
    if (wave.visible) wave.lookAt(cam.position);
    root.rotation.set(tilt, yaw, 0);
    frames.forEach((f, i) => {
      const gallery = z === 6 || z === 3,
        main = z === 0;
      let a =
        (i * 2 * Math.PI) / frames.length -
        (gallery ? (film ? t * 0.45 - 0.6 : Math.sin(t * 0.33) * 0.32) : 0);
      let rad = gallery ? 2.27 : 2.8;
      f.position.set(
        Math.sin(a) * rad,
        Math.cos(t * 0.68 + i) * 0.12,
        Math.cos(a) * rad,
      );
      let k = gallery ? 2.38 : 1.77;
      if (main) {
        f.position.set(0, 0.05, 0.63);
        k = 3.16 + (film ? t * 0.014 : 0.06 * Math.sin(t * 0.5));
      } else if (final) {
        f.position.set(
          Math.cos(a + t * 0.17) * 3.15,
          Math.sin(a + t * 0.17) * 2.35,
          Math.sin(a * 3) * 2,
        );
        k = 1.26;
      } else if (!gallery) {
        f.position.set(
          (i % 2 ? 1 : -1) * 2.25,
          0.56 - i * 0.55,
          1 + Math.sin(t * 0.56 + i) * 0.45,
        );
        k = 1.67;
      }
      if (film && z === 0 && !s.reduce) {
        k *= Math.min(1, 0.18 + t * 0.58);
        f.position.z = 0.4 + Math.sin(t * 0.45) * 0.33;
      }
      if (film && z === 1 && frames.length === 1) {
        f.position.x = Math.cos(t * 0.62) * 2.4;
        f.position.y = 1.15;
        f.position.z = 0.82;
      }
      f.lookAt(cam.position);
      f.rotation.y -= yaw * 0.25;
      if (film && !s.reduce) {
        const map = (
          f.children[0] as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
        ).material.map!;
        const crop = 0.045 * (1 + Math.sin(t * 0.59 + i));
        map.repeat.set(1 - crop, 1 - crop);
        map.offset.set(crop * (0.5 + 0.47 * Math.cos(t * 0.58)), crop * 0.5);
      }
      const b = f.children[0] as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>,
        img = b.material.map?.image;
      if (img?.width) {
        let ar = img.width / img.height;
        f.scale.set(k * Math.min(1, ar), k * Math.min(1, 1 / ar), 1);
      }
    });
    if (composer && !lite) composer.render();
    else r.render(scene, cam);
  }
  r.setAnimationLoop(draw);
  return () => {
    dead = true;
    ob.disconnect();
    window.removeEventListener("keydown", keys);
    r.setAnimationLoop(null);
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points) {
        o.geometry.dispose();
        o.material.dispose();
      } else if (o instanceof T.Sprite) o.material.dispose();
    });
    textures.forEach((t) => t.dispose());
    passes.forEach((a) => a.dispose());
    composer?.dispose();
    r.resetState();
    r.dispose();
    el.onpointerdown =
      el.onpointermove =
      el.onpointerup =
      el.onwheel =
      el.onpointercancel =
        null;
  };
}
