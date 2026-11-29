import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// Shared singleton GLTF + self-hosted Draco loader (zero third-party CDN calls).
let sharedLoader = null;
let sharedStageTexture = null;
const clipCache = new Map();

function getStudioStageTexture() {
  if (sharedStageTexture || typeof document === 'undefined') return sharedStageTexture;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 12, half, half, half);
  grad.addColorStop(0.0, '#273552');
  grad.addColorStop(0.45, '#19243b');
  grad.addColorStop(0.82, '#10182b');
  grad.addColorStop(1.0, '#0a0f1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle geometric calibration rings + crosshairs
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1.5;
  [0.28, 0.52, 0.76].forEach((r) => {
    ctx.beginPath();
    ctx.arc(half, half, half * r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(15, 185, 166, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(half, half * 0.14);
  ctx.lineTo(half, size - half * 0.14);
  ctx.moveTo(half * 0.14, half);
  ctx.lineTo(size - half * 0.14, half);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedStageTexture = tex;
  return tex;
}

function getGltfLoader() {
  if (sharedLoader) return sharedLoader;
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  dracoLoader.preload();
  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);
  sharedLoader = loader;
  return sharedLoader;
}

/**
 * Loads an animation-only GLB clip bundle on demand and caches it in memory.
 */
export async function loadExerciseClips(clipUrl) {
  if (!clipUrl) return [];
  if (!clipCache.has(clipUrl)) {
    const loader = getGltfLoader();
    const promise = new Promise((resolve, reject) => {
      loader.load(
        clipUrl,
        (gltf) => resolve(gltf.animations || []),
        undefined,
        (err) => {
          clipCache.delete(clipUrl);
          reject(err);
        },
      );
    });
    clipCache.set(clipUrl, promise);
  }
  return clipCache.get(clipUrl);
}

/**
 * Creates an authentic commercial rubber hex dumbbell with steel knurled grip.
 */
export function createRealisticHexDumbbell(steelBarMat, hexPlateMat) {
  const group = new THREE.Group();
  group.name = 'hex_dumbbell';

  const barGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.21, 16);
  const bar = new THREE.Mesh(barGeo, steelBarMat);
  bar.castShadow = true;
  group.add(bar);

  [-0.095, 0.095].forEach((pos) => {
    const headGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.044, 6);
    const head = new THREE.Mesh(headGeo, hexPlateMat);
    head.position.y = pos;
    head.castShadow = true;
    group.add(head);

    const rimGeo = new THREE.CylinderGeometry(0.056, 0.062, 0.008, 6);
    const rim = new THREE.Mesh(rimGeo, steelBarMat);
    rim.position.y = pos > 0 ? pos + 0.024 : pos - 0.024;
    group.add(rim);

    const collarGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.014, 12);
    const collar = new THREE.Mesh(collarGeo, steelBarMat);
    collar.position.y = pos > 0 ? pos - 0.025 : pos + 0.025;
    group.add(collar);
  });

  return group;
}

/**
 * Creates a sleek athletic water bottle for water-bottle curl variations.
 */
function createWaterBottleProp(steelBarMat) {
  const group = new THREE.Group();
  group.name = 'water_bottle';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0e7490,
    roughness: 0.28,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.2,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.20, 18), bodyMat);
  body.castShadow = true;
  group.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.032, 0.028, 16), steelBarMat);
  neck.position.y = 0.114;
  group.add(neck);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.026, 16), capMat);
  cap.position.y = 0.136;
  group.add(cap);

  return group;
}

/**
 * Creates a clean athletic weighted backpack attached to dorsal torso.
 */
function createBackpackProp() {
  const group = new THREE.Group();
  group.name = 'weighted_backpack';

  const packMat = new THREE.MeshStandardMaterial({
    color: 0x243047,
    roughness: 0.74,
    metalness: 0.1,
  });
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x33415c,
    roughness: 0.68,
    metalness: 0.12,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x161e2e,
    roughness: 0.85,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x14b8a6,
    roughness: 0.45,
    metalness: 0.25,
  });

  // Tapered main shell + rounded upper crown so it reads as an athletic rucksack
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.132, 0.26, 12), packMat);
  body.scale.set(1.05, 1.0, 0.56);
  body.position.set(0, -0.02, 0);
  body.castShadow = true;
  group.add(body);

  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), shellMat);
  crown.scale.set(1.05, 0.85, 0.56);
  crown.position.set(0, 0.11, 0);
  crown.castShadow = true;
  group.add(crown);

  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.145, 0.045), shellMat);
  pocket.position.set(0, -0.06, -0.068);
  pocket.castShadow = true;
  group.add(pocket);

  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.016), trimMat);
  zip.position.set(0, 0.02, -0.088);
  group.add(zip);

  const haulLoop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 8, 16, Math.PI), trimMat);
  haulLoop.position.set(0, 0.20, -0.01);
  group.add(haulLoop);

  // Curved shoulder straps wrapping up and forward around shoulders
  [-0.082, 0.082].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 8, 16, Math.PI * 1.1), strapMat);
    strap.rotation.y = Math.PI / 2;
    strap.rotation.z = -0.35;
    strap.position.set(sx, 0.08, 0.08);
    strap.castShadow = true;
    group.add(strap);
  });

  return group;
}

/**
 * Creates the commercial studio floor mat & subtle radial stage platform.
 */
export function createGymFloorMat() {
  const floorGroup = new THREE.Group();
  floorGroup.name = 'gym_floor';
  floorGroup.position.y = 0;

  const stageTexture = getStudioStageTexture();
  // Base subtle dark platform disc with studio spotlight map
  const stageGeo = new THREE.CylinderGeometry(1.36, 1.44, 0.024, 56);
  const stageMat = new THREE.MeshStandardMaterial({
    color: stageTexture ? 0xffffff : 0x0f172a,
    map: stageTexture || null,
    roughness: 0.78,
    metalness: 0.14,
  });
  const stage = new THREE.Mesh(stageGeo, stageMat);
  stage.position.y = -0.012;
  stage.receiveShadow = true;
  floorGroup.add(stage);

  // Brushed outer plinth bezel ring
  const bezelGeo = new THREE.TorusGeometry(1.36, 0.012, 10, 64);
  bezelGeo.rotateX(Math.PI / 2);
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.4,
    metalness: 0.65,
  });
  const bezel = new THREE.Mesh(bezelGeo, bezelMat);
  bezel.position.y = 0.001;
  floorGroup.add(bezel);

  // Subtle perimeter accent ring
  const ringGeo = new THREE.RingGeometry(1.17, 1.19, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x0fb9a6,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.002;
  floorGroup.add(ring);

  // Exercise mat (toggled on/off dynamically)
  const matGroup = new THREE.Group();
  matGroup.name = 'exercise_mat';

  const padGeo = new THREE.BoxGeometry(0.84, 0.016, 1.94);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c46,
    roughness: 0.82,
    metalness: 0.06,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.008;
  pad.receiveShadow = true;
  matGroup.add(pad);

  const centerStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.002, 1.72),
    new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.4 }),
  );
  centerStripe.position.y = 0.0165;
  matGroup.add(centerStripe);

  const borderGeo = new THREE.BoxGeometry(0.865, 0.006, 1.965);
  const borderMat = new THREE.MeshStandardMaterial({
    color: 0x14b8a6,
    roughness: 0.5,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
  });
  const border = new THREE.Mesh(borderGeo, borderMat);
  border.position.y = 0.003;
  matGroup.add(border);

  floorGroup.add(matGroup);
  return { floorGroup, matGroup };
}

/**
 * Builds all modular studio props (bars, chair/plyo box, wall, calf block, weights)
 * attached to the rig root/bones so `updateRigProps` can swap them cleanly per exercise.
 */
function buildStudioProps(root, bones, isRiggedModel) {
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3d4b66,
    roughness: 0.34,
    metalness: 0.82,
  });
  const chromeGripMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.9,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x2d3c56,
    roughness: 0.68,
    metalness: 0.12,
  });
  const hexPlateMat = new THREE.MeshStandardMaterial({
    color: 0x2b3446,
    roughness: 0.52,
    metalness: 0.35,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x2c3c58,
    roughness: 0.84,
    metalness: 0.08,
    transparent: true,
    opacity: 0.92,
  });
  const trimAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0fb9a6,
    roughness: 0.48,
    metalness: 0.25,
  });

  const { floorGroup, matGroup } = createGymFloorMat();
  root.add(floorGroup);

  // 1. Overhead Pull-up Bar Rig (crossbar at Y=2.10m, Z=0.0)
  const pullupBar = new THREE.Group();
  pullupBar.name = 'prop_pullup_bar';
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1.32, 16), chromeGripMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 2.10, 0);
  topBar.castShadow = true;
  pullupBar.add(topBar);
  [-0.62, 0.62].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.15, 12), steelMat);
    post.position.set(x, 1.075, 0);
    post.castShadow = true;
    pullupBar.add(post);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.05, 12), chromeGripMat);
    collar.position.set(x, 2.10, 0);
    pullupBar.add(collar);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, 0.82), steelMat);
    foot.position.set(x, 0.015, 0);
    pullupBar.add(foot);
  });
  pullupBar.visible = false;
  root.add(pullupBar);

  // 2. Low Bar for Inverted Rows (crossbar at Y=0.92m, Z=+0.28m)
  const lowBar = new THREE.Group();
  lowBar.name = 'prop_low_bar';
  const rowCross = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1.18, 16), chromeGripMat);
  rowCross.rotation.z = Math.PI / 2;
  rowCross.position.set(0, 0.92, 0.28);
  rowCross.castShadow = true;
  lowBar.add(rowCross);
  [-0.56, 0.56].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.96, 12), steelMat);
    post.position.set(x, 0.48, 0.28);
    post.castShadow = true;
    lowBar.add(post);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.045, 12), chromeGripMat);
    collar.position.set(x, 0.92, 0.28);
    lowBar.add(collar);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.56), steelMat);
    foot.position.set(x, 0.015, 0.28);
    lowBar.add(foot);
  });
  lowBar.visible = false;
  root.add(lowBar);

  // 3. Sturdy Plyo Box / Gym Chair (top height = 0.45m)
  const chair = new THREE.Group();
  chair.name = 'prop_chair';
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.056, 0.40), padMat);
  cushion.position.y = 0.422;
  cushion.castShadow = true;
  cushion.receiveShadow = true;
  chair.add(cushion);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.492, 0.016, 0.412), steelMat);
  skirt.position.y = 0.392;
  chair.add(skirt);
  const accentLip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.008, 0.012), trimAccentMat);
  accentLip.position.set(0, 0.392, 0.205);
  chair.add(accentLip);
  [[-0.20, -0.16], [0.20, -0.16], [-0.20, 0.16], [0.20, 0.16]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.39, 10), steelMat);
    leg.position.set(lx, 0.195, lz);
    leg.castShadow = true;
    chair.add(leg);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 10), chromeGripMat);
    cap.position.set(lx, 0.009, lz);
    chair.add(cap);
  });
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.34), steelMat);
  brace.position.y = 0.19;
  chair.add(brace);
  chair.visible = false;
  root.add(chair);

  // 4. Architectural Wall Panel (for Wall Sit & Wall HSPU)
  const wall = new THREE.Group();
  wall.name = 'prop_wall';
  const wallPanel = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.25, 0.06), wallMat);
  wallPanel.position.set(0, 1.125, -0.39);
  wallPanel.receiveShadow = true;
  wall.add(wallPanel);
  const wallTrim = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.04, 0.08), steelMat);
  wallTrim.position.set(0, 0.02, -0.39);
  wall.add(wallTrim);
  [-0.68, 0.68].forEach((wx) => {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.026, 2.25, 0.075), steelMat);
    stile.position.set(wx, 1.125, -0.39);
    wall.add(stile);
  });
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.39, 0.032, 0.08), steelMat);
  topCap.position.set(0, 2.25, -0.39);
  wall.add(topCap);
  wall.visible = false;
  root.add(wall);

  // 5. Calf Step Block (height 0.065m under ball of foot)
  const calfBlock = new THREE.Group();
  calfBlock.name = 'prop_calf_block';
  const blockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.056, 0.22), padMat);
  blockMesh.position.set(0, 0.028, 0.07);
  blockMesh.castShadow = true;
  blockMesh.receiveShadow = true;
  calfBlock.add(blockMesh);
  const treadMesh = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.008, 0.20), chromeGripMat);
  treadMesh.position.set(0, 0.060, 0.07);
  calfBlock.add(treadMesh);
  calfBlock.visible = false;
  root.add(calfBlock);

  // 6. Hand-held Weights (Dumbbells & Water Bottles) attached to hands
  const dumbbells = [];
  const bottles = [];
  const handR = isRiggedModel ? bones.RightHand : bones.rightWrist;
  const handL = isRiggedModel ? bones.LeftHand : bones.leftWrist;

  [
    { bone: handL, sgn: 1 },
    { bone: handR, sgn: -1 },
  ].forEach(({ bone, sgn }) => {
    if (!bone) return;
    const db = createRealisticHexDumbbell(chromeGripMat, hexPlateMat);
    if (isRiggedModel) {
      // Rigged Left/RightHand: +Y points toward fingertips, -Z toward palm
      db.position.set(0.0, 0.052, -0.024);
      db.rotation.set(0, 0, Math.PI / 2);
    } else {
      db.position.set(0, -0.036, 0.008);
      db.rotation.set(0, 0, Math.PI / 2);
    }
    db.visible = false;
    bone.add(db);
    dumbbells.push(db);

    const bt = createWaterBottleProp(chromeGripMat);
    if (isRiggedModel) {
      bt.position.set(sgn * 0.0, 0.052, -0.026);
      bt.rotation.set(0, 0, Math.PI / 2);
    } else {
      bt.position.set(0, -0.036, 0.008);
      bt.rotation.set(0, 0, Math.PI / 2);
    }
    bt.visible = false;
    bone.add(bt);
    bottles.push(bt);
  });

  // 7. Wearable Backpack attached to upper torso dorsal back
  const spineBone = isRiggedModel ? bones.Spine2 : bones.chest;
  let backpack = null;
  if (spineBone) {
    backpack = createBackpackProp();
    if (isRiggedModel) {
      // Spine2 in rigged model: +Y points up, +Z points forward (+Z/-Y), so -Z is back!
      backpack.position.set(0, -0.06, -0.145);
    } else {
      backpack.position.set(0, 0.0, -0.22);
    }
    backpack.visible = false;
    spineBone.add(backpack);
  }

  return {
    matGroup,
    pullupBar,
    lowBar,
    chair,
    wall,
    calfBlock,
    dumbbells,
    bottles,
    backpack,
  };
}

const CHAIR_LOCATIONS = {
  front_hands: [0, 0, 0.56],     // Incline push-ups (hands on chair)
  rear_foot: [0, 0, -0.78],      // Decline push-ups / Elevated pike / Inverted row elevated
  rear_bss: [0, 0, -0.62],       // Bulgarian split squat rear foot
  behind_dip: [0, 0, -0.36],     // Chair dips (front edge at -0.16)
  behind_box: [0, 0, -0.34],     // Single-leg box squats
};

/**
 * Dynamically swaps visible props based on the resolved exercise configuration.
 */
export function updateRigProps(rig, propsConfig = {}, clipId = '') {
  if (!rig || !rig.props) return;
  const p = rig.props;

  if (p.matGroup) p.matGroup.visible = Boolean(propsConfig.mat);
  if (p.pullupBar) p.pullupBar.visible = Boolean(propsConfig.pullupBar);
  if (p.lowBar) p.lowBar.visible = Boolean(propsConfig.lowBar);
  if (p.wall) p.wall.visible = Boolean(propsConfig.wall);
  if (p.calfBlock) p.calfBlock.visible = Boolean(propsConfig.calfBlock);
  if (p.backpack) p.backpack.visible = Boolean(propsConfig.backpack);

  if (p.chair) {
    const chairMode = propsConfig.chair || 'none';
    if (chairMode === 'none') {
      p.chair.visible = false;
    } else {
      p.chair.visible = true;
      const key = chairMode === 'rear_foot' && clipId === 'bulgarian_split_squat' ? 'rear_bss' : chairMode;
      const pos = CHAIR_LOCATIONS[key] || [0, 0, -0.62];
      p.chair.position.set(...pos);
    }
  }

  const weightMode = propsConfig.curlWeights || 'none';
  p.dumbbells.forEach((m) => { m.visible = weightMode === 'dumbbells'; });
  p.bottles.forEach((m) => { m.visible = weightMode === 'bottles'; });
}

/**
 * Loads the optimized, Draco-compressed, anatomically rigged 3D athlete.
 */
export async function loadRiggedHumanAthlete(modelUrl = '/models/human_athlete.glb') {
  const loader = getGltfLoader();

  return new Promise((resolve, reject) => {
    loader.load(
      modelUrl,
      (gltf) => {
        const root = gltf.scene;
        root.name = 'real_human_athlete';

        const bones = {};
        root.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            obj.frustumCulled = false;
            if (obj.material) {
              obj.material.roughness = Math.max(obj.material.roughness ?? 0.55, 0.48);
              obj.material.metalness = 0.0;
            }
          }
          if (obj.isBone) {
            bones[obj.name] = obj;
          }
        });

        const restQuaternions = {};
        const restPositions = {};
        for (const [name, bone] of Object.entries(bones)) {
          restQuaternions[name] = bone.quaternion.clone();
          restPositions[name] = bone.position.clone();
        }

        const props = buildStudioProps(root, bones, true);
        const mixer = new THREE.AnimationMixer(root);

        resolve({
          isRiggedModel: true,
          root,
          bones,
          restQuaternions,
          restPositions,
          mixer,
          actions: new Map(),
          activeAction: null,
          props,
          dumbbells: props.dumbbells,
          meshes: { dumbbells: props.dumbbells },
          materials: {},
        });
      },
      undefined,
      (err) => reject(err),
    );
  });
}

/**
 * Procedural 3D human athletic mannequin as instantaneous load fallback.
 * Uses clean natural materials (no red glowing muscles) and shares dynamic props.
 */
export function createAnatomicalMannequin() {
  const root = new THREE.Group();
  root.name = 'athlete_root';

  const humanSkinMat = new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.68, metalness: 0.02 });
  const humanMuscleMat = new THREE.MeshStandardMaterial({ color: 0xd49b74, roughness: 0.65, metalness: 0.02 });
  const bicepMat = new THREE.MeshStandardMaterial({ color: 0xdca882, roughness: 0.64, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.90, metalness: 0.04 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.85, metalness: 0.04 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x263248, roughness: 0.86, metalness: 0.04 });
  const sneakerUpperMat = new THREE.MeshStandardMaterial({ color: 0x2b3242, roughness: 0.8, metalness: 0.08 });
  const sneakerSoleMat = new THREE.MeshStandardMaterial({ color: 0xe9eef4, roughness: 0.55, metalness: 0.04 });

  const rig = {
    isRiggedModel: false,
    root,
    materials: {
      bicepMat,
      secondaryMuscleMat: humanMuscleMat,
      skinMat: humanSkinMat,
      muscleMat: humanMuscleMat,
    },
    meshes: {
      leftBicep: null,
      rightBicep: null,
      leftForearm: null,
      rightForearm: null,
      dumbbells: [],
    },
    bones: {},
  };

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);
  rig.bones.pelvis = pelvis;

  const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.145, 0.16, 18), shortsMat);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  const spine = new THREE.Group();
  spine.position.y = 0.08;
  pelvis.add(spine);
  rig.bones.spine = spine;

  const waistMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.145, 0.18, 18), shirtMat);
  waistMesh.position.set(0, 0.10, 0);
  spine.add(waistMesh);

  const chest = new THREE.Group();
  chest.position.y = 0.22;
  spine.add(chest);
  rig.bones.chest = chest;

  const ribcageMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.168, 0.24, 18), shirtMat);
  ribcageMesh.castShadow = true;
  chest.add(ribcageMesh);

  const neck = new THREE.Group();
  neck.position.y = 0.16;
  chest.add(neck);
  rig.bones.neck = neck;
  neck.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.11, 16), humanSkinMat));

  const head = new THREE.Group();
  head.position.y = 0.12;
  neck.add(head);
  rig.bones.head = head;

  const headGeo = new THREE.SphereGeometry(0.105, 20, 20);
  headGeo.scale(0.92, 1.15, 1.02);
  head.add(new THREE.Mesh(headGeo, humanSkinMat));

  const hairCapGeo = new THREE.SphereGeometry(0.104, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
  hairCap.position.set(0, 0.036, -0.02);
  head.add(hairCap);

  function buildArm(isLeft) {
    // Facing +Z: anatomical Left is +X, anatomical Right is -X!
    const side = isLeft ? 1 : -1;
    const prefix = isLeft ? 'left' : 'right';

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.23, 0.09, 0);
    chest.add(shoulder);
    rig.bones[`${prefix}Shoulder`] = shoulder;

    const deltoidMesh = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 16), shirtMat);
    deltoidMesh.position.set(side * 0.02, 0, 0);
    shoulder.add(deltoidMesh);

    const upperArm = new THREE.Group();
    shoulder.add(upperArm);
    rig.bones[`${prefix}UpperArm`] = upperArm;

    const armBoneMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.26, 16), humanSkinMat);
    armBoneMesh.position.y = -0.13;
    armBoneMesh.castShadow = true;
    upperArm.add(armBoneMesh);

    const bicepMesh = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 14), bicepMat);
    bicepMesh.scale.set(0.92, 1.32, 1.05);
    bicepMesh.position.set(0, -0.11, 0.03);
    upperArm.add(bicepMesh);
    rig.meshes[`${prefix}Bicep`] = bicepMesh;

    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    upperArm.add(elbow);
    rig.bones[`${prefix}Elbow`] = elbow;
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 12), humanSkinMat));

    const forearm = new THREE.Group();
    elbow.add(forearm);
    rig.bones[`${prefix}Forearm`] = forearm;

    const forearmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.034, 0.25, 16), humanSkinMat);
    forearmMesh.position.y = -0.125;
    forearmMesh.castShadow = true;
    forearm.add(forearmMesh);

    const wrist = new THREE.Group();
    wrist.position.y = -0.25;
    forearm.add(wrist);
    rig.bones[`${prefix}Wrist`] = wrist;

    const palmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.065, 0.036), humanSkinMat);
    palmMesh.position.y = -0.032;
    wrist.add(palmMesh);
  }

  buildArm(true);
  buildArm(false);

  function buildLeg(isLeft) {
    const side = isLeft ? 1 : -1;
    const prefix = isLeft ? 'left' : 'right';

    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.04, 0);
    pelvis.add(hip);
    rig.bones[`${prefix}Hip`] = hip;

    const thighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.064, 0.42, 16), shortsMat);
    thighMesh.position.y = -0.21;
    thighMesh.castShadow = true;
    hip.add(thighMesh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);
    rig.bones[`${prefix}Knee`] = knee;

    const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.044, 0.40, 16), shortsMat);
    shinMesh.position.y = -0.20;
    shinMesh.castShadow = true;
    knee.add(shinMesh);

    const ankle = new THREE.Group();
    ankle.position.y = -0.40;
    knee.add(ankle);
    rig.bones[`${prefix}Ankle`] = ankle;

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.022, 0.19), sneakerSoleMat);
    sole.position.set(0, -0.042, 0.045);
    ankle.add(sole);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.046, 0.17), sneakerUpperMat);
    upper.position.set(0, -0.015, 0.04);
    ankle.add(upper);
  }

  buildLeg(true);
  buildLeg(false);

  rig.props = buildStudioProps(root, rig.bones, false);
  rig.meshes.dumbbells = rig.props.dumbbells;

  return rig;
}
