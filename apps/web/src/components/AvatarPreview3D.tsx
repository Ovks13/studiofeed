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
 * Supports smooth 360° pointer drag rotation + synced Front/Back/Turn button facing.
 * Uses 1 WebGL context while mounted and cleanly disposes it on unmount.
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

  // Sync facing prop changes (reset drag offset so Front/Back/Turn snap cleanly)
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
      // Clean 2D fallback if WebGL is unavailable
      const fallback = document.createElement("canvas");
      fallback.width = 220;
      fallback.height = 240;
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
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.className = "avatar-preview-canvas";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.cursor = "grab";
    wrap.innerHTML = "";
    wrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    camera.position.set(0, 1.05, 2.75);
    camera.lookAt(0, 0.84, 0);

    // Warm studio 3-point lighting
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x3b2f5c, 1.1);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff6e5, 1.55);
    key.position.set(2.4, 4.2, 3.0);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 12;
    key.shadow.camera.left = -1.5;
    key.shadow.camera.right = 1.5;
    key.shadow.camera.top = 2.2;
    key.shadow.camera.bottom = -0.5;
    key.shadow.bias = -0.001;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    rim.position.set(-2.6, 2.2, -2.5);
    scene.add(rim);

    // Studio turntable pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.62, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.3 })
    );
    pedestal.position.y = -0.04;
    pedestal.receiveShadow = true;
    scene.add(pedestal);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.57, 0.014, 8, 40),
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.7,
        roughness: 0.25
      })
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.002;
    scene.add(pedRing);

    const rig = buildAuraRig(avatarRef.current, studioPcRef.current);
    rig.currentYaw = targetYawRef.current;
    rig.root.rotation.y = targetYawRef.current;
    scene.add(rig.root);
    rigRef.current = rig;

    const resize = () => {
      if (!renderer || !wrap) return;
      const w = Math.max(120, wrap.clientWidth || 190);
      const h = Math.max(140, wrap.clientHeight || 220);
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
