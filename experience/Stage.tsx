"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { COVER_MARGIN, DEPTH_SCALE, DRIFT, LOOK } from "@/lib/choreography";
import type { Director } from "@/lib/director";
import type { MediaManifest } from "@/lib/media";
import { QualityController, initialQuality } from "@/lib/quality";
import Eagle from "./Eagle";
import { cloudFragment, cloudVertex, filmFragment, filmVertex, photoFragment, photoVertex } from "./shaders";

const BASE_FOV = 40;
const REST_D = 10;

export type Orientation = "landscape" | "portrait";

export interface LookInput {
  /** Target offsets in -1..1, set by drag; eased in the render loop. */
  x: number;
  y: number;
}

interface StageProps {
  media: MediaManifest;
  director: Director;
  orientation: Orientation;
  look: MutableRefObject<LookInput>;
  paused: boolean;
  onReady: () => void;
  onFail: () => void;
  onContextLost: () => void;
  /** Stream Chapter II textures (set once Chapter I is nearly done, or on navigation). */
  wantJailoo: boolean;
  onJailooReady: () => void;
  /** Optional extra scenes (ids >= 3), loaded after first frame. Used by the journey mockup. */
  extraScenes?: { id: number; texture: string; depth: string; width: number; height: number }[];
  /** Skip the Chapter I valley photo (the journey never shows scene 1). */
  skipValley?: boolean;
  /** prefers-reduced-motion: no idle camera drift and no eagle. */
  reducedMotion?: boolean;
}

interface SceneTextures {
  map: THREE.Texture;
  depth: THREE.Texture;
  aspect: number;
}

function loadTexture(loader: THREE.TextureLoader, url: string, color: boolean) {
  return new Promise<THREE.Texture>((resolve, reject) => {
    loader.load(
      url,
      (t) => {
        t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        resolve(t);
      },
      undefined,
      () => reject(new Error(`texture failed: ${url}`)),
    );
  });
}

async function loadScenes(media: MediaManifest, o: Orientation, withValley = true) {
  const loader = new THREE.TextureLoader();
  const one = async (id: "mountain" | "valley") => {
    const set = media.scenes[id][o];
    const [map, depth] = await Promise.all([
      loadTexture(loader, set.texture, true),
      loadTexture(loader, set.depth, false),
    ]);
    return { map, depth, aspect: set.width / set.height } satisfies SceneTextures;
  };
  // Active scene first so the opening shot is never blocked by the next one.
  const mountain = await one("mountain");
  const valley = withValley ? await one("valley") : null;
  return { mountain, valley };
}

function dispose(t: { mountain: SceneTextures; valley: SceneTextures | null } | null) {
  if (!t) return;
  for (const s of [t.mountain, t.valley]) {
    if (!s) continue;
    s.map.dispose();
    s.depth.dispose();
  }
}

export default function Stage(props: StageProps) {
  const { media, orientation, onReady, onFail } = props;
  const [tex, setTex] = useState<{ mountain: SceneTextures; valley: SceneTextures | null } | null>(null);
  const readyOnce = useRef(false);
  // The eagle loads only after the opening shot has drawn, so it never delays first paint.
  const [eagleOn, setEagleOn] = useState(false);

  useEffect(() => {
    let alive = true;
    loadScenes(media, orientation, !props.skipValley).then(
      (t) => {
        if (!alive) return dispose(t);
        setTex((prev) => {
          dispose(prev);
          return t;
        });
      },
      () => alive && onFail(),
    );
    return () => {
      alive = false;
    };
  }, [media, orientation, onFail, props.skipValley]);

  useEffect(() => () => setTex((prev) => (dispose(prev), null)), []);

  // Per-chapter streaming: Chapter II's photo loads only when it is about to be needed.
  const [jailoo, setJailoo] = useState<SceneTextures | null>(null);
  const { wantJailoo, onJailooReady } = props;
  useEffect(() => {
    const set = media.scenes.jailoo?.[orientation];
    if (!wantJailoo || !set) return;
    let alive = true;
    const loader = new THREE.TextureLoader();
    Promise.all([loadTexture(loader, set.texture, true), loadTexture(loader, set.depth, false)]).then(
      ([map, depth]) => {
        if (!alive) return (map.dispose(), depth.dispose());
        setJailoo((prev) => {
          prev?.map.dispose();
          prev?.depth.dispose();
          return { map, depth, aspect: set.width / set.height };
        });
        onJailooReady();
      },
      () => alive && onFail(),
    );
    return () => {
      alive = false;
    };
  }, [wantJailoo, media, orientation, onJailooReady, onFail]);
  useEffect(() => () => setJailoo((prev) => (prev?.map.dispose(), prev?.depth.dispose(), null)), []);

  const [extra, setExtra] = useState<{ id: number; t: SceneTextures }[]>([]);
  const { extraScenes } = props;
  useEffect(() => {
    if (!extraScenes?.length || !tex) return; // after the opening photo
    let alive = true;
    const loader = new THREE.TextureLoader();
    Promise.all(
      extraScenes.map(async (s) => {
        const [map, depth] = await Promise.all([loadTexture(loader, s.texture, true), loadTexture(loader, s.depth, false)]);
        return { id: s.id, t: { map, depth, aspect: s.width / s.height } };
      }),
    ).then(
      (list) => {
        if (!alive) return list.forEach((x) => (x.t.map.dispose(), x.t.depth.dispose()));
        setExtra((prev) => {
          prev.forEach((x) => (x.t.map.dispose(), x.t.depth.dispose()));
          return list;
        });
      },
      () => alive && onFail(),
    );
    return () => {
      alive = false;
    };
  }, [extraScenes, tex, onFail]);
  useEffect(() => () => setExtra((prev) => (prev.forEach((x) => (x.t.map.dispose(), x.t.depth.dispose())), [])), []);

  const small = typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 768;
  const quality = useMemo(
    () =>
      initialQuality({
        devicePixelRatio: typeof window !== "undefined" ? window.devicePixelRatio : 1,
        shortSide: typeof window !== "undefined" ? Math.min(window.innerWidth, window.innerHeight) : 900,
        saveData:
          typeof navigator !== "undefined" &&
          Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData),
      }),
    [],
  );

  return (
    <Canvas
      className="!absolute inset-0"
      dpr={quality.startDpr}
      frameloop={props.paused ? "never" : "always"}
      flat
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: BASE_FOV, near: 0.1, far: 100, position: [0, 0, REST_D] }}
      onCreated={({ gl }) => {
        gl.setClearColor("#162820");
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          props.onContextLost();
        });
      }}
      aria-hidden
    >
      {tex && (
        <>
          <PhotoPlane scene={0} textures={tex.mountain} director={props.director} small={small} />
          {tex.valley && <PhotoPlane scene={1} textures={tex.valley} director={props.director} small={small} />}
          {jailoo && <PhotoPlane scene={2} textures={jailoo} director={props.director} small={small} />}
          {extra.map((x) => (
            <PhotoPlane key={x.id} scene={x.id} textures={x.t} director={props.director} small={small} />
          ))}
          <Rig director={props.director} look={props.look} still={props.reducedMotion} />
          <fog attach="fog" args={["#c9d3d6", 10, 70]} />
          {eagleOn && !props.reducedMotion && <Eagle director={props.director} />}
          <Clouds director={props.director} small={small} />
          <Film small={small} />
          <Governor quality={quality} />
          <FirstFrame
            onFirst={() => {
              if (!readyOnce.current) {
                readyOnce.current = true;
                onReady();
                setEagleOn(true);
              }
            }}
          />
        </>
      )}
    </Canvas>
  );
}

function coverSize(viewAspect: number, imgAspect: number) {
  const h = 2 * REST_D * Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
  const w = h * viewAspect;
  const planeH = Math.max(h, w / imgAspect) * COVER_MARGIN;
  return { w: planeH * imgAspect, h: planeH };
}

function PhotoPlane(p: { scene: number; textures: SceneTextures; director: Director; small: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);
  const size = useThree((s) => s.size);
  const geometry = useMemo(() => {
    const segX = p.small ? 200 : 320;
    const segY = Math.max(8, Math.round(segX / p.textures.aspect));
    return new THREE.PlaneGeometry(1, 1, segX, segY);
  }, [p.small, p.textures.aspect]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: photoVertex,
        fragmentShader: photoFragment,
        uniforms: {
          uMap: { value: p.textures.map },
          uDepth: { value: p.textures.depth },
          uDepthScale: { value: 1 },
          uHaze: { value: new THREE.Color("#c9d3d6") },
          uHazeAmount: { value: 0.08 },
          uExposure: { value: 1 },
        },
      }),
    [p.textures],
  );
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material]);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const { w, h } = coverSize(size.width / size.height, p.textures.aspect);
    m.scale.set(w, h, 1);
    material.uniforms.uDepthScale.value = h * (p.small ? DEPTH_SCALE.mobile : DEPTH_SCALE.desktop);
    m.visible = p.director.pose.scene === p.scene;
  });

  return <mesh ref={mesh} geometry={geometry} material={material} />;
}

function Rig(p: { director: Director; look: MutableRefObject<LookInput>; still?: boolean }) {
  const eased = useRef({ x: 0, y: 0 });
  useFrame(({ camera, clock, size }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const pose = p.director.pose;
    const { w, h } = coverSize(size.width / size.height, 16 / 9);
    const t = clock.elapsedTime;
    const e = eased.current;
    e.x += (p.look.current.x - e.x) * LOOK.ease;
    e.y += (p.look.current.y - e.y) * LOOK.ease;
    const drift = p.still ? 0 : 1;
    const driftX = Math.sin((t / DRIFT.periodS) * Math.PI * 2) * DRIFT.pan * drift;
    const driftY = Math.sin((t / DRIFT.periodS) * Math.PI * 1.3 + 1) * DRIFT.lift * drift;
    cam.position.set(
      (pose.pan + driftX + e.x * LOOK.maxPan) * w,
      (pose.lift + driftY + e.y * LOOK.maxLift) * h,
      REST_D * pose.dolly,
    );
    const fov = BASE_FOV * pose.fovScale;
    if (Math.abs(cam.fov - fov) > 1e-4) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  });
  return null;
}

function Clouds(p: { director: Director; small: boolean }) {
  const size = useThree((s) => s.size);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: cloudVertex,
        fragmentShader: cloudFragment,
        defines: { OCTAVES: p.small ? 4 : 5 },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uCoverage: { value: 0 },
          uBand: { value: 0.55 },
          uTravel: { value: 0 },
          uAspect: { value: 1 },
          uLit: { value: new THREE.Color("#f4f1ea") },
          uShade: { value: new THREE.Color("#9aa7ad") },
          uMask: { value: BLACK },
          uMaskOn: { value: 0 },
        },
      }),
    [p.small],
  );
  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material]);
  // Chapter II mask: the visitor's cleared strokes, re-uploaded only when they change.
  const mask = useRef<{ tex: THREE.CanvasTexture | null; version: number; h: number }>({ tex: null, version: -1, h: 0 });
  useEffect(() => () => mask.current.tex?.dispose(), []);
  useFrame(({ clock }) => {
    const pose = p.director.pose;
    const u = material.uniforms;
    const mist = p.director.mist;
    if (mist) {
      const m = mask.current;
      if (!m.tex || m.h !== mist.canvas.height) {
        m.tex?.dispose();
        m.tex = new THREE.CanvasTexture(mist.canvas);
        m.tex.minFilter = m.tex.magFilter = THREE.LinearFilter;
        m.tex.generateMipmaps = false;
        m.h = mist.canvas.height;
        m.version = -1;
      }
      if (m.version !== mist.version) {
        m.tex.needsUpdate = true;
        m.version = mist.version;
      }
      u.uMask.value = m.tex;
    }
    u.uMaskOn.value = p.director.mistMaskOn;
    u.uTime.value = clock.elapsedTime;
    u.uCoverage.value = pose.clouds;
    u.uTravel.value = 1 - pose.dolly;
    u.uAspect.value = size.width / size.height;
  });
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={10} />;
}

const BLACK = (() => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
})();

function Film({ small }: { small: boolean }) {
  const size = useThree((s) => s.size);
  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  const mats = useMemo(
    () =>
      [0, 1].map(
        (mode) =>
          new THREE.ShaderMaterial({
            vertexShader: filmVertex,
            fragmentShader: filmFragment,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            uniforms: {
              uTime: { value: 0 },
              uAspect: { value: 1 },
              uMode: { value: mode },
              uGrain: { value: small ? 0.07 : 0.085 },
            },
          }),
      ),
    [small],
  );
  useEffect(() => () => (geometry.dispose(), mats.forEach((m) => m.dispose())), [geometry, mats]);
  useFrame(({ clock }) => {
    for (const m of mats) {
      m.uniforms.uTime.value = clock.elapsedTime;
      m.uniforms.uAspect.value = size.width / size.height;
    }
  });
  return (
    <>
      <mesh geometry={geometry} material={mats[0]} frustumCulled={false} renderOrder={11} />
      <mesh geometry={geometry} material={mats[1]} frustumCulled={false} renderOrder={12} />
    </>
  );
}

function Governor({ quality }: { quality: ReturnType<typeof initialQuality> }) {
  const setDpr = useThree((s) => s.setDpr);
  const ctrl = useMemo(() => new QualityController(quality), [quality]);
  useEffect(() => {
    (window as unknown as { __vianomad?: object }).__vianomad = {
      ...((window as unknown as { __vianomad?: object }).__vianomad ?? {}),
      quality: ctrl,
    };
  }, [ctrl]);
  useFrame((_, delta) => {
    const next = ctrl.sample(delta * 1000);
    if (next !== null) setDpr(next);
  });
  return null;
}

function FirstFrame({ onFirst }: { onFirst: () => void }) {
  const n = useRef(0);
  useFrame(() => {
    n.current += 1;
    if (n.current === 2) onFirst(); // after the first frame has actually been drawn
  });
  return null;
}
