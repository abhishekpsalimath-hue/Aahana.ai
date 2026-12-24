"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createUniverseStarCatalogWithFallback } from "@/lib/universe/million-star-catalog-with-fallback.mjs";
import { getUniverseStarRenderCount } from "@/lib/universe/universe-star-lod.mjs";
import { createUniverseStarCatalogDelivery } from "@/lib/universe/star-catalog-context-delivery.mjs";

export default function UniverseScene() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const compact = window.matchMedia?.("(max-width: 760px)").matches === true;
    const device = typeof navigator !== "undefined" ? navigator : {};
    const memory = Number(device.deviceMemory) || 0;
    const cores = Number(device.hardwareConcurrency) || 0;
    const saveData = device.connection?.saveData === true;
    // Screen size is not a proxy for capability: modern phones keep the real
    // 3D universe. Only genuinely constrained devices receive the low tier.
    const lowPower = saveData || (memory > 0 && memory <= 4) || (cores > 0 && cores <= 4);
    let renderer, raf = 0, active = true, inView = true, observer, contextAvailable = true;
    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reduced = motionQuery?.matches === true;
    // Pointer movement also receives touch-drag PointerEvents on phones.
    const setWebGLFallback = (enabled) => {
      if (enabled) {
        canvas.dataset.webglFallback = "true";
        canvas.parentElement?.classList.add("universe-webgl-fallback");
      } else {
        delete canvas.dataset.webglFallback;
        canvas.parentElement?.classList.remove("universe-webgl-fallback");
      }
    };
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: lowPower ? "low-power" : "default", stencil: false });
    } catch {
      setWebGLFallback(true);
      return () => setWebGLFallback(false);
    }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);

    // A subtle touch/click ripple makes the universe acknowledge the visitor.
    // It is decorative only: it never captures or prevents product UI input.
    const interactionRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.17, 48),
      new THREE.MeshBasicMaterial({
        color: 0xcbb5ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    interactionRipple.position.z = 6;
    interactionRipple.visible = false;
    scene.add(interactionRipple);
    let rippleStartedAt = 0;
    let warpPulseStartedAt = 0;
    const onUniversePointerDown = (event) => {
      if (!active || reduced || !contextAvailable) return;
      const target = event.target;
      if (target?.closest?.("button,a,input,textarea,select,[role='button']")) return;
      const rect = canvas.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right
        || event.clientY < rect.top || event.clientY > rect.bottom) return;
      const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = 1 - ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2;
      const distance = camera.position.z - interactionRipple.position.z;
      const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * distance;
      const visibleWidth = visibleHeight * camera.aspect;
      interactionRipple.position.x = nx * visibleWidth * 0.5;
      interactionRipple.position.y = ny * visibleHeight * 0.5;
      interactionRipple.scale.setScalar(0.22);
      interactionRipple.material.opacity = 0.62;
      interactionRipple.visible = true;
      // Reduced-motion mode intentionally ignores decorative pointer ripples.
      // The scene is rendered as a still frame by the lifecycle start/resize paths.
      rippleStartedAt = performance.now();
      warpPulseStartedAt = rippleStartedAt;
    };
    window.addEventListener("pointerdown", onUniversePointerDown, { passive: true });
    camera.position.set(0, 0, 15.5);
    camera.lookAt(0, 0, -2.6);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 0.7 : compact ? 0.9 : 1.15));
    renderer.setClearColor(0x05040a, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;

    // A distant, animated volumetric-style nebula gives the scene real depth
    // instead of relying entirely on flat CSS gradients and glowing particle dots.
    const nebulaMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uQuality: { value: lowPower ? 2 : compact ? 3 : 4 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uQuality;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){
          vec2 i=floor(p), f=fract(p);
          f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);
        }
        float fbm(vec2 p){
          float value=0.0, amplitude=0.5;
          for(int i=0;i<4;i++){ if(float(i)>=uQuality) break; value+=noise(p)*amplitude; p=p*2.03+vec2(17.2,9.4); amplitude*=0.5; }
          return value;
        }
        void main(){
          vec2 p=(vUv-0.5)*vec2(1.75,1.0);
          float t=uTime*0.00012;
          float warp=fbm(p*2.2+vec2(t,-t*0.7));
          vec2 q=p+vec2(warp-0.5,fbm(p*1.7+4.0)-0.5)*0.48;
          float clouds=fbm(q*3.35+vec2(-t*0.45,t*0.22));
          float filaments=fbm(q*8.2+clouds*1.8);
          float fineDust=fbm(q*17.0+vec2(t*0.16,-t*0.12));
          float cloudBody=smoothstep(0.39,0.76,clouds*0.76+filaments*0.30);
          float mask=cloudBody*smoothstep(0.24,0.52,fbm(q*1.25+3.0));
          float wisps=smoothstep(0.48,0.79,filaments)*mask;
          float dustLanes=smoothstep(0.56,0.82,fineDust)*mask;
          vec3 deepBlue=vec3(0.012,0.026,0.075);
          vec3 teal=vec3(0.018,0.34,0.32);
          vec3 emerald=vec3(0.025,0.30,0.16);
          vec3 cyan=vec3(0.045,0.30,0.58);
          vec3 violet=vec3(0.23,0.10,0.48);
          vec3 rose=vec3(0.48,0.12,0.29);
          vec3 gold=vec3(0.42,0.22,0.085);
          float colorField=fbm(q*2.25+vec2(6.2,-3.4));
          vec3 color=mix(deepBlue,teal,smoothstep(0.28,0.64,clouds));
          color=mix(color,emerald,smoothstep(0.42,0.72,colorField)*0.72);
          color=mix(color,cyan,smoothstep(0.43,0.78,fbm(q*2.7+13.0))*0.62);
          color=mix(color,violet,smoothstep(0.50,0.81,filaments)*0.58);
          color=mix(color,rose,smoothstep(0.62,0.87,fbm(q*4.8-6.0))*0.34);
          color=mix(color,gold,smoothstep(0.64,0.86,fbm(q*3.1+19.0))*0.22);
          color+=vec3(0.34,0.82,0.82)*wisps*0.48;
          color+=vec3(0.66,0.76,1.0)*dustLanes*0.12;
          float edge=1.0-smoothstep(0.40,1.08,length(p*vec2(0.78,1.08)));
          float alpha=mask*edge*0.72+wisps*edge*0.24+dustLanes*edge*0.08;
          gl_FragColor=vec4(color,clamp(alpha,0.0,0.82));
        }`,
    });
    const nebula = new THREE.Mesh(new THREE.PlaneGeometry(100, 66), nebulaMaterial);
    nebula.position.set(0, 0, -34);
    nebula.renderOrder = -2;
    scene.add(nebula);

    const world = new THREE.Group();
    world.position.z = -2.5;
    scene.add(world);
    scene.add(new THREE.AmbientLight(0x9dc9d0, 0.62));
    const keyLight = new THREE.PointLight(0xffe8cf, 48, 42, 1.8);
    keyLight.position.set(-4, 5, 7);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x42c9c0, 36, 42, 1.7);
    rimLight.position.set(7, -2, -3);
    scene.add(rimLight);

    // Mobile/low-power devices retain the layered sky but use bounded particle buffers.
    const starCount = lowPower ? 1800 : compact ? 3600 : 20000;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [new THREE.Color(0xffffff), new THREE.Color(0xffdfbd), new THREE.Color(0x8fe9dc), new THREE.Color(0x70bfe8), new THREE.Color(0xcbb5ff), new THREE.Color(0x9caef0)];
    for (let i = 0; i < starCount; i++) {
      const r = 18 + Math.random() * 48, theta = Math.random() * Math.PI * 2, phi = Math.acos(2 * Math.random() - 1);
      starPositions.set([r * Math.sin(phi) * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi) - 8], i * 3);
      const c = palette[Math.floor(Math.random() * palette.length)];
      starColors.set([c.r, c.g, c.b], i * 3);
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
    starGeometry.setAttribute("color", new THREE.Float32BufferAttribute(starColors, 3));
    starGeometry.setAttribute("starSize", new THREE.Float32BufferAttribute(new Float32Array(starCount).fill(1), 1));
    const starMaterial = new THREE.PointsMaterial({ size: lowPower ? 0.045 : 0.052, vertexColors: true, transparent: true, opacity: 0.78, sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending });
    // PointsMaterial normally applies one uniform size to every point. Consume
    // the catalogue's deterministic per-star size attribute in its vertex shader.
    starMaterial.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        "#include <common>\nattribute float starSize;"
      );
      shader.vertexShader = shader.vertexShader.replace(/gl_PointSize = size;/g, "gl_PointSize = size * starSize;");
    };
    const stars = new THREE.Points(starGeometry, starMaterial);
    scene.add(stars);
    // The canonical catalogue contains one million deterministic full-sphere
    // stars. Render density is selected independently for device capability;
    // the worker keeps generation and its large typed-array allocation off the UI thread.
    const starCatalogDelivery = createUniverseStarCatalogDelivery();
    const installStarCatalog = (catalog) => {
      if (!active || !contextAvailable) return;
      starGeometry.setAttribute("position", new THREE.BufferAttribute(catalog.positions, 3));
      starGeometry.setAttribute("color", new THREE.BufferAttribute(catalog.colors, 3));
      starGeometry.setAttribute("starSize", new THREE.BufferAttribute(catalog.sizes, 1));
      stars.scale.setScalar(48);
      starGeometry.setDrawRange(0, getUniverseStarRenderCount({
        target: catalog.target,
        lowPower,
        compact,
      }));
      starGeometry.computeBoundingSphere();
      if (reduced) renderer.render(scene, camera);
    };
    let cancelStarCatalog = null;
    try {
      cancelStarCatalog = createUniverseStarCatalogWithFallback({
        target: 1_000_000,
        workerFactory: () => new Worker(
          new URL("../lib/universe/million-star-catalog.worker.js", import.meta.url),
          { type: "module" }
        ),
        onComplete: (catalog) => {
          if (!active) return;
          const readyCatalog = starCatalogDelivery.receive(catalog, contextAvailable);
          if (readyCatalog) installStarCatalog(readyCatalog);
        },
        onFallback: () => {
          if (canvas.isConnected) canvas.dataset.starCatalogFallback = "true";
        },
      });
    } catch {
      canvas.dataset.starCatalogFallback = "true";
    }

    // A real volumetric spiral galaxy: a 3D star distribution with four
    // curved arms, a dense warm core, and cooler outer-arm stars. This replaces
    // the flat CSS spiral artwork so its shape responds to camera parallax.
    const galaxy = new THREE.Group();
    galaxy.position.set(-3.4, 2.1, -24);
    galaxy.rotation.set(0.48, -0.24, 0.12);
    const galaxyCount = lowPower ? 1800 : compact ? 3400 : 6800;
    const galaxyPositions = new Float32Array(galaxyCount * 3);
    const galaxyColors = new Float32Array(galaxyCount * 3);
    const galaxyPalette = [
      new THREE.Color(0xffead2),
      new THREE.Color(0x9bd7c9),
      new THREE.Color(0x91c8e4),
      new THREE.Color(0x8c78c8),
    ];
    for (let i = 0; i < galaxyCount; i++) {
      const arm = i % 4;
      const radius = Math.pow(Math.random(), 0.72) * 5.2;
      const spread = (Math.random() - 0.5) * (0.16 + radius * 0.075);
      const angle = arm * Math.PI * 0.5 + radius * 1.22 + spread;
      const clump = (Math.random() - 0.5) * 0.28;
      galaxyPositions[i * 3] = Math.cos(angle) * radius + clump;
      galaxyPositions[i * 3 + 1] = (Math.random() - 0.5) * (0.10 + radius * 0.055);
      galaxyPositions[i * 3 + 2] = Math.sin(angle) * radius + clump;
      const colorMix = Math.min(1, radius / 5.2);
      const innerMix = Math.min(1, radius / 1.8);
      const outerMix = Math.random() * 0.55;
      const innerR = galaxyPalette[0].r + (galaxyPalette[1].r - galaxyPalette[0].r) * innerMix;
      const innerG = galaxyPalette[0].g + (galaxyPalette[1].g - galaxyPalette[0].g) * innerMix;
      const innerB = galaxyPalette[0].b + (galaxyPalette[1].b - galaxyPalette[0].b) * innerMix;
      const outerR = galaxyPalette[2].r + (galaxyPalette[3].r - galaxyPalette[2].r) * outerMix;
      const outerG = galaxyPalette[2].g + (galaxyPalette[3].g - galaxyPalette[2].g) * outerMix;
      const outerB = galaxyPalette[2].b + (galaxyPalette[3].b - galaxyPalette[2].b) * outerMix;
      const brightness = 0.68 + Math.random() * 0.32;
      const colorOffset = i * 3;
      galaxyColors[colorOffset] = (innerR + (outerR - innerR) * colorMix) * brightness;
      galaxyColors[colorOffset + 1] = (innerG + (outerG - innerG) * colorMix) * brightness;
      galaxyColors[colorOffset + 2] = (innerB + (outerB - innerB) * colorMix) * brightness;
    }
    const galaxyGeometry = new THREE.BufferGeometry();
    galaxyGeometry.setAttribute("position", new THREE.Float32BufferAttribute(galaxyPositions, 3));
    galaxyGeometry.setAttribute("color", new THREE.Float32BufferAttribute(galaxyColors, 3));
    const galaxyStars = new THREE.Points(
      galaxyGeometry,
      new THREE.PointsMaterial({
        size: lowPower ? 0.034 : 0.042,
        vertexColors: true,
        transparent: true,
        opacity: 0.82,
        sizeAttenuation: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    galaxy.add(galaxyStars);
    const galaxyCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xffdfb0, transparent: true, opacity: 0.62 })
    );
    galaxy.add(galaxyCore);
    scene.add(galaxy);

    // A smaller, older spiral sits far beyond the hero galaxy. Its tighter
    // three-arm structure and cooler stellar population add real scale without
    // duplicating the foreground galaxy or overwhelming the mobile particle budget.
    const distantGalaxy = new THREE.Group();
    distantGalaxy.position.set(7.4, 4.25, -46);
    distantGalaxy.rotation.set(0.82, 0.34, -0.28);
    const distantGalaxyCount = lowPower ? 360 : compact ? 680 : 1200;
    const distantPositions = new Float32Array(distantGalaxyCount * 3);
    const distantColors = new Float32Array(distantGalaxyCount * 3);
    const distantPalette = [
      new THREE.Color(0xffd8b0),
      new THREE.Color(0xb7a4e7),
      new THREE.Color(0x8ea7d4),
    ];
    for (let i = 0; i < distantGalaxyCount; i++) {
      const arm = i % 3;
      const radius = Math.pow(Math.random(), 0.78) * 2.35;
      const angle = arm * (Math.PI * 2 / 3) + radius * 1.42 + (Math.random() - 0.5) * (0.18 + radius * 0.05);
      const offset = i * 3;
      distantPositions[offset] = Math.cos(angle) * radius;
      distantPositions[offset + 1] = (Math.random() - 0.5) * (0.06 + radius * 0.045);
      distantPositions[offset + 2] = Math.sin(angle) * radius;
      const color = distantPalette[Math.floor(Math.random() * distantPalette.length)];
      const brightness = 0.48 + Math.random() * 0.42;
      distantColors[offset] = color.r * brightness;
      distantColors[offset + 1] = color.g * brightness;
      distantColors[offset + 2] = color.b * brightness;
    }
    const distantGeometry = new THREE.BufferGeometry();
    distantGeometry.setAttribute("position", new THREE.Float32BufferAttribute(distantPositions, 3));
    distantGeometry.setAttribute("color", new THREE.Float32BufferAttribute(distantColors, 3));
    const distantStars = new THREE.Points(
      distantGeometry,
      new THREE.PointsMaterial({
        size: lowPower ? 0.022 : 0.028,
        vertexColors: true,
        transparent: true,
        opacity: 0.62,
        sizeAttenuation: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    distantGalaxy.add(distantStars);
    distantGalaxy.add(new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffdfc2, transparent: true, opacity: 0.42 })
    ));
    scene.add(distantGalaxy);

    // A real galaxy neighbourhood: three distinct dwarf/spiral systems and
    // globular clusters add multiple scales and silhouettes beyond the two hero galaxies.
    // Particle counts are tiered so the expanded cosmos stays bounded on phones.
    const galaxyNeighbourhood = new THREE.Group();
    galaxyNeighbourhood.position.set(0, 0, -52);
    const neighbourhoodSpecs = [
      { x: -13.5, y: 7.4, z: -4, arms: 2, radius: 1.7, tint: 0xe0b99b },
      { x: 12.8, y: 2.8, z: 3, arms: 4, radius: 2.25, tint: 0x91a9d6 },
      { x: -8.5, y: -8.2, z: -8, arms: 3, radius: 1.35, tint: 0xb6a0df },
    ];
    const neighbourhoodCount = lowPower ? 300 : compact ? 560 : 920;
    const neighbourhoodPalette = [0xffd9b8, 0xc5b5ee, 0x8daed0, 0x9fc8bc];
    neighbourhoodSpecs.forEach((spec, galaxyIndex) => {
      const system = new THREE.Group();
      system.position.set(spec.x, spec.y, spec.z);
      system.rotation.set(0.42 + galaxyIndex * 0.24, 0.2 - galaxyIndex * 0.18, -0.28 + galaxyIndex * 0.31);
      const positions = new Float32Array(neighbourhoodCount * 3);
      const colors = new Float32Array(neighbourhoodCount * 3);
      for (let i = 0; i < neighbourhoodCount; i++) {
        const arm = i % spec.arms;
        const radius = Math.pow(Math.random(), 0.76) * spec.radius;
        const angle = arm * Math.PI * 2 / spec.arms + radius * 1.7 + (Math.random() - 0.5) * (0.22 + radius * 0.08);
        const offset = i * 3;
        positions[offset] = Math.cos(angle) * radius;
        positions[offset + 1] = (Math.random() - 0.5) * (0.08 + radius * 0.11);
        positions[offset + 2] = Math.sin(angle) * radius;
        const color = new THREE.Color(neighbourhoodPalette[(i + galaxyIndex) % neighbourhoodPalette.length]);
        const warmth = 0.52 + Math.random() * 0.42;
        colors[offset] = color.r * warmth;
        colors[offset + 1] = color.g * warmth;
        colors[offset + 2] = color.b * warmth;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      system.add(new THREE.Points(geometry, new THREE.PointsMaterial({
        size: lowPower ? 0.022 : 0.03, vertexColors: true, transparent: true,
        opacity: 0.64, sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending,
      })));
      system.add(new THREE.Mesh(
        new THREE.SphereGeometry(spec.radius * 0.105, 14, 10),
        new THREE.MeshBasicMaterial({ color: spec.tint, transparent: true, opacity: 0.44 })
      ));
      galaxyNeighbourhood.add(system);
    });
    // Globular clusters: compact, spherical old-star populations around the neighbourhood.
    const clusterCount = lowPower ? 180 : compact ? 320 : 520;
    const globularPositions = new Float32Array(clusterCount * 3);
    const globularColors = new Float32Array(clusterCount * 3);
    for (let i = 0; i < clusterCount; i++) {
      const shell = 1.8 + Math.random() * 5.2;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const offset = i * 3;
      globularPositions[offset] = Math.sin(phi) * Math.cos(theta) * shell;
      globularPositions[offset + 1] = Math.cos(phi) * shell * 0.62;
      globularPositions[offset + 2] = Math.sin(phi) * Math.sin(theta) * shell * 0.72;
      const color = new THREE.Color([0xffe0bd, 0xc5b7e8, 0x9bb7d6][i % 3]);
      const brightness = 0.38 + Math.random() * 0.52;
      globularColors[offset] = color.r * brightness;
      globularColors[offset + 1] = color.g * brightness;
      globularColors[offset + 2] = color.b * brightness;
    }
    const globularGeometry = new THREE.BufferGeometry();
    globularGeometry.setAttribute("position", new THREE.BufferAttribute(globularPositions, 3));
    globularGeometry.setAttribute("color", new THREE.BufferAttribute(globularColors, 3));
    galaxyNeighbourhood.add(new THREE.Points(globularGeometry, new THREE.PointsMaterial({
      size: lowPower ? 0.024 : 0.032, vertexColors: true, transparent: true,
      opacity: 0.38, sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    scene.add(galaxyNeighbourhood);

    // Large-scale cosmic web: faint filaments connect distant galaxy-cluster nodes.
    // This adds cosmic structure behind individual galaxies without heavy geometry.
    const cosmicWeb = new THREE.Group();
    cosmicWeb.position.set(0, 0, -58);
    const webNodes = [[-17,10,-7],[-9,3,2],[-2,13,-5],[8,8,3],[17,12,-8],[-14,-5,4],[-4,-11,-6],[7,-7,2],[16,-3,-5],[1,1,8],[-21,0,-12],[21,4,-13],[-7,17,-15],[12,-14,-11]];
    const webEdges = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[2,9],[9,6],[1,9],[9,3],[3,7],[4,8],[0,10],[10,5],[2,12],[12,0],[4,11],[11,8],[6,13],[13,7],[9,12],[9,13],[1,5],[3,8]];
    const webPositions = [], webColors = [];
    const webPalette = [new THREE.Color(0x55bdb4),new THREE.Color(0x8ea9d6),new THREE.Color(0xb8a0df),new THREE.Color(0xd6b8a0)];
    for (let edgeIndex=0; edgeIndex<webEdges.length; edgeIndex++) {
      const [ai,bi]=webEdges[edgeIndex], a=new THREE.Vector3(...webNodes[ai]), b=new THREE.Vector3(...webNodes[bi]);
      const mid=a.clone().add(b).multiplyScalar(0.5); mid.z+=((edgeIndex%3)-1)*2.2;
      const color=webPalette[edgeIndex%webPalette.length]; let previous=a;
      for(let step=1;step<=9;step++) {
        const u=step/9, v=1-u;
        const next=new THREE.Vector3(v*v*a.x+2*v*u*mid.x+u*u*b.x,v*v*a.y+2*v*u*mid.y+u*u*b.y,v*v*a.z+2*v*u*mid.z+u*u*b.z);
        webPositions.push(previous.x,previous.y,previous.z,next.x,next.y,next.z);
        const fade=0.48+0.22*Math.sin(Math.PI*u);
        for(let j=0;j<2;j++) webColors.push(color.r*fade,color.g*fade,color.b*fade);
        previous=next;
      }
    }
    const webGeometry=new THREE.BufferGeometry();
    webGeometry.setAttribute("position",new THREE.Float32BufferAttribute(webPositions,3));
    webGeometry.setAttribute("color",new THREE.Float32BufferAttribute(webColors,3));
    cosmicWeb.add(new THREE.LineSegments(webGeometry,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0.095,depthWrite:false,blending:THREE.AdditiveBlending})));
    const webNodeGeometry=new THREE.BufferGeometry();
    webNodeGeometry.setAttribute("position",new THREE.Float32BufferAttribute(webNodes.flat(),3));
    cosmicWeb.add(new THREE.Points(webNodeGeometry,new THREE.PointsMaterial({color:0xc4b5e8,size:0.19,transparent:true,opacity:0.065,sizeAttenuation:true,depthWrite:false,blending:THREE.AdditiveBlending})));
    scene.add(cosmicWeb);


    // The wider cosmos: dark-matter scaffolding, constellations, aurora and
    // large-scale expansion add structure beyond stars and decorative planets.
    const constellationGroup = new THREE.Group();
    constellationGroup.position.set(0, 0, -31);
    const constellationSets = [
      [[-13, 5, 0], [-10, 7, -0.4], [-7, 4.8, 0.2], [-4, 6.2, -0.2], [-1.5, 3.5, 0.1]],
      [[4, 8, 0], [6.8, 6.1, -0.2], [9.2, 7.4, 0.1], [11.8, 4.2, -0.3], [14, 5.5, 0]],
      [[-11, -5, 0], [-8, -7.2, -0.2], [-5.2, -5.8, 0.1], [-3.1, -8.5, -0.2]],
      [[3, -6, 0], [5.8, -4.4, -0.2], [8.6, -6.8, 0.1], [11.5, -5.1, -0.3]]
    ];
    const constellationPositions = [];
    const constellationPoints = [];
    constellationSets.forEach((points) => {
      points.forEach((point) => constellationPoints.push(...point));
      for (let i = 0; i < points.length - 1; i++) constellationPositions.push(...points[i], ...points[i + 1]);
    });
    const constellationGeometry = new THREE.BufferGeometry();
    constellationGeometry.setAttribute("position", new THREE.Float32BufferAttribute(constellationPositions, 3));
    constellationGroup.add(new THREE.LineSegments(constellationGeometry, new THREE.LineBasicMaterial({ color: 0xb9d8e8, transparent: true, opacity: 0.085, depthWrite: false, blending: THREE.AdditiveBlending })));
    const constellationStarGeometry = new THREE.BufferGeometry();
    constellationStarGeometry.setAttribute("position", new THREE.Float32BufferAttribute(constellationPoints, 3));
    constellationGroup.add(new THREE.Points(constellationStarGeometry, new THREE.PointsMaterial({ color: 0xf4e5c8, size: lowPower ? 0.055 : 0.075, transparent: true, opacity: 0.38, sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    scene.add(constellationGroup);

    // Dark matter is represented as a faint, inferred filament scaffold around
    // the visible cosmic web — not as a claim that dark matter emits light.
    const darkMatterCount = lowPower ? 220 : compact ? 520 : 1100;
    const darkMatterPositions = new Float32Array(darkMatterCount * 3);
    const darkMatterColors = new Float32Array(darkMatterCount * 3);
    const darkMatterPalette = [new THREE.Color(0x536f9f), new THREE.Color(0x6679b8), new THREE.Color(0x4c8e9c), new THREE.Color(0x8a6cae)];
    for (let i = 0; i < darkMatterCount; i++) {
      const edge = webEdges[Math.floor(Math.random() * webEdges.length)];
      const a = webNodes[edge[0]], b = webNodes[edge[1]], t = Math.random();
      const spread = 0.22 + Math.random() * 1.05, offset = i * 3;
      darkMatterPositions[offset] = a[0] + (b[0] - a[0]) * t + (Math.random() - 0.5) * spread;
      darkMatterPositions[offset + 1] = a[1] + (b[1] - a[1]) * t + (Math.random() - 0.5) * spread;
      darkMatterPositions[offset + 2] = a[2] + (b[2] - a[2]) * t + (Math.random() - 0.5) * spread * 2;
      const color = darkMatterPalette[i % darkMatterPalette.length];
      darkMatterColors[offset] = color.r;
      darkMatterColors[offset + 1] = color.g;
      darkMatterColors[offset + 2] = color.b;
    }
    const darkMatterGeometry = new THREE.BufferGeometry();
    darkMatterGeometry.setAttribute("position", new THREE.BufferAttribute(darkMatterPositions, 3));
    darkMatterGeometry.setAttribute("color", new THREE.BufferAttribute(darkMatterColors, 3));
    const darkMatterField = new THREE.Points(darkMatterGeometry, new THREE.PointsMaterial({ size: lowPower ? 0.055 : 0.075, vertexColors: true, transparent: true, opacity: 0.16, sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    cosmicWeb.add(darkMatterField);

    // Aurora curtains: slow-moving ionized light in teal, emerald, cyan and violet.
    const auroraMaterial = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "varying vec2 vUv; uniform float uTime; void main(){ float t=uTime*0.00008; float wave=sin(vUv.x*10.0+t)*0.055+sin(vUv.x*21.0-t*0.72)*0.025; float crest=0.53+wave+sin(vUv.x*4.2+t*0.5)*0.045; float curtain=exp(-pow((vUv.y-crest)*10.0,2.0))*0.52+exp(-pow((vUv.y-(crest-0.13))*15.0,2.0))*0.22; float edge=smoothstep(0.0,0.18,vUv.x)*(1.0-smoothstep(0.78,1.0,vUv.x)); vec3 teal=vec3(0.12,0.82,0.68); vec3 cyan=vec3(0.18,0.62,0.94); vec3 green=vec3(0.34,0.78,0.43); vec3 violet=vec3(0.48,0.34,0.78); vec3 color=mix(teal,green,smoothstep(0.05,0.45,vUv.x)); color=mix(color,cyan,smoothstep(0.42,0.72,vUv.x)); color=mix(color,violet,smoothstep(0.76,0.98,vUv.x)*0.58); float alpha=curtain*edge*(0.07+0.06*sin(vUv.x*17.0+t)); gl_FragColor=vec4(color,alpha); }"
    });
    const aurora = new THREE.Mesh(new THREE.PlaneGeometry(54, 19), auroraMaterial);
    aurora.position.set(0, 5.6, -26);
    aurora.rotation.z = -0.08;
    scene.add(aurora);

    // Dark-energy-inspired expansion shells: a visual metaphor, not a physics solver.
    const expansionField = new THREE.Group();
    expansionField.position.set(0, -1.2, -55);
    expansionField.rotation.set(0.72, 0.18, -0.22);
    const expansionRings = [];
    [5.5, 9.2, 13.8, 19.4].forEach((radius, index) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, index % 2 ? 0.012 : 0.018, 5, 112),
        new THREE.MeshBasicMaterial({ color: [0x6e9ec5, 0x8c7bc2, 0x6daaa4, 0xb58a72][index], transparent: true, opacity: 0.052 - index * 0.006, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      expansionField.add(ring);
      expansionRings.push({ ring, phase: index * 1.3, base: 0.92 + index * 0.035 });
    });
    scene.add(expansionField);

    // Interstellar dust: three overlapping volumetric particle banks give the
    // star systems a sense of scale and suspended matter. Soft point sprites
    // retain their shape at distance and avoid flat, opaque fog cards.
    const dustCount = lowPower ? 400 : compact ? 750 : 1500;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustColors = new Float32Array(dustCount * 3);
    const dustSizes = new Float32Array(dustCount);
    const dustPhases = new Float32Array(dustCount);
    const dustPalette = [
      new THREE.Color(0x28b9a5),
      new THREE.Color(0x58d5c2),
      new THREE.Color(0x4d8fca),
      new THREE.Color(0x9d7bc8),
      new THREE.Color(0xd6a98d),
      new THREE.Color(0xeee0ff),
    ];
    const dustBanks = [
      { x: -6.4, y: 1.8, z: -17, sx: 4.6, sy: 1.35, sz: 2.4 },
      { x: 5.2, y: -1.4, z: -29, sx: 5.2, sy: 1.7, sz: 3.2 },
      { x: -1.2, y: -4.5, z: -39, sx: 6.4, sy: 1.15, sz: 2.8 },
    ];
    for (let i = 0; i < dustCount; i++) {
      const bank = dustBanks[i % dustBanks.length];
      const offset = i * 3;
      // Gaussian distribution creates wispy cloud banks instead of uniform fog.
      const gaussian = () => {
        const u = Math.max(0.0001, Math.random());
        const v = Math.random();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * 0.42;
      };
      dustPositions[offset] = bank.x + gaussian() * bank.sx;
      dustPositions[offset + 1] = bank.y + gaussian() * bank.sy;
      dustPositions[offset + 2] = bank.z + gaussian() * bank.sz;
      const color = dustPalette[Math.floor(Math.random() * dustPalette.length)];
      const brightness = 0.42 + Math.random() * 0.48;
      dustColors[offset] = color.r * brightness;
      dustColors[offset + 1] = color.g * brightness;
      dustColors[offset + 2] = color.b * brightness;
      dustSizes[i] = 0.65 + Math.random() * 1.7;
      dustPhases[i] = Math.random() * Math.PI * 2;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    dustGeometry.setAttribute("color", new THREE.BufferAttribute(dustColors, 3));
    dustGeometry.setAttribute("aSize", new THREE.BufferAttribute(dustSizes, 1));
    dustGeometry.setAttribute("aPhase", new THREE.BufferAttribute(dustPhases, 1));
    const dustMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vPhase;
        uniform float uTime;
        void main() {
          vColor = color;
          vPhase = aPhase;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float depthScale = 250.0 / max(1.0, -mvPosition.z);
          gl_PointSize = clamp(aSize * depthScale, 1.0, 9.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vPhase;
        uniform float uTime;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float radius = length(p) * 2.0;
          float core = 1.0 - smoothstep(0.08, 0.72, radius);
          float halo = 1.0 - smoothstep(0.18, 1.0, radius);
          float shimmer = 0.78 + 0.22 * sin(uTime * 0.00042 + vPhase);
          float alpha = (core * 0.22 + halo * 0.11) * shimmer;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(vColor * (0.82 + core * 0.5), alpha);
        }
      `,
      vertexColors: true,
    });
    const interstellarDust = new THREE.Points(dustGeometry, dustMaterial);
    interstellarDust.renderOrder = -1;
    scene.add(interstellarDust);

    const planets = [];
    const cloudLayers = [];
    const planetLightBindings = [];
    const makePlanetMaps = (seed, colors) => {
      // Keep procedural texture work bounded on phones while retaining enough
      // texel detail for the planets at their on-screen size.
      const width = lowPower ? 256 : compact ? 384 : 768, height = lowPower ? 128 : compact ? 192 : 384;
      const surface = document.createElement("canvas");
      surface.width = width;
      surface.height = height;
      let context;
      try {
        context = surface.getContext("2d", { willReadFrequently: true });
      } catch {
        return { map: null, bumpMap: null };
      }
      // Some embedded/webview canvas implementations expose a 2D context
      // without the full ImageData API. A missing optional planet texture must
      // never abort the entire workspace or prevent chat from becoming usable.
      if (!context || typeof context.createImageData !== "function" || typeof context.putImageData !== "function") {
        return { map: null, bumpMap: null };
      }
      const image = context.createImageData(width, height);
      const bump = context.createImageData(width, height);
      const c0 = new THREE.Color(colors[0]);
      const c1 = new THREE.Color(colors[1]);
      const c2 = new THREE.Color(colors[2]);
      const p0 = c0, p1 = c1, p2 = c2;
      const toSRGBByte = (linear) => {
        const value = Math.max(0, Math.min(1, linear));
        return Math.round((value <= 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055) * 255);
      };
      // Periodic value-noise keeps the equirectangular texture seamless at its
      // longitude seam while producing broad continents and finer terrain.
      const hash = (x, y) => {
        const n = Math.sin((x + seed * 19.17) * 127.1 + (y + seed * 7.31) * 311.7) * 43758.5453;
        return (n - Math.floor(n)) * 2 - 1;
      };
      const smooth = (t) => t * t * (3 - 2 * t);
      // Hash each noise-grid lattice point once per planet instead of
      // evaluating several trigonometric hashes for every output texel.
      const noiseGrids = new Map();
      const getNoiseGrid = (scaleX, scaleY) => {
        const key = `${scaleX}x${scaleY}`;
        let grid = noiseGrids.get(key);
        if (!grid) {
          grid = new Float32Array(scaleX * (scaleY + 1));
          for (let gy = 0; gy <= scaleY; gy++) {
            for (let gx = 0; gx < scaleX; gx++) {
              grid[gy * scaleX + gx] = hash(gx, gy);
            }
          }
          noiseGrids.set(key, grid);
        }
        return grid;
      };
      const valueNoise = (u, v, scaleX, scaleY) => {
        const px = u * scaleX, py = v * scaleY;
        const ix = Math.floor(px), iy = Math.floor(py);
        const fx = smooth(px - ix), fy = smooth(py - iy);
        const x0 = ((ix % scaleX) + scaleX) % scaleX, x1 = (x0 + 1) % scaleX;
        const grid = getNoiseGrid(scaleX, scaleY);
        const row = iy * scaleX, nextRow = (iy + 1) * scaleX;
        const a = grid[row + x0], b = grid[row + x1];
        const c = grid[nextRow + x0], d = grid[nextRow + x1];
        const top = a + (b - a) * fx, bottom = c + (d - c) * fx;
        return top + (bottom - top) * fy;
      };
      const smoothRange = (a, b, value) => {
        const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
        return t * t * (3 - 2 * t);
      };
      for (let y = 0; y < height; y++) {
        const v = y / height;
        const latitude = Math.abs(v - 0.5) * 2;
        for (let x = 0; x < width; x++) {
          const u = x / width;
          const broad = valueNoise(u, v, 6, 4);
          const medium = valueNoise(u, v, 18, 10);
          const fine = valueNoise(u, v, 54, 28);
          const warp = valueNoise(u, v, 12, 7) * 0.075;
          const continental = broad * 0.68 + medium * 0.25 + fine * 0.07 + warp;
          const land = smoothRange(-0.12, 0.16, continental);
          const ridges = 1 - Math.abs(valueNoise(u, v, 42, 22) * 0.72 + valueNoise(u, v, 96, 48) * 0.28);
          const terrain = Math.pow(Math.max(0, ridges), 2.1);
          const oceanDepth = Math.max(0, -continental);
          const polar = smoothRange(0.78, 0.98, latitude);
          const terrainTone = Math.min(1, Math.max(0, land * (0.42 + terrain * 0.58) + polar * 0.16));
          const oceanTone = Math.min(1, Math.max(0, 0.16 + oceanDepth * 0.28 + medium * 0.08));
          const baseR = p0.r + (p1.r - p0.r) * land;
          const baseG = p0.g + (p1.g - p0.g) * land;
          const baseB = p0.b + (p1.b - p0.b) * land;
          const colorMix = terrainTone * 0.42 + (1 - land) * oceanTone * 0.12;
          const colorR = baseR + (p2.r - baseR) * colorMix;
          const colorG = baseG + (p2.g - baseG) * colorMix;
          const colorB = baseB + (p2.b - baseB) * colorMix;
          const shade = Math.max(0.48, Math.min(1.12, 0.82 + fine * 0.12 + terrain * 0.12 - latitude * 0.07));
          const index = (y * width + x) * 4;
          image.data[index] = toSRGBByte(colorR * shade);
          image.data[index + 1] = toSRGBByte(colorG * shade);
          image.data[index + 2] = toSRGBByte(colorB * shade);
          image.data[index + 3] = 255;
          const relief = Math.max(0, Math.min(255, 112 + (land * terrain - oceanDepth * 0.18 + fine * 0.12) * 92));
          bump.data[index] = relief;
          bump.data[index + 1] = relief;
          bump.data[index + 2] = relief;
          bump.data[index + 3] = 255;
        }
      }
      context.putImageData(image, 0, 0);
      const bumpCanvas = document.createElement("canvas");
      bumpCanvas.width = width;
      bumpCanvas.height = height;
      let bumpContext = null;
      try {
        bumpContext = bumpCanvas.getContext("2d");
        if (typeof bumpContext?.putImageData === "function") bumpContext.putImageData(bump, 0, 0);
        else bumpContext = null;
      } catch {
        bumpContext = null;
      }
      const map = new THREE.CanvasTexture(surface);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const bumpMap = bumpContext ? new THREE.CanvasTexture(bumpCanvas) : null;
      if (bumpMap) {
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.anisotropy = map.anisotropy;
      }
      return { map, bumpMap };
    };
    const addPlanet = (x, y, z, radius, color, palette, ring = false, seed = 1) => {
      const group = new THREE.Group();
      group.position.set(x, y, z);
      // Phone GPUs already carry the starfield, galaxy, travellers and atmospheric
      // shells. Skip CPU-generated canvas maps on constrained devices: generating
      // four multi-octave textures synchronously during mount can stall the entire
      // workspace before its first useful paint.
      const maps = lowPower ? { map: null, bumpMap: null } : makePlanetMaps(seed, palette);
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(radius, lowPower ? 64 : 96, lowPower ? 48 : 64),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: maps.map || null,
          bumpMap: maps.bumpMap || null,
          bumpScale: radius * 0.035,
          roughness: 0.84,
          metalness: 0.015,
          emissive: new THREE.Color(color).multiplyScalar(0.045),
        })
      );
      group.add(body);
      const atmosphereMaterial = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.BackSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uLightDirection: { value: new THREE.Vector3(1, 0, 0) } },
        vertexShader: `
          varying vec3 vAtmosphereNormal;
          varying vec3 vAtmosphereView;
          varying vec3 vAtmospherePosition;
          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vAtmosphereNormal = normalize(normalMatrix * normal);
            vAtmosphereView = -mvPosition.xyz;
            vAtmospherePosition = normalize(position);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          varying vec3 vAtmosphereNormal;
          varying vec3 vAtmosphereView;
          varying vec3 vAtmospherePosition;
          uniform vec3 uLightDirection;
          void main() {
            float viewFacing = max(dot(normalize(vAtmosphereNormal), normalize(vAtmosphereView)), 0.0);
            float rim = pow(1.0 - viewFacing, 2.1);
            float sunFacing = dot(normalize(vAtmospherePosition), normalize(uLightDirection));
            float daylight = smoothstep(-0.38, 0.48, sunFacing);
            float twilight = exp(-abs(sunFacing + 0.04) * 5.0);
            vec3 dayColor = vec3(0.34, 0.45, 0.78);
            vec3 nightColor = vec3(0.10, 0.07, 0.22);
            vec3 atmosphereColor = mix(nightColor, dayColor, daylight);
            atmosphereColor += vec3(0.72, 0.36, 0.56) * twilight * 0.28;
            float alpha = rim * (0.075 + daylight * 0.12);
            gl_FragColor = vec4(atmosphereColor, alpha);
          }
        `,
      });
      const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.11, 48, 32), atmosphereMaterial);
      group.add(atmosphere);
      planetLightBindings.push({ object: atmosphere, material: atmosphereMaterial });

      // A slow, translucent cloud deck adds a second physical layer to the
      // hero planet. The field is evaluated in 3D sphere space, so it has no
      // longitude seam and does not depend on downloaded texture assets.
      // The cloud shader evaluates several 3D noise octaves per fragment. Keep
      // it for desktop, but omit this expensive translucent pass on low-power
      // devices; the lit sphere and atmosphere still provide depth and shading.
      if (radius > 0.8 && !lowPower) {
        const cloudMaterial = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
          uniforms: {
            // The local-space light direction is refreshed as each layer rotates.
            uLightDirection: { value: new THREE.Vector3(1, 0, 0) },
          },
          vertexShader: `
            varying vec3 vCloudPosition;
            varying vec3 vCloudNormal;
            varying vec3 vCloudViewPosition;
            void main() {
              vCloudPosition = normalize(position);
              vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
              vCloudNormal = normalize(normalMatrix * normal);
              vCloudViewPosition = -viewPosition.xyz;
              gl_Position = projectionMatrix * viewPosition;
            }
          `,
          fragmentShader: `
            varying vec3 vCloudPosition;
            varying vec3 vCloudNormal;
            varying vec3 vCloudViewPosition;
            uniform vec3 uLightDirection;
            float hash(vec3 p) {
              return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
            }
            float noise(vec3 p) {
              vec3 i = floor(p), f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              float n000 = hash(i);
              float n100 = hash(i + vec3(1.0, 0.0, 0.0));
              float n010 = hash(i + vec3(0.0, 1.0, 0.0));
              float n110 = hash(i + vec3(1.0, 1.0, 0.0));
              float n001 = hash(i + vec3(0.0, 0.0, 1.0));
              float n101 = hash(i + vec3(1.0, 0.0, 1.0));
              float n011 = hash(i + vec3(0.0, 1.0, 1.0));
              float n111 = hash(i + vec3(1.0, 1.0, 1.0));
              float z0 = mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y);
              float z1 = mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y);
              return mix(z0, z1, f.z);
            }
            float fbm(vec3 p) {
              float value = 0.0, amplitude = 0.5;
              for (int i = 0; i < 3; i++) {
                value += noise(p) * amplitude;
                p = p * 2.03 + vec3(13.1, 7.7, 19.3);
                amplitude *= 0.5;
              }
              return value;
            }
            void main() {
              vec3 base = vCloudPosition * 5.4;
              // Single-octave warp samples retain broken-up cloud silhouettes
              // without running two additional full fractal-noise stacks per pixel.
              float warpA = noise(base * 0.42 + vec3(4.2, 1.7, 8.1));
              float warpB = noise(base * 0.42 + vec3(9.4, 6.3, 2.8));
              vec3 warped = base + vec3(warpA - 0.5, warpB - 0.5, warpA - warpB) * 1.65;
              float broad = fbm(warped);
              float detail = fbm(warped * 2.15 + vec3(3.7, 8.2, 1.4));
              float field = broad * 0.76 + detail * 0.24;
              float cloud = smoothstep(0.49, 0.67, field) * (1.0 - smoothstep(0.81, 0.94, field));
              float facing = max(dot(normalize(vCloudNormal), normalize(vCloudViewPosition)), 0.0);
              float limb = pow(1.0 - facing, 0.72);
              float sunFacing = dot(normalize(vCloudPosition), normalize(uLightDirection));
              float daylight = smoothstep(-0.24, 0.52, sunFacing);
              float terminator = exp(-abs(sunFacing - 0.02) * 8.0);
              vec3 shadowCloud = vec3(0.20, 0.25, 0.29);
              vec3 sunlitCloud = vec3(0.94, 0.89, 0.77);
              vec3 cloudColor = mix(shadowCloud, sunlitCloud, daylight);
              cloudColor += vec3(0.72, 0.34, 0.16) * terminator * 0.20;
              float alpha = cloud * (0.045 + daylight * 0.105 + limb * 0.075);
              gl_FragColor = vec4(cloudColor, alpha);
            }
          `,
        });
        const cloudDeck = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.018, 64, 48), cloudMaterial);
        group.add(cloudDeck);
        cloudLayers.push(cloudDeck);
        planetLightBindings.push({ object: cloudDeck, material: cloudMaterial });
      }
      if (ring) {
        const rings = new THREE.Mesh(
          new THREE.RingGeometry(radius * 1.35, radius * 2.05, 128),
          new THREE.MeshStandardMaterial({ color: 0xbca889, roughness: 0.88, metalness: 0.08, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false })
        );
        rings.rotation.x = Math.PI / 2.35;
        rings.rotation.y = 0.18;
        group.add(rings);
      }
      world.add(group);
      planets.push(group);
    };
    addPlanet(-5.6, 1.7, -2.4, 0.92, 0x5d9fba, [0x153f5c, 0x478e9c, 0xb4a17a], false, 2.7);
    addPlanet(5.2, 1.1, -5.1, 0.64, 0xc18a55, [0x6d4933, 0xb9794b, 0xe3c89c], true, 5.3);
    addPlanet(2.6, -3.1, 0.1, 0.34, 0xa95e43, [0x59352b, 0xa85e43, 0xd4a17a], false, 8.1);
    addPlanet(-7.2, -3.2, -15.5, 1.85, 0x7b9fb0, [0x334c61, 0x7897a1, 0xd5c7a5], true, 11.7);

    // Small moons orbit their parent worlds, making the planetary system feel lived-in.
    const moonOrbits = [];
    const addMoon = (parent, distance, size, color, speed) => {
      const orbit = new THREE.Group();
      const path = new THREE.Mesh(new THREE.TorusGeometry(distance, 0.006, 5, 72), new THREE.MeshBasicMaterial({ color: 0x91b9c5, transparent: true, opacity: 0.15 }));
      orbit.add(path);
      const moon = new THREE.Mesh(new THREE.SphereGeometry(size, 20, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.02 }));
      moon.position.x = distance;
      orbit.add(moon);
      parent.add(orbit);
      moonOrbits.push({ orbit, speed });
    };
    addMoon(planets[0], 1.28, 0.105, 0xc9c1d9, 0.0019);
    addMoon(planets[1], 0.92, 0.075, 0xb8c2dc, -0.0025);

    // Living travellers: astronauts and friendly alien explorers move through
    // the same 3D scene on independent, gently varied trajectories.
    const travellers = [];
    const astronautSuit = new THREE.MeshStandardMaterial({ color: 0xe7e1d2, roughness: 0.72, metalness: 0.12 });
    const astronautTrim = new THREE.MeshStandardMaterial({ color: 0x40365d, roughness: 0.48, metalness: 0.28, emissive: 0x17112a });
    const visorMaterial = new THREE.MeshPhysicalMaterial({ color: 0x1b2434, metalness: 0.82, roughness: 0.11, clearcoat: 1, clearcoatRoughness: 0.035, emissive: 0x2a2148, emissiveIntensity: 0.16 });
    const createAstronaut = (scale = 1) => {
      const g = new THREE.Group();
      const motionArms = [];
      const motionLegs = [];
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 5, 10), astronautSuit);
      torso.position.y = -0.03; g.add(torso);
      const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.16, 0.035), new THREE.MeshStandardMaterial({ color: 0x2b2738, roughness: 0.42, metalness: 0.38 }));
      chestPanel.position.set(0, 0.015, 0.17); g.add(chestPanel);
      const chestGlass = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.062, 0.012), new THREE.MeshPhysicalMaterial({ color: 0xbca6ff, emissive: 0x6550a5, emissiveIntensity: 0.34, roughness: 0.2, metalness: 0.35, clearcoat: 1 }));
      chestGlass.position.set(0, 0.04, 0.192); g.add(chestGlass);
      const chestIndicator = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc879 }));
      chestIndicator.position.set(0.066, -0.025, 0.194); g.add(chestIndicator);
      const packTank = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.28, 16), astronautTrim);
      packTank.rotation.z = Math.PI / 2;
      packTank.position.set(0, -0.015, -0.22); g.add(packTank);
      const visorGlint = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf4e8d5, transparent: true, opacity: 0.24 }));
      visorGlint.scale.set(0.72, 0.22, 0.12);
      visorGlint.position.set(-0.045, 0.365, 0.19); g.add(visorGlint);
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 18), astronautSuit);
      helmet.position.set(0, 0.31, 0.015); g.add(helmet);
      const visor = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 16), visorMaterial);
      visor.scale.set(1, 0.78, 0.48); visor.position.set(0, 0.32, 0.145); g.add(visor);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.29, 0.13), astronautTrim);
      pack.position.set(0, -0.03, -0.19); g.add(pack);
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8), astronautSuit);
        arm.position.set(side * 0.23, 0.02, 0); arm.rotation.z = side * -0.48; g.add(arm);
        motionArms.push({ mesh: arm, base: arm.rotation.z, side });
        const glove = new THREE.Mesh(new THREE.SphereGeometry(0.066, 16, 12), astronautSuit);
        glove.scale.set(0.9, 0.82, 0.9); glove.position.set(side * 0.34, -0.105, 0.015); g.add(glove);
        const wristSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.061, 0.055, 16), astronautTrim);
        wristSeal.position.set(side * 0.31, -0.045, 0.01); wristSeal.rotation.z = side * -0.48; g.add(wristSeal);
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.2, 4, 8), astronautSuit);
        leg.position.set(side * 0.09, -0.34, 0.015); leg.rotation.z = side * 0.08; g.add(leg);
        motionLegs.push({ mesh: leg, base: leg.rotation.z, side });
        const boot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), astronautTrim);
        boot.scale.set(1, 0.65, 1.25); boot.position.set(side * 0.09, -0.49, 0.045); g.add(boot);
      }
      const shoulderLight = new THREE.PointLight(0xcbb5ff, 0.38, 1.8);
      shoulderLight.position.set(0, 0.12, 0.2); g.add(shoulderLight);
      g.userData.motionParts = { kind: "astronaut", arms: motionArms, legs: motionLegs, chestIndicator };
      g.scale.setScalar(scale);
      return g;
    };
    const createFriendlyAlien = (scale = 1) => {
      const g = new THREE.Group();
      const skin = new THREE.MeshStandardMaterial({ color: 0x91b7a5, roughness: 0.48, metalness: 0.04, emissive: 0x243b2c, emissiveIntensity: 0.12 });
      const dark = new THREE.MeshPhysicalMaterial({ color: 0x10182b, roughness: 0.12, metalness: 0.22, clearcoat: 1 });
      const motionEyes = [];
      const motionArms = [];
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), skin);
      body.scale.set(0.82, 1.2, 0.72); body.position.y = -0.12; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 24, 18), skin);
      head.scale.set(0.92, 1.18, 0.78); head.position.y = 0.18; g.add(head);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), dark);
        eye.scale.set(0.78, 1.15, 0.42); eye.position.set(side * 0.085, 0.2, 0.174); g.add(eye);
        motionEyes.push({ mesh: eye, baseY: eye.scale.y });
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), new THREE.MeshBasicMaterial({ color: 0xd9f5ff }));
        glint.position.set(side * 0.085 - 0.012, 0.22, 0.197); g.add(glint);
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.15, 4, 8), skin);
        arm.position.set(side * 0.17, -0.1, 0); arm.rotation.z = side * -0.55; g.add(arm);
        motionArms.push({ mesh: arm, base: arm.rotation.z, side });
      }
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.12, 8), skin);
      antenna.position.set(0, 0.46, 0); g.add(antenna);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd39b }));
      tip.position.set(0, 0.53, 0); g.add(tip);
      g.userData.motionParts = { kind: "alien", eyes: motionEyes, arms: motionArms, antenna, tip };
      g.scale.setScalar(scale);
      return g;
    };
    const addTraveller = (object, config) => {
      object.position.set(config.x, config.y, config.z);
      object.rotation.set(config.rx || 0, config.ry || 0, config.rz || 0);
      world.add(object);
      travellers.push({ object, ...config, phase: Math.random() * Math.PI * 2, speed: config.speed || 0.006 });
    };
    addTraveller(createAstronaut(lowPower ? 0.62 : 0.82), { x: -3.6, y: -0.8, z: 1.6, speed: 0.0036, rangeX: 1.8, rangeY: 0.9, rangeZ: 12, rz: 0.22 });
    addTraveller(createAstronaut(lowPower ? 0.48 : 0.64), { x: 4.3, y: 2.3, z: -7.5, speed: 0.0028, rangeX: 1.4, rangeY: 1.1, rangeZ: 15, rz: -0.35 });
    addTraveller(createFriendlyAlien(lowPower ? 0.56 : 0.72), { x: 2.4, y: -1.5, z: -4.8, speed: 0.0024, rangeX: 1.2, rangeY: 0.8, rangeZ: 13, ry: -0.3 });
    addTraveller(createFriendlyAlien(lowPower ? 0.46 : 0.58), { x: -4.8, y: 2.5, z: -12, speed: 0.0019, rangeX: 1.5, rangeY: 0.7, rangeZ: 16, ry: 0.5 });

    // A distant black hole with a luminous accretion disc adds a second
    // large-scale landmark; its core remains dark rather than a glowing ball.
    const blackHole = new THREE.Group();
    blackHole.position.set(6.8, -3.8, -20);
    // A warped space-time reference grid makes curvature around the black hole
    // legible as a distorted field, rather than relying on a glowing ring alone.
    const spacetimeGridMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; varying float vWarp; uniform float uTime; void main(){ vUv=uv; vec3 p=position; float r=length(p.xy); vWarp=exp(-r*0.58); p.z-=vWarp*1.25; p.z+=sin(r*3.2-uTime*0.0003)*0.035*vWarp; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }",
      fragmentShader: "varying vec2 vUv; varying float vWarp; uniform float uTime; void main(){ vec2 cell=abs(fract(vUv*vec2(48.0,34.0)-0.5)-0.5); float line=1.0-smoothstep(0.018,0.055,min(cell.x,cell.y)); float edge=1.0-smoothstep(0.36,0.76,length((vUv-0.5)*vec2(1.45,1.0))); float shimmer=0.86+0.14*sin(uTime*0.0007+vUv.x*18.0); vec3 color=mix(vec3(0.12,0.62,0.72),vec3(0.58,0.42,0.88),vWarp); float alpha=line*edge*(0.075+vWarp*0.22)*shimmer; gl_FragColor=vec4(color,alpha); }"
    });
    const spacetimeGrid = new THREE.Mesh(new THREE.PlaneGeometry(12, 8, 72, 48), spacetimeGridMaterial);
    spacetimeGrid.position.z = -1.42;
    spacetimeGrid.renderOrder = -1;
    blackHole.add(spacetimeGrid);

    const singularity = new THREE.Mesh(new THREE.SphereGeometry(1.08, 40, 32), new THREE.MeshBasicMaterial({ color: 0x020106 }));
    blackHole.add(singularity);
    // A restrained star-field distortion behind the event horizon hints at
    // gravitational lensing: background points bend around the shadow instead
    // of the black hole reading as a flat glowing ring.
    const lensingFieldMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        void main() {
          vec2 p = (vUv - 0.5) * vec2(1.45, 1.0);
          float radius = length(p);
          vec2 direction = p / max(radius, 0.0001);
          float bend = min(0.42, 0.105 / (radius * radius + 0.025));
          vec2 warped = p + direction * bend;
          vec2 grid = warped * vec2(92.0, 68.0);
          vec2 cell = floor(grid);
          vec2 local = fract(grid) - 0.5;
          float seed = hash(cell);
          vec2 offset = vec2(hash(cell + 13.7), hash(cell + 47.2)) - 0.5;
          float point = 1.0 - smoothstep(0.012, 0.065, length(local - offset * 0.72));
          float star = point * smoothstep(0.982, 0.998, seed);
          float visible = smoothstep(0.12, 0.25, radius);
          float arc = exp(-pow((radius - 0.34) * 42.0, 2.0)) * 0.08;
          float shimmer = 0.82 + 0.18 * sin(uTime * 0.0005 + seed * 22.0);
          vec3 color = mix(vec3(0.58, 0.48, 0.82), vec3(1.0, 0.88, 0.72), seed);
          float alpha = (star * 0.72 + arc) * visible * shimmer;
          if (alpha < 0.006) discard;
          gl_FragColor = vec4(color * (0.7 + star * 0.8), alpha);
        }
      `,
    });
    const lensingField = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.1), lensingFieldMaterial);
    lensingField.position.z = -1.62;
    blackHole.add(lensingField);

    // A turbulent, temperature-graded accretion flow replaces the flat orange
    // torus. Its uneven brightness and Doppler-biased hot side are animated in
    // the shader; this remains a real-time visual approximation, not a GR solver.
    const accretionMaterials = [];
    const makeAccretionMaterial = (gain = 1) => {
      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uGain: { value: gain } },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          uniform float uTime;
          uniform float uGain;
          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                       mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            float angle = vUv.x * 6.2831853;
            float tube = 1.0 - abs(vUv.y - 0.5) * 2.0;
            float turbulence = noise(vec2(angle * 5.0 + uTime * 0.00008, vUv.y * 18.0));
            float filaments = noise(vec2(angle * 17.0 - uTime * 0.00013, vUv.y * 46.0));
            float structure = smoothstep(0.08, 0.72, tube) * (0.35 + turbulence * 0.45 + filaments * 0.32);
            float doppler = 0.34 + 0.86 * smoothstep(-0.72, 0.82, sin(angle + 0.35));
            float innerHeat = smoothstep(0.0, 1.0, tube);
            vec3 outerColor = vec3(0.82, 0.25, 0.075);
            vec3 hotColor = vec3(1.0, 0.88, 0.66);
            vec3 color = mix(outerColor, hotColor, innerHeat * 0.82);
            color *= doppler * (0.68 + structure * 0.8) * uGain;
            float alpha = structure * doppler * 0.82;
            gl_FragColor = vec4(color, alpha);
          }
        `,
      });
      accretionMaterials.push(material);
      return material;
    };
    const disk = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.24, 20, 180), makeAccretionMaterial(1));
    disk.rotation.x = 1.12; disk.rotation.y = 0.18; blackHole.add(disk);
    const diskInner = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.07, 16, 160), makeAccretionMaterial(1.18));
    diskInner.rotation.x = 1.12; diskInner.rotation.y = 0.18; blackHole.add(diskInner);
    world.add(blackHole);
    // A thin photon-ring cue and faint outer lensing halo frame the shadow.
    // This is an artistic real-time approximation, not a ray-traced GR solver.
    const photonRing = new THREE.Mesh(new THREE.TorusGeometry(1.13, 0.035, 10, 120), new THREE.MeshBasicMaterial({ color: 0xffedcf, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
    photonRing.rotation.x = 1.12; photonRing.rotation.y = 0.18; blackHole.add(photonRing);
    const lensingHalo = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.095, 8, 120), new THREE.MeshBasicMaterial({ color: 0xa89ce8, transparent: true, opacity: 0.19, blending: THREE.AdditiveBlending }));
    lensingHalo.rotation.x = 1.12; lensingHalo.rotation.y = 0.18; blackHole.add(lensingHalo);
    const plasmaMaterial = new THREE.MeshBasicMaterial({ color: 0xffe0a6, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending });
    const plasmaKnots = [];
    for (let i = 0; i < 5; i++) {
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055 + (i % 2) * 0.025, 10, 8), plasmaMaterial);
      blackHole.add(knot);
      plasmaKnots.push({ knot, angle: (i / 5) * Math.PI * 2, radius: 1.52 + (i % 2) * 0.16 });
    }

    // An asteroid belt uses instancing: many individually varied rocks at a
    // low draw-call cost, including on compact mobile GPUs.
    const asteroidBelt = new THREE.Group();
    asteroidBelt.position.set(-0.5, 0.2, -10.5);
    const asteroidCount = lowPower ? 52 : 104;
    const asteroidGeometry = new THREE.IcosahedronGeometry(0.12, 2);
    const asteroidMaterial = new THREE.MeshStandardMaterial({ color: 0x777d7c, roughness: 0.98, metalness: 0.03 });
    const asteroids = new THREE.InstancedMesh(asteroidGeometry, asteroidMaterial, asteroidCount);
    const asteroidDummy = new THREE.Object3D();
    for (let i = 0; i < asteroidCount; i++) {
      const angle = (i / asteroidCount) * Math.PI * 2 + Math.random() * 0.12;
      const radius = 4.7 + Math.random() * 2.15;
      asteroidDummy.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.66 + (Math.random() - 0.5) * 0.36, (Math.random() - 0.5) * 0.48);
      asteroidDummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      const scale = 0.34 + Math.random() * 1.1;
      asteroidDummy.scale.set(scale, scale * (0.55 + Math.random() * 0.65), scale * (0.65 + Math.random() * 0.55));
      asteroidDummy.updateMatrix();
      asteroids.setMatrixAt(i, asteroidDummy.matrix);
    }
    asteroids.instanceMatrix.needsUpdate = true;
    asteroidBelt.add(asteroids);
    world.add(asteroidBelt);

    // A miniature solar system gives the eye a clear scale reference: a warm
    // star, distinct orbital planes and four worlds moving at different rates.
    const miniatureSystem = new THREE.Group();
    miniatureSystem.position.set(0.4, -0.9, -18.5);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.43, 28, 20), new THREE.MeshBasicMaterial({ color: 0xffd9a1 }));
    miniatureSystem.add(sun);
    const sunHalo = new THREE.Mesh(new THREE.SphereGeometry(0.68, 24, 18), new THREE.MeshBasicMaterial({ color: 0xffb76c, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    miniatureSystem.add(sunHalo);
    const systemOrbits = [];
    const systemPlanetColors = [0xc6a36d, 0x4f8fa9, 0xb66f4e, 0x9caeb5];
    [1.0, 1.55, 2.25, 3.0].forEach((distance, i) => {
      const orbit = new THREE.Group();
      const track = new THREE.Mesh(new THREE.TorusGeometry(distance, 0.006, 5, 80), new THREE.MeshBasicMaterial({ color: 0x91b5c0, transparent: true, opacity: 0.15 }));
      orbit.add(track);
      const planet = new THREE.Mesh(new THREE.SphereGeometry(0.09 + i * 0.025, 16, 12), new THREE.MeshStandardMaterial({ color: systemPlanetColors[i], roughness: 0.8, metalness: 0.04 }));
      planet.position.x = distance;
      orbit.add(planet);
      miniatureSystem.add(orbit);
      systemOrbits.push({ orbit, speed: (i % 2 ? -1 : 1) * (0.0018 / (1 + i * 0.8)) });
    });
    world.add(miniatureSystem);

    // Binary star system: two different stellar temperatures orbit a shared barycentre.
    const binarySystem = new THREE.Group();
    binarySystem.position.set(-10.2, -3.5, -24);
    const binaryStars = [];
    const binarySpecs = [
      { radius: 0.27, color: 0xffd29a, glow: 0xffa65d, distance: 0.78, speed: 0.00042 },
      { radius: 0.19, color: 0xa9cfff, glow: 0x719de8, distance: 0.78, speed: -0.00042 },
    ];
    binarySpecs.forEach((spec, index) => {
      const star = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(spec.radius, 24, 18), new THREE.MeshBasicMaterial({ color: spec.color }));
      const corona = new THREE.Mesh(new THREE.SphereGeometry(spec.radius * 1.72, 20, 14), new THREE.MeshBasicMaterial({
        color: spec.glow, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      star.add(core, corona);
      binarySystem.add(star);
      binaryStars.push({ star, distance: spec.distance, speed: spec.speed, phase: index * Math.PI });
    });
    const binaryOrbit = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.009, 5, 96),
      new THREE.MeshBasicMaterial({ color: 0xd7c5e9, transparent: true, opacity: 0.18, depthWrite: false })
    );
    binaryOrbit.rotation.x = 0.32;
    binarySystem.add(binaryOrbit);
    world.add(binarySystem);

    // A pulsar and its narrow polar beams add a recognisable high-energy stellar event.
    const pulsar = new THREE.Group();
    pulsar.position.set(10.4, -4.4, -34);
    const pulsarCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xd7eaff })
    );
    const pulsarHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.52, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x7eb8ed, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    pulsar.add(pulsarCore, pulsarHalo);
    const pulsarBeams = [];
    [0, Math.PI].forEach((angle) => {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 4.8, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x9bc9ff, transparent: true, opacity: 0.105, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      beam.position.y = angle === 0 ? 2.35 : -2.35;
      beam.rotation.z = angle === 0 ? 0 : Math.PI;
      pulsar.add(beam);
      pulsarBeams.push(beam);
    });
    world.add(pulsar);

    // A comet crosses the scene on a long elliptical path with a layered tail.
    const comet = new THREE.Group();
    const cometHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 2), new THREE.MeshStandardMaterial({ color: 0xf1eaff, emissive: 0x8c70d1, emissiveIntensity: 1.1, roughness: 0.35 }));
    comet.add(cometHead);
    const cometTail = new THREE.Mesh(new THREE.ConeGeometry(0.3, 3.6, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x9c83d8, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    cometTail.rotation.z = Math.PI / 2;
    cometTail.position.x = 1.82;
    comet.add(cometTail);
    const cometInnerTail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 2.6, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xe4d8ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    cometInnerTail.rotation.z = Math.PI / 2;
    cometInnerTail.position.x = 1.3;
    comet.add(cometInnerTail);
    comet.position.set(-8, 3.8, -8.5);
    world.add(comet);

    // A distant wormhole is built from nested, tilted energy rings rather than
    // a flat portal image, so it retains depth as the camera gently shifts.
    const wormhole = new THREE.Group();
    wormhole.position.set(-7.4, 4.0, -27);
    const wormholeCore = new THREE.Mesh(new THREE.SphereGeometry(0.9, 24, 18), new THREE.MeshBasicMaterial({ color: 0x090713 }));
    wormhole.add(wormholeCore);
    const wormholeRings = [];
    [1.12, 1.38, 1.68].forEach((radius, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, i === 1 ? 0.045 : 0.022, 8, 96), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xc7a9ff : 0x9da9e4, transparent: true, opacity: 0.42 - i * 0.07, blending: THREE.AdditiveBlending }));
      ring.rotation.set(0.42 + i * 0.24, 0.2 - i * 0.18, i * 0.36);
      wormhole.add(ring);
      wormholeRings.push(ring);
    });
    world.add(wormhole);

    // A distant supernova remnant: a bright stellar core with expanding,
    // fading shockwave shells to add a rare event in the background.
    const supernova = new THREE.Group();
    supernova.position.set(7.6, -4.2, -28);
    const supernovaCore = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffe5ff }));
    supernova.add(supernovaCore);
    const supernovaGlow = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffc17b, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
    supernova.add(supernovaGlow);
    const supernovaRings = [];
    [0, 0.34, 0.68].forEach((phase, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.018, 6, 96), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xffe0a3 : 0xc27d56, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
      ring.rotation.set(0.55 + i * 0.22, 0.18 - i * 0.16, i * 0.4);
      supernova.add(ring);
      supernovaRings.push({ ring, phase });
    });
    world.add(supernova);

    // Quiet first-contact silhouettes: two non-human, bioluminescent
    // organisms drift through the distant field. Their translucent mantles,
    // soft cores and fine trailing filaments read as living forms, not cartoon
    // mascots or spacecraft, and stay small enough to preserve the cosmic scale.
    const visitorFleet = [];
    const createVisitor = (x, y, z, scale, phase, tint) => {
      const visitor = new THREE.Group();
      const mantleMaterial = new THREE.MeshStandardMaterial({
        color: tint,
        emissive: tint,
        emissiveIntensity: 0.18,
        roughness: 0.38,
        metalness: 0.08,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 18), mantleMaterial);
      mantle.scale.set(0.92, 0.72, 1.38);
      visitor.add(mantle);
      const innerCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 18, 14),
        new THREE.MeshBasicMaterial({ color: 0xe9ddff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      innerCore.position.z = 0.08;
      visitor.add(innerCore);
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.66, 20, 16),
        new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.scale.set(0.9, 0.72, 1.2);
      visitor.add(halo);
      const tendrilMaterial = new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
      for (let strand = 0; strand < 5; strand++) {
        const angle = (strand / 5) * Math.PI * 2;
        const root = new THREE.Vector3(Math.cos(angle) * 0.22, Math.sin(angle) * 0.18, -0.22);
        const bend = new THREE.Vector3(Math.cos(angle + 0.38) * (0.48 + (strand % 2) * 0.12), Math.sin(angle + 0.38) * (0.4 + (strand % 2) * 0.12), -0.72);
        const tip = new THREE.Vector3(Math.cos(angle + 0.72) * (0.72 + (strand % 2) * 0.16), Math.sin(angle + 0.72) * (0.58 + (strand % 2) * 0.14), -1.32);
        const curve = new THREE.CatmullRomCurve3([root, bend, tip]);
        visitor.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.012, 5, false), tendrilMaterial));
      }
      visitor.scale.setScalar(scale);
      visitor.position.set(x, y, z);
      world.add(visitor);
      visitorFleet.push({ group: visitor, x, y, z, phase, mantleMaterial, core: innerCore, haloMaterial: halo.material, tendrilMaterial });
    };
    createVisitor(-6.8, 1.8, -22, 0.82, 0.4, 0x9fc6dc);
    createVisitor(6.1, -2.1, -29, 0.66, 2.2, 0xc4a6ed);

    // Meteor particles use a compact point buffer and recycle after each pass.
    const meteorCount = lowPower ? 8 : compact ? 12 : 20;
    const meteorPositions = new Float32Array(meteorCount * 3);
    const meteorVelocity = new Float32Array(meteorCount * 3);
    for (let i = 0; i < meteorCount; i++) {
      const o = i * 3;
      meteorPositions[o] = (Math.random() - 0.5) * 28;
      meteorPositions[o + 1] = (Math.random() - 0.5) * 18;
      meteorPositions[o + 2] = -Math.random() * 52;
      meteorVelocity[o] = -0.035 - Math.random() * 0.045;
      meteorVelocity[o + 1] = -0.018 - Math.random() * 0.025;
      meteorVelocity[o + 2] = 0.012 + Math.random() * 0.025;
    }
    const meteorGeometry = new THREE.BufferGeometry();
    meteorGeometry.setAttribute("position", new THREE.BufferAttribute(meteorPositions, 3));
    const meteors = new THREE.Points(meteorGeometry, new THREE.PointsMaterial({ color: 0xc5dce1, size: lowPower ? 0.065 : 0.085, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(meteors);
    const meteorTrailPositions = new Float32Array(meteorCount * 6);
    const meteorTrailGeometry = new THREE.BufferGeometry();
    meteorTrailGeometry.setAttribute("position", new THREE.BufferAttribute(meteorTrailPositions, 3));
    const meteorTrails = new THREE.LineSegments(meteorTrailGeometry, new THREE.LineBasicMaterial({ color: 0x9bcbd5, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(meteorTrails);

    // A stream of near-field stars travels towards the viewer, creating
    // genuine forward movement rather than rotating a static star dome.
    // Preserve 20,000 forward-travelling stars on desktop, 10,000 on capable phones, and a bounded 6,000 on constrained devices.
    const nearStarCount = lowPower ? 6000 : compact ? 10000 : 20000;
    const nearStarPositions = new Float32Array(nearStarCount * 3);
    const nearStarColors = new Float32Array(nearStarCount * 3);
    const nearStarSpeeds = new Float32Array(nearStarCount);
    const nearStarPalette = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xd9c8ff),
      new THREE.Color(0xa9c5ef),
      new THREE.Color(0xffe0bd),
      new THREE.Color(0xe9d8e8),
    ];
    for (let i = 0; i < nearStarCount; i++) {
      nearStarPositions[i * 3] = (Math.random() - 0.5) * 26;
      nearStarPositions[i * 3 + 1] = (Math.random() - 0.5) * 17;
      nearStarPositions[i * 3 + 2] = -Math.random() * 65;
      nearStarSpeeds[i] = 0.025 + Math.random() * 0.075;
      const color = nearStarPalette[Math.floor(Math.random() * nearStarPalette.length)];
      const brightness = 0.58 + Math.random() * 0.42;
      nearStarColors[i * 3] = color.r * brightness;
      nearStarColors[i * 3 + 1] = color.g * brightness;
      nearStarColors[i * 3 + 2] = color.b * brightness;
    }
    const nearStarGeometry = new THREE.BufferGeometry();
    nearStarGeometry.setAttribute("position", new THREE.BufferAttribute(nearStarPositions, 3));
    nearStarGeometry.setAttribute("color", new THREE.BufferAttribute(nearStarColors, 3));
    const nearStars = new THREE.Points(nearStarGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: lowPower ? 0.045 : 0.06, vertexColors: true, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(nearStars);

    // A restrained subset of forward stars receives depth-aligned streaks.
    // This clarifies forward travel without a costly post-processing pass.
    const streakCount = lowPower ? 260 : compact ? 620 : 1500;
    const streakPositions = new Float32Array(streakCount * 6);
    const streakColors = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
      const source = i * 3;
      const target = i * 6;
      const color = [nearStarColors[source], nearStarColors[source + 1], nearStarColors[source + 2]];
      streakColors.set(color.map((channel) => channel * 0.08), target);
      streakColors.set(color, target + 3);
    }
    const streakGeometry = new THREE.BufferGeometry();
    streakGeometry.setAttribute("position", new THREE.BufferAttribute(streakPositions, 3));
    streakGeometry.setAttribute("color", new THREE.BufferAttribute(streakColors, 3));
    const starStreaks = new THREE.LineSegments(streakGeometry, new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: lowPower ? 0.12 : 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    // Positions are populated every frame; disable stale zero-position bounds.
    starStreaks.frustumCulled = false;
    scene.add(starStreaks);

    // The universe itself travels forward even when the visitor is completely
    // idle. Large landmarks occupy independent depth lanes: they approach,
    // pass the camera plane, and are recycled far behind the viewer. Each
    // return receives a slightly different lateral path so the field feels
    // continuously populated rather than like a rotating wallpaper.
    const depthDrifters = [];
    const registerDepthDrifter = (object, speed, minZ = -68, maxZ = 18, preserveXY = false) => {
      depthDrifters.push({
        object,
        speed: speed * (lowPower ? 0.78 : 1),
        minZ,
        maxZ,
        baseX: object.position.x,
        baseY: object.position.y,
        originX: object.position.x,
        originY: object.position.y,
        preserveXY,
        phase: Math.random() * Math.PI * 2,
        swayX: 0.16 + Math.random() * 0.42,
        swayY: 0.10 + Math.random() * 0.28,
      });
    };
    registerDepthDrifter(galaxyNeighbourhood, 0.011, -92, 18, true);
    registerDepthDrifter(binarySystem, 0.019, -76, 18);
    registerDepthDrifter(pulsar, 0.014, -88, 18);
    registerDepthDrifter(galaxy, 0.018, -66, 18);
    registerDepthDrifter(distantGalaxy, 0.014, -82, 18);
    registerDepthDrifter(cosmicWeb, 0.008, -102, 18, true);
    planets.forEach((planet, index) => registerDepthDrifter(planet, 0.024 + index * 0.0027, -64, 18));
    registerDepthDrifter(blackHole, 0.017, -78, 18);
    registerDepthDrifter(asteroidBelt, 0.035, -62, 18);
    registerDepthDrifter(miniatureSystem, 0.024, -72, 18);
    registerDepthDrifter(comet, 0.05, -66, 18, true);
    registerDepthDrifter(wormhole, 0.018, -84, 18);
    registerDepthDrifter(supernova, 0.016, -86, 18);

    // Reuse scratch objects and initialize shader lighting before the first
    // render, including the reduced-motion path where the animation loop is idle.
    const keyLightWorldPosition = new THREE.Vector3();
    const objectWorldPosition = new THREE.Vector3();
    const inverseObjectWorldRotation = new THREE.Quaternion();
    const localLightDirection = new THREE.Vector3();
    const updatePlanetLightDirections = () => {
      keyLight.getWorldPosition(keyLightWorldPosition);
      planetLightBindings.forEach(({ object, material }) => {
        object.getWorldPosition(objectWorldPosition);
        object.getWorldQuaternion(inverseObjectWorldRotation).invert();
        localLightDirection.copy(keyLightWorldPosition).sub(objectWorldPosition).applyQuaternion(inverseObjectWorldRotation).normalize();
        material.uniforms.uLightDirection.value.copy(localLightDirection);
      });
    };
    updatePlanetLightDirections();

    const pointer = { x: 0, y: 0 };
    const frameInterval = 1000 / (lowPower ? 24 : compact ? 30 : 45);
    let lastFrameTime = 0;
    const onPointer = (event) => {
      pointer.x = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointer.y = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    let pointerListening = !reduced;
    if (pointerListening) window.addEventListener("pointermove", onPointer, { passive: true });
    const resize = () => {
      // A lost WebGL context must not receive renderer sizing calls. The
      // restored-context handler flips this guard before applying the new size.
      if (!contextAvailable || !active) return;
      const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      // Reduced-motion mode renders a still frame instead of running RAF.
      // Redraw after viewport changes so the resized canvas never keeps a stale frame.
      if (reduced) renderer.render(scene, camera);
    };
    const onContextLost = (event) => {
      event.preventDefault();
      contextAvailable = false;
      setWebGLFallback(true);
      stop();
    };
    const onContextRestored = () => {
      contextAvailable = true;
      const pendingCatalog = starCatalogDelivery.restore();
      if (pendingCatalog) installStarCatalog(pendingCatalog);
      setWebGLFallback(false);
      resize();
      start();
    };
    canvas.addEventListener("webglcontextlost", onContextLost, false);
    canvas.addEventListener("webglcontextrestored", onContextRestored, false);
    resize();
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(canvas);
    // Keep the canvas correctly sized in browsers without ResizeObserver too.
    window.addEventListener("resize", resize, { passive: true });

    const draw = (time) => {
      if (!active || !inView || document.hidden || !contextAvailable) return;
      raf = window.requestAnimationFrame(draw);
      if (time - lastFrameTime < frameInterval) return;
      const delta = lastFrameTime ? Math.min(50, time - lastFrameTime) / 16.667 : 1;
      lastFrameTime = time;
      if (!reduced) {
        if (rippleStartedAt) {
          const elapsed = Math.max(0, time - rippleStartedAt);
          const progress = Math.min(1, elapsed / 820);
          interactionRipple.scale.setScalar(0.22 + progress * 3.2);
          interactionRipple.material.opacity = 0.62 * (1 - progress) * (1 - progress);
          if (progress >= 1) {
            interactionRipple.visible = false;
            rippleStartedAt = 0;
          }
        }
        nebulaMaterial.uniforms.uTime.value = time;
        dustMaterial.uniforms.uTime.value = time;
        auroraMaterial.uniforms.uTime.value = time;
        constellationGroup.rotation.z += 0.000006 * delta;
        darkMatterField.rotation.y += 0.000009 * delta;
        expansionRings.forEach(({ ring, phase, base }) => {
          const pulse = 0.025 * Math.sin(time * 0.00011 + phase);
          ring.scale.setScalar(base + pulse);
          ring.rotation.z += 0.000006 * delta;
        });
        interstellarDust.rotation.y += 0.000012 * delta;
        interstellarDust.rotation.z += 0.000006 * delta;
        stars.rotation.y += 0.000035 * delta;
        stars.rotation.x += 0.000012 * delta;
        galaxyNeighbourhood.rotation.y += 0.000012 * delta;
        galaxyNeighbourhood.rotation.z -= 0.000006 * delta;
        binaryStars.forEach(({ star, distance, speed, phase }) => {
          const angle = time * speed + phase;
          star.position.set(Math.cos(angle) * distance * 0.5, Math.sin(angle) * distance * 0.22, Math.sin(angle) * distance * 0.18);
        });
        binaryOrbit.rotation.z += 0.00008 * delta;
        pulsar.rotation.y += 0.0018 * delta;
        pulsar.rotation.z += 0.0004 * delta;
        pulsarHalo.material.opacity = 0.1 + (Math.sin(time * 0.004) + 1) * 0.035;
        pulsarBeams.forEach((beam, index) => {
          beam.material.opacity = 0.075 + (Math.sin(time * 0.006 + index * Math.PI) + 1) * 0.025;
        });
        galaxy.rotation.y += 0.000055 * delta;
        galaxy.rotation.z += 0.000018 * delta;
        distantGalaxy.rotation.y -= 0.000024 * delta;
        distantGalaxy.rotation.z += 0.000009 * delta;
        distantStars.material.opacity = 0.56 + Math.sin(time * 0.00019) * 0.045;
        planets.forEach((planet, i) => { planet.rotation.y += (i === 0 ? 0.00055 : 0.0008) * delta; planet.rotation.x += 0.00008 * delta; });
        cloudLayers.forEach((cloud) => { cloud.rotation.y += 0.00068 * delta; cloud.rotation.x += 0.000035 * delta; });
        travellers.forEach((traveller) => {
          const { object, phase, x, y, z, rangeX, rangeY, rangeZ, speed } = traveller;
          const t = time * speed + phase;
          object.position.x = x + Math.sin(t * 0.72) * rangeX;
          object.position.y = y + Math.sin(t * 1.13) * rangeY;
          object.position.z = z + ((t * 0.42) % rangeZ);
          if (object.position.z > 5) object.position.z -= rangeZ;
          object.rotation.y += 0.0018 * delta;
          object.rotation.z += Math.sin(t * 0.8) * 0.0007 * delta;
          const motion = object.userData.motionParts;
          if (motion?.kind === "astronaut") {
            const salute = Math.pow(Math.max(0, Math.sin(t * 0.31 + phase)), 10);
            motion.arms.forEach(({ mesh, base, side }) => {
              mesh.rotation.z = base + Math.sin(t * 1.15 + phase + side) * 0.16 + (side > 0 ? salute * 0.92 : 0);
            });
            motion.legs.forEach(({ mesh, base, side }) => {
              mesh.rotation.z = base + Math.sin(t * 1.3 + phase + side * 0.8) * 0.12;
            });
            motion.chestIndicator.material.color.setHSL(0.11 + Math.sin(t * 1.8) * 0.025, 0.72, 0.64);
          } else if (motion?.kind === "alien") {
            const blink = Math.pow(Math.max(0, Math.sin(t * 0.72 + phase)), 28);
            motion.eyes.forEach(({ mesh, baseY }) => { mesh.scale.y = baseY * (1 - blink * 0.88); });
            motion.arms.forEach(({ mesh, base, side }) => {
              mesh.rotation.z = base + Math.sin(t * 1.35 + phase + side) * 0.2;
            });
            motion.antenna.rotation.z = Math.sin(t * 0.9 + phase) * 0.16;
            motion.tip.material.color.setHSL(0.1 + Math.sin(t * 1.4 + phase) * 0.025, 0.72, 0.68);
          }
        });
        blackHole.rotation.z += 0.00018 * delta;
        accretionMaterials.forEach((material) => { material.uniforms.uTime.value = time; });
        lensingFieldMaterial.uniforms.uTime.value = time;
        spacetimeGridMaterial.uniforms.uTime.value = time;
        plasmaKnots.forEach(({ knot, angle, radius }) => {
          const a = angle + time * 0.00022;
          knot.position.set(Math.cos(a) * radius, Math.sin(a) * radius * 0.32, Math.sin(a) * radius * 0.88);
        });
        moonOrbits.forEach(({ orbit, speed }) => { orbit.rotation.z += speed * delta; });
        systemOrbits.forEach(({ orbit, speed }) => { orbit.rotation.z += speed * delta; });
        miniatureSystem.rotation.y += 0.00012 * delta;
        asteroidBelt.rotation.y += 0.00016 * delta;
        asteroidBelt.rotation.z += 0.000035 * delta;
        comet.position.x = -8 + Math.sin(time * 0.00011) * 5.2;
        comet.position.y = 3.8 - Math.cos(time * 0.00014) * 2.4;
        comet.rotation.z = Math.sin(time * 0.00008) * 0.12;
        wormhole.rotation.z += 0.00013 * delta;
        wormholeRings.forEach((ring, i) => { ring.rotation.z += (i % 2 ? -1 : 1) * 0.00024 * delta; });
        supernova.rotation.y += 0.00008 * delta;
        supernovaGlow.material.opacity = 0.12 + (Math.sin(time * 0.0012) + 1) * 0.035;
        visitorFleet.forEach(({ group, x, y, z, phase, mantleMaterial, core, haloMaterial, tendrilMaterial }) => {
          const cycle = (time * 0.000022 + phase / (Math.PI * 2)) % 1;
          const approach = cycle * cycle * (3 - 2 * cycle);
          const fade = Math.min(1, cycle * 7, (1 - cycle) * 7);
          const drift = time * 0.00012 + phase;
          // Fade in from the distant field, glide toward the viewer, then fade
          // back into depth before the next pass — no visible teleport at reset.
          group.position.set(
            x + Math.sin(drift * 0.8) * 0.42,
            y + Math.cos(drift * 0.65) * 0.28,
            z + approach * 8.5
          );
          group.rotation.y = Math.sin(drift) * 0.16;
          group.rotation.x = Math.cos(drift * 0.72) * 0.1;
          group.rotation.z = Math.sin(drift * 0.55) * 0.12;
          mantleMaterial.opacity = 0.34 * fade;
          tendrilMaterial.opacity = 0.42 * fade;
          haloMaterial.opacity = 0.055 * fade;
          core.material.opacity = 0.72 * fade * (0.82 + Math.sin(drift * 2.2) * 0.18);
        });
        // Independent depth lanes make galaxies, worlds and cosmic structures
        // visibly approach even when there is no pointer or touch input.
        depthDrifters.forEach((drifter) => {
          const { object, speed, minZ, maxZ } = drifter;
          object.position.z += speed * delta;
          const drift = time * 0.00011 + drifter.phase;
          if (!drifter.preserveXY) {
            object.position.x = drifter.baseX + Math.sin(drift * 0.82) * drifter.swayX;
            object.position.y = drifter.baseY + Math.cos(drift * 0.68) * drifter.swayY;
          }
          if (object.position.z > maxZ) {
            // Recycle only after the object has passed behind the camera.
            // Stagger its next appearance and trajectory deep in the distance.
            object.position.z = minZ - Math.random() * 12;
            drifter.baseX = drifter.originX + (Math.random() - 0.5) * 7.5;
            drifter.baseY = drifter.originY + (Math.random() - 0.5) * 4.8;
            drifter.phase = Math.random() * Math.PI * 2;
          }
        });
        supernovaRings.forEach(({ ring, phase }) => {
          const pulse = (time * 0.000075 + phase) % 1;
          const scale = 0.72 + pulse * 1.75;
          ring.scale.setScalar(scale);
          ring.material.opacity = (1 - pulse) * 0.28;
        });
        const meteorArray = meteorGeometry.attributes.position.array;
        for (let i = 0; i < meteorCount; i++) {
          const o = i * 3;
          meteorArray[o] += meteorVelocity[o] * delta;
          meteorArray[o + 1] += meteorVelocity[o + 1] * delta;
          meteorArray[o + 2] += meteorVelocity[o + 2] * delta;
          if (meteorArray[o] < -15 || meteorArray[o + 1] < -10 || meteorArray[o + 2] > 7) {
            meteorArray[o] = 12 + Math.random() * 5;
            meteorArray[o + 1] = 5 + Math.random() * 6;
            meteorArray[o + 2] = -35 - Math.random() * 22;
          }
        }
        meteorGeometry.attributes.position.needsUpdate = true;
        const trailArray = meteorTrailGeometry.attributes.position.array;
        for (let i = 0; i < meteorCount; i++) {
          const o = i * 3, t = i * 6;
          trailArray[t] = meteorArray[o] - meteorVelocity[o] * 5;
          trailArray[t + 1] = meteorArray[o + 1] - meteorVelocity[o + 1] * 5;
          trailArray[t + 2] = meteorArray[o + 2] - meteorVelocity[o + 2] * 5;
          trailArray[t + 3] = meteorArray[o];
          trailArray[t + 4] = meteorArray[o + 1];
          trailArray[t + 5] = meteorArray[o + 2];
        }
        meteorTrailGeometry.attributes.position.needsUpdate = true;
        const nearPositions = nearStarGeometry.attributes.position.array;
        const warpElapsed = warpPulseStartedAt ? Math.max(0, time - warpPulseStartedAt) : 0;
        const warpProgress = Math.min(1, warpElapsed / 1050);
        const warpBoost = warpPulseStartedAt && warpProgress < 1
          ? 1 + 2.1 * Math.sin(Math.PI * warpProgress)
          : 1;
        if (warpPulseStartedAt && warpProgress >= 1) warpPulseStartedAt = 0;
        for (let i = 0; i < nearStarCount; i++) {
          const offset = i * 3;
          nearPositions[offset + 2] += nearStarSpeeds[i] * delta * warpBoost;
          if (nearPositions[offset + 2] > 9) {
            nearPositions[offset] = (Math.random() - 0.5) * 26;
            nearPositions[offset + 1] = (Math.random() - 0.5) * 17;
            nearPositions[offset + 2] = -65 - Math.random() * 12;
          }
        }
        nearStarGeometry.attributes.position.needsUpdate = true;
        const streakArray = streakGeometry.attributes.position.array;
        for (let i = 0; i < streakCount; i++) {
          const source = i * 3;
          const target = i * 6;
          const tail = Math.min(0.72, nearStarSpeeds[i] * 8.5);
          streakArray[target] = nearPositions[source];
          streakArray[target + 1] = nearPositions[source + 1];
          streakArray[target + 2] = nearPositions[source + 2];
          streakArray[target + 3] = nearPositions[source];
          streakArray[target + 4] = nearPositions[source + 1];
          streakArray[target + 5] = nearPositions[source + 2] - tail;
        }
        streakGeometry.attributes.position.needsUpdate = true;
        updatePlanetLightDirections();
        const easing = 1 - Math.pow(1 - 0.012, delta);
        const flight = time * 0.000085;
        const cameraTargetX = pointer.x * 0.46 + Math.sin(flight) * 0.24 + Math.sin(flight * 0.37) * 0.08;
        const cameraTargetY = -pointer.y * 0.3 + Math.cos(flight * 0.73) * 0.15 + Math.sin(flight * 0.41) * 0.05;
        camera.position.x += (cameraTargetX - camera.position.x) * easing;
        camera.position.y += (cameraTargetY - camera.position.y) * easing;
        // A restrained forward/backward camera drift makes the scene feel like
        // a continuous journey through depth instead of a static 3D wallpaper.
        const cameraDepth = 15.5 + Math.sin(flight * 0.62) * 0.52 + Math.sin(flight * 0.29) * 0.16 - (warpBoost - 1) * 0.11;
        camera.position.z += (cameraDepth - camera.position.z) * easing;
        world.position.x = Math.sin(flight * 0.82) * 0.2;
        world.position.y = Math.cos(flight * 0.68) * 0.13;
        stars.material.opacity = 0.72 + Math.sin(time * 0.00042) * 0.055;
        galaxyStars.material.opacity = 0.76 + Math.sin(time * 0.00031 + 1.4) * 0.07;
        camera.lookAt(0, 0, -2.6);
      }
      renderer.render(scene, camera);
    };
    const start = () => {
      if (!active || !inView || document.hidden || !contextAvailable) return;
      if (reduced) renderer.render(scene, camera);
      else if (!raf) {
        lastFrameTime = 0;
        raf = window.requestAnimationFrame(draw);
      }
    };
    const stop = () => { if (raf) window.cancelAnimationFrame(raf); raf = 0; };
    const onMotionPreferenceChange = (event) => {
      reduced = event.matches;
      if (reduced) {
        // Freeze the scene in its neutral camera position, not wherever pointer
        // parallax happened to leave it when the accessibility setting changed.
        pointer.x = 0;
        pointer.y = 0;
        camera.position.set(0, 0, 15.5);
        camera.lookAt(0, 0, -2.6);
      }
      if (reduced && pointerListening) {
        window.removeEventListener("pointermove", onPointer);
        pointerListening = false;
      } else if (!reduced && !pointerListening) {
        window.addEventListener("pointermove", onPointer, { passive: true });
        pointerListening = true;
      }
      stop();
      start();
    };
    motionQuery?.addEventListener?.("change", onMotionPreferenceChange);
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    document.addEventListener("visibilitychange", onVisibility);
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; if (inView) start(); else stop(); }, { threshold: 0.01 });
      observer.observe(canvas);
    }
    start();
    return () => {
      active = false; stop();
      cancelStarCatalog?.();
      starCatalogDelivery.dispose();
      setWebGLFallback(false);
      window.removeEventListener("pointerdown", onUniversePointerDown);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery?.removeEventListener?.("change", onMotionPreferenceChange);
      canvas.removeEventListener("webglcontextlost", onContextLost, false);
      canvas.removeEventListener("webglcontextrestored", onContextRestored, false);
      if (pointerListening) window.removeEventListener("pointermove", onPointer);
      resizeObserver?.disconnect(); observer?.disconnect();
      window.removeEventListener("resize", resize);
      scene.traverse((obj) => {
        obj.geometry?.dispose?.();
        const materials = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        materials.forEach((material) => {
          material.map?.dispose?.();
          material.bumpMap?.dispose?.();
          material.roughnessMap?.dispose?.();
          material.dispose?.();
        });
      });
      // Dispose GPU resources; the detached canvas can release its context naturally.
      // Avoid forceContextLoss here: React Strict Mode may immediately remount this
      // component on the same canvas during development.
      renderer.dispose();
    };
  }, []);
  return <canvas ref={canvasRef} className="universe-webgl" aria-hidden="true" />;
}
