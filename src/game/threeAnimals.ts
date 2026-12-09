import * as THREE from 'three';
import type { AnimalDef, AnimalId } from './animalsData';

export interface AnimalRig {
  def: AnimalDef;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  signMesh: THREE.Mesh;
  signTexture: THREE.CanvasTexture;
  hiddenSignTexture: THREE.CanvasTexture;
  revealed: boolean;
  hitTarget: THREE.Mesh;
  baseY: number;
  animPhase: number;
}

function makeMat(
  color: number,
  roughness = 0.65,
  metalness = 0.05,
  extra?: THREE.MeshStandardMaterialParameters,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function addShadows(group: THREE.Object3D) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
}

function createEyePair(
  parent: THREE.Group,
  xOffset: number,
  y: number,
  z: number,
  size = 0.08,
  whiteBack = true,
) {
  const scleraMat = makeMat(0xffffff, 0.2, 0.0);
  const pupilMat = makeMat(0x161922, 0.12, 0.05);
  const scleraGeo = new THREE.SphereGeometry(size * 1.25, 14, 14);
  const pupilGeo = new THREE.SphereGeometry(size * 0.78, 12, 12);

  for (const side of [-1, 1]) {
    if (whiteBack) {
      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.position.set(side * xOffset, y, z);
      parent.add(sclera);
    }
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(side * xOffset, y, z + (whiteBack ? size * 0.65 : 0));
    parent.add(pupil);
  }
}

export function createSignTexture(
  title: string,
  subtitle: string,
  revealed: boolean,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Warm timber board background
  ctx.fillStyle = revealed ? '#FFFBEB' : '#5D4037';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle wood grain lines
  ctx.strokeStyle = revealed ? 'rgba(217, 119, 6, 0.14)' : 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 4;
  for (let y = 24; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y + 6);
    ctx.stroke();
  }

  // Border frame
  ctx.strokeStyle = revealed ? '#16A34A' : '#D97706';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (revealed) {
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 74px Fredoka, Trebuchet MS, sans-serif';
    ctx.fillText(title, 256, 104);

    ctx.fillStyle = '#15803D';
    ctx.font = 'bold 34px Plus Jakarta Sans, sans-serif';
    ctx.fillText(`✓ ${subtitle}`, 256, 182);
  } else {
    ctx.fillStyle = '#FDE68A';
    ctx.font = 'bold 88px Fredoka, Trebuchet MS, sans-serif';
    ctx.fillText('?', 256, 100);

    ctx.fillStyle = '#FEF3C7';
    ctx.font = 'bold 30px Plus Jakarta Sans, sans-serif';
    ctx.fillText('Ihum Ngaran Tayam', 256, 182);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Composite 3-12 part Kadazandusun explorer character pivoted at bottom-center (y=0)
 */
export function buildPlayerExplorer(): {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
} {
  const root = new THREE.Group();

  const skinMat = makeMat(0xe8b48a, 0.65, 0.02);
  const vestMat = makeMat(0x1b1e23, 0.72, 0.05); // Traditional black vest with gold trim
  const goldTrimMat = makeMat(0xf59e0b, 0.28, 0.65);
  const shirtMat = makeMat(0x16a34a, 0.7, 0.05);
  const shortsMat = makeMat(0x1e3a8a, 0.75, 0.04);
  const bootMat = makeMat(0x7c2d12, 0.6, 0.08);
  const hatMat = makeMat(0xfde68a, 0.8, 0.02);

  // Legs (pivoted at hip y = 0.62)
  const makeLeg = (x: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.62, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.42, 12), shortsMat);
    thigh.position.y = -0.22;
    legGroup.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.28), bootMat);
    boot.position.set(0, -0.52, 0.04);
    legGroup.add(boot);

    return legGroup;
  };

  const leftLeg = makeLeg(-0.17);
  const rightLeg = makeLeg(0.17);
  root.add(leftLeg, rightLeg);

  // Torso + vest + gold trim
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.62, 16), shirtMat);
  torso.position.y = 0.94;
  root.add(torso);

  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.27, 0.5, 16), vestMat);
  vest.position.y = 0.95;
  root.add(vest);

  const goldBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.09, 16), goldTrimMat);
  goldBelt.position.y = 0.68;
  root.add(goldBelt);

  // Arms (pivoted at shoulder y = 1.18)
  const makeArm = (x: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(x, 1.18, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.36, 12), shirtMat);
    sleeve.position.y = -0.18;
    armGroup.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), skinMat);
    hand.position.y = -0.4;
    armGroup.add(hand);

    return armGroup;
  };

  const leftArm = makeArm(-0.36);
  const rightArm = makeArm(0.36);
  root.add(leftArm, rightArm);

  // Head + Sun Hat
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.48;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 18), skinMat);
  headGroup.add(head);

  createEyePair(headGroup, 0.1, 0.03, 0.22, 0.042, true);

  // Smile
  const smileGeo = new THREE.TorusGeometry(0.07, 0.015, 8, 16, Math.PI);
  const smileMat = makeMat(0x7c2d12, 0.5, 0);
  const smile = new THREE.Mesh(smileGeo, smileMat);
  smile.position.set(0, -0.06, 0.25);
  smile.rotation.z = Math.PI;
  headGroup.add(smile);

  // Explorer hat (woven brim + crown + gold band)
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.045, 22), hatMat);
  brim.position.y = 0.18;
  headGroup.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.2, 18), hatMat);
  crown.position.y = 0.29;
  headGroup.add(crown);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.05, 18), goldTrimMat);
  hatBand.position.y = 0.21;
  headGroup.add(hatBand);

  root.add(headGroup);
  addShadows(root);

  return { root, leftLeg, rightLeg, leftArm, rightArm, headGroup };
}

function buildAnimalMesh(id: AnimalId): THREE.Group {
  const g = new THREE.Group();

  switch (id) {
    case 'tingau': {
      // Orange Tabby Cat (matching poster)
      const fur = makeMat(0xf59e0b, 0.72, 0.04);
      const stripe = makeMat(0xc2410c, 0.75, 0.04);
      const belly = makeMat(0xfef3c7, 0.8, 0.02);
      const pink = makeMat(0xf472b6, 0.5, 0.05);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 16), fur);
      body.scale.set(0.9, 1.05, 1.15);
      body.position.set(0, 0.56, 0);
      g.add(body);

      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), belly);
      chest.position.set(0, 0.54, 0.34);
      g.add(chest);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 18), fur);
      head.position.set(0, 1.18, 0.22);
      g.add(head);

      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 4), fur);
        ear.position.set(s * 0.28, 1.56, 0.2);
        ear.rotation.z = -s * 0.28;
        ear.rotation.y = Math.PI / 4;
        g.add(ear);

        const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.19, 4), pink);
        innerEar.position.set(s * 0.28, 1.55, 0.25);
        innerEar.rotation.z = -s * 0.28;
        innerEar.rotation.y = Math.PI / 4;
        g.add(innerEar);

        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), belly);
        paw.position.set(s * 0.24, 0.14, 0.42);
        g.add(paw);
      }

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), pink);
      nose.position.set(0, 1.14, 0.66);
      g.add(nose);

      // Curved tabby tail
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.38, -0.52),
        new THREE.Vector3(0.18, 0.65, -0.78),
        new THREE.Vector3(0.05, 1.05, -0.72),
      ]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.08, 8, false), stripe);
      g.add(tail);

      // Forehead stripe accent
      const stripePatch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.06), stripe);
      stripePatch.position.set(0, 1.44, 0.56);
      g.add(stripePatch);

      createEyePair(g, 0.16, 1.24, 0.58, 0.062, true);
      break;
    }

    case 'tasu': {
      // Puppy with floppy brown ears and red collar + gold bell (matching poster)
      const cream = makeMat(0xfef3c7, 0.78, 0.02);
      const brown = makeMat(0x9a5b25, 0.74, 0.04);
      const collarMat = makeMat(0xdc2626, 0.45, 0.1);
      const bellMat = makeMat(0xfacc15, 0.2, 0.85);
      const noseMat = makeMat(0x1f2937, 0.25, 0.1);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 16), brown);
      body.scale.set(0.95, 0.95, 1.25);
      body.position.set(0, 0.55, 0);
      g.add(body);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 14), cream);
      belly.position.set(0, 0.52, 0.32);
      g.add(belly);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 18), cream);
      head.position.set(0, 1.15, 0.25);
      g.add(head);

      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), cream);
      snout.scale.set(1.1, 0.85, 1.1);
      snout.position.set(0, 1.06, 0.62);
      g.add(snout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), noseMat);
      nose.position.set(0, 1.13, 0.79);
      g.add(nose);

      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.46, 0.28), brown);
        ear.position.set(s * 0.42, 1.08, 0.22);
        ear.rotation.z = s * 0.22;
        g.add(ear);

        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), cream);
        paw.position.set(s * 0.25, 0.14, 0.44);
        g.add(paw);
      }

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 10, 20), collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.82, 0.25);
      g.add(collar);

      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), bellMat);
      bell.position.set(0, 0.76, 0.56);
      g.add(bell);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 10), brown);
      tail.position.set(0, 0.68, -0.68);
      tail.rotation.x = -0.65;
      g.add(tail);

      createEyePair(g, 0.16, 1.24, 0.6, 0.06, true);
      break;
    }

    case 'tombolog': {
      // Cheerful Blue Bird (matching poster)
      const skyBlue = makeMat(0x0ea5e9, 0.55, 0.08);
      const wingBlue = makeMat(0x0284c7, 0.6, 0.08);
      const bellyMat = makeMat(0xe0f2fe, 0.7, 0.02);
      const beakMat = makeMat(0xf59e0b, 0.35, 0.1);

      // Wooden perch branch
      const perch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.11, 1.35, 12),
        makeMat(0x78350f, 0.85, 0.02),
      );
      perch.rotation.z = Math.PI / 2;
      perch.position.set(0, 0.55, 0);
      g.add(perch);

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, 0.58, 12),
        makeMat(0x78350f, 0.85, 0.02),
      );
      post.position.set(0, 0.28, 0);
      g.add(post);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.48, 18, 16), skyBlue);
      body.scale.set(0.92, 1.0, 1.18);
      body.position.set(0, 1.04, 0);
      g.add(body);

      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14), bellyMat);
      chest.position.set(0, 0.98, 0.24);
      g.add(chest);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 18), skyBlue);
      head.position.set(0, 1.48, 0.22);
      g.add(head);

      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 8), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 1.44, 0.64);
      g.add(beak);

      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.65), wingBlue);
        wing.position.set(s * 0.48, 1.15, -0.04);
        wing.rotation.z = s * 0.48;
        g.add(wing);
      }

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.55), wingBlue);
      tail.position.set(0, 0.95, -0.62);
      tail.rotation.x = 0.35;
      g.add(tail);

      createEyePair(g, 0.15, 1.54, 0.52, 0.055, true);
      break;
    }

    case 'sada': {
      // Striped Orange & White Clownfish hovering above lily pad / pond (matching poster)
      const orange = makeMat(0xf97316, 0.35, 0.12);
      const white = makeMat(0xffffff, 0.4, 0.05);
      const finMat = makeMat(0xfb923c, 0.35, 0.1);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 20, 18), orange);
      body.scale.set(0.68, 0.9, 1.35);
      body.position.set(0, 0.85, 0);
      g.add(body);

      // Iconic white clownfish bands
      const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.18, 18), white);
      stripe1.rotation.x = Math.PI / 2;
      stripe1.scale.set(0.95, 1, 1.2);
      stripe1.position.set(0, 0.85, 0.18);
      g.add(stripe1);

      const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.16, 18), white);
      stripe2.rotation.x = Math.PI / 2;
      stripe2.scale.set(0.95, 1, 1.2);
      stripe2.position.set(0, 0.85, -0.24);
      g.add(stripe2);

      // Tail fin
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.46, 4), finMat);
      tail.rotation.x = -Math.PI / 2;
      tail.scale.set(0.35, 1, 1);
      tail.position.set(0, 0.85, -0.78);
      g.add(tail);

      // Top dorsal fin
      const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.46), finMat);
      dorsal.position.set(0, 1.34, -0.05);
      dorsal.rotation.x = -0.25;
      g.add(dorsal);

      // Side fins
      for (const s of [-1, 1]) {
        const sideFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.08), finMat);
        sideFin.position.set(s * 0.4, 0.78, 0.1);
        sideFin.rotation.y = s * 0.45;
        g.add(sideFin);
      }

      // Water bubbles accent
      const bubbleMat = makeMat(0xbae6fd, 0.15, 0.2, { transparent: true, opacity: 0.75 });
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), bubbleMat);
      b1.position.set(0.28, 1.45, 0.45);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), bubbleMat);
      b2.position.set(0.4, 1.72, 0.48);
      g.add(b1, b2);

      createEyePair(g, 0.22, 0.94, 0.46, 0.058, true);
      break;
    }

    case 'labit': {
      // Cute White Rabbit with long pink-lined ears (matching poster)
      const white = makeMat(0xfefefe, 0.75, 0.02);
      const pink = makeMat(0xf472b6, 0.55, 0.02);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 16), white);
      body.scale.set(0.92, 0.96, 1.2);
      body.position.set(0, 0.5, 0);
      g.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 18), white);
      head.position.set(0, 1.05, 0.24);
      g.add(head);

      // Long bunny ears
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.56, 6, 12), white);
        ear.position.set(s * 0.18, 1.72, 0.18);
        ear.rotation.z = -s * 0.14;
        g.add(ear);

        const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.42, 6, 10), pink);
        inner.position.set(s * 0.18, 1.71, 0.24);
        inner.rotation.z = -s * 0.14;
        g.add(inner);

        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), white);
        foot.scale.set(0.9, 0.65, 1.4);
        foot.position.set(s * 0.24, 0.11, 0.4);
        g.add(foot);
      }

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), pink);
      nose.position.set(0, 1.02, 0.65);
      g.add(nose);

      const cottonTail = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), white);
      cottonTail.position.set(0, 0.42, -0.64);
      g.add(cottonTail);

      createEyePair(g, 0.16, 1.12, 0.58, 0.056, true);
      break;
    }

    case 'godingan': {
      // Friendly Gray Baby Elephant with big pink ears & curved trunk (matching poster)
      const gray = makeMat(0x94a3b8, 0.72, 0.04);
      const pink = makeMat(0xf9a8d4, 0.65, 0.02);
      const nail = makeMat(0xf1f5f9, 0.5, 0.05);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.68, 18, 16), gray);
      body.scale.set(1.0, 0.95, 1.2);
      body.position.set(0, 0.72, 0);
      g.add(body);

      // 4 sturdy legs
      const legOffsets: [number, number][] = [
        [-0.32, 0.35],
        [0.32, 0.35],
        [-0.32, -0.35],
        [0.32, -0.35],
      ];
      for (const [lx, lz] of legOffsets) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.52, 12), gray);
        leg.position.set(lx, 0.26, lz);
        g.add(leg);

        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), nail);
        toe.position.set(lx, 0.07, lz + 0.17);
        g.add(toe);
      }

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 18), gray);
      head.position.set(0, 1.25, 0.42);
      g.add(head);

      // Big floppy ears
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 18), gray);
        ear.rotation.z = Math.PI / 2;
        ear.rotation.y = s * 0.35;
        ear.position.set(s * 0.64, 1.28, 0.32);
        g.add(ear);

        const earPink = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.11, 16), pink);
        earPink.rotation.z = Math.PI / 2;
        earPink.rotation.y = s * 0.35;
        earPink.position.set(s * 0.64, 1.28, 0.35);
        g.add(earPink);
      }

      // Curved playful trunk
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.15, 0.85),
        new THREE.Vector3(0, 0.92, 1.14),
        new THREE.Vector3(0, 1.18, 1.32),
      ]);
      const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.12, 10, false), gray);
      g.add(trunk);

      createEyePair(g, 0.2, 1.34, 0.86, 0.062, true);
      break;
    }

    case 'mondou': {
      // Golden Lion with fluffy brown mane (matching poster)
      const gold = makeMat(0xfbbf24, 0.68, 0.05);
      const maneMat = makeMat(0x78350f, 0.82, 0.02);
      const cream = makeMat(0xfef3c7, 0.72, 0.02);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 16), gold);
      body.scale.set(0.95, 0.95, 1.22);
      body.position.set(0, 0.56, 0);
      g.add(body);

      const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.64, 1), maneMat);
      mane.scale.set(1.08, 1.08, 0.72);
      mane.position.set(0, 1.18, 0.18);
      g.add(mane);

      const face = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 18), gold);
      face.position.set(0, 1.18, 0.35);
      g.add(face);

      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 14), cream);
      muzzle.position.set(0, 1.07, 0.7);
      g.add(muzzle);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), maneMat);
      nose.position.set(0, 1.15, 0.86);
      g.add(nose);

      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), gold);
        ear.position.set(s * 0.34, 1.54, 0.28);
        g.add(ear);

        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), gold);
        paw.position.set(s * 0.25, 0.14, 0.44);
        g.add(paw);
      }

      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.45, -0.56),
        new THREE.Vector3(0.25, 0.78, -0.8),
      ]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.06, 8, false), gold);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), maneMat);
      tuft.position.set(0.25, 0.8, -0.82);
      g.add(tail, tuft);

      createEyePair(g, 0.16, 1.26, 0.7, 0.056, true);
      break;
    }

    case 'kara': {
      // Friendly Monkey waving with curly tail (matching poster)
      const fur = makeMat(0x92400e, 0.75, 0.03);
      const faceMat = makeMat(0xfde68a, 0.7, 0.02);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.48, 18, 16), fur);
      body.scale.set(0.9, 1.05, 0.9);
      body.position.set(0, 0.56, 0);
      g.add(body);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), faceMat);
      belly.position.set(0, 0.56, 0.25);
      g.add(belly);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 18), fur);
      head.position.set(0, 1.18, 0.12);
      g.add(head);

      const faceMask = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 16), faceMat);
      faceMask.scale.set(1.0, 0.95, 0.75);
      faceMask.position.set(0, 1.15, 0.29);
      g.add(faceMask);

      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 14), faceMat);
        ear.rotation.x = Math.PI / 2;
        ear.position.set(s * 0.44, 1.22, 0.1);
        g.add(ear);
      }

      // Waving right arm + resting left arm
      const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.4, 6, 10), fur);
      leftArm.position.set(-0.46, 0.62, 0.12);
      leftArm.rotation.z = 0.4;
      g.add(leftArm);

      const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 6, 10), fur);
      rightArm.position.set(0.5, 1.08, 0.16);
      rightArm.rotation.z = -0.7;
      g.add(rightArm);

      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.38, -0.4),
        new THREE.Vector3(-0.35, 0.7, -0.68),
        new THREE.Vector3(-0.2, 1.12, -0.58),
      ]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.065, 8, false), fur);
      g.add(tail);

      createEyePair(g, 0.14, 1.22, 0.48, 0.056, true);
      break;
    }

    case 'sapi': {
      // Spotted Black & White Cow with horns and golden bell (matching poster)
      const white = makeMat(0xffffff, 0.72, 0.03);
      const black = makeMat(0x1e293b, 0.72, 0.04);
      const pink = makeMat(0xf9a8d4, 0.6, 0.02);
      const hornMat = makeMat(0xfde047, 0.4, 0.15);
      const collarMat = makeMat(0xdc2626, 0.45, 0.1);
      const bellMat = makeMat(0xfacc15, 0.2, 0.85);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 18, 16), white);
      body.scale.set(0.95, 0.92, 1.32);
      body.position.set(0, 0.68, 0);
      g.add(body);

      // Cow spots
      const spot1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), black);
      spot1.position.set(-0.42, 0.76, -0.1);
      const spot2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), black);
      spot2.position.set(0.4, 0.7, 0.18);
      g.add(spot1, spot2);

      // 4 legs
      for (const [lx, lz] of [
        [-0.28, 0.36],
        [0.28, 0.36],
        [-0.28, -0.36],
        [0.28, -0.36],
      ] as [number, number][]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.48, 10), white);
        leg.position.set(lx, 0.24, lz);
        g.add(leg);
      }

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 18), white);
      head.position.set(0, 1.2, 0.48);
      g.add(head);

      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), pink);
      muzzle.scale.set(1.15, 0.8, 0.9);
      muzzle.position.set(0, 1.04, 0.82);
      g.add(muzzle);

      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 10), hornMat);
        horn.position.set(s * 0.24, 1.6, 0.46);
        horn.rotation.z = -s * 0.35;
        g.add(horn);

        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), black);
        ear.position.set(s * 0.42, 1.32, 0.44);
        g.add(ear);
      }

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 10, 20), collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.94, 0.36);
      g.add(collar);

      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), bellMat);
      bell.position.set(0, 0.84, 0.68);
      g.add(bell);

      createEyePair(g, 0.18, 1.28, 0.8, 0.058, true);
      break;
    }

    case 'manuk': {
      // White Hen with bright red comb & orange beak (matching poster)
      const white = makeMat(0xffffff, 0.72, 0.03);
      const combRed = makeMat(0xdc2626, 0.5, 0.05);
      const beakMat = makeMat(0xf59e0b, 0.35, 0.1);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 16), white);
      body.scale.set(0.95, 0.92, 1.22);
      body.position.set(0, 0.62, 0);
      g.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 18), white);
      head.position.set(0, 1.15, 0.28);
      g.add(head);

      // Red comb (3 bumps on top)
      for (let i = -1; i <= 1; i++) {
        const bump = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), combRed);
        bump.position.set(0, 1.48 - Math.abs(i) * 0.03, 0.28 + i * 0.12);
        g.add(bump);
      }

      // Red wattle under beak
      const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), combRed);
      wattle.position.set(0, 0.96, 0.58);
      g.add(wattle);

      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 8), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 1.1, 0.66);
      g.add(beak);

      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), white);
        wing.scale.set(0.45, 0.85, 1.15);
        wing.position.set(s * 0.45, 0.66, -0.02);
        g.add(wing);

        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), beakMat);
        leg.position.set(s * 0.18, 0.17, 0.06);
        g.add(leg);
      }

      // Tail feathers
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 8), white);
      tail.position.set(0, 0.88, -0.6);
      tail.rotation.x = -0.55;
      g.add(tail);

      createEyePair(g, 0.15, 1.2, 0.54, 0.052, true);
      break;
    }
  }

  addShadows(g);
  return g;
}

export function buildAnimalStation(
  def: AnimalDef,
  groundY: number,
  maxAnisotropy: number,
): AnimalRig {
  const root = new THREE.Group();
  root.position.set(def.position.x, groundY, def.position.z);
  root.rotation.y = def.rotationY;

  // Soft radial contact shadow / grass ring around station
  const ringGeo = new THREE.RingGeometry(1.55, 1.92, 36);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.25,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.03;
  root.add(ringMesh);

  // Stone meadow pedestal
  const plinthMat = makeMat(0xe2e8f0, 0.85, 0.04);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.34, 0.24, 24), plinthMat);
  plinth.position.y = 0.12;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  root.add(plinth);

  // Animal composite body group mounted cleanly atop pedestal
  const bodyGroup = buildAnimalMesh(def.id);
  const baseY = 0.24;
  bodyGroup.position.y = baseY;
  root.add(bodyGroup);

  // Wooden signpost beside the pedestal
  const postMat = makeMat(0x78350f, 0.88, 0.02);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 1.15, 10), postMat);
  post.position.set(1.38, 0.575, 0.35);
  post.castShadow = true;
  root.add(post);

  const hiddenSignTexture = createSignTexture(
    def.kadazan,
    def.english,
    false,
    def.accentColor,
    maxAnisotropy,
  );
  const signTexture = createSignTexture(
    def.kadazan,
    def.english,
    true,
    def.accentColor,
    maxAnisotropy,
  );

  const signMat = new THREE.MeshStandardMaterial({
    map: hiddenSignTexture,
    color: 0xffffff,
    roughness: 0.55,
    metalness: 0.02,
  });
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.58, 0.08), signMat);
  signMesh.position.set(1.38, 1.18, 0.35);
  signMesh.rotation.y = -0.25;
  signMesh.castShadow = true;
  root.add(signMesh);

  // Invisible raycast proxy cylinder for easy clicking/tapping
  const hitGeo = new THREE.CylinderGeometry(1.65, 1.65, 2.4, 12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitTarget = new THREE.Mesh(hitGeo, hitMat);
  hitTarget.position.y = 1.2;
  hitTarget.userData.animalId = def.id;
  root.add(hitTarget);

  return {
    def,
    root,
    bodyGroup,
    ringMesh,
    ringMat,
    signMesh,
    signTexture,
    hiddenSignTexture,
    revealed: false,
    hitTarget,
    baseY,
    animPhase: Math.random() * Math.PI * 2,
  };
}
