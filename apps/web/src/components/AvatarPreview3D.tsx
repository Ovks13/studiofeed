import { useEffect, useRef } from "react";
import * as THREE from "three";
import { AvatarConfig, Direction8 } from "@studiofeed/shared";
import {
  AuraRig,
  buildAuraRig,
  direction8ToPreviewYaw,
  disposeObject3D,
  updateAuraRigAnimation
} from "../engine/ThreeAuraBuilder";
import { drawAvatarPreview } from "../engine/IsoRenderer";

export interface AvatarPreview3DProps {
  avatar: AvatarConfig;
  facing?: Direction8;
  studioPc?: boolean;
  className?: string;
}

/**
 * Interactive 3D WebGL preview for the Avatar Customizer.
 * Stands the live 3D Aura on a sleek circular studio pedestal with warm 3-point lighting,
 * smooth 360° pointer drag rotation, and synced Front/Back/Turn facing.
 */
export function AvatarPreview3D({ avatar, facing = "S", studioPc = false, className }: AvatarPreview3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const studioPcRef = useRef(studioPc);
  studioPcRef.current = studioPc;

  const targetYawRef = useRef(direction8ToPreviewYaw(facing));
  const dragOffsetRef = useRef(0);
  const rigRef = useRef<AuraRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);

  // Sync facing prop changes (reset drag offset so Back/Turn snap cleanly)
  useEffect(() => {
    dragOffsetRef.current = 0;
    targetYawRef.current = direction8ToPreviewYaw(facing);
  }, [facing]);

  // Rebuild 3D rig whenever avatar config or studioPc changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const prevYaw = rigRef.current?.currentYaw ?? targetYawRef.current;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      disposeObject3D(rigRef.current.root);
    }
    const nextRig = buildAuraRig(avatar, studioPc);
    nextRig.currentYaw = prevYaw;
    nextRig.root.rotation.y = prevYaw;
    scene.add(nextRig.root);
    rigRef.current = nextRig;
  }, [avatar, studioPc]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      renderer = null;
    }

    if (!renderer) {
      const fallback = document.createElement("canvas");
      fallback.width = 240;
      fallback.height = 300;
      fallback.className = "avatar-preview-canvas";
      wrap.innerHTML = "";
      wrap.appendChild(fallback);
      drawAvatarPreview(fallback, avatarRef.current, facing, studioPcRef.current);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = "avatar-preview-canvas";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.cursor = "grab";
    wrap.innerHTML = "";
    wrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Slightly elevated 3/4 portrait camera so the full Aura + circular pedestal frame cleanly
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    camera.position.set(0, 1.06, 3.45);
    camera.lookAt(0, 0.82, 0);

    // Warm 3-point studio portrait lighting
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0x2a2448, 0.98);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e4, 2.15);
    key.position.set(2.3, 4.4, 3.2);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 12;
    key.shadow.camera.left = -1.5;
    key.shadow.camera.right = 1.5;
    key.shadow.camera.top = 2.3;
    key.shadow.camera.bottom = -0.5;
    key.shadow.bias = -0.001;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xe0f2fe, 0.42);
    fill.position.set(-2.4, 1.8, 2.0);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rim.position.set(-2.2, 2.6, -2.8);
    scene.add(rim);

    // Sleek circular studio pedestal (inspired by the classic round stand, in StudioFeed glass/slate styling)
    const pedestalGroup = new THREE.Group();
    const pedTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.59, 0.075, 48),
      new THREE.MeshStandardMaterial({ color: 0x243045, roughness: 0.36, metalness: 0.38 })
    );
    pedTop.position.y = -0.038;
    pedTop.receiveShadow = true;
    pedestalGroup.add(pedTop);

    const pedInlay = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.49, 0.012, 48),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.22 })
    );
    pedInlay.position.y = -0.001;
    pedInlay.receiveShadow = true;
    pedestalGroup.add(pedInlay);

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.61, 0.65, 0.045, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.52, metalness: 0.45 })
    );
    pedBase.position.y = -0.095;
    pedBase.receiveShadow = true;
    pedestalGroup.add(pedBase);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.565, 0.014, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
        roughness: 0.22
      })
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.002;
    pedestalGroup.add(pedRing);

    scene.add(pedestalGroup);

    const rig = buildAuraRig(avatarRef.current, studioPcRef.current);
    rig.currentYaw = targetYawRef.current;
    rig.root.rotation.y = targetYawRef.current;
    scene.add(rig.root);
    rigRef.current = rig;

    const resize = () => {
      if (!renderer || !wrap) return;
      const w = Math.max(120, wrap.clientWidth || 210);
      const h = Math.max(160, wrap.clientHeight || 280);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // Pointer drag to spin 360°
    let dragging = false;
    let lastX = 0;
    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      dom.setPointerCapture(e.pointerId);
      dom.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      dragOffsetRef.current += dx * 0.014;
    };
    const onUp = () => {
      dragging = false;
      dom.style.cursor = "grab";
    };
    dom.addEventListener("pointerdown", onDown);
    dom.addEventListener("pointermove", onMove);
    dom.addEventListener("pointerup", onUp);
    dom.addEventListener("pointercancel", onUp);

    let raf = 0;
    let last = performance.now();
    const t0 = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;
      if (rigRef.current) {
        updateAuraRigAnimation(rigRef.current, {
          targetYaw: targetYawRef.current + dragOffsetRef.current,
          moving: false,
          walkPhase: 0,
          action: "idle",
          time: t,
          isAtStudioPc: studioPcRef.current,
          dt
        });
      }
      renderer?.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener("pointerdown", onDown);
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("pointerup", onUp);
      dom.removeEventListener("pointercancel", onUp);
      sceneRef.current = null;
      rigRef.current = null;
      disposeObject3D(scene);
      renderer?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={wrapRef}
      className={className ?? "avatar-preview avatar-preview-3d"}
      title="Drag to spin 360°"
      style={{ position: "relative", overflow: "hidden", touchAction: "none" }}
    />
  );
}
