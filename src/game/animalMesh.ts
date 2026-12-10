import * as THREE from 'three';
import { AnimalSpecies, ANIMALS, TeamId, WeaponType } from './types';
import { getPlushBumpTexture } from './textures';

export interface AnimalRig {
  root: THREE.Group;
  physicsGroup: THREE.Group; // Rotated by REAL 3D cannon-es Quaternion!
  headGroup: THREE.Group;
  leftEar: THREE.Group | null;
  rightEar: THREE.Group | null;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tail: THREE.Group;
  eyesNormal: THREE.Group;
  eyesPanic: THREE.Group;
  eyesDizzy: THREE.Group;
  koStars: THREE.Group;
  iceBlock: THREE.Mesh;
  teamRing: THREE.Mesh;
  blobShadow: THREE.Mesh;
  weaponMount: THREE.Group;
  barGroup: THREE.Group;
  hpFill: THREE.Mesh;
  hpMat: THREE.MeshBasicMaterial;
  staminaFill: THREE.Mesh;
  staminaMat: THREE.MeshBasicMaterial;
  koFill: THREE.Mesh;
  koMat: THREE.MeshBasicMaterial;
  koBg: THREE.Mesh;
  currentWeapon: WeaponType | null;
  species: AnimalSpecies;
  team: TeamId;
}

function plushMat(color: string | number, fuzzy = true) {
  return new THREE.MeshPhongMaterial({
    color,
    bumpMap: fuzzy ? getPlushBumpTexture() : null,
    bumpScale: fuzzy ? 0.035 : 0,
    shininess: fuzzy ? 10 : 55,
    specular: new THREE.Color(fuzzy ? '#222222' : '#555555'),
  });
}

export function createWeaponMesh(type: WeaponType): THREE.Group {
  const g = new THREE.Group();
  if (type === 'pan') {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.075, 0.56, 10),
      plushMat('#1e293b', false)
    );
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.24;
    const pan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.34, 0.11, 16),
      new THREE.MeshPhongMaterial({ color: '#334155', shininess: 95, specular: '#cbd5e1' })
    );
    pan.position.z = 0.7;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.045, 8, 16),
      new THREE.MeshPhongMaterial({ color: '#94a3b8', shininess: 110, specular: '#ffffff' })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.045, 0.7);
    g.add(handle, pan, rim);
  } else if (type === 'freeze_gun') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.28, 0.64),
      plushMat('#0ea5e9', false)
    );
    body.position.set(0, 0.06, 0.32);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.13, 0.32, 10),
      plushMat('#e0f2fe', false)
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.08, 0.74);
    const tank = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      new THREE.MeshPhongMaterial({
        color: '#7dd3fc',
        emissive: '#0284c7',
        emissiveIntensity: 0.5,
        shininess: 100,
      })
    );
    tank.position.set(0, 0.26, 0.26);
    g.add(body, barrel, tank);
  } else if (type === 'bomb') {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 14, 12),
      new THREE.MeshPhongMaterial({ color: '#1e293b', shininess: 75, specular: '#94a3b8' })
    );
    sphere.position.set(0, 0.1, 0.35);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.04, 8, 16),
      plushMat('#ef4444', false)
    );
    band.position.set(0, 0.1, 0.35);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.12, 0.12, 10),
      plushMat('#64748b', false)
    );
    cap.position.set(0, 0.44, 0.35);
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.13),
      new THREE.MeshBasicMaterial({ color: '#fb923c' })
    );
    spark.position.set(0, 0.58, 0.35);
    g.add(sphere, band, cap, spark);
  } else if (type === 'bat') {
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.06, 1.12, 12),
      plushMat('#d97706', false)
    );
    bat.rotation.x = Math.PI / 2;
    bat.position.set(0, 0.05, 0.55);
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.28, 10),
      plushMat('#1e293b', true)
    );
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, 0.05, 0.12);
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.135, 0.14, 12),
      plushMat('#ef4444', false)
    );
    stripe.rotation.x = Math.PI / 2;
    stripe.position.set(0, 0.05, 0.86);
    g.add(bat, grip, stripe);
  } else if (type === 'banana') {
    const peel = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.095, 8, 14, Math.PI * 1.15),
      plushMat('#facc15', false)
    );
    peel.rotation.set(Math.PI / 2, 0, Math.PI * 0.2);
    peel.position.set(0, 0.08, 0.24);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.14, 6),
      plushMat('#713f12', false)
    );
    tip.position.set(0, 0.14, 0.45);
    g.add(peel, tip);
  }

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

// Body center of mass is at local y = 0 inside physicsGroup!
// Feet sit around y = -0.78, torso at -0.06, big plush head at +0.58.
export function createAnimalRig(species: AnimalSpecies, team: TeamId = 'none'): AnimalRig {
  const def = ANIMALS.find((a) => a.id === species) ?? ANIMALS[0];
  const root = new THREE.Group();
  const physicsGroup = new THREE.Group();
  root.add(physicsGroup);

  const primaryMat = plushMat(def.primaryColor, true);
  const secondaryMat = plushMat(def.secondaryColor, true);
  const accentMat = plushMat(def.accentColor, true);
  const eyeMat = new THREE.MeshPhongMaterial({ color: '#0f172a', shininess: 140, specular: '#ffffff' });
  const cheekMat = plushMat('#fda4af', true);
  const pawPadMat = plushMat('#fbcfe8', true);

  // Pear-shaped chubby plush torso (lower belly wider & super huggable!)
  const lowerTorso = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 14), primaryMat);
  lowerTorso.scale.set(1.04, 0.92, 0.98);
  lowerTorso.position.set(0, -0.18, 0);
  lowerTorso.castShadow = true;
  physicsGroup.add(lowerTorso);

  const upperTorso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), primaryMat);
  upperTorso.scale.set(1.0, 0.95, 0.94);
  upperTorso.position.set(0, 0.12, 0);
  upperTorso.castShadow = true;
  physicsGroup.add(upperTorso);

  // Soft cream tummy patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.41, 14, 12), secondaryMat);
  belly.scale.set(0.88, 1.0, 0.62);
  belly.position.set(0, -0.08, 0.28);
  physicsGroup.add(belly);

  // Cute collar / team bandana around neck
  const collarColor =
    team === 'red' ? '#ef4444' : team === 'blue' ? '#3b82f6' : def.accentColor;
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.08, 8, 18),
    plushMat(collarColor, false)
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.31, 0.02);
  physicsGroup.add(collar);

  if (team !== 'none') {
    // Little triangular bandana knot in front for crystal-clear team readability!
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.26, 4), plushMat(collarColor, false));
    knot.rotation.x = Math.PI;
    knot.position.set(0, 0.17, 0.42);
    physicsGroup.add(knot);
  }

  // Big adorable plush Head (Party Animals iconic big-head ratio!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0.04);
  physicsGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 16), primaryMat);
  head.scale.set(1.08, 0.96, 1.02);
  head.castShadow = true;
  headGroup.add(head);

  let leftEar: THREE.Group | null = null;
  let rightEar: THREE.Group | null = null;

  // Species-specific sculptural features
  if (species === 'duck') {
    const beakTop = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), plushMat('#f97316', false));
    beakTop.scale.set(1.25, 0.42, 1.15);
    beakTop.position.set(0, -0.06, 0.46);
    const beakBot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), plushMat('#ea580c', false));
    beakBot.scale.set(1.1, 0.32, 0.95);
    beakBot.position.set(0, -0.14, 0.43);
    headGroup.add(beakTop, beakBot);

    const tuft1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.16, 4, 6), primaryMat);
    tuft1.position.set(0, 0.5, 0.06);
    tuft1.rotation.x = -0.35;
    const tuft2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 4, 6), primaryMat);
    tuft2.position.set(0.08, 0.48, -0.02);
    tuft2.rotation.z = -0.45;
    headGroup.add(tuft1, tuft2);
  } else if (species === 'shark') {
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), secondaryMat);
    jaw.scale.set(1.15, 0.58, 0.88);
    jaw.position.set(0, -0.16, 0.24);
    headGroup.add(jaw);

    // Tiny adorable white shark teeth!
    const toothMat = plushMat('#ffffff', false);
    for (let i = -2; i <= 2; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), toothMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(i * 0.085, -0.09, 0.51 - Math.abs(i) * 0.03);
      headGroup.add(tooth);
    }

    // Iconic chubby dorsal fin on back
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 8), accentMat);
    fin.scale.set(0.45, 1, 1.1);
    fin.position.set(0, 0.12, -0.5);
    fin.rotation.x = -0.7;
    fin.castShadow = true;
    physicsGroup.add(fin);
  } else if (species === 'dino') {
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), primaryMat);
    snout.scale.set(1.08, 0.72, 1.15);
    snout.position.set(0, -0.07, 0.42);
    headGroup.add(snout);

    // Cute nostrils
    [-1, 1].forEach((side) => {
      const nos = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeMat);
      nos.position.set(side * 0.12, 0.02, 0.68);
      headGroup.add(nos);
    });

    // Pastel crest spikes along head & back
    const spikeColors = plushMat('#facc15', true);
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 6), spikeColors);
      spike.position.set(0, 0.42 - i * 0.25, -0.44 - i * 0.05);
      spike.rotation.x = -1.15;
      physicsGroup.add(spike);
    }
  } else {
    // Plush snout for Corgi, Cat, Panda
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), secondaryMat);
    muzzle.scale.set(1.24, 0.8, 0.85);
    muzzle.position.set(0, -0.1, 0.41);
    headGroup.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeMat);
    nose.scale.set(1.25, 0.85, 0.85);
    nose.position.set(0, -0.02, 0.58);
    headGroup.add(nose);
  }

  // Floppy physics-reactive ears!
  if (species === 'corgi' || species === 'cat') {
    const earH = species === 'corgi' ? 0.42 : 0.3;
    const earR = species === 'corgi' ? 0.19 : 0.16;
    [-1, 1].forEach((side) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.32, 0.36, -0.02);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(earR, earH, 10), primaryMat);
      ear.position.y = earH * 0.45;
      ear.rotation.z = -side * 0.26;
      ear.castShadow = true;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(earR * 0.56, earH * 0.65, 8), cheekMat);
      inner.position.set(0, earH * 0.4, 0.055);
      inner.rotation.z = -side * 0.26;
      earPivot.add(ear, inner);
      headGroup.add(earPivot);
      if (side === -1) leftEar = earPivot;
      else rightEar = earPivot;
    });
  } else if (species === 'panda') {
    [-1, 1].forEach((side) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.38, 0.39, 0);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), secondaryMat);
      earPivot.add(ear);
      headGroup.add(earPivot);
      if (side === -1) leftEar = earPivot;
      else rightEar = earPivot;

      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), secondaryMat);
      patch.scale.set(1.05, 1.28, 0.42);
      patch.position.set(side * 0.2, 0.06, 0.43);
      headGroup.add(patch);
    });
  }

  // Rosy plush cheeks
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), cheekMat);
    cheek.scale.set(1.25, 0.72, 0.42);
    cheek.position.set(side * 0.33, -0.09, 0.39);
    headGroup.add(cheek);
  });

  // 3 Expressive Eye Sets: Normal (glossy button eyes), Panic (O_O when grabbed/flying), Dizzy (X_X when KO)
  const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  const eyesNormal = new THREE.Group();
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), eyeMat);
    eye.position.set(side * 0.2, 0.08, 0.45);
    const bigShine = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), shineMat);
    bigShine.position.set(side * 0.22, 0.11, 0.515);
    const smallShine = new THREE.Mesh(new THREE.SphereGeometry(0.015, 5, 5), shineMat);
    smallShine.position.set(side * 0.18, 0.055, 0.52);
    eyesNormal.add(eye, bigShine, smallShine);
  });
  headGroup.add(eyesNormal);

  const eyesPanic = new THREE.Group();
  eyesPanic.visible = false;
  [-1, 1].forEach((side) => {
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), shineMat);
    white.position.set(side * 0.2, 0.09, 0.44);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), eyeMat);
    pupil.position.set(side * 0.2, 0.09, 0.53);
    eyesPanic.add(white, pupil);
  });
  headGroup.add(eyesPanic);

  const eyesDizzy = new THREE.Group();
  eyesDizzy.visible = false;
  [-1, 1].forEach((side) => {
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.038, 0.04), eyeMat);
    bar1.position.set(side * 0.2, 0.08, 0.49);
    bar1.rotation.z = Math.PI / 4;
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.038, 0.04), eyeMat);
    bar2.position.set(side * 0.2, 0.08, 0.49);
    bar2.rotation.z = -Math.PI / 4;
    eyesDizzy.add(bar1, bar2);
  });
  headGroup.add(eyesDizzy);

  // Stubby plush arms with paw tips
  const armMat = species === 'panda' ? secondaryMat : primaryMat;
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.48, 0.16, 0.06);
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.26, 6, 10), armMat);
    limb.position.set(0, -0.15, 0.06);
    limb.rotation.z = -side * 0.28;
    limb.castShadow = true;
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), pawPadMat);
    pad.position.set(side * 0.04, -0.29, 0.14);
    arm.add(limb, pad);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.08, -0.26, 0.2);
  rightArm.add(weaponMount);
  physicsGroup.add(leftArm, rightArm);

  // Chubby plush legs (feet bottoms sit flush at local y = -0.76 matching collider!)
  const legMat = species === 'duck' ? accentMat : species === 'panda' ? secondaryMat : primaryMat;
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.24, -0.39, 0.02);
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.18, 6, 10), legMat);
    limb.position.y = -0.14;
    limb.castShadow = true;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), legMat);
    foot.scale.set(1.0, 0.62, 1.28);
    foot.position.set(0, -0.27, 0.07);
    leg.add(limb, foot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  physicsGroup.add(leftLeg, rightLeg);

  // Plush wagging tail
  const tail = new THREE.Group();
  tail.position.set(0, -0.22, -0.46);
  const tailGeo =
    species === 'cat' || species === 'dino' || species === 'shark'
      ? new THREE.CapsuleGeometry(0.11, 0.38, 5, 8)
      : new THREE.SphereGeometry(0.18, 8, 8);
  const tailMesh = new THREE.Mesh(tailGeo, primaryMat);
  tailMesh.rotation.x = 0.72;
  tailMesh.position.set(0, 0.04, -0.15);
  tail.add(tailMesh);
  physicsGroup.add(tail);

  // Upright overhead helpers (siblings of physicsGroup so they stay upright while body ragdolls!)
  const koStars = new THREE.Group();
  koStars.position.set(0, 1.35, 0);
  koStars.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), starMat);
    star.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
    koStars.add(star);
  }
  root.add(koStars);

  // Ice Block encasement (rotates with physicsGroup so frozen blocks actually tumble & slide!)
  const iceBlock = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 1.85, 1.42),
    new THREE.MeshPhongMaterial({
      color: '#bae6fd',
      emissive: '#0284c7',
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.56,
      shininess: 120,
      specular: '#ffffff',
    })
  );
  iceBlock.position.y = 0.14;
  iceBlock.visible = false;
  physicsGroup.add(iceBlock);

  // Ground indicator ring & soft contact shadow (positioned dynamically on ground in renderer!)
  const ringColor =
    team === 'red' ? '#ef4444' : team === 'blue' ? '#3b82f6' : def.primaryColor;
  const teamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.74, 24),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    })
  );
  teamRing.rotation.x = -Math.PI / 2;

  const blobShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 18),
    new THREE.MeshBasicMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  blobShadow.rotation.x = -Math.PI / 2;

  // Overhead 3D HP, Stamina & KO/Struggle bars
  const barGroup = new THREE.Group();
  barGroup.position.set(0, 1.56, 0);
  const bgMat = new THREE.MeshBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.84 });

  // Top bar: Health (HP)
  const hpBg = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.16), bgMat);
  hpBg.position.set(0, 0.12, 0);
  const hpMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
  const hpGeo = new THREE.PlaneGeometry(1.26, 0.105);
  hpGeo.translate(0.63, 0, 0);
  const hpFill = new THREE.Mesh(hpGeo, hpMat);
  hpFill.position.set(-0.63, 0.12, 0.01);

  // Middle bar: Stamina
  const stamBg = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.1), bgMat);
  stamBg.position.set(0, -0.02, 0);
  const staminaMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const stamGeo = new THREE.PlaneGeometry(1.2, 0.06);
  stamGeo.translate(0.6, 0, 0);
  const staminaFill = new THREE.Mesh(stamGeo, staminaMat);
  staminaFill.position.set(-0.6, -0.02, 0.01);

  // Bottom contextual bar: KO Buildup (rose) OR Struggle Breakout (gold)
  const koBg = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.12), bgMat);
  koBg.position.set(0, -0.15, 0);
  koBg.visible = false;
  const koMat = new THREE.MeshBasicMaterial({ color: '#f43f5e' });
  const koGeo = new THREE.PlaneGeometry(1.1, 0.075);
  koGeo.translate(0.55, 0, 0);
  const koFill = new THREE.Mesh(koGeo, koMat);
  koFill.position.set(-0.55, -0.15, 0.01);
  koFill.visible = false;

  barGroup.add(hpBg, hpFill, stamBg, staminaFill, koBg, koFill);
  root.add(barGroup);

  return {
    root,
    physicsGroup,
    headGroup,
    leftEar,
    rightEar,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tail,
    eyesNormal,
    eyesPanic,
    eyesDizzy,
    koStars,
    iceBlock,
    teamRing,
    blobShadow,
    weaponMount,
    barGroup,
    hpFill,
    hpMat,
    staminaFill,
    staminaMat,
    koFill,
    koMat,
    koBg,
    currentWeapon: null,
    species,
    team,
  };
}

export function setRigWeapon(rig: AnimalRig, weaponType: WeaponType | null) {
  if (rig.currentWeapon === weaponType) return;
  while (rig.weaponMount.children.length > 0) {
    rig.weaponMount.remove(rig.weaponMount.children[0]);
  }
  rig.currentWeapon = weaponType;
  if (weaponType) {
    rig.weaponMount.add(createWeaponMesh(weaponType));
  }
}
