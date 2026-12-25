import * as THREE from "three";

const MAP = 150;
const HALF = MAP / 2;
const CELL = 2.5;
const GRID = Math.round(MAP / CELL);

const canvas = document.getElementById("view");
const titleEl = document.getElementById("title");
const hudEl = document.getElementById("hud");
const endEl = document.getElementById("end");
const commandUi = document.getElementById("command-ui");
const fpsUi = document.getElementById("fps-ui");
const hintEl = document.getElementById("hint");
const bannerEl = document.getElementById("banner");
const commandsEl = document.getElementById("commands");
const minimap = document.getElementById("minimap");
const portrait = document.getElementById("portrait");

const TYPES = {
  rigger: { name: "Rigger", faction: "helion", role: "worker", hp: 60, speed: 7.4, range: 2.4, dmg: 5, cooldown: 0.55, radius: 0.72, eye: 1.35, supply: 1, cost: 50, train: 6, weapon: "Fusion cutter", aggro: 8 },
  trooper: { name: "Trooper", faction: "helion", role: "ranged", hp: 95, speed: 8.6, range: 16, dmg: 12, cooldown: 0.34, radius: 0.62, eye: 1.58, supply: 1, cost: 50, train: 7, weapon: "Pulse rifle", aggro: 18 },
  lancer: { name: "Lancer", faction: "helion", role: "ranged", hp: 150, speed: 6.5, range: 21, dmg: 26, cooldown: 0.9, radius: 0.78, eye: 1.72, supply: 2, cost: 110, train: 10, weapon: "Rail lance", aggro: 22 },
  skiff: { name: "Skiff", faction: "helion", role: "vehicle", hp: 240, speed: 9.2, range: 18, dmg: 30, cooldown: 1.15, radius: 1.35, eye: 2.15, supply: 2, cost: 160, train: 12, weapon: "Deck cannon", aggro: 20 },
  drone: { name: "Drone", faction: "myriad", role: "worker", hp: 50, speed: 7.2, range: 1.8, dmg: 4, cooldown: 0.6, radius: 0.7, eye: 1.1, supply: 1, cost: 50, train: 6, weapon: "Mandibles", aggro: 7 },
  skitter: { name: "Skitter", faction: "myriad", role: "melee", hp: 48, speed: 11.2, range: 1.7, dmg: 9, cooldown: 0.5, radius: 0.55, eye: 0.9, supply: 1, cost: 40, train: 5, weapon: "Claws", aggro: 16 },
  spitter: { name: "Spitter", faction: "myriad", role: "ranged", hp: 85, speed: 7.0, range: 14, dmg: 11, cooldown: 0.72, radius: 0.7, eye: 1.3, supply: 1, cost: 60, train: 7, weapon: "Acid spit", aggro: 16 },
  brute: { name: "Brute", faction: "myriad", role: "melee", hp: 280, speed: 5.4, range: 2.4, dmg: 26, cooldown: 1.05, radius: 1.15, eye: 2.0, supply: 2, cost: 120, train: 11, weapon: "Maul", aggro: 14 },
};

const BUILDINGS = {
  hub: { name: "Command Hub", faction: "helion", hp: 1400, radius: 4.2, supply: 10 },
  foundry: { name: "Foundry", faction: "helion", hp: 900, radius: 3.4, supply: 0, cost: 150 },
  relay: { name: "Relay", faction: "helion", hp: 500, radius: 2.2, supply: 8, cost: 80 },
  hive: { name: "Hive", faction: "myriad", hp: 1600, radius: 4.6, supply: 12 },
  pit: { name: "Spawn Pit", faction: "myriad", hp: 800, radius: 3.2, supply: 0 },
};

const state = {
  running: false,
  over: false,
  mode: "command",
  time: 0,
  crystals: 350,
  units: [],
  buildings: [],
  crystalsNodes: [],
  shots: [],
  fx: [],
  selection: new Set(),
  possessed: null,
  cam: { x: -42, z: 36, zoom: 38, yaw: 0.15 },
  keys: new Set(),
  pointer: { x: innerWidth / 2, y: innerHeight / 2, down: false, drag: false, sx: 0, sy: 0, button: 0, seen: false },
  fps: { yaw: 0, pitch: 0, locked: false },
  placing: null,
  attackMove: false,
  buildMenu: false,
  nextId: 1,
  banner: 0,
  aiTimer: 0,
  wave: 0,
  fog: new Uint8Array(GRID * GRID),
  explored: new Uint8Array(GRID * GRID),
};

let renderer, scene, camera, sun, clock;
let terrain, crystalGroup;
const meshes = new Map();
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tmp = new THREE.Vector3();
const audio = { ctx: null };

function id() { return state.nextId++; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dist(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }
function lerp(a, b, t) { return a + (b - a) * t; }

function heightAt(x, z) {
  const ridge = Math.sin(x * 0.035) * 2.1 + Math.cos(z * 0.03) * 1.8 + Math.sin((x - z) * 0.055) * 1.1;
  const detail = Math.sin(x * 0.14 + 1.7) * Math.cos(z * 0.12) * 0.45;
  let h = ridge + detail;
  h = flatten(h, x, z, -44, 40, 16);
  h = flatten(h, x, z, 46, -42, 16);
  h = flatten(h, x, z, -28, 18, 10);
  h = flatten(h, x, z, 18, -8, 9);
  return h;
}

function flatten(h, x, z, cx, cz, r) {
  const d = dist(x, z, cx, cz);
  if (d >= r) return h;
  const t = 1 - d / r;
  const target = rawBase(cx, cz);
  return lerp(h, target, t * t);
}

function rawBase(x, z) {
  return Math.sin(x * 0.035) * 2.1 + Math.cos(z * 0.03) * 1.8;
}

function cellIndex(x, z) {
  const cx = clamp(Math.floor((x + HALF) / CELL), 0, GRID - 1);
  const cz = clamp(Math.floor((z + HALF) / CELL), 0, GRID - 1);
  return cz * GRID + cx;
}

function blockedAt(x, z, ignoreId = 0) {
  if (Math.abs(x) > HALF - 2 || Math.abs(z) > HALF - 2) return true;
  for (const b of state.buildings) {
    if (!b.alive || b.id === ignoreId) continue;
    if (dist(x, z, b.x, b.z) < b.radius + 0.6) return true;
  }
  return false;
}

function beep(freq, dur, type = "square", gain = 0.03) {
  if (!audio.ctx) return;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.value = gain;
  osc.connect(g);
  g.connect(audio.ctx.destination);
  osc.start();
  g.gain.exponentialRampToValueAtTime(0.0001, audio.ctx.currentTime + dur);
  osc.stop(audio.ctx.currentTime + dur);
}

function ensureAudio() {
  if (!audio.ctx) audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.ctx.state === "suspended") audio.ctx.resume();
}

function makeTerrain() {
  const seg = 96;
  const geo = new THREE.PlaneGeometry(MAP, MAP, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y);
    const slope = Math.abs(heightAt(x + 1.2, z) - y) + Math.abs(heightAt(x, z + 1.2) - y);
    const rock = clamp(slope * 0.35 + (y + 1) * 0.04, 0, 1);
    const c = new THREE.Color().setRGB(
      lerp(0.28, 0.42, rock),
      lerp(0.3, 0.34, rock),
      lerp(0.24, 0.26, rock),
    );
    if (y < -0.6) c.lerp(new THREE.Color("#3d4a3a"), 0.35);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function addCrystalField(x, z, n, spread) {
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + x * 0.01;
    const r = spread * (0.25 + (i % 3) * 0.28);
    const cx = x + Math.cos(ang) * r;
    const cz = z + Math.sin(ang * 1.3) * r;
    state.crystalsNodes.push({
      id: id(),
      x: cx,
      z: cz,
      amount: 420,
      alive: true,
    });
  }
}

function spawnBuilding(kind, x, z, faction, complete = true) {
  const def = BUILDINGS[kind];
  const b = {
    id: id(),
    kind,
    faction,
    x,
    z,
    hp: complete ? def.hp : 1,
    maxHp: def.hp,
    radius: def.radius,
    alive: true,
    complete,
    progress: complete ? 1 : 0,
    queue: [],
    rally: { x: x + (faction === "helion" ? 6 : -6), z: z + (faction === "helion" ? -6 : 6) },
  };
  state.buildings.push(b);
  meshes.set(b.id, makeBuildingMesh(b));
  scene.add(meshes.get(b.id));
  return b;
}

function spawnUnit(kind, x, z) {
  const def = TYPES[kind];
  const u = {
    id: id(),
    kind,
    faction: def.faction,
    x,
    z,
    y: heightAt(x, z),
    hp: def.hp,
    maxHp: def.hp,
    alive: true,
    yaw: def.faction === "helion" ? -0.6 : 2.4,
    order: "idle",
    targetId: 0,
    tx: x,
    tz: z,
    path: [],
    cooldown: 0,
    carry: 0,
    mineT: 0,
    buildId: 0,
    selected: false,
  };
  state.units.push(u);
  const mesh = makeUnitMesh(u);
  meshes.set(u.id, mesh);
  scene.add(mesh);
  return u;
}

function mat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25, ...extras });
}

function viewMat(color) {
  return new THREE.MeshBasicMaterial({ color });
}

function makeUnitMesh(u) {
  const g = new THREE.Group();
  const def = TYPES[u.kind];
  if (u.kind === "rigger" || u.kind === "drone") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.4), mat(u.kind === "rigger" ? "#8aa0b5" : "#6a3a32"));
    body.position.y = 0.55;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.6), mat(u.kind === "rigger" ? "#d7e6f2" : "#c46a4a"));
    cab.position.set(0, 0.95, 0.15);
    const tool = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 6), mat("#f0c36a", { emissive: "#5a3a10", emissiveIntensity: 0.4 }));
    tool.rotation.x = Math.PI / 2;
    tool.position.set(0.35, 0.7, 0.85);
    g.add(body, cab, tool);
  } else if (u.kind === "trooper") {
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.4), mat("#2c3c4c"));
    legs.position.y = 0.35;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.45), mat("#3e6f92"));
    torso.position.y = 1.05;
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.42), mat("#d5e4f0"));
    helm.position.y = 1.55;
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.9), mat("#1b242c"));
    gun.position.set(0.32, 1.05, 0.45);
    g.add(legs, torso, helm, gun);
  } else if (u.kind === "lancer") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.15, 0.55), mat("#4d6d86"));
    body.position.y = 0.9;
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.35, 8), mat("#e7f2fa"));
    helm.position.y = 1.7;
    const lance = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 8), mat("#9ad7ff", { emissive: "#1a4a66", emissiveIntensity: 0.5 }));
    lance.rotation.x = Math.PI / 2;
    lance.position.set(0.38, 1.15, 0.7);
    g.add(body, helm, lance);
  } else if (u.kind === "skiff") {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 2.6), mat("#6d8498"));
    hull.position.y = 0.85;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 2.9), mat("#24313c"));
    skirt.position.y = 0.5;
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.4, 8), mat("#c5d5e2"));
    turret.position.y = 1.25;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.3, 8), mat("#1c2830"));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 1.28, 0.8);
    g.add(hull, skirt, turret, barrel);
  } else if (u.kind === "skitter") {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), mat("#8a3b32"));
    body.scale.set(1.2, 0.6, 1.5);
    body.position.y = 0.4;
    g.add(body);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.8), mat("#4a221c"));
      leg.position.set(s * 0.45, 0.28, 0);
      g.add(leg);
    }
  } else if (u.kind === "spitter") {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), mat("#7a4630"));
    body.position.y = 0.7;
    body.scale.set(1, 0.85, 1.3);
    const sac = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat("#b6e36a", { emissive: "#3a5a12", emissiveIntensity: 0.6 }));
    sac.position.set(0, 1.05, 0.35);
    g.add(body, sac);
  } else if (u.kind === "brute") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 1.1), mat("#6e322c"));
    body.position.y = 1.0;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.7), mat("#a34a3c"));
    head.position.set(0, 1.85, 0.25);
    g.add(body, head);
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(def.radius + 0.15, def.radius + 0.32, 20),
    new THREE.MeshBasicMaterial({ color: "#7ee0ff", side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  ring.visible = false;
  ring.name = "ring";
  g.add(ring);
  const barBg = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.12), new THREE.MeshBasicMaterial({ color: "#1a1010" }));
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.08), new THREE.MeshBasicMaterial({ color: "#62e0a0" }));
  bar.position.z = 0.01;
  bar.name = "hp";
  const bars = new THREE.Group();
  bars.name = "bars";
  bars.position.y = def.eye + 0.45;
  bars.add(barBg, bar);
  g.add(bars);
  g.scale.setScalar(u.kind === "skiff" || u.kind === "brute" ? 1.15 : 1.35);
  g.userData.unitId = u.id;
  return g;
}

function makeBuildingMesh(b) {
  const g = new THREE.Group();
  const helion = b.faction === "helion";
  if (b.kind === "hub") {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 1.4, 8), mat("#6f8496"));
    base.position.y = 0.7;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat("#c5d7e6"));
    dome.position.y = 1.4;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6), mat("#9ad7ff", { emissive: "#1d5d78", emissiveIntensity: 0.7 }));
    mast.position.y = 3.4;
    g.add(base, dome, mast);
  } else if (b.kind === "foundry") {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 4.2), mat("#5d7386"));
    hall.position.y = 1.2;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 2.6, 8), mat("#3a4650"));
    stack.position.set(1.6, 2.8, -1.1);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.2), mat("#f0b15a", { emissive: "#a15a12", emissiveIntensity: 0.8 }));
    glow.position.set(0, 1.1, 2.15);
    g.add(hall, stack, glow);
  } else if (b.kind === "relay") {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.4, 8), mat("#4c6070"));
    pad.position.y = 0.2;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat("#d5e6f2"));
    dish.rotation.x = 0.6;
    dish.position.y = 1.3;
    g.add(pad, dish);
  } else if (b.kind === "hive") {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(3.6, 10, 8), mat("#6a342c"));
    mound.scale.y = 0.7;
    mound.position.y = 1.3;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 7), mat("#8d4638"));
    spire.position.y = 3.4;
    g.add(mound, spire);
  } else if (b.kind === "pit") {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 1.1, 8), mat("#4a2824"));
    hole.position.y = 0.4;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.35, 6, 12), mat("#7a4034"));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.9;
    g.add(hole, rim);
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(b.radius - 0.15, b.radius + 0.1, 24),
    new THREE.MeshBasicMaterial({ color: helion ? "#7ee0ff" : "#ff8a6a", side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  ring.visible = false;
  ring.name = "ring";
  g.add(ring);
  g.userData.buildingId = b.id;
  return g;
}

function makeCrystalMeshes() {
  crystalGroup = new THREE.Group();
  for (const node of state.crystalsNodes) {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7 + (node.id % 3) * 0.12, 0),
      new THREE.MeshStandardMaterial({ color: "#7ee7ff", emissive: "#1a6f88", emissiveIntensity: 0.85, roughness: 0.25, metalness: 0.4 }),
    );
    mesh.position.set(node.x, heightAt(node.x, node.z) + 0.8, node.z);
    mesh.castShadow = true;
    mesh.userData.crystalId = node.id;
    crystalGroup.add(mesh);
    node.mesh = mesh;
  }
  scene.add(crystalGroup);
}

function makeViewmodel(kind) {
  const g = new THREE.Group();
  if (kind === "rigger") {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.38), viewMat("#c5d4e0"));
    arm.position.set(0.22, -0.2, -0.42);
    const cutter = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.22, 6), viewMat("#f0c36a"));
    cutter.rotation.x = Math.PI / 2;
    cutter.position.set(0.22, -0.2, -0.68);
    g.add(arm, cutter);
  } else if (kind === "trooper") {
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.34), viewMat("#243140"));
    gun.position.set(0.2, -0.18, -0.4);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 6), viewMat("#9eb4c4"));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.2, -0.16, -0.64);
    g.add(gun, barrel);
  } else if (kind === "lancer") {
    const lance = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.55, 8), viewMat("#9ad7ff"));
    lance.rotation.x = Math.PI / 2;
    lance.position.set(0.2, -0.16, -0.5);
    g.add(lance);
  } else if (kind === "skiff") {
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.4), viewMat("#c5d5e2"));
    const railR = railL.clone();
    railL.position.set(-0.28, -0.26, -0.42);
    railR.position.set(0.28, -0.26, -0.42);
    g.add(railL, railR);
  }
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  g.name = "viewmodel";
  return g;
}

function initScene() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  scene.background = new THREE.Color("#8eafc4");
  scene.fog = new THREE.Fog("#8eafc4", 55, 150);

  camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 280);
  clock = new THREE.Clock();

  scene.add(new THREE.HemisphereLight("#d7ecff", "#3a3428", 0.85));
  sun = new THREE.DirectionalLight("#fff1d6", 1.55);
  sun.position.set(40, 70, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -120;
  sun.shadow.camera.right = 120;
  sun.shadow.camera.top = 120;
  sun.shadow.camera.bottom = -120;
  sun.shadow.camera.near = 4;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  scene.add(camera);

  terrain = makeTerrain();
  scene.add(terrain);

  const skirt = new THREE.Mesh(
    new THREE.CircleGeometry(HALF + 36, 48),
    new THREE.MeshStandardMaterial({ color: "#6d6458", roughness: 1 }),
  );
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.y = -3.2;
  skirt.receiveShadow = true;
  scene.add(skirt);
}

function resetMatch() {
  for (const mesh of meshes.values()) scene.remove(mesh);
  meshes.clear();
  if (crystalGroup) scene.remove(crystalGroup);
  const oldVm = camera.getObjectByName("viewmodel");
  if (oldVm) camera.remove(oldVm);

  state.running = true;
  state.over = false;
  state.mode = "command";
  state.time = 0;
  state.crystals = 350;
  state.units = [];
  state.buildings = [];
  state.crystalsNodes = [];
  state.shots = [];
  state.fx = [];
  state.selection = new Set();
  state.possessed = null;
  state.placing = null;
  state.attackMove = false;
  state.buildMenu = false;
  state.aiTimer = 8;
  state.wave = 0;
  state.fog.fill(0);
  state.explored.fill(0);
  state.cam = { x: -40, z: 30, zoom: 34, yaw: 0.12 };
  state.nextId = 1;

  addCrystalField(-26, 16, 8, 7);
  addCrystalField(28, -16, 7, 6.5);
  addCrystalField(2, 4, 6, 5.5);
  makeCrystalMeshes();

  spawnBuilding("hub", -44, 40, "helion");
  spawnBuilding("foundry", -34, 30, "helion");
  spawnBuilding("relay", -52, 36, "helion");
  spawnBuilding("hive", 46, -42, "myriad");
  spawnBuilding("pit", 36, -48, "myriad");

  for (let i = 0; i < 4; i++) spawnUnit("rigger", -40 + i * 1.6, 34);
  spawnUnit("trooper", -36, 34);
  spawnUnit("trooper", -34.4, 33);
  for (let i = 0; i < 3; i++) spawnUnit("drone", 42 - i * 1.5, -36);
  for (let i = 0; i < 4; i++) spawnUnit("skitter", 38 + (i % 2), -34 - i);
  spawnUnit("spitter", 40, -32);
  spawnUnit("brute", 44, -34);

  titleEl.hidden = true;
  endEl.hidden = true;
  hudEl.hidden = false;
  setMode("command");
  showBanner("Gather crystals, train troops, and destroy the Hive.");
  refreshCommands();
}

function setMode(mode) {
  state.mode = mode;
  const fps = mode === "fps";
  commandUi.hidden = fps;
  fpsUi.hidden = !fps;
  document.getElementById("to-command").hidden = !fps;
  canvas.style.cursor = fps ? "none" : "crosshair";
  if (!fps && document.pointerLockElement) document.exitPointerLock();
}

function showBanner(text) {
  bannerEl.hidden = false;
  bannerEl.textContent = text;
  state.banner = 3.2;
}

function supplyOf(faction) {
  let used = 0;
  let cap = 0;
  for (const u of state.units) if (u.alive && u.faction === faction) used += TYPES[u.kind].supply;
  for (const b of state.buildings) {
    if (b.alive && b.complete && b.faction === faction) cap += BUILDINGS[b.kind].supply;
    for (const q of b.queue) used += TYPES[q.kind].supply;
  }
  return { used, cap: Math.max(cap, 0) };
}

function findUnit(id) { return state.units.find((u) => u.id === id && u.alive); }
function findBuilding(id) { return state.buildings.find((b) => b.id === id && b.alive); }
function findCrystal(id) { return state.crystalsNodes.find((c) => c.id === id && c.alive); }

function nearestEnemy(u, range) {
  let best = null;
  let bestD = range;
  for (const o of state.units) {
    if (!o.alive || o.faction === u.faction) continue;
    const d = dist(u.x, u.z, o.x, o.z);
    if (d < bestD) { bestD = d; best = o; }
  }
  for (const b of state.buildings) {
    if (!b.alive || b.faction === u.faction) continue;
    const d = dist(u.x, u.z, b.x, b.z) - b.radius;
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

function issueMove(u, x, z, order = "move") {
  u.order = order;
  u.tx = clamp(x, -HALF + 2, HALF - 2);
  u.tz = clamp(z, -HALF + 2, HALF - 2);
  u.targetId = 0;
  u.path = findPath(u.x, u.z, u.tx, u.tz);
}

function findPath(sx, sz, tx, tz) {
  const start = cellIndex(sx, sz);
  const goal = cellIndex(tx, tz);
  if (start === goal) return [{ x: tx, z: tz }];
  const came = new Int16Array(GRID * GRID).fill(-1);
  const cost = new Float32Array(GRID * GRID).fill(Infinity);
  const open = [start];
  cost[start] = 0;
  const gx = goal % GRID;
  const gz = Math.floor(goal / GRID);
  let guard = 0;
  while (open.length && guard++ < 900) {
    let bi = 0;
    let best = Infinity;
    for (let i = 0; i < open.length; i++) {
      const n = open[i];
      const nx = n % GRID;
      const nz = Math.floor(n / GRID);
      const f = cost[n] + Math.hypot(nx - gx, nz - gz);
      if (f < best) { best = f; bi = i; }
    }
    const cur = open.splice(bi, 1)[0];
    if (cur === goal) break;
    const cx = cur % GRID;
    const cz = Math.floor(cur / GRID);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue;
        const wx = nx * CELL - HALF + CELL / 2;
        const wz = nz * CELL - HALF + CELL / 2;
        const ni = nz * GRID + nx;
        if (ni !== goal && blockedAt(wx, wz)) continue;
        const step = dx && dz ? 1.41 : 1;
        const nc = cost[cur] + step;
        if (nc < cost[ni]) {
          cost[ni] = nc;
          came[ni] = cur;
          if (!open.includes(ni)) open.push(ni);
        }
      }
    }
  }
  if (came[goal] < 0 && start !== goal) return [{ x: tx, z: tz }];
  const pts = [];
  let c = goal;
  while (c >= 0 && c !== start) {
    const x = (c % GRID) * CELL - HALF + CELL / 2;
    const z = Math.floor(c / GRID) * CELL - HALF + CELL / 2;
    pts.push({ x, z });
    c = came[c];
  }
  pts.reverse();
  pts.push({ x: tx, z: tz });
  return pts;
}

function stepAlong(u, dt) {
  const def = TYPES[u.kind];
  let tx = u.tx;
  let tz = u.tz;
  if (u.path.length) {
    tx = u.path[0].x;
    tz = u.path[0].z;
    if (dist(u.x, u.z, tx, tz) < 0.7) u.path.shift();
  }
  const dx = tx - u.x;
  const dz = tz - u.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.15 && !u.path.length) return true;
  const sp = def.speed * (u.kind === "skiff" ? 1 : 1);
  const step = Math.min(d, sp * dt);
  if (d > 0.001) {
    u.x += (dx / d) * step;
    u.z += (dz / d) * step;
    u.yaw = Math.atan2(dx, dz);
  }
  separate(u);
  u.x = clamp(u.x, -HALF + 1.5, HALF - 1.5);
  u.z = clamp(u.z, -HALF + 1.5, HALF - 1.5);
  u.y = heightAt(u.x, u.z);
  return dist(u.x, u.z, u.tx, u.tz) < 0.45 && !u.path.length;
}

function separate(u) {
  for (const o of state.units) {
    if (o === u || !o.alive) continue;
    const d = dist(u.x, u.z, o.x, o.z);
    const min = TYPES[u.kind].radius + TYPES[o.kind].radius;
    if (d > 0.001 && d < min) {
      const push = (min - d) * 0.5;
      u.x += ((u.x - o.x) / d) * push;
      u.z += ((u.z - o.z) / d) * push;
    }
  }
  for (const b of state.buildings) {
    if (!b.alive) continue;
    const d = dist(u.x, u.z, b.x, b.z);
    const min = b.radius + TYPES[u.kind].radius;
    if (d > 0.001 && d < min) {
      u.x += ((u.x - b.x) / d) * (min - d);
      u.z += ((u.z - b.z) / d) * (min - d);
    }
  }
}

function fire(u, target, manualDir) {
  const def = TYPES[u.kind];
  if (u.cooldown > 0) return;
  u.cooldown = def.cooldown;
  let tx, ty, tz, hitId = 0;
  if (manualDir) {
    const reach = def.range;
    tx = u.x + manualDir.x * reach;
    ty = u.y + def.eye + manualDir.y * reach;
    tz = u.z + manualDir.z * reach;
    const hit = traceShot(u, manualDir, reach);
    if (hit) {
      hitId = hit.id;
      tx = hit.x; ty = hit.y; tz = hit.z;
      damage(hit.ref, def.dmg, u);
    }
  } else if (target) {
    tx = target.x;
    tz = target.z;
    ty = (target.y ?? heightAt(target.x, target.z)) + (target.kind ? TYPES[target.kind].eye * 0.6 : 1.4);
    const miss = target.kind ? 0 : 0;
    damage(target, def.dmg + miss, u);
    hitId = target.id;
  } else return;

  const color = u.faction === "helion" ? 0x9be7ff : 0xd6ff7a;
  state.shots.push({
    x: u.x, y: u.y + def.eye * 0.7, z: u.z,
    tx, ty, tz,
    life: def.role === "melee" || def.role === "worker" ? 0.08 : 0.12,
    color,
  });
  if (u.faction === "helion") beep(def.role === "vehicle" ? 140 : 420, 0.05, "sawtooth", 0.02);
  spawnBurst(tx, ty, tz, color);
  void hitId;
}

function traceShot(u, dir, reach) {
  let best = null;
  let bestT = reach;
  const origin = new THREE.Vector3(u.x, u.y + TYPES[u.kind].eye, u.z);
  const direction = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
  for (const o of state.units) {
    if (!o.alive || o.id === u.id) continue;
    const c = new THREE.Vector3(o.x, o.y + TYPES[o.kind].eye * 0.55, o.z);
    const t = hitSphere(origin, direction, c, TYPES[o.kind].radius + 0.25);
    if (t !== null && t < bestT) {
      bestT = t;
      best = { id: o.id, ref: o, x: origin.x + direction.x * t, y: origin.y + direction.y * t, z: origin.z + direction.z * t };
    }
  }
  for (const b of state.buildings) {
    if (!b.alive) continue;
    const c = new THREE.Vector3(b.x, heightAt(b.x, b.z) + 1.4, b.z);
    const t = hitSphere(origin, direction, c, b.radius * 0.85);
    if (t !== null && t < bestT) {
      bestT = t;
      best = { id: b.id, ref: b, x: origin.x + direction.x * t, y: origin.y + direction.y * t, z: origin.z + direction.z * t };
    }
  }
  for (const node of state.crystalsNodes) {
    if (!node.alive || TYPES[u.kind].role !== "worker") continue;
    const c = new THREE.Vector3(node.x, heightAt(node.x, node.z) + 0.8, node.z);
    const t = hitSphere(origin, direction, c, 0.9);
    if (t !== null && t < bestT) {
      bestT = t;
      best = { id: node.id, ref: node, crystal: true, x: origin.x + direction.x * t, y: origin.y + direction.y * t, z: origin.z + direction.z * t };
    }
  }
  return best;
}

function hitSphere(origin, dir, center, radius) {
  const oc = origin.clone().sub(center);
  const b = oc.dot(dir);
  const c = oc.dot(oc) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0.2 ? t : null;
}

function damage(target, amount, source) {
  if (!target || target.alive === false) return;
  if (target.amount !== undefined) {
    if (source && TYPES[source.kind].role === "worker") {
      target.amount -= 6;
      if (source.carry < 8) source.carry += 2;
      if (target.amount <= 0) killCrystal(target);
      beep(640, 0.04, "triangle", 0.02);
    }
    return;
  }
  target.hp -= amount;
  if (target.hp <= 0) kill(target);
}

function kill(ent) {
  ent.alive = false;
  ent.hp = 0;
  const mesh = meshes.get(ent.id);
  if (mesh) {
    scene.remove(mesh);
    meshes.delete(ent.id);
  }
  state.selection.delete(ent.id);
  if (state.possessed === ent.id) {
    state.possessed = null;
    setMode("command");
    showBanner("Unit lost. Back to command.");
  }
  spawnBurst(ent.x, (ent.y ?? heightAt(ent.x, ent.z)) + 1, ent.z, ent.faction === "helion" ? 0x88c8ff : 0xff8866);
  checkEnd();
}

function killCrystal(node) {
  node.alive = false;
  node.amount = 0;
  if (node.mesh) node.mesh.visible = false;
}

function checkEnd() {
  if (state.over) return;
  const hive = state.buildings.find((b) => b.kind === "hive");
  const hub = state.buildings.find((b) => b.kind === "hub");
  if (hive && !hive.alive) finish(true);
  else if (hub && !hub.alive) finish(false);
}

function finish(won) {
  state.over = true;
  state.running = false;
  if (document.pointerLockElement) document.exitPointerLock();
  hudEl.hidden = true;
  endEl.hidden = false;
  document.getElementById("end-kicker").textContent = won ? "Ridge secured" : "Command hub lost";
  document.getElementById("end-title").textContent = won ? "Victory" : "Defeat";
  document.getElementById("end-copy").textContent = won
    ? "The Hive is down. The crystal ridge holds."
    : "The Myriad overran the Command Hub. Train faster next time, or take the fight yourself.";
}

function spawnBurst(x, y, z, color) {
  state.fx.push({ x, y, z, life: 0.25, color });
}

function updateFog() {
  state.fog.fill(0);
  const reveal = (x, z, r) => {
    const cr = Math.ceil(r / CELL);
    const cx = Math.floor((x + HALF) / CELL);
    const cz = Math.floor((z + HALF) / CELL);
    for (let dz = -cr; dz <= cr; dz++) {
      for (let dx = -cr; dx <= cr; dx++) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue;
        if (dx * dx + dz * dz > cr * cr) continue;
        const i = nz * GRID + nx;
        state.fog[i] = 1;
        state.explored[i] = 1;
      }
    }
  };
  for (const u of state.units) if (u.alive && u.faction === "helion") reveal(u.x, u.z, 16);
  for (const b of state.buildings) if (b.alive && b.faction === "helion") reveal(b.x, b.z, 18);
}

function visibleAt(x, z) {
  return state.fog[cellIndex(x, z)] === 1;
}

function updateUnit(u, dt) {
  if (!u.alive) return;
  const def = TYPES[u.kind];
  u.cooldown = Math.max(0, u.cooldown - dt);
  if (state.possessed === u.id) return;

  if (u.faction === "helion" && u.kind === "rigger" && u.order === "idle") {
    const node = state.crystalsNodes.filter((c) => c.alive).sort((a, b) => dist(u.x, u.z, a.x, a.z) - dist(u.x, u.z, b.x, b.z))[0];
    if (node) {
      u.order = "gather";
      u.targetId = node.id;
    }
  }

  if (u.order === "idle" || u.order === "attackMove") {
    const foe = nearestEnemy(u, u.order === "attackMove" ? def.aggro : def.aggro * 0.85);
    if (foe && def.role !== "worker") {
      u.order = u.order === "attackMove" ? "attackMove" : "chase";
      u.targetId = foe.id;
    }
  }

  if (u.order === "chase" || (u.order === "attackMove" && u.targetId)) {
    const target = findUnit(u.targetId) || findBuilding(u.targetId);
    if (!target) {
      u.targetId = 0;
      if (u.order === "chase") u.order = "idle";
    } else {
      const reach = def.range + (target.radius || 0);
      const d = dist(u.x, u.z, target.x, target.z);
      if (d > reach) {
        u.tx = target.x;
        u.tz = target.z;
        if (!u.path.length || dist(u.path[u.path.length - 1].x, u.path[u.path.length - 1].z, target.x, target.z) > 3) {
          u.path = findPath(u.x, u.z, target.x, target.z);
        }
        stepAlong(u, dt);
      } else {
        u.yaw = Math.atan2(target.x - u.x, target.z - u.z);
        fire(u, target);
      }
      return;
    }
  }

  if (u.order === "attack") {
    const target = findUnit(u.targetId) || findBuilding(u.targetId);
    if (!target) { u.order = "idle"; return; }
    const reach = def.range + (target.radius || 0);
    if (dist(u.x, u.z, target.x, target.z) > reach) {
      u.tx = target.x; u.tz = target.z;
      stepAlong(u, dt);
    } else {
      u.yaw = Math.atan2(target.x - u.x, target.z - u.z);
      fire(u, target);
    }
    return;
  }

  if (u.order === "gather") {
    const node = findCrystal(u.targetId);
    const hub = state.buildings.find((b) => b.alive && b.faction === u.faction && (b.kind === "hub" || b.kind === "hive"));
    if (!node || !hub) { u.order = "idle"; return; }
    if (u.carry >= 8) {
      u.tx = hub.x; u.tz = hub.z;
      if (dist(u.x, u.z, hub.x, hub.z) < hub.radius + 1.3) {
        if (u.faction === "helion") state.crystals += u.carry;
        u.carry = 0;
        beep(520, 0.05, "triangle", 0.015);
      } else stepAlong(u, dt);
    } else if (dist(u.x, u.z, node.x, node.z) < 2.1) {
      u.mineT += dt;
      if (u.mineT > 0.35) {
        u.mineT = 0;
        node.amount -= 4;
        u.carry = Math.min(8, u.carry + 4);
        if (node.amount <= 0) killCrystal(node);
      }
    } else {
      u.tx = node.x; u.tz = node.z;
      stepAlong(u, dt);
    }
    return;
  }

  if (u.order === "build") {
    const site = findBuilding(u.buildId);
    if (!site || site.complete) { u.order = "idle"; return; }
    if (dist(u.x, u.z, site.x, site.z) > site.radius + 1.2) {
      u.tx = site.x; u.tz = site.z;
      stepAlong(u, dt);
    } else {
      site.progress += dt / 8;
      site.hp = Math.max(site.hp, site.maxHp * site.progress);
      if (site.progress >= 1) {
        site.complete = true;
        site.hp = site.maxHp;
        site.progress = 1;
        u.order = "idle";
        showBanner(`${BUILDINGS[site.kind].name} online`);
      }
    }
    return;
  }

  if (u.order === "move" || u.order === "attackMove") {
    if (u.order === "attackMove") {
      const foe = nearestEnemy(u, def.aggro);
      if (foe && def.role !== "worker") {
        u.targetId = foe.id;
        return;
      }
    }
    if (stepAlong(u, dt)) u.order = "idle";
  }
}

function updatePossessed(dt) {
  const u = findUnit(state.possessed);
  if (!u) return;
  const def = TYPES[u.kind];
  const forward = (state.keys.has("KeyW") ? 1 : 0) - (state.keys.has("KeyS") ? 1 : 0);
  const strafe = (state.keys.has("KeyD") ? 1 : 0) - (state.keys.has("KeyA") ? 1 : 0);
  const yaw = state.fps.yaw;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  let mx = sin * forward + cos * strafe;
  let mz = cos * forward - sin * strafe;
  const len = Math.hypot(mx, mz);
  if (len > 0) {
    mx /= len; mz /= len;
    const speed = def.speed * (state.keys.has("ShiftLeft") ? 1.25 : 1);
    u.x += mx * speed * dt;
    u.z += mz * speed * dt;
    separate(u);
    u.x = clamp(u.x, -HALF + 1.5, HALF - 1.5);
    u.z = clamp(u.z, -HALF + 1.5, HALF - 1.5);
  }
  u.yaw = yaw;
  u.y = heightAt(u.x, u.z);
  u.cooldown = Math.max(0, u.cooldown - dt);
}

function updateBuildings(dt) {
  for (const b of state.buildings) {
    if (!b.alive || !b.complete || !b.queue.length) continue;
    const job = b.queue[0];
    job.left -= dt;
    if (job.left <= 0) {
      b.queue.shift();
      const ang = Math.random() * Math.PI * 2;
      spawnUnit(job.kind, b.x + Math.cos(ang) * (b.radius + 1.4), b.z + Math.sin(ang) * (b.radius + 1.4));
      const born = state.units[state.units.length - 1];
      issueMove(born, b.rally.x, b.rally.z);
      if (b.faction === "helion") showBanner(`${TYPES[job.kind].name} ready`);
    }
  }
}

function tryTrain(building, kind) {
  const def = TYPES[kind];
  const sup = supplyOf("helion");
  if (state.crystals < def.cost) { showBanner("Not enough crystals"); return; }
  if (sup.used + def.supply > sup.cap) { showBanner("Need more supply — build a Relay"); return; }
  if (building.queue.length >= 5) { showBanner("Queue full"); return; }
  state.crystals -= def.cost;
  building.queue.push({ kind, left: def.train });
  beep(300, 0.06, "square", 0.02);
}

function beginPlace(kind) {
  state.placing = kind;
  state.buildMenu = false;
  hintEl.textContent = `Click to place ${BUILDINGS[kind].name}. Right-click to cancel.`;
}

function placeBuilding(x, z) {
  const kind = state.placing;
  const def = BUILDINGS[kind];
  if (state.crystals < def.cost) { showBanner("Not enough crystals"); state.placing = null; return; }
  if (blockedAt(x, z) || Math.abs(heightAt(x + 2, z) - heightAt(x, z)) > 1.3) {
    showBanner("Can't build there");
    return;
  }
  const worker = [...state.selection].map(findUnit).find((u) => u && u.kind === "rigger");
  if (!worker) { showBanner("Select a Rigger to build"); state.placing = null; return; }
  state.crystals -= def.cost;
  const site = spawnBuilding(kind, x, z, "helion", false);
  worker.order = "build";
  worker.buildId = site.id;
  worker.path = findPath(worker.x, worker.z, x, z);
  state.placing = null;
  hintEl.textContent = "";
}

function updateAI(dt) {
  state.aiTimer -= dt;
  const hive = state.buildings.find((b) => b.kind === "hive" && b.alive);
  const pit = state.buildings.find((b) => b.kind === "pit" && b.alive);
  if (!hive) return;

  for (const u of state.units) {
    if (!u.alive || u.faction !== "myriad") continue;
    if (u.kind === "drone" && (u.order === "idle" || (u.order === "gather" && !findCrystal(u.targetId)))) {
      const node = state.crystalsNodes.filter((c) => c.alive).sort((a, b) => dist(u.x, u.z, a.x, a.z) - dist(u.x, u.z, b.x, b.z))[0];
      if (node) { u.order = "gather"; u.targetId = node.id; }
    }
  }

  if (state.aiTimer > 0) return;
  state.aiTimer = 11;
  state.wave++;
  const drones = state.units.filter((u) => u.alive && u.kind === "drone").length;
  if (pit && drones < 4) pit.queue.push({ kind: "drone", left: 5 });
  if (pit) {
    const roll = state.wave % 4;
    pit.queue.push({ kind: roll === 0 ? "brute" : roll === 1 ? "spitter" : "skitter", left: 4 });
    if (state.wave > 2) pit.queue.push({ kind: "skitter", left: 3 });
  }
  if (state.wave >= 2) {
    const hub = state.buildings.find((b) => b.kind === "hub");
    const army = state.units.filter((u) => u.alive && u.faction === "myriad" && u.kind !== "drone");
    const send = army.slice(0, 3 + state.wave);
    for (const u of send) {
      if (hub) {
        u.order = "attackMove";
        u.tx = hub.x + (Math.random() - 0.5) * 8;
        u.tz = hub.z + (Math.random() - 0.5) * 8;
        u.path = findPath(u.x, u.z, u.tx, u.tz);
      }
    }
    if (send.length) showBanner("Myriad forces are moving on the ridge.");
  }
}

function possess(unit) {
  if (!unit || unit.faction !== "helion") return;
  state.possessed = unit.id;
  state.selection = new Set([unit.id]);
  state.fps.yaw = unit.yaw;
  state.fps.pitch = -0.12;
  setMode("fps");
  canvas.requestPointerLock?.();
  let vm = camera.getObjectByName("viewmodel");
  if (vm) camera.remove(vm);
  vm = makeViewmodel(unit.kind);
  camera.add(vm);
  showBanner(`Controlling ${TYPES[unit.kind].name}`);
}

function releasePossess() {
  const u = findUnit(state.possessed);
  state.possessed = null;
  const vm = camera.getObjectByName("viewmodel");
  if (vm) camera.remove(vm);
  setMode("command");
  if (u) {
    state.cam.x = u.x;
    state.cam.z = u.z;
    u.order = "idle";
  }
}

function updateCamera() {
  if (state.mode === "fps") {
    const u = findUnit(state.possessed);
    if (!u) return;
    const eye = TYPES[u.kind].eye;
    camera.fov = 72;
    camera.updateProjectionMatrix();
    camera.position.set(u.x, u.y + eye, u.z);
    const pitch = state.fps.pitch;
    const yaw = state.fps.yaw;
    const look = new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(camera.position.clone().add(look));
    const mesh = meshes.get(u.id);
    if (mesh) mesh.visible = false;
    return;
  }
  for (const u of state.units) {
    const mesh = meshes.get(u.id);
    if (mesh) mesh.visible = u.alive && (u.faction === "helion" || visibleAt(u.x, u.z));
  }
  camera.fov = 48;
  camera.updateProjectionMatrix();
  const z = state.cam.zoom;
  camera.position.set(
    state.cam.x + Math.sin(state.cam.yaw) * z * 0.08,
    heightAt(state.cam.x, state.cam.z) + z * 0.78,
    state.cam.z + z * 0.62,
  );
  camera.lookAt(state.cam.x, heightAt(state.cam.x, state.cam.z) + 1.2, state.cam.z - 2);
}

function syncMeshes(dt) {
  for (const u of state.units) {
    const mesh = meshes.get(u.id);
    if (!mesh || !u.alive) continue;
    mesh.position.set(u.x, u.y, u.z);
    mesh.rotation.y = u.yaw;
    const ring = mesh.getObjectByName("ring");
    if (ring) ring.visible = state.selection.has(u.id) && state.mode === "command";
    const bars = mesh.getObjectByName("bars");
    if (bars) {
      bars.visible = state.mode === "command" && (u.faction === "helion" || visibleAt(u.x, u.z));
      bars.lookAt(camera.position);
      const hp = bars.getObjectByName("hp");
      if (hp) hp.scale.x = clamp(u.hp / u.maxHp, 0.02, 1);
    }
    if (u.kind === "skiff") mesh.position.y = u.y + 0.15 + Math.sin(state.time * 3 + u.id) * 0.05;
  }
  for (const b of state.buildings) {
    const mesh = meshes.get(b.id);
    if (!mesh) continue;
    mesh.position.set(b.x, heightAt(b.x, b.z), b.z);
    mesh.visible = b.faction === "helion" || state.explored[cellIndex(b.x, b.z)] === 1;
    mesh.scale.setScalar(b.complete ? 1 : 0.55 + b.progress * 0.45);
    const ring = mesh.getObjectByName("ring");
    if (ring) ring.visible = state.selection.has(b.id) && state.mode === "command";
  }
  for (const node of state.crystalsNodes) {
    if (node.mesh) node.mesh.visible = node.alive && state.explored[cellIndex(node.x, node.z)] === 1;
  }

  for (const s of state.shots) s.life -= dt;
  state.shots = state.shots.filter((s) => s.life > 0);
  for (const f of state.fx) f.life -= dt;
  state.fx = state.fx.filter((f) => f.life > 0);
}

const shotLines = [];
function drawShots() {
  while (shotLines.length) {
    const line = shotLines.pop();
    scene.remove(line);
    line.geometry.dispose();
  }
  for (const s of state.shots) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(s.x, s.y, s.z),
      new THREE.Vector3(s.tx, s.ty, s.tz),
    ]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: s.color }));
    scene.add(line);
    shotLines.push(line);
  }
}

function screenToGround(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(plane, hit)) return null;
  for (let i = 0; i < 5; i++) {
    plane.constant = -heightAt(hit.x, hit.z);
    raycaster.ray.intersectPlane(plane, hit);
  }
  return hit;
}

function pick(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const objs = [];
  for (const u of state.units) {
    const mesh = meshes.get(u.id);
    if (mesh && mesh.visible) objs.push(mesh);
  }
  for (const b of state.buildings) {
    const mesh = meshes.get(b.id);
    if (mesh && mesh.visible) objs.push(mesh);
  }
  for (const node of state.crystalsNodes) if (node.mesh && node.mesh.visible) objs.push(node.mesh);
  const hits = raycaster.intersectObjects(objs, true);
  if (!hits.length) return null;
  let obj = hits[0].object;
  while (obj && !obj.userData.unitId && !obj.userData.buildingId && !obj.userData.crystalId) obj = obj.parent;
  if (!obj) return null;
  if (obj.userData.unitId) return { type: "unit", ref: findUnit(obj.userData.unitId) };
  if (obj.userData.buildingId) return { type: "building", ref: findBuilding(obj.userData.buildingId) };
  return { type: "crystal", ref: findCrystal(obj.userData.crystalId) };
}

function selectInBox(x0, y0, x1, y1, additive) {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  if (!additive) state.selection.clear();
  const rect = canvas.getBoundingClientRect();
  for (const u of state.units) {
    if (!u.alive || u.faction !== "helion") continue;
    tmp.set(u.x, u.y + 1, u.z).project(camera);
    const sx = (tmp.x * 0.5 + 0.5) * rect.width + rect.left;
    const sy = (-tmp.y * 0.5 + 0.5) * rect.height + rect.top;
    if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) state.selection.add(u.id);
  }
}

function commandAt(clientX, clientY) {
  if (state.placing) {
    const g = screenToGround(clientX, clientY);
    if (g) placeBuilding(g.x, g.z);
    return;
  }
  const hit = pick(clientX, clientY);
  const ground = screenToGround(clientX, clientY);
  const selectedUnits = [...state.selection].map(findUnit).filter(Boolean);
  const selectedBuildings = [...state.selection].map(findBuilding).filter(Boolean);

  if (hit?.type === "building" && hit.ref && selectedUnits.length === 0) {
    state.selection = new Set([hit.ref.id]);
    refreshCommands();
    return;
  }

  if (!selectedUnits.length && selectedBuildings.length && ground) {
    for (const b of selectedBuildings) b.rally = { x: ground.x, z: ground.z };
    return;
  }

  for (const u of selectedUnits) {
    if (hit?.type === "crystal" && hit.ref && TYPES[u.kind].role === "worker") {
      u.order = "gather";
      u.targetId = hit.ref.id;
      u.carry = u.carry || 0;
    } else if (hit?.ref && hit.ref.faction && hit.ref.faction !== "helion") {
      u.order = "attack";
      u.targetId = hit.ref.id;
    } else if (ground) {
      const ox = (Math.random() - 0.5) * selectedUnits.length * 0.6;
      const oz = (Math.random() - 0.5) * selectedUnits.length * 0.6;
      issueMove(u, ground.x + ox, ground.z + oz, state.attackMove ? "attackMove" : "move");
    }
  }
  state.attackMove = false;
  hintEl.textContent = "";
}

function refreshCommands() {
  commandsEl.innerHTML = "";
  const units = [...state.selection].map(findUnit).filter(Boolean);
  const buildings = [...state.selection].map(findBuilding).filter(Boolean);
  const add = (label, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
    commandsEl.appendChild(b);
  };
  if (units.some((u) => u.faction === "helion")) {
    add("Possess", () => possess(units.find((u) => u.faction === "helion")));
    add("Stop", () => units.forEach((u) => { u.order = "idle"; u.path = []; }));
    add("Attack", () => { state.attackMove = true; hintEl.textContent = "Click a target or ground to attack-move"; });
  }
  if (units.some((u) => u.kind === "rigger")) {
    add("Foundry", () => beginPlace("foundry"));
    add("Relay", () => beginPlace("relay"));
  }
  const hub = buildings.find((b) => b.kind === "hub" && b.faction === "helion");
  const foundry = buildings.find((b) => b.kind === "foundry" && b.complete && b.faction === "helion");
  if (hub) add("Rigger", () => tryTrain(hub, "rigger"));
  if (foundry) {
    add("Trooper", () => tryTrain(foundry, "trooper"));
    add("Lancer", () => tryTrain(foundry, "lancer"));
    add("Skiff", () => tryTrain(foundry, "skiff"));
  }
}

function updateHud() {
  const sup = supplyOf("helion");
  document.getElementById("crystals").textContent = String(Math.floor(state.crystals));
  document.getElementById("supply").textContent = `${sup.used}/${sup.cap}`;
  const m = Math.floor(state.time / 60);
  const s = Math.floor(state.time % 60).toString().padStart(2, "0");
  document.getElementById("clock").textContent = `${m}:${s}`;

  const units = [...state.selection].map(findUnit).filter(Boolean);
  const buildings = [...state.selection].map(findBuilding).filter(Boolean);
  const one = units[0] || buildings[0];
  const nameEl = document.getElementById("sel-name");
  const metaEl = document.getElementById("sel-meta");
  const hpEl = document.getElementById("sel-hp");
  if (!one) {
    nameEl.textContent = "No selection";
    metaEl.textContent = "Select a unit or building";
    hpEl.style.width = "0%";
  } else if (units.length > 1) {
    nameEl.textContent = `${units.length} units`;
    metaEl.textContent = "Right-click to command the group";
    const avg = units.reduce((a, u) => a + u.hp / u.maxHp, 0) / units.length;
    hpEl.style.width = `${avg * 100}%`;
  } else {
    const def = one.kind && TYPES[one.kind] ? TYPES[one.kind] : BUILDINGS[one.kind];
    nameEl.textContent = def.name;
    metaEl.textContent = one.queue
      ? (one.queue.length ? `Training ${TYPES[one.queue[0].kind].name}` : "Idle")
      : `${Math.ceil(one.hp)} / ${one.maxHp}`;
    hpEl.style.width = `${clamp(one.hp / one.maxHp, 0, 1) * 100}%`;
  }
  drawPortrait(one);
  drawMinimap();

  if (state.mode === "fps") {
    const u = findUnit(state.possessed);
    if (u) {
      document.getElementById("fps-name").textContent = TYPES[u.kind].name;
      document.getElementById("fps-weapon").textContent = TYPES[u.kind].weapon;
      document.getElementById("fps-hp").style.width = `${(u.hp / u.maxHp) * 100}%`;
      document.getElementById("fps-hp-text").textContent = `${Math.ceil(u.hp)} / ${u.maxHp}`;
    }
  }
}

function drawPortrait(ent) {
  const ctx = portrait.getContext("2d");
  ctx.fillStyle = "#101820";
  ctx.fillRect(0, 0, 84, 84);
  if (!ent) return;
  ctx.fillStyle = ent.faction === "myriad" ? "#a34a3c" : "#6fb7d8";
  ctx.beginPath();
  ctx.arc(42, 40, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e7eef6";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  const label = (TYPES[ent.kind] || BUILDINGS[ent.kind]).name.split(" ")[0];
  ctx.fillText(label, 42, 76);
}

function drawMinimap() {
  const ctx = minimap.getContext("2d");
  const w = minimap.width;
  ctx.fillStyle = "#0c141c";
  ctx.fillRect(0, 0, w, w);
  for (let z = 0; z < GRID; z++) {
    for (let x = 0; x < GRID; x++) {
      const i = z * GRID + x;
      if (!state.explored[i]) continue;
      ctx.fillStyle = state.fog[i] ? "#3a4a3c" : "#1a2420";
      ctx.fillRect((x / GRID) * w, (z / GRID) * w, w / GRID + 0.5, w / GRID + 0.5);
    }
  }
  const plot = (x, z, color, size) => {
    ctx.fillStyle = color;
    ctx.fillRect(((x + HALF) / MAP) * w - size / 2, ((z + HALF) / MAP) * w - size / 2, size, size);
  };
  for (const c of state.crystalsNodes) if (c.alive && state.explored[cellIndex(c.x, c.z)]) plot(c.x, c.z, "#7ee7ff", 3);
  for (const b of state.buildings) if (b.alive && (b.faction === "helion" || state.explored[cellIndex(b.x, b.z)])) plot(b.x, b.z, b.faction === "helion" ? "#d7eefc" : "#ff7a62", 6);
  for (const u of state.units) if (u.alive && (u.faction === "helion" || visibleAt(u.x, u.z))) plot(u.x, u.z, u.faction === "helion" ? "#7ee0ff" : "#ff5a4a", 3);
  const camX = ((state.cam.x + HALF) / MAP) * w;
  const camZ = ((state.cam.z + HALF) / MAP) * w;
  ctx.strokeStyle = "#f0b15a";
  ctx.strokeRect(camX - 12, camZ - 12, 24, 24);
}

function panCamera(dt) {
  if (state.mode !== "command" || !state.running) return;
  const speed = state.cam.zoom * 0.7;
  let dx = 0;
  let dz = 0;
  if (state.keys.has("KeyW") || state.keys.has("ArrowUp")) dz -= 1;
  if (state.keys.has("KeyS") || state.keys.has("ArrowDown")) dz += 1;
  if (state.keys.has("KeyA") || state.keys.has("ArrowLeft")) dx -= 1;
  if (state.keys.has("KeyD") || state.keys.has("ArrowRight")) dx += 1;
  const edge = 14;
  if (state.pointer.seen) {
    if (state.pointer.x < edge) dx -= 1;
    if (state.pointer.x > innerWidth - edge) dx += 1;
    if (state.pointer.y < edge) dz -= 1;
    if (state.pointer.y > innerHeight - edge) dz += 1;
  }
  state.cam.x = clamp(state.cam.x + dx * speed * dt, -HALF + 8, HALF - 8);
  state.cam.z = clamp(state.cam.z + dz * speed * dt, -HALF + 8, HALF - 8);
}

let selectBox = null;
function drawSelectBox() {
  if (selectBox) selectBox.remove();
  selectBox = null;
  if (!state.pointer.drag || state.mode !== "command") return;
  const el = document.createElement("div");
  const x = Math.min(state.pointer.sx, state.pointer.x);
  const y = Math.min(state.pointer.sy, state.pointer.y);
  el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${Math.abs(state.pointer.x - state.pointer.sx)}px;height:${Math.abs(state.pointer.y - state.pointer.sy)}px;border:1px solid #7ee0ff;background:rgba(126,224,255,0.12);pointer-events:none;z-index:5;`;
  document.body.appendChild(el);
  selectBox = el;
}

function bindInput() {
  window.addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  window.addEventListener("keydown", (e) => {
    state.keys.add(e.code);
    if (!state.running) return;
    if (e.code === "Escape") {
      if (state.mode === "fps") releasePossess();
      state.placing = null;
      state.attackMove = false;
      hintEl.textContent = "";
    }
    if (state.mode === "command") {
      if (e.code === "KeyF") {
        const u = [...state.selection].map(findUnit).find((x) => x && x.faction === "helion");
        if (u) possess(u);
      }
      if (e.code === "KeyS" && !e.repeat) {
        // S is also camera back; stop selected units when any are selected and shift not used.
        // Camera uses KeyS continuously, so stop only on tap without movement intent is ambiguous.
      }
      if (e.code === "KeyX") {
        for (const id of state.selection) {
          const u = findUnit(id);
          if (u) { u.order = "idle"; u.path = []; }
        }
      }
      if (e.code === "KeyA" && ![...state.selection].length) {
        // camera
      } else if (e.code === "KeyQ") {
        state.attackMove = true;
        hintEl.textContent = "Attack-move: click the ground or a target";
      }
      if (e.code === "KeyB") {
        const rigger = [...state.selection].map(findUnit).find((u) => u && u.kind === "rigger");
        if (rigger) {
          state.buildMenu = true;
          hintEl.textContent = "Build: use Foundry or Relay on the command card";
          refreshCommands();
        }
      }
    }
  });
  window.addEventListener("keyup", (e) => state.keys.delete(e.code));

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    if (!state.running) return;
    state.pointer.down = true;
    state.pointer.button = e.button;
    state.pointer.sx = e.clientX;
    state.pointer.sy = e.clientY;
    state.pointer.x = e.clientX;
    state.pointer.y = e.clientY;
    state.pointer.seen = true;
    state.pointer.drag = false;
    if (state.mode === "fps" && e.button === 0) {
      if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
      const u = findUnit(state.possessed);
      if (u) {
        const dir = {
          x: Math.sin(state.fps.yaw) * Math.cos(state.fps.pitch),
          y: Math.sin(state.fps.pitch),
          z: Math.cos(state.fps.yaw) * Math.cos(state.fps.pitch),
        };
        fire(u, null, dir);
      }
    }
  });
  window.addEventListener("pointermove", (e) => {
    state.pointer.x = e.clientX;
    state.pointer.y = e.clientY;
    state.pointer.seen = true;
    if (state.mode === "fps" && document.pointerLockElement === canvas) {
      state.fps.yaw -= e.movementX * 0.0022;
      state.fps.pitch = clamp(state.fps.pitch - e.movementY * 0.0022, -1.2, 1.2);
    }
    if (state.pointer.down && state.pointer.button === 0 && state.mode === "command") {
      if (Math.hypot(e.clientX - state.pointer.sx, e.clientY - state.pointer.sy) > 6) state.pointer.drag = true;
    }
    if (state.pointer.down && state.pointer.button === 1 && state.mode === "command") {
      state.cam.x -= e.movementX * state.cam.zoom * 0.002;
      state.cam.z -= e.movementY * state.cam.zoom * 0.002;
    }
    drawSelectBox();
  });
  window.addEventListener("pointerup", (e) => {
    if (!state.running) { state.pointer.down = false; return; }
    if (state.mode === "command" && state.pointer.down) {
      if (state.pointer.button === 0) {
        if (state.placing) {
          const g = screenToGround(e.clientX, e.clientY);
          if (g) placeBuilding(g.x, g.z);
        } else if (state.attackMove) {
          commandAt(e.clientX, e.clientY);
        } else if (state.pointer.drag) {
          selectInBox(state.pointer.sx, state.pointer.sy, e.clientX, e.clientY, e.shiftKey);
          refreshCommands();
        } else {
          const hit = pick(e.clientX, e.clientY);
          if (hit?.type === "unit" && hit.ref?.faction === "helion") {
            if (!e.shiftKey) state.selection.clear();
            state.selection.add(hit.ref.id);
          } else if (hit?.type === "building" && hit.ref) {
            state.selection = new Set([hit.ref.id]);
          } else if (!e.shiftKey) {
            state.selection.clear();
          }
          refreshCommands();
        }
      } else if (state.pointer.button === 2) {
        if (state.placing) {
          state.placing = null;
          hintEl.textContent = "";
        } else commandAt(e.clientX, e.clientY);
      }
    }
    state.pointer.down = false;
    state.pointer.drag = false;
    drawSelectBox();
  });

  canvas.addEventListener("dblclick", (e) => {
    if (state.mode !== "command") return;
    const hit = pick(e.clientX, e.clientY);
    if (hit?.type === "unit" && hit.ref?.faction === "helion") possess(hit.ref);
  });

  canvas.addEventListener("wheel", (e) => {
    if (state.mode !== "command") return;
    state.cam.zoom = clamp(state.cam.zoom + e.deltaY * 0.03, 18, 62);
  }, { passive: true });

  minimap.addEventListener("pointerdown", (e) => {
    const r = minimap.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * MAP - HALF;
    const z = ((e.clientY - r.top) / r.height) * MAP - HALF;
    if (e.button === 2 || state.attackMove) {
      for (const id of state.selection) {
        const u = findUnit(id);
        if (u) issueMove(u, x, z, state.attackMove ? "attackMove" : "move");
      }
      state.attackMove = false;
    } else {
      state.cam.x = x;
      state.cam.z = z;
    }
  });
  minimap.addEventListener("contextmenu", (e) => e.preventDefault());

  document.getElementById("start").addEventListener("click", () => { ensureAudio(); resetMatch(); });
  document.getElementById("again").addEventListener("click", () => { ensureAudio(); resetMatch(); });
  document.getElementById("to-command").addEventListener("click", () => releasePossess());
  document.addEventListener("pointerlockchange", () => {
    state.fps.locked = document.pointerLockElement === canvas;
  });
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.running && !state.over) {
    state.time += dt;
    if (state.banner > 0) {
      state.banner -= dt;
      if (state.banner <= 0) bannerEl.hidden = true;
    }
    panCamera(dt);
    if (state.mode === "fps") updatePossessed(dt);
    for (const u of state.units) updateUnit(u, dt);
    updateBuildings(dt);
    updateAI(dt);
    updateFog();
    updateHud();
  } else if (!state.running && scene) {
    state.cam.yaw += dt * 0.05;
    updateFog();
  }
  if (scene) {
    updateCamera();
    syncMeshes(dt);
    drawShots();
    renderer.render(scene, camera);
  }
}

initScene();
bindInput();
addCrystalField(-26, 16, 8, 7);
addCrystalField(28, -16, 7, 6.5);
makeCrystalMeshes();
spawnBuilding("hub", -44, 40, "helion");
spawnBuilding("foundry", -34, 30, "helion");
spawnBuilding("hive", 46, -42, "myriad");
spawnUnit("rigger", -40, 34);
spawnUnit("trooper", -36, 34);
spawnUnit("skitter", 40, -34);
state.explored.fill(1);
state.fog.fill(1);
camera.add(new THREE.Object3D());
frame();
