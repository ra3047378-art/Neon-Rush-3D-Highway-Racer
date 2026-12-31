import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { updateHud, removeHud } from "./hud2.js";
import { watchModes } from "./modes.js";
import { createTerrain } from "./terrain.js";
import { createFx, bend, hill } from "./fx.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import skyUrl from "../assets/sky.hdr?url";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const Grade = {
  uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, sun: { value: new THREE.Vector2() }, rays: { value: 0 } },
  vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float blur; uniform vec2 sun; uniform float rays; varying vec2 v;
  void main(){
    vec2 d = v - 0.5; float edge = dot(d,d);
    vec3 c = vec3(0.0);
    for(int i=0;i<6;i++) c += texture2D(tDiffuse, v - d*edge*blur*float(i)/6.0).rgb;
    c /= 6.0;
    if(rays > 0.0){
      vec2 step = (sun - v)/24.0; float light = 0.0;
      for(int i=1;i<=24;i++){ vec3 s = texture2D(tDiffuse, v + step*float(i)).rgb; light += smoothstep(0.72,1.0,dot(s,vec3(0.333)))*(1.0-float(i)/25.0); }
      c += vec3(1.0,0.86,0.65)*light/24.0*rays;
    }
    float l = dot(c, vec3(0.299,0.587,0.114));
    c = mix(vec3(l), c, 1.18);
    c = (c - 0.5) * 1.06 + 0.5;
    c *= 1.0 - edge*0.55;
    gl_FragColor = vec4(c,1.0);
  }`,
};

export function createGfx(game) {
  const { renderer, scene, camera } = game;
  const pmrem = new THREE.PMREMGenerator(renderer);
  let env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  let composer = null, bloom = null, grade = null, key = "";
  const world = game.world;
  const fx = createFx(game);
  const terrain = createTerrain(game);
  const sunV = new THREE.Vector3();

  // planar reflection laid over the road
  let mirror = null;
  const makeMirror = (res) => {
    if (mirror) {
      scene.remove(mirror);
      mirror.geometry.dispose();
      mirror.dispose();
      mirror = null;
    }
    if (!res || !world.road) return;
    const base = Reflector.ReflectorShader;
    mirror = new Reflector(new THREE.PlaneGeometry(world.road.geometry.parameters.width, world.road.geometry.parameters.height, 1, 120), {
      textureWidth: res,
      textureHeight: res,
      shader: {
        uniforms: { ...base.uniforms, strength: { value: 0.1 }, uBend: bend, uHill: hill },
        vertexShader: `uniform mat4 textureMatrix; uniform float uBend; uniform float uHill; varying vec4 vUv;
          void main(){ vec3 p = position; float wz = min((modelMatrix*vec4(p,1.0)).z, 0.0); p.x += uBend*wz*wz; p.z += uHill*wz*wz;
            vUv = textureMatrix*vec4(p,1.0); gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
        fragmentShader: `uniform sampler2D tDiffuse; uniform float strength; varying vec4 vUv;
          void main(){ gl_FragColor = vec4(texture2DProj(tDiffuse, vUv).rgb, strength); }`,
      },
    });
    mirror.material.transparent = true;
    mirror.material.depthWrite = false;
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.copy(world.road.position);
    mirror.position.y = 0.03;
    scene.add(mirror);
  };

  // instanced roadside grass and rocks
  const PERIOD = 60, scenery = new THREE.Group(), dummy = new THREE.Object3D();
  const scatter = (geo, color, max, s) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), max * 5);
    for (let i = 0; i < max; i++) {
      const x = (i % 2 ? 1 : -1) * (17 + Math.random() * 28), z = Math.random() * PERIOD;
      const k = s * (0.6 + Math.random());
      for (let r = 0; r < 5; r++) {
        dummy.position.set(x, k * 0.4, z - r * PERIOD);
        dummy.rotation.set(0, Math.random() * 6, 0);
        dummy.scale.setScalar(k);
        dummy.updateMatrix();
        mesh.setMatrixAt(i * 5 + r, dummy.matrix);
      }
    }
    mesh.frustumCulled = false;
    scenery.add(mesh);
    return mesh;
  };
  const grass = scatter(new THREE.ConeGeometry(0.35, 1, 4), 0x3f7a34, 240, 1);
  const rocks = scatter(new THREE.DodecahedronGeometry(0.6), 0x77757f, 60, 0.9);
  scene.add(scenery);

  // ground texture, scrolled with the road
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const cx = cv.getContext("2d");
  cx.fillStyle = "#d8d8d8";
  cx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2500; i++) {
    const g = 150 + Math.random() * 105;
    cx.fillStyle = `rgb(${g},${g},${g})`;
    cx.fillRect(Math.random() * 128, Math.random() * 128, 2, 3);
  }
  const groundTex = new THREE.CanvasTexture(cv);
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.colorSpace = THREE.SRGBColorSpace;
  let groundLen = 1;
  scene.traverse((o) => {
    if (o.isMesh && o.material === world.groundMat) groundLen = o.geometry.parameters.height;
  });
  groundTex.repeat.set(200, groundLen / 8);
  if (world.groundMat) world.groundMat.map = groundTex;

  // emissive materials pushed into HDR so only they bloom
  const glowing = [world.bulbMat, ...(world.edgeMats || [])].filter(Boolean).map((m) => [m, m.color.clone()]);
  const coinMat = game.coins?.[0]?.mesh.material;
  if (coinMat) glowing.push([coinMat, coinMat.color.clone()]);

  // headlights with inverse-square falloff
  const lamp = new THREE.SpotLight(0xdfeaff, 0, 70, 0.55, 0.7, 2);
  scene.add(lamp, lamp.target);

  // GPU particles: all motion runs in the vertex shader
  const N = 3000, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) pos.set([(Math.random() - 0.5) * 60, Math.random() * 14, Math.random() * 160], i * 3);
  const dustGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, travel: { value: 0 }, glow: { value: 0 } },
    vertexShader: `uniform float time; uniform float travel;
      void main(){ vec3 p = position; p.z = mod(p.z + travel, 160.0) - 145.0;
        p.x += sin(time*0.7 + position.z)*0.8; p.y += sin(time + position.x)*0.4;
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_PointSize = clamp(60.0/-mv.z, 1.0, 5.0); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float glow; void main(){ float a = 1.0 - smoothstep(0.2,0.5,length(gl_PointCoord-0.5)); gl_FragColor = vec4(vec3(0.5,0.85,1.0)*(0.5+glow*1.8), a*(0.12+glow*0.25)); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  const drop = () => {
    if (!composer) return;
    composer.passes.forEach((p) => p.dispose && p.dispose());
    composer.dispose();
    composer = null;
  };

  new HDRLoader().load(skyUrl, (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    env.dispose();
    env = hdr;
    key = "";
  });

  return {
    render() {
      const q = game.settings.gfx || (game.low ? "low" : game.tier >= 2 || !("ontouchstart" in window) ? "high" : "medium");
      const size = renderer.getSize(new THREE.Vector2());
      const next = [q, size.x, size.y, renderer.getPixelRatio()].join();
      if (next !== key) {
        key = next;
        drop();
        const low = q === "low";
        const shadows = q === "high" || q === "ultra";
        renderer.toneMapping = low ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.9;
        scene.environment = low ? null : env;
        scene.environmentIntensity = 0.15;
        if (shadows && !game.useShadows && game.world.enableShadows) game.world.enableShadows();
        game.useShadows = shadows;
        renderer.shadowMap.enabled = shadows;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        scene.traverse((o) => o.material && [].concat(o.material).forEach((m) => (m.needsUpdate = true)));
        makeMirror(q === "ultra" ? 1024 : q === "high" ? 512 : 0);
        const density = { low: 0.15, medium: 0.4, high: 0.7, ultra: 1 }[q];
        grass.count = Math.floor(240 * density) * 5;
        rocks.count = Math.floor(60 * density) * 5;
        for (const [m, base] of glowing) m.color.copy(base).multiplyScalar(low ? 1 : 2.4);
        dustGeo.setDrawRange(0, { low: 0, medium: 800, high: 1800, ultra: N }[q]);
        lamp.visible = shadows;
        const mapSize = q === "ultra" ? 2048 : 1024;
        scene.traverse((o) => {
          if (o.isDirectionalLight && o.castShadow && o.shadow.mapSize.x !== mapSize) {
            o.shadow.mapSize.set(mapSize, mapSize);
            o.shadow.map?.dispose();
            o.shadow.map = null;
          }
        });
        fx.scan();
        // sharp road and ground textures at grazing angles
        const aniso = renderer.capabilities.getMaxAnisotropy();
        scene.traverse((o) => o.material && [].concat(o.material).forEach((m) => {
          for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t && t.anisotropy < aniso) (t.anisotropy = aniso), (t.needsUpdate = !!t.image);
        }));
        if (!low) {
          const target = new THREE.WebGLRenderTarget(1, 1, {
            type: THREE.HalfFloatType,
            samples: q === "medium" ? 2 : 4,
          });
          composer = new EffectComposer(renderer, target);
          composer.setPixelRatio(renderer.getPixelRatio());
          composer.setSize(size.x, size.y);
          composer.addPass(new RenderPass(scene, camera));
          bloom = new UnrealBloomPass(size.clone(), q === "medium" ? 0.15 : 0.25, 0.4, 1.1);
          composer.addPass(bloom);
          composer.addPass(new OutputPass());
          grade = new ShaderPass(Grade);
          composer.addPass(grade);
        }
      }
      scenery.position.z = (game.distance || 0) % PERIOD;
      const night = world.night || 0;
      if (world.skyMat) world.skyMat.uniforms.time.value = performance.now() / 1000;
      if (mirror) mirror.material.uniforms.strength.value = 0.07 + (world.wet || 0) * 0.22 + night * 0.15;
      fx.update();
      // tilt sensitivity and master volume from the menu; recentre when the phone is rotated
      if (game.tilt) game.tilt.range = 26 / (game.settings.tiltSens || 1);
      const angle = window.screen?.orientation?.angle;
      if (angle !== game._angle) {
        game._angle = angle;
        game.tilt?.recenter?.();
      }
      const gain = game.sound?.master?.gain;
      if (gain && !game.muted) gain.value = 0.75 * (game.settings.volume ?? 1);
      terrain.update();
      watchModes(game);
      updateHud(game, bend.value);
      scene.environmentIntensity = game.state === "garage" ? 1 : 0.55 - (world.night || 0) * 0.38;
      // crisp view in dry weather; haze only returns with rain
      if (scene.fog) scene.fog.near = 45 + 110 * (1 - (world.wet || 0));
      dust.visible = false;
      groundTex.offset.y = (game.distance || 0) / 8;
      lamp.position.set(game.playerX || 0, 1.6, -1.5);
      lamp.target.position.set(game.playerX || 0, 0, -30);
      lamp.intensity = night * 500;
      dustMat.uniforms.time.value = performance.now() / 1000;
      dustMat.uniforms.travel.value = (game.distance || 0) % 160;
      dustMat.uniforms.glow.value = night;
      if (!composer) return renderer.render(scene, camera);
      if (world.sun) {
        sunV.copy(world.sun.position).project(camera);
        grade.uniforms.sun.value.set(sunV.x * 0.5 + 0.5, sunV.y * 0.5 + 0.5);
        grade.uniforms.rays.value = sunV.z < 1 ? 0.45 * (1 - night * 0.6) * (1 - (world.wet || 0) * 0.5) : 0;
      }
      const fast = game.state === "playing" && (q === "high" || q === "ultra");
      grade.uniforms.blur.value = fast ? Math.min(0.16, Math.max(0, game.speed - 50) / 700) : 0;
      composer.render();
    },
    dispose() {
      drop();
      makeMirror(0);
      scene.remove(scenery);
      [grass, rocks].forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
        m.dispose();
      });
      world.roadDetail?.forEach((t) => t.dispose());
      env.dispose();
      fx.dispose();
      terrain.dispose();
      removeHud();
      scene.remove(lamp, lamp.target, dust);
      dustGeo.dispose();
      dustMat.dispose();
      groundTex.dispose();
    },
  };
}
