"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { getUniverseRenderProfile } from "@/lib/universe/render-quality.mjs";
import { shouldRenderUniverseFrame, shouldScheduleStaticUniverseRedraw, shouldScheduleUniverseFrame } from "@/lib/universe/frame-policy.mjs";
import { createCosmicDustField } from "@/lib/universe/cosmic-dust-field.mjs";
import { createStarfieldLayerData, createSurroundingStarfieldData } from "@/lib/universe/starfield-data.mjs";
import { getKeplerianPosition } from "@/lib/universe/orbital-mechanics.mjs";
import { SOLAR_SYSTEM_PLANETS, getSolarSystemPlanetElements, getSolarSystemPlanetPosition } from "@/lib/universe/solar-system-data.mjs";
import { EARTH_MOON_GM_RATIO, MOON_MEAN_ELEMENTS, PLANETARY_SATELLITE_MEAN_ELEMENTS, getMoonMeanPosition, getPlanetarySatellitePosition } from "@/lib/universe/satellite-data.mjs";

export default function AahanaUniverseEnvironment() {
  const hostRef = useRef(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    // Three.js Object3D normally initializes userData, but guard every metadata write
    // so a partially constructed/third-party scene node cannot crash workspace startup.
    const setUniverseUserData = (object, key, value) => {
      if (!object) return;
      if (!object.userData || typeof object.userData !== "object") object.userData = {};
      object.userData[key] = value;
    };
    let reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    let compact = window.matchMedia?.("(max-width: 760px)").matches === true;
    const readRenderProfile = () => getUniverseRenderProfile({ compact, devicePixelRatio: window.devicePixelRatio || 1, deviceMemory: navigator.deviceMemory, hardwareConcurrency: navigator.hardwareConcurrency });
    // Hardware capability hints are stable during a session. Recompute only when
    // the viewport changes instead of querying them on every animation frame.
    let activeRenderProfile = readRenderProfile();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !compact, powerPreference: "high-performance" });
    } catch (error) {
      console.error("Aahana Universe WebGL initialization failed", error);
      host.dataset.universeFallback = "true";
      return undefined;
    }
    renderer.setPixelRatio(activeRenderProfile.pixelRatio);
    renderer.setClearColor(0x07050d, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.className = "aahana-universe-canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const universeFlow = new THREE.Group();
    scene.add(universeFlow);
    scene.fog = new THREE.FogExp2(0x090713, 0.012);
    const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);
    let cameraYaw = 0;
    let cameraPitch = 0;
    let cameraDistance = 20;
    let cameraDistanceGoal = 20;
    const cameraTarget = new THREE.Vector3(0, 1.3, -5.5);
    const cameraTargetGoal = cameraTarget.clone();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    camera.position.set(0, 2.3, 14.5);
    camera.lookAt(cameraTarget);

    scene.add(new THREE.HemisphereLight(0xc9b4ff, 0x080710, 1.25));
    const key = new THREE.PointLight(0xb78aff, 85, 34, 1.8);
    key.position.set(0, 5, -5);
    scene.add(key);
    const cool = new THREE.PointLight(0x62c9d2, 46, 30, 1.9);
    cool.position.set(-8, 1, -5);
    scene.add(cool);
    const warm = new THREE.PointLight(0x9274ff, 34, 28, 1.9);
    warm.position.set(8, 1, -8);
    scene.add(warm);


    // A vast layered cosmos surrounds the observer; architecture is no longer the focal point.
    const universe = new THREE.Group();
    universeFlow.add(universe);

    const nebulaVertex = "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}";
    const nebulaFragment = "varying vec2 vUv; uniform float uTime; uniform vec3 uTint; uniform float uSeed; float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);} float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);} float fbm(vec2 p){float v=0.,a=.52;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;} void main(){vec2 p=(vUv-.5)*vec2(2.0,1.2);float n=fbm(p*3.2+vec2(uTime*.008,-uTime*.004));float cloud=smoothstep(.43,.82,n)*(1.0-smoothstep(.12,.82,length(p)));float wisps=pow(max(0.,fbm(p*6.0+4.0)-.48),2.0);float alpha=cloud*.42+wisps*.16;vec3 col=uTint*(.55+n*.9);gl_FragColor=vec4(col,alpha);}";
    // Procedural nebula clouds are generic morphology/colour studies, not named
    // catalogue nebulae or reconstructions from telescope observations.
    const nebulaMaterials = [];
    [
      [-5.8,2.1,-16,19,11,0x6032a0,2.1],
      [5.4,1.2,-22,21,12,0x245c83,8.4],
      [-1.0,-2.8,-28,24,13,0x48265f,14.2],
      [8.0,5.2,-34,19,10,0x75406d,21.7],
      [-9.0,4.5,-40,22,12,0x304c87,28.1],
    ].forEach(([x,y,z,w,h,tint,seed]) => {
      const material = new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uTime:{value:0},uTint:{value:new THREE.Color(tint)},uSeed:{value:seed}},vertexShader:nebulaVertex,fragmentShader:nebulaFragment});
      const cloud = new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
      cloud.position.set(x,y,z); cloud.rotation.z=seed*.13;
      setUniverseUserData(cloud, "universeClassification", "generic-nebula-illustration");
      universe.add(cloud); nebulaMaterials.push(material);
    });

    // A distant spiral galaxy: four logarithmic arms, a bright stellar bulge,
    // turbulent star-forming knots and dark dust lanes give it a layered silhouette.
    const galaxyMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: nebulaVertex,
      fragmentShader: `varying vec2 vUv;
        uniform float uTime;
        float galaxyHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float galaxyNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(galaxyHash(i), galaxyHash(i + vec2(1.0, 0.0)), f.x),
            mix(galaxyHash(i + vec2(0.0, 1.0)), galaxyHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float galaxyFbm(vec2 p) {
          float value = 0.0;
          float amplitude = 0.52;
          for (int i = 0; i < 4; i++) {
            value += galaxyNoise(p) * amplitude;
            p *= 2.03;
            amplitude *= 0.5;
          }
          return value;
        }
        void main() {
          // Correct the plane's aspect ratio so the disk reads as a tilted galaxy,
          // not a stretched circular gradient.
          vec2 p = (vUv - 0.5) * vec2(2.0, 2.55);
          float radius = length(p);
          float angle = atan(p.y, p.x);
          float safeRadius = max(radius, 0.035);
          float spiralPhase = angle * 4.0 - log(safeRadius) * 4.65 - uTime * 0.012;
          float armWave = cos(spiralPhase + sin(radius * 10.0) * 0.16);
          float armCore = pow(max(armWave, 0.0), 10.0);
          float armBody = smoothstep(-0.24, 0.82, armWave);
          float disk = exp(-radius * 2.15) * (1.0 - smoothstep(0.78, 1.18, radius));
          float bulge = exp(-radius * radius * 31.0);
          float halo = exp(-radius * 4.2) * (1.0 - smoothstep(0.68, 1.0, radius));
          float turbulence = galaxyFbm(p * vec2(13.0, 19.0) + vec2(uTime * 0.006, -uTime * 0.003));
          float clumps = smoothstep(0.48, 0.82, turbulence) * armBody * disk;
          float dustLane = smoothstep(0.58, 0.94, cos(spiralPhase - 0.42))
            * smoothstep(0.16, 0.34, radius)
            * (1.0 - smoothstep(0.68, 0.94, radius));
          float fineStars = smoothstep(0.78, 0.96, galaxyNoise(p * 92.0 + turbulence * 7.0))
            * disk * armBody;
          vec3 outerColor = mix(vec3(0.10, 0.22, 0.42), vec3(0.30, 0.47, 0.78), turbulence);
          vec3 armColor = mix(vec3(0.36, 0.31, 0.72), vec3(0.78, 0.58, 0.96), clamp(armCore + clumps, 0.0, 1.0));
          vec3 color = mix(outerColor, armColor, clamp(armBody * 0.82, 0.0, 1.0));
          color += vec3(0.20, 0.31, 0.48) * clumps;
          color *= 1.0 - dustLane * 0.48;
          color = mix(color, vec3(0.96, 0.78, 0.91), bulge * 0.92);
          color += vec3(0.34, 0.25, 0.54) * halo * 0.42;
          color += vec3(0.68, 0.78, 1.0) * fineStars * 0.38;
          float alpha = clamp(disk * (0.10 + armBody * 0.26 + armCore * 0.23 + clumps * 0.22 + fineStars * 0.18)
            + bulge * 0.64 + halo * 0.08, 0.0, 0.76);
          alpha *= 1.0 - smoothstep(0.88, 1.12, radius);
          gl_FragColor = vec4(color, alpha);
        }`
    });
    const galaxy = new THREE.Mesh(new THREE.PlaneGeometry(19, 12), galaxyMaterial);
    galaxy.position.set(-5.2, 3.0, -38);
    galaxy.rotation.z = -0.32;
    universe.add(galaxy);

    // A second, visibly different elliptical galaxy adds a compact stellar core,
    // a soft elongated halo and granular globular-cluster structure.
    const ellipticalGalaxyMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: nebulaVertex,
      fragmentShader: `varying vec2 vUv;
        uniform float uTime;
        float eHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float eNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(eHash(i),eHash(i+vec2(1.,0.)),f.x),mix(eHash(i+vec2(0.,1.)),eHash(i+vec2(1.,1.)),f.x),f.y);}
        void main(){
          vec2 p=(vUv-.5)*vec2(2.0,2.8);
          float r=length(p);
          float halo=exp(-r*2.25)*(1.0-smoothstep(.72,1.12,r));
          float core=exp(-r*r*24.0);
          float grain=eNoise(p*vec2(48.0,72.0)+uTime*.001);
          float clusters=smoothstep(.68,.94,grain)*halo;
          float lanes=smoothstep(.76,.96,eNoise(p*17.0+2.4))*halo;
          vec3 color=mix(vec3(.24,.34,.58),vec3(.72,.57,.84),grain);
          color=mix(color,vec3(.96,.82,.67),core*.9);
          color+=vec3(.62,.78,1.0)*clusters*.52;
          color*=1.0-lanes*.16;
          float alpha=clamp(halo*(.15+grain*.12)+core*.62+clusters*.14,0.0,.72);
          gl_FragColor=vec4(color,alpha);
        }`
    });
    const ellipticalGalaxy = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), ellipticalGalaxyMaterial);
    ellipticalGalaxy.position.set(13.5, 2.7, -61);
    ellipticalGalaxy.rotation.z = .48;
    universe.add(ellipticalGalaxy);

    // Barred spiral and irregular galaxies use distinct procedural structures.
    const makeDistantGalaxy = (kind, position, size, seed) => {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uSeed: { value: seed } },
        vertexShader: nebulaVertex,
        fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uSeed;
          float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
          void main(){
            vec2 p=(vUv-.5)*vec2(2.0,2.45); float r=length(p); float a=atan(p.y,p.x);
            float noise=n(p*31.0+uSeed+uTime*.002);
            float core=exp(-r*r*26.0);
            float disk=exp(-r*2.1)*(1.0-smoothstep(.72,1.12,r));
            float structure=0.0; float dust=0.0; vec3 color;
            if(${kind.toFixed(1)}<.5){
              float bar=exp(-abs(p.y)*17.0)*exp(-abs(p.x)*1.9);
              float arm=cos(a*2.0-log(max(r,.035))*3.9-uTime*.01);
              structure=smoothstep(.12,.92,arm)*disk;
              dust=smoothstep(.52,.88,cos(a*2.0-log(max(r,.035))*3.9+.55))*smoothstep(.12,.32,r)*disk;
              color=mix(vec3(.16,.28,.54),vec3(.75,.62,.98),structure);
              color=mix(color,vec3(1.0,.78,.55),max(core,bar*.78));
              color*=1.0-dust*.5;
              structure=max(structure,bar*.9);
            }else{
              float clouds=n(p*vec2(8.0,13.0)+uSeed*2.0);
              float knots=smoothstep(.48,.78,clouds)*disk;
              float filaments=smoothstep(.68,.91,n(p*vec2(23.0,17.0)-uSeed))*disk;
              structure=knots*.8+filaments*.45;
              color=mix(vec3(.12,.24,.46),vec3(.64,.38,.82),clouds);
              color=mix(color,vec3(.98,.64,.48),knots*.72);
              color+=vec3(.36,.72,.94)*filaments*.4;
            }
            float alpha=clamp(disk*(.12+structure*.36)+core*.55,0.0,.78);
            alpha*=1.0-smoothstep(.9,1.18,r);
            gl_FragColor=vec4(color,alpha);
          }`
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size*.66), material);
      mesh.position.set(...position);
      mesh.rotation.z = seed*.13;
      setUniverseUserData(mesh, "galaxyMaterial", material);
      universe.add(mesh);
      return mesh;
    };
    const barredGalaxy = makeDistantGalaxy(0, [-17.5, 7.4, -70], 12.5, 4.8);
    setUniverseUserData(barredGalaxy, "universeName", "Barred spiral galaxy");
    const irregularGalaxy = makeDistantGalaxy(1, [17.5, -8.2, -69], 11.5, 9.3);
    setUniverseUserData(irregularGalaxy, "universeName", "Irregular galaxy");

    // A compact galaxy group: several independently shaped members share a
    // common region, with varied scale, tilt and separation in 3D depth.
    const galaxyClusterGroup = new THREE.Group();
    galaxyClusterGroup.position.set(0, 0, -1);
    universe.add(galaxyClusterGroup);
    const clusterGalaxyA = makeDistantGalaxy(0, [-7.2, 1.8, -60], 4.8, 13.1);
    const clusterGalaxyB = makeDistantGalaxy(1, [-2.4, 3.8, -64], 3.8, 17.4);
    const clusterGalaxyC = makeDistantGalaxy(0, [2.3, .4, -61], 4.2, 21.8);
    const clusterGalaxyD = makeDistantGalaxy(1, [-.5, -3.0, -67], 3.2, 26.2);
    [clusterGalaxyA, clusterGalaxyB, clusterGalaxyC, clusterGalaxyD].forEach((member) => {
      galaxyClusterGroup.attach(member);
    });
    setUniverseUserData(clusterGalaxyA, "universeName", "Galaxy cluster — spiral member");
    setUniverseUserData(clusterGalaxyB, "universeName", "Galaxy cluster — irregular member");
    setUniverseUserData(clusterGalaxyC, "universeName", "Galaxy cluster — barred member");
    setUniverseUserData(clusterGalaxyD, "universeName", "Galaxy cluster — dwarf member");

    // Procedural planetary materials add moving surface structure without external textures.
    // The shader extends MeshStandardMaterial so Three.js keeps its normal lighting pipeline.
    const makePlanet=(radius,color,style=0,seed=1)=> {
      const material=new THREE.MeshStandardMaterial({
        color, roughness:style===1?.72:style===2?.96:style===3?.68:.88, metalness:style===3?.16:.04,
        emissive:color, emissiveIntensity:.075,
      });
      material.onBeforeCompile=(shader)=>{
        shader.uniforms.uSurfaceTime={value:0};
        shader.uniforms.uSurfaceSeed={value:seed};
        shader.uniforms.uSurfaceStyle={value:style};
        shader.vertexShader=shader.vertexShader
          .replace("#include <common>","#include <common>\nvarying vec3 vPlanetPosition;")
          .replace("#include <begin_vertex>","#include <begin_vertex>\nvPlanetPosition=position;");
        shader.fragmentShader=shader.fragmentShader
          .replace("#include <common>",`#include <common>
varying vec3 vPlanetPosition;
uniform float uSurfaceTime;
uniform float uSurfaceSeed;
uniform float uSurfaceStyle;
float planetHash(vec3 p){p=fract(p*.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float planetNoise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(planetHash(i),planetHash(i+vec3(1,0,0)),f.x),mix(planetHash(i+vec3(0,1,0)),planetHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(planetHash(i+vec3(0,0,1)),planetHash(i+vec3(1,0,1)),f.x),mix(planetHash(i+vec3(0,1,1)),planetHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float planetFbm(vec3 p){float v=0.0,a=.5;for(int i=0;i<4;i++){v+=planetNoise(p)*a;p*=2.03;a*=.5;}return v;}`)
          .replace("#include <color_fragment>",`#include <color_fragment>
vec3 sphereDir=normalize(vPlanetPosition);
float surfaceNoise=planetFbm(sphereDir*8.0+vec3(uSurfaceSeed+uSurfaceTime*.018));
float fineNoise=planetFbm(sphereDir*27.0+uSurfaceSeed*2.7);
float latitude=abs(sphereDir.y);
if(uSurfaceStyle<.5){
  float continents=smoothstep(.43,.61,surfaceNoise+fineNoise*.18);
  float ridges=smoothstep(.48,.76,planetFbm(sphereDir*19.0+uSurfaceSeed*4.0));
  vec3 lowland=mix(vec3(.12,.075,.22),vec3(.27,.16,.39),surfaceNoise);
  vec3 highland=mix(vec3(.48,.35,.62),vec3(.78,.61,.82),ridges);
  diffuseColor.rgb=mix(lowland,highland,continents);
  diffuseColor.rgb*=.82+fineNoise*.32;
 }else if(uSurfaceStyle<1.5){
  float bands=sin((sphereDir.y*17.0+surfaceNoise*2.7+uSurfaceTime*.012)*3.14159);
  float storm=planetFbm(sphereDir*vec3(12.0,5.0,12.0)+uSurfaceSeed);
  vec3 bandA=vec3(.035,.19,.23);
  vec3 bandB=vec3(.11,.39,.43);
  vec3 bandC=vec3(.43,.69,.68);
  vec3 gas=mix(bandA,bandB,smoothstep(-.25,.55,bands));
  gas=mix(gas,bandC,smoothstep(.72,.9,storm)*.55);
  diffuseColor.rgb=gas*(.88+fineNoise*.2);
}else if(uSurfaceStyle<2.5){
  float iceNoise=planetFbm(sphereDir*vec3(18.0,24.0,18.0)+uSurfaceSeed*3.0);
  float fracture=pow(1.0-abs(planetNoise(sphereDir*42.0+uSurfaceSeed*5.0)-.5)*2.0,8.0);
  float polar= smoothstep(.35,.92,latitude);
  vec3 deepIce=vec3(.10,.31,.42);
  vec3 brightIce=vec3(.66,.88,.96);
  vec3 frost=vec3(.84,.93,.98);
  vec3 ice=mix(deepIce,brightIce,smoothstep(.28,.72,iceNoise));
  ice=mix(ice,frost,polar*.62);
  diffuseColor.rgb=mix(ice,vec3(.025,.11,.19),fracture*.48);
  diffuseColor.rgb*=.9+fineNoise*.18;
}else if(uSurfaceStyle<3.5){
  float lavaNoise=planetFbm(sphereDir*vec3(13.0,19.0,13.0)+uSurfaceSeed*2.0);
  float crackNoise=planetNoise(sphereDir*vec3(34.0,22.0,34.0)+uSurfaceSeed*7.0);
  float fissures=pow(1.0-abs(crackNoise-.5)*2.0,10.0);
  float glow=smoothstep(.72,.94,fissures+lavaNoise*.12);
  vec3 basalt=mix(vec3(.025,.018,.028),vec3(.16,.055,.045),lavaNoise);
  vec3 molten=mix(vec3(.95,.16,.025),vec3(1.0,.66,.12),lavaNoise);
  diffuseColor.rgb=mix(basalt,molten,glow*.92);
}else if(uSurfaceStyle<4.5){
  float dune=planetFbm(sphereDir*vec3(22.0,7.0,22.0)+uSurfaceSeed*3.0);
  float ridge=sin((sphereDir.y*24.0+dune*3.0)*3.14159);
  vec3 sand=mix(vec3(.28,.12,.045),vec3(.88,.53,.22),smoothstep(.28,.76,dune));
  vec3 brightDune=mix(vec3(.62,.31,.11),vec3(1.0,.77,.42),smoothstep(.1,.8,ridge));
  diffuseColor.rgb=mix(sand,brightDune,smoothstep(.35,.78,ridge)*.52);
  diffuseColor.rgb*=.9+fineNoise*.14;
}else if(uSurfaceStyle<5.5){
  float ocean=planetFbm(sphereDir*vec3(9.0,15.0,9.0)+uSurfaceSeed*4.0);
  float current=sin(sphereDir.y*31.0+uSurfaceTime*.04+ocean*5.0);
  float shallows=smoothstep(.48,.7,ocean+current*.035);
  vec3 abyss=mix(vec3(.008,.045,.13),vec3(.015,.19,.34),ocean);
  vec3 shallowsColor=mix(vec3(.02,.31,.42),vec3(.22,.68,.72),fineNoise);
  diffuseColor.rgb=mix(abyss,shallowsColor,shallows);
}else if(uSurfaceStyle<6.5){
  float craterNoise=planetFbm(sphereDir*vec3(29.0,35.0,29.0)+uSurfaceSeed*5.0);
  float craterRims=pow(1.0-abs(planetNoise(sphereDir*54.0+uSurfaceSeed*8.0)-.5)*2.0,5.0);
  vec3 regolith=mix(vec3(.20,.19,.18),vec3(.58,.55,.50),craterNoise);
  diffuseColor.rgb=regolith*(.72+craterRims*.3);
}else if(uSurfaceStyle<7.5){
  float cloud=planetFbm(sphereDir*vec3(12.0,24.0,12.0)+uSurfaceSeed*2.0+vec3(uSurfaceTime*.008,0.0,0.0));
  float bands=sin(sphereDir.y*22.0+cloud*5.0);
  vec3 cloudLow=vec3(.48,.34,.19);
  vec3 cloudHigh=vec3(.91,.79,.57);
  diffuseColor.rgb=mix(cloudLow,cloudHigh,smoothstep(-.3,.62,bands+cloud*.22));
}else if(uSurfaceStyle<8.5){
  float land=planetFbm(sphereDir*vec3(8.0,13.0,8.0)+uSurfaceSeed*3.0);
  float ocean=planetFbm(sphereDir*vec3(17.0,22.0,17.0)+uSurfaceSeed*7.0);
  float continent=smoothstep(.47,.58,land);
  float polar=smoothstep(.78,.96,abs(sphereDir.y));
  float clouds=smoothstep(.66,.82,planetFbm(sphereDir*vec3(31.0,12.0,31.0)+uSurfaceTime*.006));
  vec3 sea=mix(vec3(.008,.055,.19),vec3(.025,.24,.48),ocean);
  vec3 landColor=mix(vec3(.12,.20,.10),vec3(.48,.39,.22),fineNoise);
  vec3 earth=mix(sea,landColor,continent);
  earth=mix(earth,vec3(.84,.88,.9),polar*.88);
  diffuseColor.rgb=mix(earth,vec3(.9,.93,.96),clouds*.42);
}else if(uSurfaceStyle<9.5){
  float terrain=planetFbm(sphereDir*vec3(15.0,24.0,15.0)+uSurfaceSeed*3.0);
  float dust=planetFbm(sphereDir*vec3(33.0,9.0,33.0)+uSurfaceSeed*8.0);
  float polar=smoothstep(.82,.97,abs(sphereDir.y));
  vec3 rust=mix(vec3(.20,.055,.025),vec3(.66,.24,.095),terrain);
  rust=mix(rust,vec3(.82,.72,.61),polar*.85);
  diffuseColor.rgb=rust*(.82+dust*.28);
}else if(uSurfaceStyle<10.5){
  float bands=sin((sphereDir.y*31.0+surfaceNoise*3.5+uSurfaceTime*.01)*3.14159);
  float storm=planetFbm(sphereDir*vec3(18.0,7.0,18.0)+uSurfaceSeed*2.0);
  float greatSpot=1.0-smoothstep(.08,.22,length(vec2((sphereDir.x-.24)*3.0,(sphereDir.y+.13)*7.0)));
  vec3 bandA=vec3(.35,.20,.12),bandB=vec3(.78,.57,.37),bandC=vec3(.91,.78,.60);
  vec3 gas=mix(bandA,bandB,smoothstep(-.3,.35,bands));
  gas=mix(gas,bandC,smoothstep(.55,.9,storm)*.38);
  diffuseColor.rgb=mix(gas,vec3(.62,.25,.15),greatSpot*.72);
}else if(uSurfaceStyle<11.5){
  float bands=sin((sphereDir.y*25.0+surfaceNoise*2.0+uSurfaceTime*.006)*3.14159);
  float haze=planetFbm(sphereDir*vec3(13.0,5.0,13.0)+uSurfaceSeed);
  vec3 ochre=mix(vec3(.39,.29,.17),vec3(.83,.72,.52),smoothstep(-.35,.48,bands));
  diffuseColor.rgb=mix(ochre,vec3(.91,.83,.68),smoothstep(.64,.88,haze)*.35);
}else if(uSurfaceStyle<12.5){
  float bands=sin((sphereDir.y*12.0+surfaceNoise*1.8)*3.14159);
  vec3 cyanA=vec3(.20,.48,.51),cyanB=vec3(.48,.72,.72);
  diffuseColor.rgb=mix(cyanA,cyanB,smoothstep(-.35,.45,bands))*(.9+fineNoise*.12);
}else if(uSurfaceStyle<13.5){
  float bands=sin((sphereDir.y*19.0+surfaceNoise*2.4+uSurfaceTime*.004)*3.14159);
  float storm=planetFbm(sphereDir*vec3(15.0,6.0,15.0)+uSurfaceSeed);
  vec3 blueA=vec3(.025,.09,.32),blueB=vec3(.07,.31,.66),blueC=vec3(.22,.48,.77);
  vec3 neptune=mix(blueA,blueB,smoothstep(-.25,.5,bands));
  diffuseColor.rgb=mix(neptune,blueC,smoothstep(.72,.9,storm)*.45);
}else if(uSurfaceStyle<14.5){
  float sulfur=planetFbm(sphereDir*vec3(18.0,27.0,18.0)+uSurfaceSeed*4.0);
  float lava=pow(1.0-abs(planetNoise(sphereDir*43.0+uSurfaceSeed*7.0)-.5)*2.0,9.0);
  vec3 yellow=vec3(.82,.62,.18),orange=vec3(.72,.24,.055),sulfurWhite=vec3(.96,.84,.53);
  diffuseColor.rgb=mix(mix(orange,yellow,sulfur),sulfurWhite,smoothstep(.68,.9,sulfur)*.48);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.045,.025),smoothstep(.78,.96,lava)*.45);
}else if(uSurfaceStyle<15.5){
  float ice=planetFbm(sphereDir*vec3(17.0,25.0,17.0)+uSurfaceSeed*3.0);
  float cracks=pow(1.0-abs(planetNoise(sphereDir*48.0+uSurfaceSeed*5.0)-.5)*2.0,10.0);
  vec3 frozen=mix(vec3(.24,.42,.56),vec3(.83,.91,.96),ice);
  diffuseColor.rgb=mix(frozen,vec3(.09,.17,.25),cracks*.52);
}else if(uSurfaceStyle<16.5){
  float grooves=planetFbm(sphereDir*vec3(7.0,24.0,7.0)+uSurfaceSeed*2.0);
  float terrain=planetFbm(sphereDir*vec3(31.0,16.0,31.0)+uSurfaceSeed*6.0);
  float band=sin(sphereDir.y*38.0+grooves*8.0);
  diffuseColor.rgb=mix(vec3(.22,.25,.25),vec3(.72,.68,.59),smoothstep(-.4,.7,band+terrain*.2));
}else if(uSurfaceStyle<17.5){
  float crater=planetFbm(sphereDir*vec3(38.0,41.0,38.0)+uSurfaceSeed*5.0);
  float albedo=planetFbm(sphereDir*vec3(12.0,17.0,12.0)+uSurfaceSeed);
  diffuseColor.rgb=mix(vec3(.12,.13,.14),vec3(.39,.37,.33),crater*.65+albedo*.35);
}else if(uSurfaceStyle<18.5){
  float haze=planetFbm(sphereDir*vec3(8.0,17.0,8.0)+uSurfaceSeed*3.0+vec3(uSurfaceTime*.002,0.0,0.0));
  float dune=planetFbm(sphereDir*vec3(24.0,7.0,24.0)+uSurfaceSeed*6.0);
  vec3 amber=mix(vec3(.30,.12,.055),vec3(.77,.39,.16),dune);
  diffuseColor.rgb=mix(amber,vec3(.92,.68,.42),haze*.48);
}else if(uSurfaceStyle<19.5){
  float frost=planetFbm(sphereDir*vec3(18.0,26.0,18.0)+uSurfaceSeed*3.0);
  float streak=pow(1.0-abs(planetNoise(sphereDir*vec3(7.0,36.0,7.0)+uSurfaceSeed)-.5)*2.0,8.0);
  diffuseColor.rgb=mix(vec3(.35,.39,.45),vec3(.86,.88,.9),frost);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.23,.28),streak*.38);
}else if(uSurfaceStyle<20.5){
  float ice=planetFbm(sphereDir*vec3(22.0,31.0,22.0)+uSurfaceSeed*4.0);
  float tigerStripe=pow(1.0-abs(planetNoise(sphereDir*vec3(35.0,5.0,35.0)+uSurfaceSeed*8.0)-.5)*2.0,9.0);
  diffuseColor.rgb=mix(vec3(.55,.62,.68),vec3(.96,.98,1.0),ice);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.25,.31),tigerStripe*.42);
}else if(uSurfaceStyle<21.5){
  float chaos=planetFbm(sphereDir*vec3(23.0,29.0,23.0)+uSurfaceSeed*3.0);
  float ridge=pow(1.0-abs(planetNoise(sphereDir*47.0+uSurfaceSeed*5.0)-.5)*2.0,6.0);
  diffuseColor.rgb=mix(vec3(.28,.30,.33),vec3(.72,.70,.65),chaos);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.79,.72),ridge*.35);
}else{
  float regolith=planetFbm(sphereDir*vec3(34.0,28.0,34.0)+uSurfaceSeed*5.0);
  float shadowedCrater=planetFbm(sphereDir*vec3(13.0,19.0,13.0)+uSurfaceSeed);
  diffuseColor.rgb=mix(vec3(.12,.12,.13),vec3(.43,.41,.38),regolith*.62+shadowedCrater*.38);
}
`);
        setUniverseUserData(material, "surfaceShader", shader);
      };
      material.customProgramCacheKey=()=>`aahana-procedural-planet-${style}-v3`;
      return new THREE.Mesh(new THREE.SphereGeometry(radius,compact?32:64,compact?24:48),material);
    };
    const planetA=makePlanet(1.18,0x65518e,0,2.4); planetA.position.set(8.0,3.5,-21); universe.add(planetA);
    const planetRing=new THREE.Mesh(new THREE.RingGeometry(1.48,2.05,96),new THREE.MeshBasicMaterial({color:0xb69bdf,transparent:true,opacity:.36,side:THREE.DoubleSide,depthWrite:false}));
    planetRing.position.copy(planetA.position); planetRing.rotation.set(1.12,.18,-.32); universe.add(planetRing);
    const planetB=makePlanet(1.7,0x285d70,1,8.1); planetB.position.set(-10,-2.8,-34); universe.add(planetB);
    const moon=makePlanet(.34,0xc0a8d9,0,13.6); moon.position.set(-7.8,-1.5,-28); universe.add(moon);

    // Two monumental foreground worlds establish scale and make the scene read as a
    // navigable planetary system rather than a sparse star wallpaper.
    const planetC = makePlanet(2.15, 0x315b70, 1, 21.4);
    planetC.position.set(-7.2, 3.7, -23.5);
    universe.add(planetC);
    const planetD = makePlanet(2.75, 0x74558e, 0, 34.8);
    planetD.position.set(9.4, -4.1, -31.5);
    universe.add(planetD);

    // Two distant worlds deliberately use different procedural surface families:
    // fractured blue ice and a dark volcanic crust cut by glowing magma fissures.
    const planetE = makePlanet(.96, 0x8bc7df, 2, 63.2);
    planetE.position.set(13.2, 6.1, -44.5);
    universe.add(planetE);
    const planetF = makePlanet(1.08, 0x8e3825, 3, 74.9);
    planetF.position.set(-14.2, -6.2, -45.5);
    universe.add(planetF);
    const moonE = makePlanet(.24, 0xc5e6ef, 2, 81.3);
    moonE.position.set(14.5, 6.5, -43.8);
    universe.add(moonE);

    // Multi-band ice-and-dust rings, tilted away from the viewer for visible depth.
    const makeRingSystem = (planet, inner, outer, tint, opacity, tilt) => {
      const group = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, compact ? 96 : 160, 4),
        new THREE.MeshStandardMaterial({
          color: tint, roughness: 1, metalness: .08, side: THREE.DoubleSide,
          transparent: true, opacity, depthWrite: false,
          emissive: tint, emissiveIntensity: .12,
        })
      );
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      const fineBand = new THREE.Mesh(
        new THREE.RingGeometry(inner + (outer-inner)*.22, inner + (outer-inner)*.31, compact ? 96 : 160),
        new THREE.MeshBasicMaterial({ color: 0xe0d2f5, transparent: true, opacity: opacity*.48, side: THREE.DoubleSide, depthWrite: false })
      );
      fineBand.rotation.x = Math.PI / 2;
      group.add(fineBand);
      group.position.copy(planet.position);
      group.rotation.set(tilt, .18, -.28);
      universe.add(group);
      return group;
    };
    const ringsC = makeRingSystem(planetC, 2.55, 4.05, 0x9ab5c7, .27, 1.18);
    const ringsD = makeRingSystem(planetD, 3.15, 5.1, 0xb99bcb, .2, .94);
    const ringsE = makeRingSystem(planetE, 1.12, 1.68, 0x9fd9ec, .24, 1.32);

    // Small moons sit at distinct depths and follow quiet orbital paths.
    const moonC = makePlanet(.42, 0xc8c0d8, 0, 42.1);
    moonC.position.set(-3.7, 4.9, -21.8);
    universe.add(moonC);
    const moonD = makePlanet(.58, 0x6c8d9c, 1, 51.7);
    moonD.position.set(6.1, -2.2, -28.2);
    universe.add(moonD);

    // Thin Fresnel-lit atmospheric rims give the worlds a planetary horizon,
    // rather than the flat, uniformly glowing appearance of coloured bubbles.
    const atmosphereVertex = "varying vec3 vNormal; varying vec3 vView; void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vNormal=normalize(normalMatrix*normal);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}";
    const makeAtmosphere = (planet, tint, scale) => {
      const material = new THREE.ShaderMaterial({
        transparent:true, side:THREE.BackSide, blending:THREE.AdditiveBlending,
        depthWrite:false,
        uniforms:{uTint:{value:new THREE.Color(tint)}},
        vertexShader:atmosphereVertex,
        fragmentShader:"varying vec3 vNormal; varying vec3 vView; uniform vec3 uTint; void main(){float rim=pow(1.0-max(dot(normalize(vNormal),normalize(vView)),0.0),3.2);float glow=smoothstep(.12,.92,rim);gl_FragColor=vec4(uTint,glow*.42);}"
      });
      const shell = new THREE.Mesh(new THREE.SphereGeometry(planet.geometry.parameters.radius*scale,compact?24:40,compact?18:30),material);
      shell.position.copy(planet.position);
      universe.add(shell);
      return shell;
    };
    const atmosphereA=makeAtmosphere(planetA,0x9e83ff,1.085);
    const atmosphereB=makeAtmosphere(planetB,0x69c8df,1.075);
    const atmosphereC=makeAtmosphere(planetC,0x75c7e8,1.065);
    const atmosphereD=makeAtmosphere(planetD,0xc4a0ef,1.055);
    const atmosphereE=makeAtmosphere(planetE,0x9adff5,1.075);
    const atmosphereF=makeAtmosphere(planetF,0xff6b37,1.045);
    setUniverseUserData(planetA, "universeName", "Violet planet");
    setUniverseUserData(planetB, "universeName", "Ocean planet");
    setUniverseUserData(moon, "universeName", "Fictional exoplanet moon");
    setUniverseUserData(planetC, "universeName", "Azure gas giant");
    setUniverseUserData(planetD, "universeName", "Violet terrestrial world");
    setUniverseUserData(moonC, "universeName", "Outer moon");
    setUniverseUserData(moonD, "universeName", "Ice moon");
    setUniverseUserData(planetE, "universeName", "Glacial ring world");
    setUniverseUserData(planetF, "universeName", "Volcanic lava world");
    setUniverseUserData(moonE, "universeName", "Glacial moon");
    [planetA,planetB,moon,planetC,planetD,moonC,moonD,planetE,planetF,moonE]
      .forEach((body) => { setUniverseUserData(body, "universeClassification", "fictional-concept"); });
    setUniverseUserData(galaxy, "universeName", "Spiral galaxy");
    setUniverseUserData(ellipticalGalaxy, "universeName", "Elliptical galaxy");
    [galaxy,ellipticalGalaxy,barredGalaxy,irregularGalaxy,
      clusterGalaxyA,clusterGalaxyB,clusterGalaxyC,clusterGalaxyD]
      .forEach((body) => { setUniverseUserData(body, "universeClassification", "scientific-illustration"); });
    // Foreground stellar systems use actual 3D emissive cores and layered coronas,
    // so important stars read differently from the distant point-star background.
    const makeStellarBody = (radius, coreColor, haloColor, position) => {
      const group = new THREE.Group();
      group.position.set(...position);
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(radius, compact ? 24 : 40, compact ? 18 : 32),
        new THREE.MeshBasicMaterial({ color: coreColor, toneMapped: false })
      );
      const corona = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.8, compact ? 20 : 32, compact ? 16 : 24),
        new THREE.MeshBasicMaterial({
          color: haloColor, transparent: true, opacity: .16,
          side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
          toneMapped: false,
        })
      );
      const innerGlow = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.22, compact ? 20 : 32, compact ? 16 : 24),
        new THREE.MeshBasicMaterial({
          color: haloColor, transparent: true, opacity: .24,
          side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
          toneMapped: false,
        })
      );
      group.add(core, corona, innerGlow);
      universe.add(group);
      return { group, core, corona, innerGlow };
    };
    const binarySystem = new THREE.Group();
    binarySystem.position.set(1.5, 7.2, -29);
    universe.add(binarySystem);
    const binaryStarA = makeStellarBody(.43, 0xffe5b5, 0xffb65c, [0, 0, 0]);
    const binaryStarB = makeStellarBody(.31, 0xb9e5ff, 0x63bfff, [0, 0, 0]);
    binarySystem.add(binaryStarA.group, binaryStarB.group);
    // Schematic binary: two stars orbit their shared barycentre. The chosen
    // masses/elements are illustrative, not a claim about a named system.
    const binaryMassA = 1.2;
    const binaryMassB = .85;
    const binaryOrbitElements = {
      semiMajorAxis:1.8,eccentricity:.22,inclination:.2,
      ascendingNode:.5,argumentOfPeriapsis:.7,
    };
    const binaryPeriodYears = Math.sqrt(binaryOrbitElements.semiMajorAxis**3/(binaryMassA+binaryMassB));
    const binaryMeanMotion = (Math.PI*2/binaryPeriodYears)*.001;
    const blueGiant = makeStellarBody(.62, 0xb9dcff, 0x4d9dff, [-13.2, 5.4, -36]);
    const redGiant = makeStellarBody(.78, 0xffbd86, 0xff5b35, [14.4, -1.8, -40]);

    setUniverseUserData(binaryStarA.core, "universeName", "Binary system — golden companion");
    setUniverseUserData(binaryStarA.core, "universeClassification", "illustrative-binary-star");
    setUniverseUserData(binaryStarB.core, "universeClassification", "illustrative-binary-star");
    setUniverseUserData(binaryStarB.core, "universeName", "Binary system — blue companion");
    setUniverseUserData(binaryStarA.core, "universeClassification", "scientific-illustration");
    setUniverseUserData(binaryStarB.core, "universeClassification", "scientific-illustration");
    setUniverseUserData(blueGiant.core, "universeName", "Blue giant star");
    setUniverseUserData(blueGiant.core, "universeClassification", "scientific-illustration");
    setUniverseUserData(redGiant.core, "universeName", "Red giant star");
    setUniverseUserData(redGiant.core, "universeClassification", "scientific-illustration");

    // A pulsar: compact neutron-star-inspired core with opposed rotating beams.
    const pulsar = new THREE.Group();
    pulsar.position.set(-17.2, -3.4, -62);
    universe.add(pulsar);
    const pulsarCore = new THREE.Mesh(new THREE.SphereGeometry(.34, compact ? 20 : 32, compact ? 16 : 24),
      new THREE.MeshBasicMaterial({ color: 0xc9f4ff, toneMapped: false }));
    pulsar.add(pulsarCore);
    const pulsarBeamMaterial = new THREE.MeshBasicMaterial({ color: 0x75dfff, transparent: true, opacity: .22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const pulsarBeamA = new THREE.Mesh(new THREE.ConeGeometry(.22, 7.5, compact ? 12 : 20, 1, true), pulsarBeamMaterial);
    const pulsarBeamB = pulsarBeamA.clone();
    pulsarBeamA.position.y = 3.9;
    pulsarBeamB.position.y = -3.9;
    // Magnetic poles are tilted relative to the spin axis to create a lighthouse sweep.
    pulsarBeamA.rotation.x = .28;
    pulsarBeamB.rotation.x = Math.PI + .28;
    pulsar.add(pulsarBeamA, pulsarBeamB);
    setUniverseUserData(pulsar, "universeName", "Pulsar");
    setUniverseUserData(pulsar, "universeClassification", "scientific-illustration");

    // Quasar nucleus and bipolar jets, rendered as a distant active galactic nucleus.
    const quasar = new THREE.Group();
    quasar.position.set(16.2, 8.2, -82);
    universe.add(quasar);
    const quasarCore = new THREE.Mesh(new THREE.SphereGeometry(.52, compact ? 20 : 32, compact ? 16 : 24),
      new THREE.MeshBasicMaterial({ color: 0xffe0b0, toneMapped: false }));
    const quasarDisk = new THREE.Mesh(new THREE.TorusGeometry(1.05, .18, 10, compact ? 64 : 100),
      new THREE.MeshBasicMaterial({ color: 0xffa45c, transparent: true, opacity: .62, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    quasarDisk.rotation.x = 1.15;
    const jetMaterial = new THREE.MeshBasicMaterial({ color: 0x8bc9ff, transparent: true, opacity: .2, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const quasarJetA = new THREE.Mesh(new THREE.ConeGeometry(.3, 9, 16, 1, true), jetMaterial);
    const quasarJetB = quasarJetA.clone();
    quasarJetA.position.y = 4.8;
    quasarJetB.position.y = -4.8;
    quasarJetB.rotation.z = Math.PI;
    quasar.add(quasarCore, quasarDisk, quasarJetA, quasarJetB);
    setUniverseUserData(quasar, "universeClassification", "scientific-illustration");

    // Expanding supernova remnant: layered shell and shock-front ring.
    const supernova = new THREE.Group();
    supernova.position.set(-18.2, 9.5, -78);
    universe.add(supernova);
    const supernovaCore = new THREE.Mesh(new THREE.SphereGeometry(.26, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe5bd, toneMapped: false }));
    const supernovaShellMaterial = new THREE.MeshBasicMaterial({ color: 0xff9867, transparent: true, opacity: .16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true });
    const supernovaShell = new THREE.Mesh(new THREE.SphereGeometry(1.7, compact ? 18 : 28, compact ? 14 : 20), supernovaShellMaterial);
    const supernovaShock = new THREE.Mesh(new THREE.TorusGeometry(1.65, .035, 6, compact ? 56 : 88),
      new THREE.MeshBasicMaterial({ color: 0xffc28c, transparent: true, opacity: .36, blending: THREE.AdditiveBlending, depthWrite: false }));
    supernovaShock.rotation.x = 1.05;
    supernova.add(supernovaCore, supernovaShell, supernovaShock);
    setUniverseUserData(supernova, "universeClassification", "scientific-illustration");

    // Solar-flare arcs around the blue giant; these are visual coronal loops.
    const solarFlareLoops = [];
    [0, 1, 2].forEach((index) => {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(.92 + index * .16, .018 + index * .004, 5, compact ? 48 : 72, Math.PI * 1.38),
        new THREE.MeshBasicMaterial({ color: index === 1 ? 0xffd18b : 0x9bcfff, transparent: true, opacity: .38 - index * .06, blending: THREE.AdditiveBlending, depthWrite: false }));
      loop.rotation.set(.55 + index * .48, index * 1.1, index * .72);
      blueGiant.group.add(loop);
      solarFlareLoops.push(loop);
    });

    // Scientifically referenced Solar System. Distances and body sizes are
    // deliberately compressed/exaggerated for composition; the underlying
    // ephemeris, orbital ordering, eccentricities, inclinations and periods
    // remain sourced from JPL. This is not a scale model.
    const remoteSystem = new THREE.Group();
    remoteSystem.position.set(0, -8.5, -66);
    remoteSystem.scale.setScalar(.82);
    universe.add(remoteSystem);
    const solarEpochJulianDate = 2440587.5 + Date.now() / 86400000;
    // Visual time is accelerated: .12 simulated orbital days and .03 spin days per real second.
    const solarOrbitalDaysPerSecond = .12;
    const solarRotationDaysPerSecond = .03;
    const remoteStar = makeStellarBody(.72, 0xffedc2, 0xffa34f, [0, 0, 0]);
    remoteSystem.add(remoteStar.group);
    setUniverseUserData(remoteStar.core, "universeName", "Sun");
    setUniverseUserData(remoteStar.core, "universeClassification", "real-object");

    const solarScenePosition = (position, scale) => new THREE.Vector3(
      position.x * scale, position.z * scale, position.y * scale,
    );
    const solarStyle = Object.freeze({
      Mercury:6, Venus:7, Earth:8, Mars:9,
      Jupiter:10, Saturn:11, Uranus:12, Neptune:13,
    });
    const solarTint = Object.freeze({
      Mercury:0x99958e, Venus:0xd8bd8d, Earth:0x3d78b9, Mars:0xb65e43,
      Jupiter:0xc9a77e, Saturn:0xd5c08e, Uranus:0x8dcbd0, Neptune:0x315dba,
    });
    const solarPlanetEntries = [];
    const addSolarOrbitGuide = (planet, orbitScale, elements) => {
      const segments = compact ? 96 : 160;
      const points = Array.from({ length: segments }, (_, index) => {
        const elapsedDays = (Math.PI*2/elements.meanMotionRadiansPerDay) * index / segments;
        return solarScenePosition(
          getSolarSystemPlanetPosition(planet.name, solarEpochJulianDate, elapsedDays),
          orbitScale,
        );
      });
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const guide = new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({
        color: planet.name === "Earth" ? 0x8eb8e8 : 0x8290a8,
        transparent: true, opacity: planet.name === "Earth" ? .3 : .17,
        depthWrite: false,
      }));
      remoteSystem.add(guide);
    };

    SOLAR_SYSTEM_PLANETS.forEach((planet) => {
      const elements = getSolarSystemPlanetElements(planet.name, solarEpochJulianDate);
      // Nonlinear AU compression keeps the outer planets visible while preserving
      // the correct order, eccentricity and inclination of every orbit.
      const visualSemiMajorAxis = 1.1 + Math.sqrt(planet.semiMajorAxisAu) * 1.45;
      const orbitScale = visualSemiMajorAxis / elements.semiMajorAxis;
      addSolarOrbitGuide(planet, orbitScale, elements);

      const visualRadius = Math.max(
        .055,
        .09 * Math.pow(planet.meanRadiusKm / 6371.0084, .55),
      );
      const position = solarScenePosition(
        getSolarSystemPlanetPosition(planet.name, solarEpochJulianDate),
        orbitScale,
      );
      const orbitalFrame = new THREE.Group();
      orbitalFrame.position.copy(position);
      const inclination = elements.inclination;
      const node = elements.ascendingNode;
      const orbitalNormal = new THREE.Vector3(
        Math.sin(node) * Math.sin(inclination),
        Math.cos(inclination),
        -Math.cos(node) * Math.sin(inclination),
      ).normalize();
      orbitalFrame.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), orbitalNormal);
      remoteSystem.add(orbitalFrame);

      const axialFrame = new THREE.Group();
      axialFrame.rotation.z = planet.axialTiltDeg * Math.PI / 180;
      orbitalFrame.add(axialFrame);
      const mesh = makePlanet(visualRadius, solarTint[planet.name], solarStyle[planet.name], 101 + solarPlanetEntries.length * 13);
      setUniverseUserData(mesh, "universeName", planet.name);
      setUniverseUserData(mesh, "universeClassification", "real-solar-system-planet");
      setUniverseUserData(mesh, "physicalRadiusKm", planet.meanRadiusKm);
      setUniverseUserData(mesh, "siderealRotationPeriodDays", planet.rotationPeriodDays);
      setUniverseUserData(mesh, "orbitalPeriodDays", planet.orbitalPeriodDays);
      setUniverseUserData(mesh, "orbitalSemiMajorAxisAu", planet.semiMajorAxisAu);
      setUniverseUserData(mesh, "visualScaleNote", "Planet radii and orbital distances are exaggerated/compressed for legibility.");
      setUniverseUserData(mesh, "axialTiltNote", "Axial-tilt magnitude is represented); pole longitude is schematic.";
      axialFrame.add(mesh);

      const ringBands = planet.name === "Saturn"
        ? [
            [1.14,1.24,.1,0x786d5d],  // D ring
            [1.24,1.52,.2,0xb8a98e],  // C ring
            [1.53,1.94,.48,0xe2d3b5], // B ring
            [2.02,2.27,.32,0xcbb996], // A ring; Cassini Division left open
            [2.30,2.35,.18,0xa99a7f], // F ring
            [2.82,3.05,.025,0x988b77],// G ring
            [3.1,8.0,.012,0x9c927f], // diffuse E-ring region
          ]
        : planet.name === "Jupiter"
          ? [[1.35,1.72,.055,0xb7a995],[1.8,2.94,.018,0x9b927f]]
          : planet.name === "Uranus"
            ? [[1.45,1.55,.045,0x687b83],[1.63,1.91,.12,0x81949a],[1.96,2.01,.2,0x596b72]]
            : planet.name === "Neptune"
              ? [
                  [1.65,1.73,.025,0x8393a7], // Galle
                  [2.14,2.16,.11,0x7d8ca0],  // Le Verrier
                  [2.08,2.22,.025,0x8896a7], // Lassell
                  [2.30,2.33,.02,0x8291a4],  // Arago
                  [2.535,2.548,.08,0x9ba8b9],// Adams ring
                ]
              : [];
      ringBands.forEach(([inner,outer,opacity,tint]) => {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(visualRadius*inner,visualRadius*outer,compact?72:128),
          new THREE.MeshStandardMaterial({
            color:tint,roughness:.98,metalness:0,
            transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,
          }),
        );
        ring.rotation.x=Math.PI/2;
        axialFrame.add(ring);
      });
      if (planet.name === "Neptune") {
        // Adams-ring arcs are shown schematically: their orbital radius is
        // catalogued, but these segment longitudes are not a live ephemeris.
        const arcStarts = [.12,1.35,2.7,4.45,5.25];
        const arcLengths = [.22,.3,.34,.2,.24];
        arcStarts.forEach((startAngle,index) => {
          const arc = new THREE.Mesh(
            new THREE.RingGeometry(visualRadius*2.536,visualRadius*2.548,48,1,startAngle,arcLengths[index]),
            new THREE.MeshBasicMaterial({color:0xc6d0dc,transparent:true,opacity:.2,side:THREE.DoubleSide,depthWrite:false}),
          );
          arc.rotation.x=Math.PI/2;
          axialFrame.add(arc);
        });
      }

      solarPlanetEntries.push({ planet, mesh, orbitalFrame, axialFrame, orbitScale, visualRadius });
    });

    // Earth's Moon is shown as a companion. Its orbital path and the entire
    // scene's distance/size scales are illustrative, not a literal scale model.
    const earthEntry = solarPlanetEntries.find(({ planet }) => planet.name === "Earth");
    // JPL mean lunar elements are ecliptic-frame parameters at J2000.
    // Their source explicitly warns against using them as a precision ephemeris.
    // Distances are compressed to fit the deliberately non-scale scene.
    const moonVisualScalePerKm = earthEntry.visualRadius / earthEntry.planet.meanRadiusKm;
    const moonToScene = (position) => new THREE.Vector3(
      position.x*moonVisualScalePerKm,
      position.z*moonVisualScalePerKm,
      position.y*moonVisualScalePerKm,
    );
    const solarMoonOrbit = new THREE.Group();
    solarMoonOrbit.position.copy(earthEntry.orbitalFrame.position);
    remoteSystem.add(solarMoonOrbit);
    const moonPath = Array.from({length:compact?96:144},(_,index)=>moonToScene(
      getMoonMeanPosition(
        solarEpochJulianDate,
        MOON_MEAN_ELEMENTS.orbitalPeriodDays*index/(compact?96:144),
      ),
    ));
    const moonPathGeometry = new THREE.BufferGeometry().setFromPoints(moonPath);
    solarMoonOrbit.add(new THREE.LineLoop(moonPathGeometry,new THREE.LineBasicMaterial({
      color:0xaeb9c8,transparent:true,opacity:.22,depthWrite:false,
    })));
    const solarMoon = makePlanet(
      .09*(MOON_MEAN_ELEMENTS.meanRadiusKm/6371.0084),0x999a9d,6,219,
    );
    setUniverseUserData(solarMoon, "universeName", "Moon");
    setUniverseUserData(solarMoon, "universeClassification", "real-natural-satellite");
    setUniverseUserData(solarMoon, "visualScaleNote", "Lunar orbit is compressed for legibility); mean elements are illustrative, not a Horizons ephemeris.";
    solarMoonOrbit.add(solarMoon);
    const initialMoonPosition = moonToScene(getMoonMeanPosition(solarEpochJulianDate));
    // JPL's planetary Earth row is the Earth–Moon barycentre. Offset the
    // rendered Earth centre by the GM mass ratio so the Moon remains geocentric.
    const earthMoonMassRatio = EARTH_MOON_GM_RATIO;
    earthEntry.orbitalFrame.position.addScaledVector(initialMoonPosition,-earthMoonMassRatio);
    solarMoonOrbit.position.copy(earthEntry.orbitalFrame.position);
    solarMoon.position.copy(initialMoonPosition);

    // Selected named moons use JPL fitted mean elements. Their local Laplace/equatorial
    // reference planes are attached to the parent spin frame for a readable illustration;
    // this is not a substitute for a full pole/precession transform or Horizons.
    const renderedSatelliteEntries = [];

    PLANETARY_SATELLITE_MEAN_ELEMENTS.forEach((satellite,index)=>{
      const parentEntry=solarPlanetEntries.find(({planet})=>planet.name===satellite.parent);
      if(!parentEntry) return;
      const scale=parentEntry.visualRadius/parentEntry.planet.meanRadiusKm;
      const satellitePosition=(days)=> {
        const p=getPlanetarySatellitePosition(satellite.name,solarEpochJulianDate,days);
        return new THREE.Vector3(p.x*scale,p.z*scale,p.y*scale);
      };
      const orbitPoints=Array.from({length:compact?64:96},(_,i)=>satellitePosition(satellite.period*i/(compact?64:96)));
      const orbitGeometry=new THREE.BufferGeometry().setFromPoints(orbitPoints);
      const orbitLine=new THREE.LineLoop(orbitGeometry,new THREE.LineBasicMaterial({
        color:0x9caec2,transparent:true,opacity:.18,depthWrite:false,
      }));
      parentEntry.axialFrame.add(orbitLine);
      const radius=Math.max(.018,.09*Math.pow(satellite.radius/6371.0084,.55));
      const satelliteSurfaceStyle = ({Io:14,Europa:15,Ganymede:16,Callisto:17,Titan:18,Triton:19,Enceladus:20,Miranda:21,Phobos:22,Deimos:22,Amalthea:22,Thebe:22,Adrastea:22,Metis:22,Janus:22,Epimetheus:22,Prometheus:22,Pandora:22,Pan:22,Naiad:22,Thalassa:22,Despina:22,Galatea:22,Larissa:22,Proteus:17,Hippocamp:22})[satellite.name] ?? 15;
      const satelliteTint = ({Io:0xd3a33f,Europa:0xb9d0dc,Ganymede:0x9b9a91,Callisto:0x665e56,Titan:0xd28a4b,Triton:0x9da7b5,Enceladus:0xe0e7ed,Miranda:0x9e9b94,Phobos:0x827b73,Deimos:0x77736d,Amalthea:0x9a6c4b,Thebe:0x8e4c36,Adrastea:0x8c8175,Metis:0x9a8270,Janus:0xaaa69c,Epimetheus:0x9e978a,Prometheus:0xa89c8a,Pandora:0x9c9587,Pan:0x8f826f,Naiad:0x777c83,Thalassa:0x7c8288,Despina:0x777d84,Galatea:0x858a8e,Larissa:0x777b80,Proteus:0x56575a,Hippocamp:0x777b80})[satellite.name] ?? 0xaaa7a0;
      const mesh=makePlanet(radius,satelliteTint,satelliteSurfaceStyle,401+index*7);
      mesh.position.copy(satellitePosition(0));
      setUniverseUserData(mesh, "universeName", satellite.name);
      setUniverseUserData(mesh, "universeClassification", "real-natural-satellite");
      setUniverseUserData(mesh, "parentPlanet", satellite.parent);
      setUniverseUserData(mesh, "meanOrbitReferenceFrame", satellite.frame);
      setUniverseUserData(mesh, "meanOrbitalPeriodDays", satellite.period);
      setUniverseUserData(mesh, "physicalMeanRadiusKm", satellite.radius);
      setUniverseUserData(mesh, "meanRadiusSource", satellite.radiusQuality==="estimated"?"published estimate":"JPL SSD physical parameters");
      setUniverseUserData(mesh, "visualScaleNote", "Satellite orbit and radius are exaggerated/compressed for legibility); mean elements are not a live ephemeris.";
      parentEntry.axialFrame.add(mesh);
      renderedSatelliteEntries.push({satellite,mesh,positionAt:satellitePosition});
    });

    const selectableObjects = [
      planetA, planetB, moon, planetC, planetD, moonC, moonD, planetE, planetF, moonE,
      ...solarPlanetEntries.map(({ mesh }) => mesh), solarMoon, ...renderedSatelliteEntries.map(({mesh})=>mesh), galaxy, ellipticalGalaxy, barredGalaxy, irregularGalaxy,
      clusterGalaxyA, clusterGalaxyB, clusterGalaxyC, clusterGalaxyD,
      binaryStarA.core, binaryStarB.core, blueGiant.core, redGiant.core, remoteStar.core,
      pulsarCore, quasarCore, supernovaCore,
    ];

    setUniverseUserData(pulsarCore, "universeName", "Pulsar — rotating neutron star");
    setUniverseUserData(pulsarCore, "universeClassification", "illustrative-pulsar");
    setUniverseUserData(quasarCore, "universeName", "Quasar — active galactic nucleus");
    setUniverseUserData(quasarCore, "universeClassification", "illustrative-quasar");
    setUniverseUserData(supernovaCore, "universeName", "Supernova remnant");
    setUniverseUserData(supernovaCore, "universeClassification", "illustrative-supernova-remnant");
    // Give every raycast target a stable, meaningful name so selection never
    // falls back to the unhelpful generic "Celestial object" label.
    const selectableNames = [
      [planetA, "Planet A — inner rocky world"],
      [planetB, "Planet B — ringed gas giant"],
      [moon, "Moon — inner system"],
      [planetC, "Planet C — blue world"],
      [planetD, "Planet D — outer rocky world"],
      [moonC, "Moon C — outer system"],
      [moonD, "Moon D — outer system"],
      [planetE, "Planet E — ringed world"],
      [planetF, "Planet F — distant world"],
      [moonE, "Moon E — ringed planet satellite"],
      [galaxy, "Spiral galaxy"],
      [ellipticalGalaxy, "Elliptical galaxy"],
      [barredGalaxy, "Barred spiral galaxy"],
      [irregularGalaxy, "Irregular galaxy"],
      [clusterGalaxyA, "Galaxy cluster — spiral member"],
      [clusterGalaxyB, "Galaxy cluster — irregular member"],
      [clusterGalaxyC, "Galaxy cluster — barred member"],
      [clusterGalaxyD, "Galaxy cluster — dwarf member"],
      [binaryStarA.core, "Binary system — blue star"],
      [binaryStarB.core, "Binary system — red star"],
      [blueGiant.core, "Blue giant star with solar-flare loops"],
      [redGiant.core, "Red giant star"],
    ];
    selectableNames.forEach(([object, name]) => {
      if (!object.userData.universeName) setUniverseUserData(object, "universeName", name);
    });

    // A sparse synthetic starfield uses a stellar-magnitude-like distribution:
    // it is a depth/lighting layer, not a coordinate-accurate star catalogue.
    const starLayers = [];
    const addStarLayer = (count, depth, spread, size, opacity) => {
      const catalog = createStarfieldLayerData({
        count,
        depth,
        spread,
        size,
        seed: 314159 + Math.abs(Math.round(depth * 1000)),
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(catalog.positions, 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(catalog.colors, 3));
      geometry.setAttribute("aSize", new THREE.BufferAttribute(catalog.sizes, 1));
      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: opacity },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uDepth: { value: depth },
          uSpeed: { value: 0.32 + Math.abs(depth) * 0.0065 },
          uRadialMotion: { value: 0 },
          uInnerRadius: { value: 0 },
          uBandWidth: { value: 25 },
        },
        vertexShader: "attribute float aSize; varying vec3 vColor; varying float vTwinkle; varying float vBright; uniform float uTime; uniform float uPixelRatio; uniform float uDepth; uniform float uSpeed; uniform float uRadialMotion; uniform float uInnerRadius; uniform float uBandWidth; void main(){vColor=color;vec3 movingPosition=position;if(uRadialMotion>.5){float baseRadius=max(0.001,length(position));float radialDistance=uInnerRadius+mod((baseRadius-uInnerRadius)-uTime*uSpeed,uBandWidth);movingPosition=normalize(position)*radialDistance;}else{float travel=mod((uDepth-position.z)-uTime*uSpeed,25.0);movingPosition.z=uDepth-travel;}vec4 mv=modelViewMatrix*vec4(movingPosition,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uPixelRatio*(190.0/max(1.0,-mv.z)),1.0,8.5);float phase=position.x*3.7+position.y*5.1+position.z*1.9;vTwinkle=.72+.28*sin(uTime*(.55+fract(abs(position.x*7.13))*1.7)+phase);vBright=clamp(aSize*.42,0.0,1.0);}",
        fragmentShader: "varying vec3 vColor; varying float vTwinkle; varying float vBright; uniform float uOpacity; void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float halo=exp(-d*d*17.0)*(1.0-smoothstep(.22,.48,d));float core=1.0-smoothstep(.015,.13,d);float spikeX=exp(-abs(p.x)*74.0)*exp(-abs(p.y)*9.0);float spikeY=exp(-abs(p.y)*74.0)*exp(-abs(p.x)*9.0);float diffraction=(spikeX+spikeY)*vBright*.22;float alpha=(halo*.34+core*.72+diffraction)*uOpacity*vTwinkle;gl_FragColor=vec4(vColor*(1.0+vBright*.3),alpha);}",
      });
      const points = new THREE.Points(geometry, material);
      setUniverseUserData(points, "universeClassification", "synthetic-starfield");
      universe.add(points);
      starLayers.push({ points, material, depth });
    };
    addStarLayer(compact ? 760 : 1480, -9, 58, compact ? 1.55 : 1.8, 0.78);
    addStarLayer(compact ? 440 : 820, -25, 76, compact ? 1.15 : 1.3, 0.58);
    addStarLayer(compact ? 220 : 420, -48, 100, compact ? 0.95 : 1.05, 0.38);
    addStarLayer(compact ? 110 : 220, -76, 118, compact ? 0.78 : 0.88, 0.28);

    // A true surrounding star shell keeps the sky populated through a full 360° turn.
    // Radial inward motion creates the sensation of travelling through the star field.
    const surroundingCatalog = createSurroundingStarfieldData({
      count: compact ? 520 : 1320,
      innerRadius: 28,
      outerRadius: 96,
      size: compact ? 0.9 : 1.05,
      seed: 8675309,
    });
    const surroundingGeometry = new THREE.BufferGeometry();
    surroundingGeometry.setAttribute("position", new THREE.BufferAttribute(surroundingCatalog.positions, 3));
    surroundingGeometry.setAttribute("color", new THREE.BufferAttribute(surroundingCatalog.colors, 3));
    surroundingGeometry.setAttribute("aSize", new THREE.BufferAttribute(surroundingCatalog.sizes, 1));
    const surroundingMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.62 },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uDepth: { value: 0 },
        uSpeed: { value: 2.4 },
        uRadialMotion: { value: 1 },
        uInnerRadius: { value: surroundingCatalog.innerRadius },
        uBandWidth: { value: surroundingCatalog.outerRadius - surroundingCatalog.innerRadius },
      },
      vertexShader: "attribute float aSize; varying vec3 vColor; varying float vTwinkle; varying float vBright; uniform float uTime; uniform float uPixelRatio; uniform float uDepth; uniform float uSpeed; uniform float uRadialMotion; uniform float uInnerRadius; uniform float uBandWidth; void main(){vColor=color;vec3 movingPosition=position;if(uRadialMotion>.5){float baseRadius=max(0.001,length(position));float radialDistance=uInnerRadius+mod((baseRadius-uInnerRadius)-uTime*uSpeed,uBandWidth);movingPosition=normalize(position)*radialDistance;}else{float travel=mod((uDepth-position.z)-uTime*uSpeed,25.0);movingPosition.z=uDepth-travel;}vec4 mv=modelViewMatrix*vec4(movingPosition,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uPixelRatio*(190.0/max(1.0,-mv.z)),1.0,8.5);float phase=position.x*3.7+position.y*5.1+position.z*1.9;vTwinkle=.72+.28*sin(uTime*(.55+fract(abs(position.x*7.13))*1.7)+phase);vBright=clamp(aSize*.42,0.0,1.0);}",
      fragmentShader: "varying vec3 vColor; varying float vTwinkle; varying float vBright; uniform float uOpacity; void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float halo=exp(-d*d*17.0)*(1.0-smoothstep(.22,.48,d));float core=1.0-smoothstep(.015,.13,d);float spikeX=exp(-abs(p.x)*74.0)*exp(-abs(p.y)*9.0);float spikeY=exp(-abs(p.y)*74.0)*exp(-abs(p.x)*9.0);float diffraction=(spikeX+spikeY)*vBright*.22;float alpha=(halo*.34+core*.72+diffraction)*uOpacity*vTwinkle;gl_FragColor=vec4(vColor*(1.0+vBright*.3),alpha);}",
    });
    const surroundingStars = new THREE.Points(surroundingGeometry, surroundingMaterial);
    surroundingStars.position.set(0, 1.3, -5.5);
    surroundingStars.frustumCulled = false;
    setUniverseUserData(surroundingStars, "universeClassification", "synthetic-surrounding-starfield");
    universe.add(surroundingStars);

    // A restrained volumetric dust field fills the gaps between star layers.
    // One point-cloud draw call adds depth without creating hundreds of meshes.
    const dustField = createCosmicDustField({
      count: compact ? 160 : 360,
      seed: 271828,
      spread: 78,
      depth: -31,
    });
    setUniverseUserData(dustField, "universeClassification", "synthetic-cosmic-dust");
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustField.positions, 3));
    dustGeometry.setAttribute("aSize", new THREE.BufferAttribute(dustField.sizes, 1));
    dustGeometry.setAttribute("aTint", new THREE.BufferAttribute(dustField.colors, 3));
    const dustMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() } },
      vertexShader: `attribute float aSize;
        attribute vec3 aTint;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vTint;
        varying float vPulse;
        void main() {
          vec3 drift = position;
          drift.x += sin(uTime * .055 + position.y * .12) * .12;
          drift.y += cos(uTime * .04 + position.x * .08) * .08;
          vec4 mv = modelViewMatrix * vec4(drift, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelRatio * (128.0 / max(1.0, -mv.z)), 1.0, 10.0);
          vTint = aTint;
          vPulse = .72 + .28 * sin(uTime * .22 + position.x * .17 + position.z * .09);
        }`,
      fragmentShader: `varying vec3 vTint;
        varying float vPulse;
        void main() {
          vec2 p = gl_PointCoord - .5;
          float r = dot(p, p);
          float haze = exp(-r * 18.0) * (1.0 - smoothstep(.16, .25, r));
          float core = exp(-r * 72.0) * .22;
          float alpha = (haze * .16 + core) * vPulse;
          gl_FragColor = vec4(vTint, alpha);
        }`,
    });
    const cosmicDust = new THREE.Points(dustGeometry, dustMaterial);
    cosmicDust.frustumCulled = false;
    universe.add(cosmicDust);

    // Small, widely spaced constellations add scale without filling the whole viewport.
    const clusterPositions=[];
    for(let c=0;c<4;c++){const cx=(c-1.5)*8.2,cy=Math.sin(c*2.1)*4.2,cz=-22-c*8;for(let i=0;i<36;i++){const a=i*2.39996,r=Math.sqrt(i/95)*(1.1+(c%2)*.5);clusterPositions.push(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.7,cz+(i%7)*.09);}}
    const clusterGeometry=new THREE.BufferGeometry(); clusterGeometry.setAttribute("position",new THREE.Float32BufferAttribute(clusterPositions,3));
    const clusters=new THREE.Points(clusterGeometry,new THREE.PointsMaterial({color:0xd9c7ff,size:compact?.035:.045,transparent:true,opacity:.28,depthWrite:false}));
    universe.add(clusters);

    // Three restrained comet passes add scale and motion to the deep field.
    // Each uses a tiny emissive head and a tapered, low-opacity trail.
    const comets = Array.from({ length: 3 }, (_, index) => {
      const comet = new THREE.Group();
      setUniverseUserData(comet, "universeClassification", "schematic-comet");
      comet.userData.orbit = {
        radiusX: 9 + index * 3.2,
        radiusY: 3.8 + index * 1.15,
        depth: -17 - index * 9,
        phase: index * 2.17,
      };
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(.055 + index * .012, 10, 8),
        new THREE.MeshBasicMaterial({
          color: index === 1 ? 0xa9e7f2 : 0xe5d8ff,
          transparent: true,
          opacity: .92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const trailGeometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-3.8, 0, 0),
        new THREE.Vector3(-2.7, 0, 0),
        new THREE.Vector3(-1.6, 0, 0),
        new THREE.Vector3(-.65, 0, 0),
        new THREE.Vector3(-.12, 0, 0),
      ]);
      const trail = new THREE.Line(
        trailGeometry,
        new THREE.LineBasicMaterial({
          color: index === 1 ? 0x6fbacb : 0x9f85d8,
          transparent: true,
          opacity: .32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      comet.add(trail, head);
      universe.add(comet);
      return comet;
    });


    // Large-scale cosmic web: faint filaments connect distant galaxy-cluster nodes.
    // This is an artistic visualization of observed large-scale structure, not a literal map.
    const cosmicWeb = new THREE.Group();
    universe.add(cosmicWeb);
    const filamentMaterial = new THREE.MeshBasicMaterial({
      color: 0x9a82d8, transparent: true, opacity: compact ? 0.12 : 0.17,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const filamentPaths = [
      [[-18,7,-58],[-12,5,-54],[-7,3,-52],[0,1,-50],[8,4,-53],[15,7,-58],[21,8,-62]],
      [[-18,7,-58],[-16,1,-55],[-12,-5,-56],[-7,-9,-60]],
      [[-7,3,-52],[-5,-2,-57],[-2,-7,-62],[4,-10,-66]],
      [[0,1,-50],[4,0,-55],[9,-2,-60],[14,-5,-65],[19,-8,-70]],
      [[8,4,-53],[9,9,-59],[13,12,-65],[18,13,-72]],
      [[-12,-5,-56],[-6,-4,-63],[0,-3,-68],[7,-1,-73]],
      [[-2,-7,-62],[2,-3,-68],[6,2,-73],[10,7,-78]],
    ];
    filamentPaths.forEach((path) => {
      const curve = new THREE.CatmullRomCurve3(path.map(([x,y,z]) => new THREE.Vector3(x,y,z)));
      const filament = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, compact ? 0.025 : 0.032, 5, false), filamentMaterial);
      cosmicWeb.add(filament);
    });
    const clusterNodePositions = [
      [-18,7,-58],[-7,3,-52],[0,1,-50],[8,4,-53],[15,7,-58],
      [-12,-5,-56],[-2,-7,-62],[7,-1,-73],[18,13,-72],[19,-8,-70],
    ];
    const nodeGeometry = new THREE.BufferGeometry();
    nodeGeometry.setAttribute("position", new THREE.Float32BufferAttribute(clusterNodePositions.flat(), 3));
    // Cluster centres are pin-point stars, not large glowing beads.
    const nodeMaterial = new THREE.PointsMaterial({
      color: 0xe9ddff, size: compact ? 0.025 : 0.035, transparent: true,
      opacity: 0.62, sizeAttenuation: true, depthWrite: false,
    });
    const clusterNodes = new THREE.Points(nodeGeometry, nodeMaterial);
    cosmicWeb.add(clusterNodes);

    // A distant black hole with a hot, tilted accretion disk anchors the far field.
    const blackHole = new THREE.Group();
    blackHole.position.set(1.8, -5.8, -49);
    universe.add(blackHole);
    const eventHorizon = new THREE.Mesh(
      new THREE.SphereGeometry(1.28, compact ? 32 : 56, compact ? 24 : 40),
      new THREE.MeshBasicMaterial({ color: 0x020107 })
    );
    blackHole.add(eventHorizon);
    const diskMaterial = new THREE.MeshBasicMaterial({
      color: 0xb58aff, transparent: true, opacity: .72,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const disk = new THREE.Mesh(new THREE.TorusGeometry(2.05, .34, 12, compact ? 80 : 144), diskMaterial);
    disk.rotation.set(1.18, .12, -.2);
    blackHole.add(disk);
    const innerDisk = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, .12, 10, compact ? 72 : 120),
      new THREE.MeshBasicMaterial({ color: 0xf0c4ff, transparent: true, opacity: .58, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    innerDisk.rotation.copy(disk.rotation);
    blackHole.add(innerDisk);
    const lensHalo = new THREE.Mesh(
      new THREE.SphereGeometry(1.48, compact ? 24 : 40, compact ? 18 : 28),
      new THREE.MeshBasicMaterial({ color: 0x5b3b91, transparent: true, opacity: .16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    blackHole.add(lensHalo);

    // A restrained asteroid belt gives the ringed system a physical scale cue.
    const asteroidField = new THREE.Group();
    setUniverseUserData(asteroidField, "universeClassification", "synthetic-asteroid-belt");
    asteroidField.position.copy(planetC.position);
    universe.add(asteroidField);
    const asteroidGeometry = new THREE.DodecahedronGeometry(.055, 0);
    const asteroidMaterial = new THREE.MeshStandardMaterial({ color: 0x93879f, roughness: 1, metalness: .12 });
    const asteroidCount = compact ? 90 : 170;
    const asteroids = new THREE.InstancedMesh(asteroidGeometry, asteroidMaterial, asteroidCount);
    const asteroidDummy = new THREE.Object3D();
    for (let i = 0; i < asteroidCount; i++) {
      const angle = i / asteroidCount * Math.PI * 2;
      const radius = 4.55 + Math.sin(i * 12.71) * .42;
      asteroidDummy.position.set(Math.cos(angle) * radius, Math.sin(i * 4.17) * .22, Math.sin(angle) * radius * .72);
      const scale = .45 + ((i * 17) % 11) / 12;
      asteroidDummy.scale.set(scale, scale * (.55 + (i % 3) * .18), scale);
      asteroidDummy.rotation.set(i * .7, i * 1.13, i * .31);
      asteroidDummy.updateMatrix();
      asteroids.setMatrixAt(i, asteroidDummy.matrix);
    }
    asteroidField.add(asteroids);

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const compactQuery = window.matchMedia?.("(max-width: 760px)");
    let requestDraw = () => {};
    const onMotionChange = (event) => {
      reducedMotion = event.matches;
      if (reducedMotion && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      requestDraw();
    };
    const onCompactChange = (event) => { compact = event.matches; resize(); };
    motionQuery?.addEventListener?.("change", onMotionChange);
    compactQuery?.addEventListener?.("change", onCompactChange);
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let dragging = false;
    let touchGesturePending = false;
    let dragX = 0;
    let dragY = 0;
    const shell = host.closest(".shell");
    const isBackgroundTarget = (target) => target === shell || target?.classList?.contains("space-background") || Boolean(target?.closest?.(".main-panel"));
    const onPointerDown = (event) => {
      // Touch can explore the full sky with a deliberate horizontal drag;
      // vertical gestures remain native page scrolling.
      if ((event.pointerType === "touch" && !event.isPrimary)
        || (event.pointerType === "mouse" && event.button !== 0)) return;
      if (!isBackgroundTarget(event.target) || event.target?.closest?.("button,a,input,textarea,select,[contenteditable=true]")) return;
      const rect = host.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
      pointerNdc.set(((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1);
      raycaster.setFromCamera(pointerNdc, camera);
      const hit = raycaster.intersectObjects(selectableObjects, false)[0];
      if (hit) {
        const worldPosition = hit.object.getWorldPosition(new THREE.Vector3());
        cameraTargetGoal.copy(worldPosition);
        const objectName = hit.object.userData.universeName || "Celestial object";
        cameraDistanceGoal = objectName.toLowerCase().includes("galaxy") ? 23
          : THREE.MathUtils.clamp((hit.object.geometry?.parameters?.radius || .8) * 4.8 + 4, 9, 20);
        requestDraw();
        window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: objectName }));
        dragging = false;
        return;
      }
      window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
      dragging = event.pointerType !== "touch";
      touchGesturePending = event.pointerType === "touch";
      dragX = event.clientX;
      dragY = event.clientY;
    };
    const onPointerMove = (event) => {
      if (touchGesturePending && event.pointerType === "touch") {
        const pendingDx = event.clientX - dragX;
        const pendingDy = event.clientY - dragY;
        if (Math.abs(pendingDx) > 7 && Math.abs(pendingDx) > Math.abs(pendingDy) * 1.15) {
          dragging = true;
          touchGesturePending = false;
        } else if (Math.abs(pendingDy) > 10 && Math.abs(pendingDy) > Math.abs(pendingDx)) {
          touchGesturePending = false;
          return;
        } else {
          return;
        }
      }
      if (dragging) {
        const dx = event.clientX - dragX;
        const dy = event.clientY - dragY;
        dragX = event.clientX;
        dragY = event.clientY;
        cameraYaw -= dx * 0.004;
        cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.003, -1.52, 1.52);
        if (reducedMotion) requestDraw();
        if (event.cancelable && (event.pointerType !== "touch" || Math.abs(dx) > 0)) event.preventDefault();
        return;
      }
      const rect = host.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      pointer.tx = inside ? ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.42 : 0;
      pointer.ty = inside ? ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.16 : 0;
    };
    const onPointerUp = () => { dragging = false; touchGesturePending = false; };
    // Preserve normal document scrolling; use the conventional Ctrl/trackpad-pinch gesture to zoom.
    const onWheel = (event) => {
      // The listener is attached at window capture so pinch-to-zoom is observed
      // consistently, but it must never intercept gestures outside this canvas.
      const rect = host.getBoundingClientRect();
      const insideUniverse = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      // The visual canvas is deliberately pointer-transparent so workspace
      // controls remain usable. Hit-test its screen bounds, not DOM ancestry.
      if (!insideUniverse || !event.ctrlKey
        || event.target?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      cameraDistanceGoal = THREE.MathUtils.clamp(cameraDistanceGoal + Math.sign(event.deltaY) * 1.4, 9, 32);
      if (event.cancelable) event.preventDefault();
      requestDraw();
    };
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: false });
    window.addEventListener("pointermove", onPointerMove, { capture: true, passive: false });
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerUp, true);
    window.addEventListener("wheel", onWheel, { capture: true, passive: false });
    const onUniverseControl = (event) => {
      if (event.detail === "reset") {
        cameraYaw = 0; cameraPitch = 0; cameraDistance = 20; cameraDistanceGoal = 20; cameraTargetGoal.set(0, 1.3, -5.5);
        window.dispatchEvent(new CustomEvent("aahana-universe-selection", { detail: "" }));
      } else if (event.detail === "zoomIn") cameraDistanceGoal = Math.max(9, cameraDistanceGoal - 2);
      else if (event.detail === "zoomOut") cameraDistanceGoal = Math.min(32, cameraDistanceGoal + 2);
      requestDraw();
    };
    window.addEventListener("aahana-universe-control", onUniverseControl);
    let frame = 0;
    let last = 0;
    let disposed = false;
    let inView = true;
    let visibilityObserver = null;
    let contextLost = false;
    const onContextLost = (event) => {
      event.preventDefault();
      contextLost = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      host.dataset.universeContext = "lost";
    };
    const onContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      delete host.dataset.universeContext;
      resize();
      if (inView && !document.hidden && !frame) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      } else if (!disposed && !contextLost && inView && !frame) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      activeRenderProfile = readRenderProfile();
      renderer.setPixelRatio(activeRenderProfile.pixelRatio);
      const pixelRatio = renderer.getPixelRatio();
      // Star point sizes are expressed in physical pixels by the custom shader.
      // Keep them synchronized when a compact breakpoint or display scale changes.
      starLayers.forEach(({ material }) => {
        if (material.uniforms.uPixelRatio) material.uniforms.uPixelRatio.value = pixelRatio;
      });
      dustMaterial.uniforms.uPixelRatio.value = pixelRatio;
      surroundingMaterial.uniforms.uPixelRatio.value = pixelRatio;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = compact ? 48 : 43;
      camera.updateProjectionMatrix();
      // Reduced-motion mode has no animation loop, so redraw the static scene after layout changes.
      requestDraw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    if (typeof IntersectionObserver !== "undefined") {
      visibilityObserver = new IntersectionObserver(([entry]) => {
        inView = Boolean(entry?.isIntersecting);
        if (!inView) {
          if (frame) cancelAnimationFrame(frame);
          frame = 0;
        } else if (!disposed && !contextLost && !document.hidden && !frame) {
          last = 0;
          frame = requestAnimationFrame(draw);
        }
      }, { threshold: 0.01 });
      visibilityObserver.observe(host);
    }
    resize();
    const clock = new THREE.Clock();
    const draw = (time) => {
      if (disposed || contextLost || document.hidden || !inView) { frame = 0; return; }
      if (shouldScheduleUniverseFrame({ reducedMotion, visible: inView, documentHidden: document.hidden, contextLost, disposed })) {
        frame = requestAnimationFrame(draw);
      } else {
        frame = 0;
      }
      if (!shouldRenderUniverseFrame({ lastFrameTime: last, currentTime: time, frameIntervalMs: activeRenderProfile.frameIntervalMs })) return;
      last = time;
      const elapsed = clock.getElapsedTime();
      if (reducedMotion) {
        pointer.x = pointer.tx;
        pointer.y = pointer.ty;
        cameraTarget.copy(cameraTargetGoal);
        cameraDistance = cameraDistanceGoal;
      } else {
        pointer.x += (pointer.tx - pointer.x) * 0.035;
        pointer.y += (pointer.ty - pointer.y) * 0.035;
        cameraTarget.lerp(cameraTargetGoal, 0.045);
        cameraDistance += (cameraDistanceGoal - cameraDistance) * 0.075;
      }
      const pitchCos = Math.cos(cameraPitch);
      camera.position.x = cameraTarget.x + Math.sin(cameraYaw) * pitchCos * cameraDistance;
      camera.position.y = cameraTarget.y + Math.sin(cameraPitch) * cameraDistance;
      camera.position.z = cameraTarget.z + Math.cos(cameraYaw) * pitchCos * cameraDistance;
      camera.lookAt(cameraTarget);
      if (!reducedMotion) {
        // The cosmos moves around the observer: slow parallax, drifting clouds and stellar light.
        const approach = 0.5 - 0.5 * Math.cos(elapsed * 0.14);
        // A real, legible forward arrival: the complete spatial field advances toward
        // the observer, then eases back before the next approach cycle.
        universeFlow.position.z = 1.4 + approach * 7.2;
        universeFlow.scale.setScalar(1.025 + approach * 0.095);
        universe.rotation.y = Math.sin(elapsed * 0.035) * 0.018 + pointer.x * 0.035;
        universe.rotation.x = Math.sin(elapsed * 0.025) * 0.009 - pointer.y * 0.025;
        nebulaMaterials.forEach((material, index) => { material.uniforms.uTime.value = elapsed + index * 7.0; });
        galaxyMaterial.uniforms.uTime.value = elapsed;
        ellipticalGalaxyMaterial.uniforms.uTime.value = elapsed;
        barredGalaxy.userData.galaxyMaterial.uniforms.uTime.value = elapsed;
        irregularGalaxy.userData.galaxyMaterial.uniforms.uTime.value = elapsed;
        const orbitalDays = elapsed * solarOrbitalDaysPerSecond;
        const rotationDays = elapsed * solarRotationDaysPerSecond;
        solarPlanetEntries.forEach(({ planet, mesh, orbitalFrame, orbitScale }) => {
          const position = getSolarSystemPlanetPosition(
            planet.name, solarEpochJulianDate, orbitalDays,
          );
          orbitalFrame.position.copy(solarScenePosition(position, orbitScale));
          // Axial tilt already encodes retrograde pole orientation (Venus/Uranus),
          // so spin magnitude uses the absolute sidereal period to avoid double reversal.
          mesh.rotation.y = rotationDays * Math.PI * 2 / Math.abs(planet.rotationPeriodDays);
        });
        const moonRelativePosition = moonToScene(
          getMoonMeanPosition(solarEpochJulianDate,orbitalDays),
        );
        const earthBarycentrePosition = solarScenePosition(
          getSolarSystemPlanetPosition("Earth",solarEpochJulianDate,orbitalDays),
          earthEntry.orbitScale,
        );
        earthEntry.orbitalFrame.position.copy(earthBarycentrePosition)
          .addScaledVector(moonRelativePosition,-earthMoonMassRatio);
        solarMoonOrbit.position.copy(earthEntry.orbitalFrame.position);
        solarMoon.position.copy(moonRelativePosition);
        renderedSatelliteEntries.forEach(({satellite,mesh,positionAt})=>mesh.position.copy(positionAt(orbitalDays)));
        pulsar.rotation.set(0, elapsed * .62, 0);
        pulsarCore.rotation.y = elapsed * .9;
        quasarDisk.rotation.z = elapsed * .16;
        quasar.rotation.y = Math.sin(elapsed * .12) * .08;
        const remnantPulse = 1.0 + .12 * Math.sin(elapsed * .42);
        supernovaShell.scale.setScalar(remnantPulse);
        supernovaShock.scale.setScalar(1.0 + .08 * Math.sin(elapsed * .31 + .8));
        supernovaShellMaterial.opacity = .12 + .045 * (0.5 + 0.5 * Math.sin(elapsed * .42));
        solarFlareLoops.forEach((loop, index) => { loop.rotation.y += .0015 * (index + 1); loop.scale.setScalar(1 + Math.sin(elapsed * .7 + index) * .035); });
        const binaryRelativePosition = getKeplerianPosition({
          ...binaryOrbitElements, meanAnomaly:elapsed*binaryMeanMotion,
        });
        const binaryTotalMass = binaryMassA + binaryMassB;
        binaryStarA.group.position.set(
          -binaryRelativePosition.x*binaryMassB/binaryTotalMass,
          -binaryRelativePosition.y*binaryMassB/binaryTotalMass,
          -binaryRelativePosition.z*binaryMassB/binaryTotalMass,
        );
        binaryStarB.group.position.set(
          binaryRelativePosition.x*binaryMassA/binaryTotalMass,
          binaryRelativePosition.y*binaryMassA/binaryTotalMass,
          binaryRelativePosition.z*binaryMassA/binaryTotalMass,
        );
        binaryStarA.corona.scale.setScalar(1 + Math.sin(elapsed * 1.7) * .035);
        binaryStarB.corona.scale.setScalar(1 + Math.sin(elapsed * 2.1 + 1.2) * .045);
        blueGiant.corona.scale.setScalar(1 + Math.sin(elapsed * .8) * .025);
        redGiant.corona.scale.setScalar(1 + Math.sin(elapsed * .62 + .8) * .03);
        dustMaterial.uniforms.uTime.value = elapsed;
        starLayers.forEach(({material, depth}) => { material.uniforms.uTime.value = elapsed + Math.abs(depth) * 0.04; });
        surroundingMaterial.uniforms.uTime.value = elapsed;
        [planetA,planetB,moon,planetC,planetD,moonC,moonD,planetE,planetF,moonE,...solarPlanetEntries.map(({mesh})=>mesh),solarMoon].forEach((body)=>{
          const shader=body.material.userData.surfaceShader;
          if(shader) shader.uniforms.uSurfaceTime.value=elapsed;
        });
        planetA.rotation.y = elapsed * 0.025;
        planetB.rotation.y = -elapsed * 0.018;
        atmosphereA.rotation.y = elapsed * 0.025;
        atmosphereB.rotation.y = -elapsed * 0.018;
        planetC.rotation.y = elapsed * 0.012;
        planetD.rotation.y = -elapsed * 0.009;
        planetE.rotation.y = elapsed * 0.017;
        planetF.rotation.y = -elapsed * 0.021;
        moonE.rotation.y = elapsed * 0.055;
        moonE.position.set(planetE.position.x + Math.cos(elapsed * .11) * 1.55, planetE.position.y + Math.sin(elapsed * .11) * .28, planetE.position.z + Math.sin(elapsed * .11) * .72);
        moonC.rotation.y = elapsed * 0.04;
        moonD.rotation.y = -elapsed * 0.03;
        atmosphereC.rotation.y = elapsed * 0.012;
        atmosphereD.rotation.y = -elapsed * 0.009;
        atmosphereE.rotation.y = elapsed * 0.017;
        atmosphereF.rotation.y = -elapsed * 0.021;
        ringsC.rotation.y = Math.sin(elapsed * 0.025) * 0.025;
        ringsD.rotation.y = Math.cos(elapsed * 0.018) * 0.02;
        ringsE.rotation.y = Math.sin(elapsed * 0.021) * 0.018;
        planetRing.rotation.z = -0.32 + Math.sin(elapsed * 0.08) * 0.025;
        clusters.rotation.y = Math.sin(elapsed * 0.06) * 0.025;
        cosmicWeb.rotation.y = Math.sin(elapsed * 0.018) * 0.012;
        disk.rotation.z = -.2 + elapsed * .018;
        innerDisk.rotation.z = -.2 - elapsed * .026;
        asteroidField.rotation.y = elapsed * .012;
        comets.forEach((comet) => {
          const { radiusX, radiusY, depth, phase } = comet.userData.orbit;
          const angle = elapsed * .035 + phase;
          comet.position.set(
            Math.sin(angle) * radiusX,
            Math.cos(angle * .74) * radiusY,
            depth + Math.sin(angle * .5) * 2.5,
          );
          // Dust tails are directed away from the local Sun position.
          const antiSolarDirection = comet.position.clone().sub(remoteSystem.position).normalize();
          comet.quaternion.setFromUnitVectors(new THREE.Vector3(-1,0,0),antiSolarDirection);
        });
      }
      renderer.render(scene, camera);
    };
    requestDraw = () => {
      if (disposed || contextLost || document.hidden || !inView) return;
      if (reducedMotion) {
        // Coalesce high-rate pointer events into one static redraw per display frame.
        if (shouldScheduleStaticUniverseRedraw(Boolean(frame))) {
          frame = requestAnimationFrame((time) => {
            frame = 0;
            last = 0;
            draw(time);
          });
        }
      } else if (!frame) {
        last = 0;
        frame = requestAnimationFrame(draw);
      }
    };
    if (inView && !document.hidden) frame = requestAnimationFrame(draw);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost, false);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored, false);
      delete host.dataset.universeContext;
      motionQuery?.removeEventListener?.("change", onMotionChange);
      compactQuery?.removeEventListener?.("change", onCompactChange);
      observer.disconnect();
      visibilityObserver?.disconnect();
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerUp, true);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("aahana-universe-control", onUniverseControl);
      scene.traverse((object) => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose?.();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="aahana-universe-environment" aria-hidden="true" />;
}