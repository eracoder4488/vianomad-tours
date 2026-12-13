"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { EAGLE } from "@/lib/choreography";
import type { Director } from "@/lib/director";

/**
 * The guide of the chapter (docs/EAGLE_ANIMATION.md). Optional: if the model
 * fails to load the journey works exactly as before.
 *
 * Model: UNLICENSED rigged eagle, local prototype only (assets/originals/PROVENANCE.json).
 * It ships no animation clips, so wings are posed procedurally on the root wing bones.
 * Placement is camera-relative so it is independent of photo cover maths.
 */

type Status = "loading" | "loaded" | "failed";

const COLORS: Record<string, string> = {
  Wings: "#3a2a1d", // dark brown plumage
  Head: "#8a6a3f", // golden nape
  Beak: "#3d3936",
  Claws: "#caa24a",
};

function report(status: Status) {
  const w = window as unknown as { __vianomad?: Record<string, unknown> };
  w.__vianomad = { ...(w.__vianomad ?? {}), eagle: status };
}

const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export default function Eagle({ director }: { director: Director }) {
  const [model, setModel] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let alive = true;
    report("loading");
    import("three/examples/jsm/loaders/GLTFLoader.js")
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(EAGLE.url))
      .then((gltf) => {
        if (!alive) return;
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          m.frustumCulled = false; // skinned bounds are unreliable
          const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((src) => {
            const mat = new THREE.MeshStandardMaterial({
              color: COLORS[src.name] ?? COLORS.Wings,
              roughness: 0.82,
              metalness: 0,
            });
            src.dispose();
            return mat;
          });
          m.material = mats.length === 1 ? mats[0] : mats;
        });
        setModel(gltf.scene);
        report("loaded");
      })
      .catch(() => alive && report("failed"));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(
    () => () => {
      model?.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      });
    },
    [model],
  );

  if (!model) return null;
  return <Flight model={model} director={director} />;
}

function Flight({ model, director }: { model: THREE.Group; director: Director }) {
  const size = useThree((s) => s.size);
  const rig = useMemo(() => {
    const wingL = model.getObjectByName("Bone007");
    const wingR = model.getObjectByName("Bone012");
    const tipL = model.getObjectByName("Bone009");
    const tipR = model.getObjectByName("Bone014");
    const rest = (o?: THREE.Object3D) => o?.quaternion.clone() ?? new THREE.Quaternion();
    // Centre the model on its own origin so camera-relative placement is exact.
    const box = new THREE.Box3().setFromObject(model);
    const centre = box.getCenter(new THREE.Vector3());
    const span = box.getSize(new THREE.Vector3()).x;
    const inner = new THREE.Group();
    model.position.sub(centre);
    inner.add(model);
    const outer = new THREE.Group();
    outer.add(inner);
    return {
      outer,
      inner,
      span,
      bones: { wingL, wingR, tipL, tipR },
      rest: { wingL: rest(wingL), wingR: rest(wingR), tipL: rest(tipL), tipR: rest(tipR) },
      prev: new THREE.Vector3(),
      vel: new THREE.Vector3(0, 0, -1),
      bank: 0,
      phase: 0,
      hasPrev: false,
    };
  }, [model]);

  const tmp = useMemo(
    () => ({ q: new THREE.Quaternion(), z: new THREE.Vector3(0, 0, 1), p: new THREE.Vector3(), look: new THREE.Vector3(), cam: new THREE.Vector3() }),
    [],
  );

  useFrame(({ camera, clock }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const pose = director.pose;
    const t = clock.elapsedTime;
    const aspect = size.width / size.height;
    const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));

    // Journey progress. Scene 0: 0 at rest → 1 at the cloud wall. Scene 1: 0 behind clouds → 1 settled.
    const out = pose.scene === 0 ? smooth(0, 0.55, (1 - pose.dolly) / (1 - 0.52)) : 1;
    const back = pose.scene === 1 ? smooth(0, 0.85, (pose.dolly - 0.62) / (1 - 0.62)) : 0;

    // Idle orbit over the opening shot, in normalised screen coords (sx, sy ∈ -1..1) at distance d.
    // Portrait keeps to the band between the title block and the peaks.
    const w = (t * Math.PI * 2) / EAGLE.orbitS;
    const portrait = aspect < 0.8;
    const ox = (portrait ? 0.42 : 0.5) * Math.sin(w) + (portrait ? 0 : 0.12);
    const oy = (portrait ? EAGLE.skyYPortrait : EAGLE.skyY) + (portrait ? 0.035 : 0.07) * Math.sin(w * 2 + 0.6);
    const od = EAGLE.distance * (1 + 0.18 * Math.cos(w));

    let sx: number, sy: number, d: number, lead: number;
    if (pose.scene === 2) {
      // Chapter II: the eagle circles high over the pasture once the mist thins.
      lead = 0.15;
      sx = ox;
      sy = oy;
      d = od;
    } else if (pose.scene === 0) {
      // Lead: pull to centre, climb slightly and recede into the cloud wall.
      lead = out;
      sx = THREE.MathUtils.lerp(ox, 0, out);
      sy = THREE.MathUtils.lerp(oy, 0.12, out);
      d = THREE.MathUtils.lerp(od, EAGLE.distance + EAGLE.recede, out);
    } else {
      // Emerge ahead of the camera, then bank away and leave the frame: it led us here.
      lead = 1 - back * 0.5;
      sx = THREE.MathUtils.lerp(0, EAGLE.exitX, back);
      sy = THREE.MathUtils.lerp(0.12, EAGLE.exitY, back);
      d = THREE.MathUtils.lerp(EAGLE.distance + EAGLE.recede * 0.6, EAGLE.distance * 0.8, back);
    }
    rig.outer.visible = pose.scene >= 3 ? false : pose.scene === 2 ? pose.clouds < 0.65 : back < 0.999;

    // Camera-relative → world (camera looks down -z, no rotation in this rig).
    tmp.cam.copy(cam.position);
    tmp.p.set(sx * d * tanH * aspect, sy * d * tanH, -d).add(tmp.cam);
    rig.outer.position.copy(tmp.p);

    // Size: constant world size chosen at the reference distance so it fits both orientations.
    const refH = 2 * EAGLE.distance * tanH;
    const span = Math.min(EAGLE.spanOfHeight * refH, EAGLE.spanOfWidth * refH * aspect);
    rig.outer.scale.setScalar(span / rig.span);

    // Face the direction of travel (relative to the camera, so dolly doesn't skew heading).
    const rel = tmp.look.copy(tmp.p).sub(tmp.cam);
    if (rig.hasPrev && dt > 0) {
      const v = rel.clone().sub(rig.prev);
      if (v.lengthSq() > 1e-8) rig.vel.lerp(v.normalize(), 1 - Math.exp(-dt * 3));
    }
    rig.prev.copy(rel);
    rig.hasPrev = true;
    const heading = rig.vel.clone();
    heading.z -= 0.6; // bias away from camera: we follow, we are rarely overtaken
    heading.normalize();
    rig.outer.lookAt(tmp.look.copy(tmp.p).sub(heading)); // model forward is -z
    const targetBank = THREE.MathUtils.clamp(-heading.x * 1.1, -0.6, 0.6);
    rig.bank += (targetBank - rig.bank) * (1 - Math.exp(-dt * 2.5));
    rig.inner.rotation.z = rig.bank;

    // Wings: long glides with an occasional flap; steady powered flapping while leading.
    const glide = 0.5 + 0.5 * Math.sin(t * 0.37);
    const flapAmp = THREE.MathUtils.lerp(glide > 0.85 ? 0.22 : 0.04, 0.38, lead);
    const hz = THREE.MathUtils.lerp(1.4, 2.3, lead);
    rig.phase += dt * hz * Math.PI * 2;
    const a = Math.sin(rig.phase) * flapAmp;
    const tip = Math.sin(rig.phase - 0.9) * flapAmp * 0.6;
    const { bones, rest } = rig;
    bones.wingL?.quaternion.copy(rest.wingL).multiply(tmp.q.setFromAxisAngle(tmp.z, a));
    bones.wingR?.quaternion.copy(rest.wingR).multiply(tmp.q.setFromAxisAngle(tmp.z, -a));
    bones.tipL?.quaternion.copy(rest.tipL).multiply(tmp.q.setFromAxisAngle(tmp.z, tip));
    bones.tipR?.quaternion.copy(rest.tipR).multiply(tmp.q.setFromAxisAngle(tmp.z, -tip));
  });

  return (
    <>
      <hemisphereLight args={["#e4ebec", "#4a4a3a", 1.5]} />
      <directionalLight position={[3, 6, 4]} intensity={1.8} color="#fff4e0" />
      <primitive object={rig.outer} />
    </>
  );
}
