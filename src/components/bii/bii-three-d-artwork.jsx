"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import styles from "./bii-companion.module.css";
import { canAnimateBiiRenderer } from "./bii-renderer-lifecycle.mjs";
import { getBiiMotionFrame } from "./bii-motion.mjs";

export default function BiiThreeDArtwork({ state = "idle", fallback, reducedMotion = false }) {
  const hostRef = useRef(null);
  const stateRef = useRef(state);
  const reducedMotionRef = useRef(reducedMotion);
  stateRef.current = state;
  reducedMotionRef.current = reducedMotion;
  const [webglFailed, setWebglFailed] = useState(false);
  const drawRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 40);
    camera.position.set(0, 0.08, 7.4);
    const root = new THREE.Group();
    scene.add(root);

    scene.add(new THREE.HemisphereLight(0xf8f0ff, 0x49345f, 1.8));
    const key = new THREE.DirectionalLight(0xfff1df, 3.2);
    key.position.set(-3.5, 4.5, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0x9e75ed, 15, 12);
    rim.position.set(3, 1.2, -2);
    scene.add(rim);
    const coreLight = new THREE.PointLight(0xb99aff, 2.4, 4.5);
    coreLight.position.set(0, 0, 1.4);
    root.add(coreLight);

    const pearl = new THREE.MeshPhysicalMaterial({
      color: 0xf3efff, roughness: 0.24, metalness: 0.04,
      clearcoat: 0.9, clearcoatRoughness: 0.18,
    });
    const lilacGlass = new THREE.MeshPhysicalMaterial({
      color: 0xcdb8f4, roughness: 0.16, metalness: 0.12,
      transmission: 0.34, thickness: 0.42, ior: 1.28,
      transparent: true, opacity: 0.88, side: THREE.DoubleSide,
      depthWrite: false, clearcoat: 1,
    });
    const violet = new THREE.MeshPhysicalMaterial({
      color: 0x8f5cff, roughness: 0.22, metalness: 0.24,
      clearcoat: 1, emissive: 0x29104e, emissiveIntensity: 0.22,
    });
    const gold = new THREE.MeshStandardMaterial({
      color: 0xe8c98b, metalness: 0.68, roughness: 0.26,
    });
    const inner = new THREE.MeshPhysicalMaterial({
      color: 0x9e7be8, roughness: 0.2, metalness: 0.08,
      emissive: 0x6f40c8, emissiveIntensity: 0.72,
    });

    const tracked = [];
    const addMesh = (parent, geometry, material, position = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      parent.add(mesh);
      tracked.push(mesh);
      return mesh;
    };

    // A compact faceted pearl intelligence core: no face, limbs, wings or mascot anatomy.
    const core = addMesh(root, new THREE.IcosahedronGeometry(0.78, 2), pearl, [0, 0, 0.05]);
    const coreBaseScale = new THREE.Vector3(0.92, 1.04, 0.78);
    core.scale.copy(coreBaseScale);
    const innerCore = addMesh(root, new THREE.IcosahedronGeometry(0.43, 1), inner, [0, 0, 0.16]);
    innerCore.scale.set(0.88, 1.08, 0.72);
    const opticalLens = addMesh(root, new THREE.SphereGeometry(0.27, 32, 24), lilacGlass, [0, 0, 0.68]);
    opticalLens.scale.set(1, 1.08, 0.42);

    // Three precision petal / orbital vanes create a recognisable sculptural silhouette.
    const vanes = [];
    for (let index = 0; index < 3; index += 1) {
      const pivot = new THREE.Group();
      pivot.rotation.z = (index * Math.PI * 2) / 3 - Math.PI / 2;
      root.add(pivot);
      const shape = new THREE.Shape();
      shape.moveTo(0, 0.34);
      shape.bezierCurveTo(0.28, 0.62, 0.46, 1.12, 0.12, 1.36);
      shape.bezierCurveTo(-0.22, 1.1, -0.28, 0.66, 0, 0.34);
      const geometry = new THREE.ShapeGeometry(shape, 28);
      const vane = addMesh(pivot, geometry, lilacGlass, [0, 0, -0.12]);
      vane.material = lilacGlass;
      vane.rotation.z = index % 2 ? 0.08 : -0.05;
      const edge = addMesh(pivot, new THREE.TorusGeometry(0.48, 0.012, 6, 48, Math.PI * 0.88), gold, [0, 0.8, -0.08]);
      edge.rotation.z = Math.PI * 0.06;
      vanes.push({ pivot, index });
    }

    // Fine optical rings are deliberately asymmetric rather than a generic floating orb.
    const orbitA = addMesh(root, new THREE.TorusGeometry(1.03, 0.018, 8, 100), gold, [0, 0, -0.12]);
    orbitA.rotation.set(0.92, 0.18, -0.28);
    const orbitB = addMesh(root, new THREE.TorusGeometry(1.14, 0.012, 8, 100), violet, [0, 0, -0.18]);
    orbitB.rotation.set(0.22, 0.88, 0.36);
    const anchor = addMesh(root, new THREE.SphereGeometry(0.055, 18, 14), gold, [0.88, 0.34, 0.3]);
    anchor.scale.set(1, 1, 0.55);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    host.appendChild(renderer.domElement);

    let elapsed = 0;
    let raf = 0;
    let visible = true;
    let disposed = false;
    let contextLost = false;
    const disposeScene = () => {
      const geometries = new Set();
      const materials = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) {
          (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material));
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    };
    const stopLoop = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };
    const draw = (advance = false) => {
      if (disposed || contextLost) return;
      if (advance && !reducedMotionRef.current) elapsed += 0.016;
      const currentState = stateRef.current;
      const pose = getBiiMotionFrame(currentState, elapsed, { reducedMotion: reducedMotionRef.current });
      root.position.set(pose.x, pose.y, pose.z);
      root.rotation.set(pose.rotationX, pose.rotationY, pose.rotationZ);
      const activity = pose.wingAmplitude;
      const rate = pose.wingSpeed;
      vanes.forEach(({ pivot, index }) => {
        const phase = elapsed * Math.max(0.35, rate * 0.18) + index * (Math.PI * 2 / 3);
        pivot.rotation.z = (index * Math.PI * 2) / 3 - Math.PI / 2 + Math.sin(phase) * activity * 0.2;
        pivot.rotation.x = Math.cos(phase * 0.72) * activity * 0.12;
      });
      orbitA.rotation.y = 0.92 + Math.sin(elapsed * 0.28) * activity * 0.22;
      orbitB.rotation.x = 0.22 + Math.cos(elapsed * 0.24) * activity * 0.18;
      core.scale.copy(coreBaseScale).multiplyScalar(1 + Math.sin(elapsed * 1.3) * (currentState === "listening" ? 0.012 : 0.006));
      innerCore.rotation.y = elapsed * (currentState === "researching" ? 0.42 : 0.16);
      innerCore.rotation.x = Math.sin(elapsed * 0.5) * 0.08;
      coreLight.intensity = currentState === "success" ? 3.4 : currentState === "recovery" ? 1.5 : 2.4;
      renderer.render(scene, camera);
    };
    const animate = () => {
      raf = 0;
      if (!canAnimateBiiRenderer({ disposed, contextLost, reducedMotion: reducedMotionRef.current, documentHidden: document.hidden, visible })) return;
      draw(true);
      raf = window.requestAnimationFrame(animate);
    };
    const startLoop = () => {
      if (!raf && canAnimateBiiRenderer({ disposed, contextLost, reducedMotion: reducedMotionRef.current, documentHidden: document.hidden, visible })) {
        raf = window.requestAnimationFrame(animate);
      }
    };
    const handleContextLost = (event) => {
      event.preventDefault();
      if (contextLost || disposed) return;
      contextLost = true;
      stopLoop();
      drawRef.current = null;
      setWebglFailed(true);
      renderer.domElement.remove();
      renderer.dispose();
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost, false);
    const resize = () => {
      if (contextLost || disposed) return;
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      draw(false);
    };
    resize();
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    if (resizeObserver) resizeObserver.observe(host);
    else window.addEventListener("resize", resize);
    const intersectionObserver = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) { draw(false); startLoop(); } else stopLoop();
    });
    intersectionObserver?.observe(host);
    const handleVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else { draw(false); startLoop(); }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const drawRefCurrent = () => {
      draw(false);
      if (reducedMotionRef.current) stopLoop();
      else startLoop();
    };
    drawRef.current = drawRefCurrent;
    drawRefCurrent();

    return () => {
      disposed = true;
      stopLoop();
      drawRef.current = null;
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener("resize", resize);
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost, false);
      disposeScene();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => { drawRef.current?.(); }, [state, reducedMotion]);

  if (webglFailed) return fallback || null;
  return <div ref={hostRef} className={styles.threeArtwork} role="img" aria-label="Bii, Aahana's sculptural three-dimensional intelligence companion" />;
}
