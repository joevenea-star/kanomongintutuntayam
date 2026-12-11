import * as THREE from 'three';
import { soundEngine } from './audio';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ANIMALS, type AnimalId } from './animalsData';
import {
  clampPlayerToMeadow,
  computeCameraRelativeMovement,
  computeOrbitCameraOffset,
  findNearestAnimal,
  groundHeightAt,
  MEADOW_RADIUS,
} from './gameLogic';
import { buildAnimalStation, buildPlayerExplorer, type AnimalRig } from './threeAnimals';

export interface WorldCallbacks {
  onApproachAnimal: (id: AnimalId | null) => void;
  onSelectAnimal: (id: AnimalId) => void;
  onStepSound: () => void;
}

export interface WorldController {
  setPhase: (phase: 'title' | 'playing' | 'paused' | 'gameover') => void;
  setJoystickVector: (x: number, y: number) => void;
  markAnimalFound: (id: AnimalId) => void;
  resetWorld: () => void;
  resetCamera: () => void;
  triggerCelebration: (id: AnimalId) => void;
  triggerWrongShake: (id: AnimalId) => void;
  getPlayerPosition: () => { x: number; z: number };
  dispose: () => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createMeadowWorld(
  container: HTMLElement,
  callbacksRef: { current: WorldCallbacks },
): WorldController {
  const isSoftwareGl = detectSoftwareGl();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8cd3f8);
  scene.fog = new THREE.FogExp2(0x9fd8f5, 0.0085);

  // Studio/Daylight PMREM Environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    55,
    (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
    0.1,
    240,
  );

  // Warm key sun + cool hemisphere sky fill
  const hemi = new THREE.HemisphereLight(0xa3e0ff, 0x3b6e38, 0.8);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff2d6, 1.75);
  sun.position.set(24, 38, 22);
  sun.castShadow = !isSoftwareGl;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 110;
  const d = 32;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
  rimLight.position.set(-22, 16, -24);
  scene.add(rimLight);

  // Rolling Sabah Meadow Terrain
  const terrainGeo = new THREE.PlaneGeometry(130, 130, 56, 56);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const colGrass = new THREE.Color(0x5bb347);
  const colLush = new THREE.Color(0x459936);
  const colRim = new THREE.Color(0x3a7d34);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const dist = Math.sqrt(x * x + z * z);
    if (dist > 23) {
      tmpColor.copy(colRim);
    } else if ((Math.sin(x * 0.25) + Math.cos(z * 0.25)) > 0) {
      tmpColor.copy(colGrass);
    } else {
      tmpColor.copy(colLush);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Sparkling Pond for Sada' at (16, 2)
  const pondGeo = new THREE.CircleGeometry(4.2, 32);
  pondGeo.rotateX(-Math.PI / 2);
  const pondMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.14,
    metalness: 0.22,
    transparent: true,
    opacity: 0.88,
  });
  const pond = new THREE.Mesh(pondGeo, pondMat);
  pond.position.set(16, -0.08, 2);
  pond.receiveShadow = true;
  scene.add(pond);

  // Central Sun Compass Plaza Stone Circle (y = +0.04 above grass)
  const plazaGeo = new THREE.CylinderGeometry(3.1, 3.3, 0.12, 28);
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0xe2cfa6, roughness: 0.88, metalness: 0.02 });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.set(0, groundHeightAt(0, 0) + 0.04, 0);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // Stepping stones leading toward each animal clearing (InstancedMesh)
  const stoneGeo = new THREE.CylinderGeometry(0.45, 0.52, 0.09, 10);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 });
  const stoneCount = ANIMALS.length * 4;
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
  stones.receiveShadow = true;
  let stoneIdx = 0;
  for (const animal of ANIMALS) {
    for (let s = 1; s <= 4; s++) {
      const t = (s / 5) * 0.86;
      const sx = animal.position.x * t;
      const sz = animal.position.z * t;
      const sy = groundHeightAt(sx, sz) + 0.04;
      _vec3A.set(sx, sy, sz);
      _euler.set(0, s * 0.7, 0);
      _quat.setFromEuler(_euler);
      const sc = 0.85 + (s % 2) * 0.2;
      _scale.set(sc, 1, sc);
      _mat4.compose(_vec3A, _quat, _scale);
      stones.setMatrixAt(stoneIdx++, _mat4);
    }
  }
  stones.computeBoundingSphere();
  scene.add(stones);

  // Distant Mount Kinabalu Jagged Granite Peaks on Northern Horizon (-Z)
  const mountainGroup = new THREE.Group();
  const peakMat = new THREE.MeshStandardMaterial({ color: 0x5c728a, roughness: 0.9, metalness: 0.05 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75, metalness: 0.05 });
  const peaks: [number, number, number, number][] = [
    [-26, -68, 16, 26],
    [-8, -74, 18, 34],
    [10, -70, 15, 29],
    [28, -66, 14, 22],
  ];
  for (const [px, pz, r, h] of peaks) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), peakMat);
    peak.position.set(px, h * 0.42, pz);
    mountainGroup.add(peak);

    const ridge = new THREE.Mesh(new THREE.ConeGeometry(r * 0.48, h * 0.36, 7), capMat);
    ridge.position.set(px, h * 0.74, pz);
    mountainGroup.add(ridge);
  }
  scene.add(mountainGroup);

  // Perimeter Bornean Tropical Trees (composite trunks + canopies via InstancedMesh)
  const treePositions: { x: number; z: number; scale: number }[] = [];
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2 + 0.12;
    const radius = 27.5 + (i % 3) * 4.5;
    treePositions.push({
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      scale: 0.85 + (i % 4) * 0.18,
    });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.8, 10);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const crownGeo = new THREE.DodecahedronGeometry(1.75, 1);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x2e8b3c, roughness: 0.82 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  const crownsTop = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  trunks.castShadow = !isSoftwareGl;
  crowns.castShadow = !isSoftwareGl;
  crownsTop.castShadow = !isSoftwareGl;

  treePositions.forEach((tp, idx) => {
    const gy = groundHeightAt(tp.x, tp.z);
    _vec3A.set(tp.x, gy + 1.4 * tp.scale, tp.z);
    _quat.identity();
    _scale.setScalar(tp.scale);
    _mat4.compose(_vec3A, _quat, _scale);
    trunks.setMatrixAt(idx, _mat4);

    _vec3A.set(tp.x, gy + 3.25 * tp.scale, tp.z);
    _scale.set(tp.scale * 1.15, tp.scale * 0.92, tp.scale * 1.15);
    _mat4.compose(_vec3A, _quat, _scale);
    crowns.setMatrixAt(idx, _mat4);

    _vec3A.set(tp.x + 0.32 * tp.scale, gy + 4.35 * tp.scale, tp.z - 0.2 * tp.scale);
    _scale.set(tp.scale * 0.78, tp.scale * 0.75, tp.scale * 0.78);
    _mat4.compose(_vec3A, _quat, _scale);
    crownsTop.setMatrixAt(idx, _mat4);

    const tint = new THREE.Color().setHSL(0.32 + (idx % 3) * 0.02, 0.55, 0.36 + (idx % 4) * 0.03);
    crowns.setColorAt(idx, tint);
    crownsTop.setColorAt(idx, tint.clone().offsetHSL(0.01, 0, 0.05));
  });
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  crownsTop.computeBoundingSphere();
  scene.add(trunks, crowns, crownsTop);

  // Wildflowers scattered across the meadow (InstancedMesh)
  const flowerCount = 60;
  const flowerGeo = new THREE.CylinderGeometry(0.22, 0.06, 0.16, 6);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = [0xfef08a, 0xf9a8d4, 0xfdba74, 0xffffff, 0x93c5fd];
  for (let i = 0; i < flowerCount; i++) {
    const ang = i * 2.39996;
    const rad = 5 + ((i * 19) % 20);
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    const fy = groundHeightAt(fx, fz) + 0.09;
    _vec3A.set(fx, fy, fz);
    _quat.identity();
    _scale.setScalar(0.8 + (i % 3) * 0.25);
    _mat4.compose(_vec3A, _quat, _scale);
    flowers.setMatrixAt(i, _mat4);
    flowers.setColorAt(i, tmpColor.setHex(flowerPalette[i % flowerPalette.length]));
  }
  flowers.computeBoundingSphere();
  scene.add(flowers);

  // Build all 10 Animal Stations
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const animalRigs: AnimalRig[] = [];
  const rigById = new Map<AnimalId, AnimalRig>();
  const hitTargets: THREE.Object3D[] = [];

  for (const def of ANIMALS) {
    const gy = def.id === 'sada' ? -0.15 : groundHeightAt(def.position.x, def.position.z);
    const rig = buildAnimalStation(def, gy, maxAnisotropy);
    scene.add(rig.root);
    animalRigs.push(rig);
    rigById.set(def.id, rig);
    hitTargets.push(rig.hitTarget);
  }

  // Player Explorer Character
  const player = buildPlayerExplorer();
  player.root.position.set(0, groundHeightAt(0, 0) + 0.08, 0);
  scene.add(player.root);

  // Pooled Confetti Particle Ring Buffer (Zero-GC)
  const CONFETTI_COUNT = 48;
  const confettiGeo = new THREE.BoxGeometry(0.16, 0.16, 0.05);
  const confettiMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_COUNT);
  confettiMesh.frustumCulled = false;
  const confettiActive = new Uint8Array(CONFETTI_COUNT);
  const confettiLife = new Float32Array(CONFETTI_COUNT);
  const confettiPos = Array.from({ length: CONFETTI_COUNT }, () => new THREE.Vector3());
  const confettiVel = Array.from({ length: CONFETTI_COUNT }, () => new THREE.Vector3());
  const confettiColors = [0xfacc15, 0x22c55e, 0x38bdf8, 0xf97316, 0xec4899];
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    confettiMesh.setColorAt(i, tmpColor.setHex(confettiColors[i % confettiColors.length]));
    _vec3A.set(0, -50, 0);
    _quat.identity();
    _scale.setScalar(0.001);
    _mat4.compose(_vec3A, _quat, _scale);
    confettiMesh.setMatrixAt(i, _mat4);
  }
  scene.add(confettiMesh);

  // Input & Simulation State
  let currentPhase: 'title' | 'playing' | 'paused' | 'gameover' = 'title';
  const keysPressed = new Set<string>();
  let joyX = 0;
  let joyY = 0;
  let walkCycle = 0;
  let stepSoundAccum = 0;
  let playerYaw = 0;
  let currentNearby: AnimalId | null = null;
  let clickTargetPos: { x: number; z: number } | null = null;
  let pendingClickAnimalId: AnimalId | null = null;
  const shakeTimerByAnimal = new Map<AnimalId, number>();

  // Camera 360-degree orbit & follow state
  const DEFAULT_ORBIT_PITCH = 0.48;
  const DEFAULT_ORBIT_DISTANCE = 11.5;
  let orbitYaw = 0;
  let orbitPitch = DEFAULT_ORBIT_PITCH;
  let orbitDistance = DEFAULT_ORBIT_DISTANCE;
  const camPos = new THREE.Vector3(7, 8.2, 16);
  const camLook = new THREE.Vector3(0, 1.3, 0);
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  // Raycaster for clicking animals or ground
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();

  let activeDragPointerId: number | null = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let isDraggingOrbit = false;

  const handleTapAt = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNDC, camera);
    const animalHits = raycaster.intersectObjects(hitTargets, false);
    if (animalHits.length > 0) {
      const id = animalHits[0].object.userData.animalId as AnimalId | undefined;
      if (id) {
        const rig = rigById.get(id);
        if (rig) {
          const dx = player.root.position.x - rig.def.position.x;
          const dz = player.root.position.z - rig.def.position.z;
          const dist = Math.sqrt(dx * dx + dz * dz);
          if (dist <= 4.2) {
            pendingClickAnimalId = null;
            clickTargetPos = null;
            callbacksRef.current.onSelectAnimal(id);
          } else {
            // Walk smoothly toward the clicked animal and select upon arrival
            soundEngine.warmUpSpeechFromSilentGesture();
            const approachDist = 2.3;
            const scale = (dist - approachDist) / dist;
            clickTargetPos = {
              x: player.root.position.x - dx * scale,
              z: player.root.position.z - dz * scale,
            };
            pendingClickAnimalId = id;
          }
        }
      }
      return;
    }

    const groundHits = raycaster.intersectObject(terrain, false);
    if (groundHits.length > 0) {
      soundEngine.warmUpSpeechFromSilentGesture();
      const pt = groundHits[0].point;
      clickTargetPos = clampPlayerToMeadow(pt.x, pt.z);
      pendingClickAnimalId = null;
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (currentPhase !== 'playing') return;
    if (e.button !== 0 && e.button !== 2 && e.pointerType === 'mouse') return;
    activeDragPointerId = e.pointerId;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    isDraggingOrbit = false;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (currentPhase !== 'playing' || activeDragPointerId !== e.pointerId) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    if (!isDraggingOrbit && Math.hypot(e.clientX - pointerStartX, e.clientY - pointerStartY) > 8) {
      isDraggingOrbit = true;
    }
    if (isDraggingOrbit) {
      orbitYaw -= dx * 0.007;
      orbitPitch = Math.max(0.22, Math.min(0.85, orbitPitch + dy * 0.005));
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (activeDragPointerId !== e.pointerId) return;
    const wasDragging = isDraggingOrbit;
    activeDragPointerId = null;
    isDraggingOrbit = false;
    if (currentPhase !== 'playing' || wasDragging) return;
    if (e.button === 0 || e.pointerType !== 'mouse') {
      handleTapAt(e.clientX, e.clientY);
    }
  };

  const onPointerCancel = () => {
    activeDragPointerId = null;
    isDraggingOrbit = false;
  };

  const onWheel = (e: WheelEvent) => {
    if (currentPhase !== 'playing') return;
    e.preventDefault();
    orbitDistance = Math.max(6, Math.min(16, orbitDistance + e.deltaY * 0.008));
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

  const onKeyDown = (e: KeyboardEvent) => {
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyQ',
        'KeyE',
      ].includes(e.code)
    ) {
      keysPressed.add(e.code);
      if (e.code !== 'KeyQ' && e.code !== 'KeyE') {
        clickTargetPos = null;
        pendingClickAnimalId = null;
      }
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keysPressed.delete(e.code);
  };
  const clearKeys = () => {
    keysPressed.clear();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearKeys);
  document.addEventListener('visibilitychange', clearKeys);

  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let titleTourTime = 0.45;

  const onResize = () => {
    if (disposed) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.render(scene, camera);
  };
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(container);
  window.addEventListener('resize', onResize);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  function afterDraw(cb: () => void) {
    if (disposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // Update animal idle animations & feedback shakes
    const tSec = now * 0.001;
    for (const rig of animalRigs) {
      const bob = Math.sin(tSec * 2.2 + rig.animPhase) * 0.05;
      const shakeTime = shakeTimerByAnimal.get(rig.def.id) ?? 0;
      let shakeX = 0;
      if (shakeTime > 0) {
        const nextShake = Math.max(0, shakeTime - dt);
        shakeTimerByAnimal.set(rig.def.id, nextShake);
        shakeX = Math.sin(nextShake * 45) * 0.18 * (nextShake / 0.45);
      }
      rig.bodyGroup.position.y = rig.baseY + bob;
      rig.bodyGroup.position.x = shakeX;
      if (rig.def.id === 'sada') {
        rig.bodyGroup.rotation.y = Math.sin(tSec * 1.4) * 0.22;
      }
    }

    // Update pooled confetti
    let anyConfetti = false;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      if (!confettiActive[i]) continue;
      anyConfetti = true;
      confettiLife[i] -= dt;
      if (confettiLife[i] <= 0) {
        confettiActive[i] = 0;
        _vec3A.set(0, -50, 0);
        _quat.identity();
        _scale.setScalar(0.001);
        _mat4.compose(_vec3A, _quat, _scale);
        confettiMesh.setMatrixAt(i, _mat4);
      } else {
        confettiVel[i].y -= 9.8 * dt;
        confettiPos[i].addScaledVector(confettiVel[i], dt);
        _euler.set(confettiLife[i] * 7, confettiLife[i] * 5, i);
        _quat.setFromEuler(_euler);
        const s = Math.min(1, confettiLife[i] * 2);
        _scale.setScalar(s);
        _mat4.compose(confettiPos[i], _quat, _scale);
        confettiMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyConfetti) {
      confettiMesh.instanceMatrix.needsUpdate = true;
    }

    if (currentPhase === 'title') {
      // Smooth world camera flyover tour
      titleTourTime += dt * 0.22;
      const desiredX = Math.sin(titleTourTime) * 19;
      const desiredZ = Math.cos(titleTourTime) * 21;
      _vec3A.set(desiredX, 9.5, desiredZ);
      _vec3B.set(0, 1.4, -2);
      const dampAlpha = 1 - Math.exp(-3 * dt);
      camPos.lerp(_vec3A, dampAlpha);
      camLook.lerp(_vec3B, dampAlpha);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    } else if (currentPhase === 'playing') {
      // 360-degree keyboard camera orbit (Q = left, E = right)
      if (keysPressed.has('KeyQ')) orbitYaw += 2.2 * dt;
      if (keysPressed.has('KeyE')) orbitYaw -= 2.2 * dt;

      // Movement vector from keyboard + virtual joystick (camera-relative) or click-to-walk (world-space)
      let inputRight = joyX;
      let inputBack = joyY;

      if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) inputRight -= 1;
      if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) inputRight += 1;
      if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) inputBack -= 1;
      if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) inputBack += 1;

      let moveX = 0;
      let moveZ = 0;
      if (Math.abs(inputRight) >= 0.05 || Math.abs(inputBack) >= 0.05) {
        const relative = computeCameraRelativeMovement(inputRight, -inputBack, orbitYaw);
        moveX = relative.x;
        moveZ = relative.z;
      } else if (clickTargetPos) {
        const dx = clickTargetPos.x - player.root.position.x;
        const dz = clickTargetPos.z - player.root.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 0.4) {
          clickTargetPos = null;
          if (pendingClickAnimalId) {
            const targetId = pendingClickAnimalId;
            pendingClickAnimalId = null;
            callbacksRef.current.onSelectAnimal(targetId);
          }
        } else {
          moveX = dx / dist;
          moveZ = dz / dist;
        }
      }

      const len = Math.sqrt(moveX * moveX + moveZ * moveZ);
      const isMoving = len > 0.08;
      if (isMoving) {
        const normX = moveX / Math.max(len, 1);
        const normZ = moveZ / Math.max(len, 1);
        const speed = 7.4 * Math.min(len, 1);
        const nextPos = clampPlayerToMeadow(
          player.root.position.x + normX * speed * dt,
          player.root.position.z + normZ * speed * dt,
        );

        // Avoid walking straight inside the deep pond center
        const pondDx = nextPos.x - 16;
        const pondDz = nextPos.z - 2;
        const pondDist = Math.sqrt(pondDx * pondDx + pondDz * pondDz);
        if (pondDist < 2.2) {
          const push = 2.2 / Math.max(pondDist, 0.01);
          nextPos.x = 16 + pondDx * push;
          nextPos.z = 2 + pondDz * push;
        }

        player.root.position.x = nextPos.x;
        player.root.position.z = nextPos.z;

        const targetYaw = Math.atan2(normX, normZ);
        let diff = targetYaw - playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        playerYaw += diff * (1 - Math.exp(-12 * dt));
        player.root.rotation.y = playerYaw;

        walkCycle += dt * 11;
        stepSoundAccum += dt * 11;
        if (stepSoundAccum > Math.PI) {
          stepSoundAccum -= Math.PI;
          callbacksRef.current.onStepSound();
        }
        const swing = Math.sin(walkCycle) * 0.55;
        player.leftLeg.rotation.x = swing;
        player.rightLeg.rotation.x = -swing;
        player.leftArm.rotation.x = -swing * 0.7;
        player.rightArm.rotation.x = swing * 0.7;
      } else {
        const restAlpha = 1 - Math.exp(-10 * dt);
        player.leftLeg.rotation.x *= 1 - restAlpha;
        player.rightLeg.rotation.x *= 1 - restAlpha;
        player.leftArm.rotation.x *= 1 - restAlpha;
        player.rightArm.rotation.x *= 1 - restAlpha;
      }

      const py = groundHeightAt(player.root.position.x, player.root.position.z);
      const bobY = isMoving ? Math.abs(Math.sin(walkCycle)) * 0.08 : 0;
      player.root.position.y = py + bobY + (Math.hypot(player.root.position.x, player.root.position.z) < 3.1 ? 0.08 : 0);

      // Smooth 360-degree third-person orbit follow camera
      const orbitOffset = computeOrbitCameraOffset(orbitYaw, orbitPitch, orbitDistance);
      const desiredCamX = player.root.position.x + orbitOffset.dx;
      const desiredCamZ = player.root.position.z + orbitOffset.dz;
      const minCamY = groundHeightAt(desiredCamX, desiredCamZ) + 1.1;
      const desiredCamY = Math.max(minCamY, player.root.position.y + orbitOffset.dy);
      const followAlpha = 1 - Math.exp(-8.5 * dt);
      _vec3A.set(desiredCamX, desiredCamY, desiredCamZ);
      _vec3B.set(
        player.root.position.x + orbitOffset.lookX,
        player.root.position.y + 1.1,
        player.root.position.z + orbitOffset.lookZ,
      );
      camPos.lerp(_vec3A, followAlpha);
      camLook.lerp(_vec3B, followAlpha);
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      // Proximity check against all animals
      const near = findNearestAnimal(player.root.position.x, player.root.position.z, 3.35);
      const nearId = near ? near.animal.id : null;

      for (const rig of animalRigs) {
        if (rig.revealed) {
          rig.ringMat.color.setHex(0x22c55e);
          rig.ringMat.emissive.setHex(0x16a34a);
          rig.ringMat.emissiveIntensity = 0.45;
        } else if (rig.def.id === nearId) {
          rig.ringMat.color.setHex(0x38bdf8);
          rig.ringMat.emissive.setHex(0x0284c7);
          rig.ringMat.emissiveIntensity = 0.65;
        } else {
          rig.ringMat.color.setHex(0xfbbf24);
          rig.ringMat.emissive.setHex(0xd97706);
          rig.ringMat.emissiveIntensity = 0.2;
        }
      }

      if (nearId !== currentNearby) {
        currentNearby = nearId;
        callbacksRef.current.onApproachAnimal(nearId);
      }
    } else if (currentPhase === 'gameover') {
      // Gentle celebratory orbit around player
      titleTourTime += dt * 0.4;
      _vec3A.set(
        player.root.position.x + Math.sin(titleTourTime) * 8,
        player.root.position.y + 4.5,
        player.root.position.z + Math.cos(titleTourTime) * 8,
      );
      _vec3B.set(player.root.position.x, player.root.position.y + 1.2, player.root.position.z);
      const dampAlpha = 1 - Math.exp(-4 * dt);
      camPos.lerp(_vec3A, dampAlpha);
      camLook.lerp(_vec3B, dampAlpha);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    setPhase(phase) {
      currentPhase = phase;
      if (phase !== 'playing') {
        clearKeys();
        clickTargetPos = null;
        pendingClickAnimalId = null;
      }
    },
    setJoystickVector(x, y) {
      joyX = x;
      joyY = y;
      if (Math.abs(x) > 0.05 || Math.abs(y) > 0.05) {
        clickTargetPos = null;
        pendingClickAnimalId = null;
      }
    },
    markAnimalFound(id) {
      const rig = rigById.get(id);
      if (!rig || rig.revealed) return;
      rig.revealed = true;
      const mat = rig.signMesh.material as THREE.MeshStandardMaterial;
      mat.map = rig.signTexture;
      mat.needsUpdate = true;
    },
    triggerCelebration(id) {
      const rig = rigById.get(id);
      if (!rig) return;
      const originX = rig.def.position.x;
      const originY = rig.root.position.y + 1.6;
      const originZ = rig.def.position.z;
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        confettiActive[i] = 1;
        confettiLife[i] = 0.8 + Math.random() * 0.7;
        confettiPos[i].set(originX, originY, originZ);
        const angle = (i / CONFETTI_COUNT) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 2.2 + Math.random() * 3.4;
        confettiVel[i].set(
          Math.cos(angle) * speed,
          4.0 + Math.random() * 4.2,
          Math.sin(angle) * speed,
        );
      }
    },
    triggerWrongShake(id) {
      shakeTimerByAnimal.set(id, 0.45);
    },
    resetWorld() {
      player.root.position.set(0, groundHeightAt(0, 0) + 0.08, 0);
      playerYaw = Math.PI;
      player.root.rotation.y = playerYaw;
      orbitYaw = 0;
      orbitPitch = DEFAULT_ORBIT_PITCH;
      orbitDistance = DEFAULT_ORBIT_DISTANCE;
      clickTargetPos = null;
      currentNearby = null;
      callbacksRef.current.onApproachAnimal(null);
      for (const rig of animalRigs) {
        rig.revealed = false;
        const mat = rig.signMesh.material as THREE.MeshStandardMaterial;
        mat.map = rig.hiddenSignTexture;
        mat.needsUpdate = true;
      }
      const orbitOffset = computeOrbitCameraOffset(orbitYaw, orbitPitch, orbitDistance);
      camPos.set(orbitOffset.dx, orbitOffset.dy, orbitOffset.dz);
      camLook.set(orbitOffset.lookX, 1.1, orbitOffset.lookZ);
    },
    resetCamera() {
      orbitYaw = 0;
      orbitPitch = DEFAULT_ORBIT_PITCH;
      orbitDistance = DEFAULT_ORBIT_DISTANCE;
    },
    getPlayerPosition() {
      return { x: player.root.position.x, z: player.root.position.z };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('wheel', onWheel);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      for (const rig of animalRigs) {
        rig.signTexture.dispose();
        rig.hiddenSignTexture.dispose();
      }
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
