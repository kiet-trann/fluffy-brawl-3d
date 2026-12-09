import * as THREE from 'three';
import {
  AnimalRig,
  createAnimalRig,
  createWeaponMesh,
  setRigWeapon,
} from './animalMesh';
import {
  createOceanMaterial,
  createSkyDome,
  getCandyFloorTexture,
  getIceTexture,
  getSubmarineDeckTexture,
  getTurfTexture,
} from './textures';
import {
  GameEvent,
  MapId,
  MatchSnapshot,
  PlayerState,
  WeaponType,
} from './types';
import { sound } from './sound';

export type QualityLevel = 'high' | 'fast';

interface PooledParticle {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  scale0: number;
}

interface NameSpriteEntry {
  sprite: THREE.Sprite;
  tex: THREE.CanvasTexture;
  key: string;
}

export class GameRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private quality: QualityLevel = 'high';

  private mapGroup = new THREE.Group();
  private skyDome: THREE.Mesh | null = null;
  private currentMapId: MapId | null = null;
  private oceanMesh: THREE.Mesh | null = null;
  private oceanMat: THREE.ShaderMaterial | null = null;
  private steamVentMeshes: THREE.Mesh[] = [];
  private periscopeGroup: THREE.Group | null = null;
  private propellerGroup: THREE.Group | null = null;
  private iceTileMeshes = new Map<number, THREE.Mesh>();

  private playerRigs = new Map<string, AnimalRig>();
  private playerLabels = new Map<string, NameSpriteEntry>();
  private playerLerpPos = new Map<string, THREE.Vector3>();
  private playerLerpQuat = new Map<string, THREE.Quaternion>();

  private itemMeshes = new Map<string, { group: THREE.Group; type: WeaponType }>();
  private gummyMeshes = new Map<string, THREE.Group>();
  private projMeshes = new Map<string, THREE.Mesh>();
  private ballMesh: THREE.Group | null = null;

  private specReticle: THREE.Group;

  private particlePool: PooledParticle[] = [];
  private particleMaterials = new Map<string, THREE.MeshBasicMaterial>();
  private particleGeo = new THREE.DodecahedronGeometry(0.18, 0);

  private processedEvents = new Set<number>();
  private shakeIntensity = 0;
  private animTime = 0;
  private clouds: THREE.Group[] = [];

  // Reusable scratch math objects (ZERO per-frame allocations!)
  private camTarget = new THREE.Vector3(0, 0.5, 0);
  private camPos = new THREE.Vector3(0, 16, 18);
  private scratchTarget = new THREE.Vector3();
  private scratchPos = new THREE.Vector3();
  private scratchDesired = new THREE.Vector3();
  private scratchQuat = new THREE.Quaternion();

  private fpsFrames = 0;
  private fpsAccum = 0;
  public currentFps = 60;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#bae6fd', 44, 108);

    this.camera = new THREE.PerspectiveCamera(
      43,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.5,
      160
    );
    this.camera.position.copy(this.camPos);

    this.setupLights();
    this.setupClouds();
    this.setupParticlePool();
    this.scene.add(this.mapGroup);

    // Spectator aiming reticle
    this.specReticle = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 24),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
    );
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(0.25, 14),
      new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide })
    );
    inner.rotation.x = -Math.PI / 2;
    this.specReticle.add(outer, inner);
    this.specReticle.visible = false;
    this.scene.add(this.specReticle);

    window.addEventListener('resize', this.handleResize);
  }

  public setQuality(q: QualityLevel) {
    this.quality = q;
    if (q === 'fast') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
    }
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  }

  private setupLights() {
    // Warm sunlit Party Animals studio/outdoor lighting
    const hemi = new THREE.HemisphereLight('#fffdf5', '#38bdf8', 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff5db', 1.45);
    sun.position.set(16, 26, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 68;
    const d = 19;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0008;
    this.sunLight = sun;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#93c5fd', 0.55);
    rim.position.set(-18, 12, -16);
    this.scene.add(rim);
  }

  private setupClouds() {
    const cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const geo = new THREE.SphereGeometry(2.1, 8, 8);
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(geo, cloudMat);
        puff.position.set((j - 1.5) * 1.45, (j % 2) * 0.45, (j % 3 - 1) * 0.4);
        puff.scale.set(0.85 + (j % 2) * 0.25, 0.58, 0.85);
        g.add(puff);
      }
      g.position.set((Math.random() - 0.5) * 65, 13 + Math.random() * 6, -24 - Math.random() * 24);
      this.clouds.push(g);
      this.scene.add(g);
    }
  }

  private setupParticlePool() {
    const defaultMat = this.getParticleMat('#fde047');
    for (let i = 0; i < 72; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, defaultMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.6,
        gravity: 16,
        scale0: 1,
      });
    }
  }

  private getParticleMat(color: string): THREE.MeshBasicMaterial {
    let m = this.particleMaterials.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color });
      this.particleMaterials.set(color, m);
    }
    return m;
  }

  private handleResize = () => {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private clearDynamicEntities() {
    for (const rig of this.playerRigs.values()) {
      this.scene.remove(rig.root);
      this.scene.remove(rig.teamRing);
      this.scene.remove(rig.blobShadow);
    }
    this.playerRigs.clear();
    for (const lbl of this.playerLabels.values()) {
      this.scene.remove(lbl.sprite);
      lbl.tex.dispose();
    }
    this.playerLabels.clear();
    this.playerLerpPos.clear();
    this.playerLerpQuat.clear();

    for (const it of this.itemMeshes.values()) this.scene.remove(it.group);
    this.itemMeshes.clear();

    for (const gm of this.gummyMeshes.values()) this.scene.remove(gm);
    this.gummyMeshes.clear();

    for (const pr of this.projMeshes.values()) this.scene.remove(pr);
    this.projMeshes.clear();

    if (this.ballMesh) this.ballMesh.visible = false;
    this.specReticle.visible = false;
  }

  private setSky(top: string, mid: string, horizon: string, fogColor: string) {
    if (this.skyDome) this.scene.remove(this.skyDome);
    this.skyDome = createSkyDome(top, mid, horizon);
    this.scene.add(this.skyDome);
    this.scene.fog = new THREE.Fog(fogColor, 46, 112);
  }

  private buildMap(mapId: MapId) {
    while (this.mapGroup.children.length > 0) {
      this.mapGroup.remove(this.mapGroup.children[0]);
    }
    this.oceanMesh = null;
    this.oceanMat = null;
    this.steamVentMeshes = [];
    this.periscopeGroup = null;
    this.propellerGroup = null;
    this.iceTileMeshes.clear();
    this.currentMapId = mapId;

    if (mapId === 'submarine') {
      this.setSky('#1d4ed8', '#60a5fa', '#fef3c7', '#bfdbfe');

      // 100% GPU Animated Ocean (waves + foam + glints, zero CPU cost!)
      const waterGeo = new THREE.PlaneGeometry(140, 140, 48, 48);
      waterGeo.rotateX(-Math.PI / 2);
      this.oceanMat = createOceanMaterial('#06b6d4', '#0369a1');
      this.oceanMesh = new THREE.Mesh(waterGeo, this.oceanMat);
      this.oceanMesh.position.y = -2.0;
      this.mapGroup.add(this.oceanMesh);

      const hullMat = new THREE.MeshPhongMaterial({ color: '#f59e0b', shininess: 55, specular: '#fde68a' });
      const darkSteelMat = new THREE.MeshPhongMaterial({ color: '#334155', shininess: 45 });
      const trimMat = new THREE.MeshPhongMaterial({ color: '#ea580c', shininess: 45 });
      const brassMat = new THREE.MeshPhongMaterial({ color: '#fbbf24', shininess: 110, specular: '#ffffff' });

      // Curved Submarine Hull sits cleanly BELOW the walkable steel deck (top at y = -0.38 < 0.0!)
      const subBody = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.3, 15.6, 20), hullMat);
      subBody.rotation.z = Math.PI / 2;
      subBody.scale.set(0.62, 1.0, 1.04); // vertical radius = 4.4 * 0.62 = 2.73
      subBody.position.set(0, -3.12, 0); // top = -3.12 + 2.73 = -0.39 (never pokes through deck!)
      this.mapGroup.add(subBody);

      [-7.8, 7.8].forEach((x) => {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(4.35, 16, 14), hullMat);
        cap.scale.set(0.75, 0.62, 1.04); // top = -3.12 + 2.70 = -0.42
        cap.position.set(x, -3.12, 0);
        this.mapGroup.add(cap);
      });

      // Glowing Portholes along submarine sides (below deck edge)
      const glassMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
      [-4.8, -1.6, 1.6, 4.8].forEach((px) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 16), brassMat);
        ring.position.set(px, -1.55, 4.22);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.4, 14), glassMat);
        glass.position.set(px, -1.55, 4.24);
        this.mapGroup.add(ring, glass);
      });

      // Spinning brass propeller at stern!
      this.propellerGroup = new THREE.Group();
      this.propellerGroup.position.set(-11.2, -2.5, 0);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.7, 10), brassMat);
      hub.rotation.z = Math.PI / 2;
      this.propellerGroup.add(hub);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.45), brassMat);
        blade.rotation.x = (i * Math.PI) / 2;
        blade.position.y = Math.cos((i * Math.PI) / 2) * 0.95;
        blade.position.z = Math.sin((i * Math.PI) / 2) * 0.95;
        this.propellerGroup.add(blade);
      }
      this.mapGroup.add(this.propellerGroup);

      // Textured Riveted Steel Walkable Deck (exact 17.6 x 8.2 matching cannon-es collider!)
      const deckTex = getSubmarineDeckTexture();
      const deckMat = new THREE.MeshPhongMaterial({ map: deckTex, shininess: 35 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.7, 8.2), deckMat);
      deck.position.set(0, -0.35, 0);
      deck.receiveShadow = true;
      this.mapGroup.add(deck);

      // Matching Physical Deck Railings (with wide broken middle openings for throws!)
      const railMat = new THREE.MeshPhongMaterial({ color: '#e2e8f0', shininess: 70 });
      const railSegments: [number, number, number][] = [
        [-6.2, -3.98, 4.4],
        [6.2, -3.98, 4.4],
        [-6.2, 3.98, 4.4],
        [6.2, 3.98, 4.4],
      ];
      for (const [rx, rz, len] of railSegments) {
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 8), railMat);
        topBar.rotation.z = Math.PI / 2;
        topBar.position.set(rx, 0.78, rz);
        const midBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 8), railMat);
        midBar.rotation.z = Math.PI / 2;
        midBar.position.set(rx, 0.42, rz);
        this.mapGroup.add(topBar, midBar);
        for (const px of [-len * 0.46, 0, len * 0.46]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.82, 8), darkSteelMat);
          post.position.set(rx + px, 0.41, rz);
          this.mapGroup.add(post);
        }
      }

      // Conning tower + Life Buoy ring!
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.88, 2.7, 18), hullMat);
      tower.position.set(0, 1.35, -2.5);
      tower.castShadow = true;
      tower.receiveShadow = true;
      this.mapGroup.add(tower);

      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.25, 16), darkSteelMat);
      hatch.position.set(0, 2.75, -2.5);
      this.mapGroup.add(hatch);

      const buoy = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.17, 10, 18),
        new THREE.MeshPhongMaterial({ color: '#ef4444', shininess: 40 })
      );
      buoy.position.set(0, 1.45, -0.76);
      this.mapGroup.add(buoy);

      this.periscopeGroup = new THREE.Group();
      this.periscopeGroup.position.set(0, 2.85, -2.5);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.75, 10), darkSteelMat);
      pipe.position.y = 0.88;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.68), trimMat);
      eye.position.set(0, 1.7, 0.24);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      lens.position.set(0, 1.7, 0.59);
      this.periscopeGroup.add(pipe, eye, lens);
      this.mapGroup.add(this.periscopeGroup);

      // Flush steam vent grates on deck (no raised tripping blocks)
      [-4.8, 4.8].forEach((vx) => {
        const vent = new THREE.Mesh(
          new THREE.CylinderGeometry(1.08, 1.12, 0.05, 16),
          new THREE.MeshPhongMaterial({ color: '#475569', emissive: '#000000', shininess: 65 })
        );
        vent.position.set(vx, 0.025, 0.5);
        this.steamVentMeshes.push(vent);
        this.mapGroup.add(vent);
      });
    } else if (mapId === 'iceberg') {
      this.setSky('#0284c7', '#7dd3fc', '#f0f9ff', '#e0f2fe');

      const waterGeo = new THREE.PlaneGeometry(140, 140, 44, 44);
      waterGeo.rotateX(-Math.PI / 2);
      this.oceanMat = createOceanMaterial('#0284c7', '#0c4a6e');
      this.oceanMesh = new THREE.Mesh(waterGeo, this.oceanMat);
      this.oceanMesh.position.y = -2.2;
      this.mapGroup.add(this.oceanMesh);

      const bergMat = new THREE.MeshPhongMaterial({ color: '#f0f9ff', shininess: 55, flatShading: true });
      [
        [-22, -16, 4.8],
        [24, -14, 5.5],
        [-25, 10, 4.0],
        [21, 14, 4.4],
        [0, -24, 6.2],
      ].forEach(([bx, bz, s]) => {
        const berg = new THREE.Mesh(new THREE.ConeGeometry(s, s * 1.45, 6), bergMat);
        berg.position.set(bx, s * 0.28 - 2.0, bz);
        this.mapGroup.add(berg);
      });
    } else if (mapId === 'gummy_heist') {
      this.setSky('#ec4899', '#f9a8d4', '#fef3c7', '#fce7f3');

      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(24, 1.2, 14),
        new THREE.MeshPhongMaterial({ map: getCandyFloorTexture(), shininess: 30 })
      );
      floor.position.y = -0.6;
      floor.receiveShadow = true;
      this.mapGroup.add(floor);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(24.7, 0.85, 14.7),
        new THREE.MeshPhongMaterial({ color: '#f472b6', shininess: 40 })
      );
      trim.position.y = -0.95;
      this.mapGroup.add(trim);

      // Flush central golden pad (matches exact y=0 walkable floor, zero foot clipping!)
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.7, 0.04, 24),
        new THREE.MeshPhongMaterial({ color: '#fde047', shininess: 75 })
      );
      ped.position.y = 0.02;
      ped.receiveShadow = true;
      this.mapGroup.add(ped);

      [
        { x: -9.5, color: '#ef4444', pad: '#fecaca' },
        { x: 9.5, color: '#3b82f6', pad: '#bfdbfe' },
      ].forEach((v) => {
        const zone = new THREE.Mesh(
          new THREE.BoxGeometry(4.3, 0.03, 6.3),
          new THREE.MeshPhongMaterial({
            color: v.pad,
            emissive: v.color,
            emissiveIntensity: 0.25,
          })
        );
        zone.position.set(v.x, 0.015, 0);
        this.mapGroup.add(zone);

        const backWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 2.4, 6.2),
          new THREE.MeshPhongMaterial({ color: v.color, transparent: true, opacity: 0.72, shininess: 60 })
        );
        backWall.position.set(v.x < 0 ? -11.8 : 11.8, 1.2, 0);
        this.mapGroup.add(backWall);

        [-2.9, 2.9].forEach((pz) => {
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.45, 2.5, 14),
            new THREE.MeshPhongMaterial({ color: v.color, shininess: 60 })
          );
          pillar.position.set(v.x, 1.25, pz);
          pillar.castShadow = true;
          const cap = new THREE.Mesh(
            new THREE.SphereGeometry(0.52, 12, 10),
            new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 80 })
          );
          cap.position.set(v.x, 2.55, pz);
          this.mapGroup.add(pillar, cap);
        });
      });

      [
        [0, -4.6],
        [0, 4.6],
      ].forEach(([bx, bz]) => {
        const bumper = new THREE.Mesh(
          new THREE.CylinderGeometry(1.02, 1.15, 1.3, 16),
          new THREE.MeshPhongMaterial({ color: '#a855f7', shininess: 95, specular: '#f5d0fe' })
        );
        bumper.position.set(bx, 0.65, bz);
        bumper.castShadow = true;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.06, 0.12, 8, 20),
          new THREE.MeshBasicMaterial({ color: '#facc15' })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(bx, 0.9, bz);
        this.mapGroup.add(bumper, ring);
      });
    } else if (mapId === 'beast_ball') {
      this.setSky('#0284c7', '#38bdf8', '#fef9c3', '#bae6fd');

      const pitch = new THREE.Mesh(
        new THREE.BoxGeometry(26, 1.0, 16),
        new THREE.MeshPhongMaterial({ map: getTurfTexture(), shininess: 18 })
      );
      pitch.position.y = -0.5;
      pitch.receiveShadow = true;
      this.mapGroup.add(pitch);

      // Continuous turf floor inside both goal areas
      [-14.1, 14.1].forEach((gx) => {
        const goalFloor = new THREE.Mesh(
          new THREE.BoxGeometry(2.0, 1.0, 7.2),
          new THREE.MeshLambertMaterial({ color: '#24ad4e' })
        );
        goalFloor.position.set(gx, -0.5, 0);
        goalFloor.receiveShadow = true;
        this.mapGroup.add(goalFloor);
      });

      const border = new THREE.Mesh(
        new THREE.BoxGeometry(27.2, 0.7, 17.2),
        new THREE.MeshLambertMaterial({ color: '#15803d' })
      );
      border.position.y = -0.82;
      this.mapGroup.add(border);

      const wallMat = new THREE.MeshPhongMaterial({
        color: '#f8fafc',
        transparent: true,
        opacity: 0.45,
        shininess: 80,
      });
      [-8.2, 8.2].forEach((wz) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(26.4, 1.5, 0.35), wallMat);
        wall.position.set(0, 0.75, wz);
        this.mapGroup.add(wall);
      });

      [-13.2, 13.2].forEach((wx) => {
        [-5.8, 5.8].forEach((wz) => {
          const ew = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.5, 4.8), wallMat);
          ew.position.set(wx, 0.75, wz);
          this.mapGroup.add(ew);
        });
      });

      [
        { x: -13.2, dir: -1, color: '#ef4444' },
        { x: 13.2, dir: 1, color: '#3b82f6' },
      ].forEach((g) => {
        const postMat = new THREE.MeshPhongMaterial({ color: g.color, shininess: 60 });
        const netMat = new THREE.MeshBasicMaterial({
          color: g.color,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
        });
        [-3.4, 3.4].forEach((pz) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.4, 10), postMat);
          post.position.set(g.x, 1.7, pz);
          post.castShadow = true;
          this.mapGroup.add(post);
        });
        const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 7.0, 10), postMat);
        crossbar.rotation.x = Math.PI / 2;
        crossbar.position.set(g.x, 3.4, 0);
        this.mapGroup.add(crossbar);

        const netBack = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.3, 6.8), netMat);
        netBack.position.set(g.x + g.dir * 0.95, 1.65, 0);
        this.mapGroup.add(netBack);
      });
    }
  }

  private getOrCreateNameLabel(p: PlayerState): NameSpriteEntry {
    const key = `${p.name}|${p.team}`;
    let entry = this.playerLabels.get(p.id);
    if (entry && entry.key === key) return entry;

    if (entry) {
      this.scene.remove(entry.sprite);
      entry.tex.dispose();
    }

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 56;
    const ctx = canvas.getContext('2d')!;

    const bg =
      p.team === 'red'
        ? 'rgba(220, 38, 38, 0.92)'
        : p.team === 'blue'
          ? 'rgba(37, 99, 235, 0.92)'
          : 'rgba(15, 23, 42, 0.84)';
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(14, 6, 228, 44, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.name.slice(0, 12), 128, 29);

    const tex = new THREE.CanvasTexture(canvas);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
    );
    sprite.scale.set(2.3, 0.52, 1);
    this.scene.add(sprite);

    entry = { sprite, tex, key };
    this.playerLabels.set(p.id, entry);
    return entry;
  }

  private createGummyMesh(isGiant: boolean): THREE.Group {
    const g = new THREE.Group();
    const s = isGiant ? 1.15 : 0.65;
    const m = new THREE.MeshPhongMaterial({
      color: isGiant ? '#fbbf24' : '#ec4899',
      emissive: isGiant ? '#b45309' : '#9d174d',
      emissiveIntensity: 0.25,
      shininess: 110,
      specular: '#ffffff',
      transparent: true,
      opacity: 0.9,
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42 * s, 0.4 * s, 6, 12), m);
    body.position.y = -0.05 * s;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38 * s, 12, 10), m);
    head.position.y = 0.52 * s;
    head.castShadow = true;
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 8, 8), m);
      ear.position.set(side * 0.28 * s, 0.82 * s, 0);
      g.add(ear);
    });
    g.add(body, head);
    return g;
  }

  private createBallMesh(): THREE.Group {
    const g = new THREE.Group();
    const sphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.15, 2),
      new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 65 })
    );
    sphere.castShadow = true;
    g.add(sphere);
    const patchMat = new THREE.MeshPhongMaterial({ color: '#1e293b', shininess: 40 });
    const dirs = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];
    dirs.forEach(([dx, dy, dz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 5), patchMat);
      p.position.set(dx * 1.12, dy * 1.12, dz * 1.12);
      p.lookAt(dx * 3, dy * 3, dz * 3);
      p.rotateX(Math.PI / 2);
      g.add(p);
    });
    return g;
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count = 10, speed = 7) {
    const mat = this.getParticleMat(color);
    const targetCount = this.quality === 'fast' ? Math.ceil(count * 0.55) : count;
    let spawned = 0;
    for (let i = 0; i < this.particlePool.length && spawned < targetCount; i++) {
      const pt = this.particlePool[i];
      if (pt.active) continue;
      pt.active = true;
      pt.mesh.material = mat;
      pt.mesh.visible = true;
      pt.mesh.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const up = 2 + Math.random() * speed * 0.8;
      const r = (0.3 + Math.random() * 0.7) * speed;
      pt.vx = Math.cos(a) * r;
      pt.vy = up;
      pt.vz = Math.sin(a) * r;
      pt.maxLife = 0.45 + Math.random() * 0.3;
      pt.life = pt.maxLife;
      pt.scale0 = 0.65 + Math.random() * 0.75;
      pt.mesh.scale.setScalar(pt.scale0);
      spawned++;
    }
  }

  private handleEvents(events: GameEvent[]) {
    for (const ev of events) {
      if (this.processedEvents.has(ev.id)) continue;
      this.processedEvents.add(ev.id);
      if (this.processedEvents.size > 160) {
        const first = this.processedEvents.values().next().value;
        if (first !== undefined) this.processedEvents.delete(first);
      }

      switch (ev.type) {
        case 'hit':
          sound.playHit(false);
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#fef08a', 6, 5);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
          break;
        case 'pan_clang':
          sound.playPanClang();
          this.spawnBurst(ev.x, ev.y + 0.5, ev.z, '#facc15', 14, 8);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
          break;
        case 'bat_homerun':
          sound.playBatHomeRun();
          this.spawnBurst(ev.x, ev.y + 0.5, ev.z, '#fb923c', 16, 10);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.48);
          break;
        case 'freeze':
          sound.playFreeze();
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#7dd3fc', 12, 7);
          break;
        case 'bomb_explode':
          sound.playExplosion();
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#f97316', 18, 12);
          this.spawnBurst(ev.x, ev.y + 0.6, ev.z, '#fde047', 12, 9);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.68);
          break;
        case 'splash':
          sound.playSplash();
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#e0f2fe', 14, 9);
          break;
        case 'ko':
          sound.playKO();
          this.spawnBurst(ev.x, ev.y + 0.8, ev.z, '#fde047', 12, 7);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.3);
          break;
        case 'grab':
          sound.playGrab();
          break;
        case 'throw':
          sound.playThrow();
          break;
        case 'banana_slip':
          sound.playBananaSlip();
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#facc15', 10, 6);
          break;
        case 'goal':
        case 'gummy_score':
          sound.playScore();
          this.spawnBurst(ev.x, ev.y + 1.2, ev.z, ev.color ?? '#facc15', 22, 12);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
          break;
        case 'steam_burst':
          sound.playSplash();
          this.spawnBurst(ev.x, ev.y + 0.5, ev.z, '#ffffff', 14, 11);
          break;
        case 'countdown':
          sound.playCountdown(ev.text === 'GO!');
          break;
        case 'round_win':
          sound.playVictory();
          this.spawnBurst(0, 3, 0, '#facc15', 14, 11);
          this.spawnBurst(0, 3, 0, '#f472b6', 14, 11);
          this.spawnBurst(0, 3, 0, '#38bdf8', 14, 11);
          break;
      }
    }
  }

  public render(snapshot: MatchSnapshot | null, localPlayerId: string, dt: number) {
    this.animTime += dt;

    this.fpsFrames++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    // Update GPU Ocean Shader time uniform (1 single float -> 0% CPU!)
    if (this.oceanMat) {
      this.oceanMat.uniforms.uTime.value = this.animTime;
    }
    if (this.propellerGroup) {
      this.propellerGroup.rotation.x = this.animTime * 4.5;
    }

    for (const c of this.clouds) {
      c.position.x += dt * 0.4;
      if (c.position.x > 38) c.position.x = -38;
    }

    if (!snapshot) {
      if (this.playerRigs.size > 0 || this.itemMeshes.size > 0 || this.gummyMeshes.size > 0) {
        this.clearDynamicEntities();
      }
      if (this.currentMapId !== 'submarine') this.buildMap('submarine');
      const a = this.animTime * 0.16;
      this.camera.position.set(Math.sin(a) * 19.5, 11.5, Math.cos(a) * 19.5);
      this.camera.lookAt(0, 0.5, 0);
      if (this.oceanMesh) this.oceanMesh.position.y = -1.85;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.currentMapId !== snapshot.mapId) {
      this.buildMap(snapshot.mapId);
    }

    this.handleEvents(snapshot.events);

    if (this.oceanMesh) {
      this.oceanMesh.position.y = snapshot.waterLevel;
    }
    if (this.periscopeGroup) {
      this.periscopeGroup.rotation.y = Math.sin(this.animTime * 0.9) * 1.4;
    }
    if (this.steamVentMeshes.length > 0) {
      for (const vent of this.steamVentMeshes) {
        const m = vent.material as THREE.MeshPhongMaterial;
        if (snapshot.steamVentActive) {
          m.emissive.set('#ffffff');
          m.emissiveIntensity = 1.2;
        } else if (snapshot.steamVentWarning) {
          m.emissive.set('#ef4444');
          m.emissiveIntensity = 0.5 + 0.5 * Math.sin(this.animTime * 18);
        } else {
          m.emissive.set('#000000');
          m.emissiveIntensity = 0;
        }
      }
    }

    if (snapshot.mapId === 'iceberg') {
      const iceTex = getIceTexture();
      for (const tile of snapshot.iceTiles) {
        let mesh = this.iceTileMeshes.get(tile.id);
        if (!mesh) {
          mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(2.14, 1.98, 0.85, 6),
            new THREE.MeshPhongMaterial({
              map: iceTex,
              color: '#ffffff',
              emissive: '#000000',
              shininess: 85,
              specular: '#e0f2fe',
            })
          );
          mesh.receiveShadow = true;
          this.mapGroup.add(mesh);
          this.iceTileMeshes.set(tile.id, mesh);
        }
        const jitterX = tile.state === 'shaking' ? (Math.random() - 0.5) * 0.16 : 0;
        const jitterZ = tile.state === 'shaking' ? (Math.random() - 0.5) * 0.16 : 0;
        mesh.position.set(tile.x + jitterX, -0.425 + tile.fallY, tile.z + jitterZ);
        const m = mesh.material as THREE.MeshPhongMaterial;
        if (tile.state === 'shaking') {
          m.color.set('#fecaca');
          m.emissive.set('#ef4444');
          m.emissiveIntensity = 0.45;
        } else if (tile.state === 'fallen') {
          m.color.set('#93c5fd');
          m.emissive.set('#000000');
          m.emissiveIntensity = 0;
        } else {
          m.color.set(tile.ring === 0 ? '#ffffff' : tile.ring === 1 ? '#f0f9ff' : '#dbeafe');
          m.emissive.set('#000000');
          m.emissiveIntensity = 0;
        }
      }
    }

    const activePlayerIds = new Set<string>();
    let localPlayer: PlayerState | null = null;
    const lerpAlpha = Math.min(1, dt * 24);

    for (const p of snapshot.players) {
      activePlayerIds.add(p.id);
      if (p.id === localPlayerId) localPlayer = p;

      let rig = this.playerRigs.get(p.id);
      if (!rig || rig.species !== p.species || rig.team !== p.team) {
        if (rig) {
          this.scene.remove(rig.root);
          this.scene.remove(rig.teamRing);
          this.scene.remove(rig.blobShadow);
        }
        rig = createAnimalRig(p.species, p.team);
        this.scene.add(rig.root);
        this.scene.add(rig.teamRing);
        this.scene.add(rig.blobShadow);
        this.playerRigs.set(p.id, rig);
      }

      const overFloor = this.isOverSolidFloor(p.x, p.z, snapshot);
      rig.root.visible = p.alive;
      rig.teamRing.visible = p.alive && overFloor && p.y > -0.1;
      rig.blobShadow.visible = p.alive && overFloor && p.y > -0.1;

      const label = this.getOrCreateNameLabel(p);
      label.sprite.visible = p.alive;

      let lp = this.playerLerpPos.get(p.id);
      if (!lp) {
        lp = new THREE.Vector3(p.x, p.y, p.z);
        this.playerLerpPos.set(p.id, lp);
      }
      this.scratchPos.set(p.x, p.y, p.z);
      if (lp.distanceToSquared(this.scratchPos) > 36) {
        lp.copy(this.scratchPos);
      } else {
        lp.lerp(this.scratchPos, lerpAlpha);
      }

      // REAL 3D QUATERNION RAGDOLL SYNC!
      let lq = this.playerLerpQuat.get(p.id);
      if (!lq) {
        lq = new THREE.Quaternion(p.qx, p.qy, p.qz, p.qw);
        this.playerLerpQuat.set(p.id, lq);
      }
      this.scratchQuat.set(p.qx, p.qy, p.qz, p.qw);
      lq.slerp(this.scratchQuat, lerpAlpha);

      rig.root.position.copy(lp);
      rig.physicsGroup.quaternion.copy(lq);

      // Keep ground shadow & team ring projected cleanly onto the floor surface
      rig.teamRing.position.set(lp.x, 0.032, lp.z);
      rig.blobShadow.position.set(lp.x, 0.024, lp.z);
      const shadowScale = Math.max(0.45, 1.0 - Math.max(0, lp.y - 0.8) * 0.14);
      rig.blobShadow.scale.setScalar(shadowScale);

      // Upright Overhead Bars & KO Stars
      rig.barGroup.quaternion.copy(this.camera.quaternion);
      const stamRatio = Math.max(0.01, Math.min(1, p.stamina / 100));
      rig.staminaFill.scale.x = stamRatio;
      rig.staminaMat.color.set(
        p.exhaustedTimer > 0 ? '#ef4444' : stamRatio < 0.25 ? '#fb923c' : '#4ade80'
      );

      const showKo = p.koDamage > 2 || p.koTimer > 0;
      rig.koBg.visible = showKo;
      rig.koFill.visible = showKo;
      if (showKo) {
        rig.koFill.scale.x = p.koTimer > 0 ? 1 : Math.max(0.01, Math.min(1, p.koDamage / 100));
      }

      // Expressive Eyes & Secondary Physics Limb Flailing!
      const horizSpeed = Math.hypot(p.vx, p.vz);
      const angSpeed = Math.hypot(p.avx, p.avy, p.avz);
      const isPanicking = Boolean(p.grabbedById) || p.y > 1.75 || angSpeed > 4.2;

      if (p.koTimer > 0) {
        rig.eyesNormal.visible = false;
        rig.eyesPanic.visible = false;
        rig.eyesDizzy.visible = true;
        rig.koStars.visible = true;
        rig.koStars.rotation.y = this.animTime * 4.5;
      } else if (isPanicking) {
        rig.eyesNormal.visible = false;
        rig.eyesPanic.visible = true;
        rig.eyesDizzy.visible = false;
        rig.koStars.visible = false;
      } else {
        rig.eyesNormal.visible = true;
        rig.eyesPanic.visible = false;
        rig.eyesDizzy.visible = false;
        rig.koStars.visible = false;
      }

      // Secondary springy ear bounce & head inertia
      const earBounce = Math.max(-0.45, Math.min(0.45, -p.vy * 0.06));
      if (rig.leftEar) rig.leftEar.rotation.z = earBounce;
      if (rig.rightEar) rig.rightEar.rotation.z = -earBounce;
      rig.headGroup.rotation.x = Math.max(-0.3, Math.min(0.3, p.vy * 0.03));

      if (p.frozenTimer > 0) {
        // Frozen solid inside tumbling ice block!
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
        rig.tail.rotation.y = 0;
      } else if (p.koTimer > 0 || p.grabbedById) {
        // Ragdoll limp/flailing arms & legs!
        const flail = Math.sin(this.animTime * 16 + p.x);
        rig.leftArm.rotation.x = -1.6 + flail * 0.8;
        rig.rightArm.rotation.x = -1.6 - flail * 0.8;
        rig.leftLeg.rotation.x = flail * 0.6;
        rig.rightLeg.rotation.x = -flail * 0.6;
      } else {
        const walkCycle = this.animTime * (7.5 + horizSpeed * 1.15);
        const moveAmt = Math.min(1, horizSpeed / 5);
        rig.leftLeg.rotation.x = Math.sin(walkCycle) * 0.72 * moveAmt;
        rig.rightLeg.rotation.x = -Math.sin(walkCycle) * 0.72 * moveAmt;
        rig.tail.rotation.y = Math.sin(this.animTime * 10) * 0.42;

        if (p.grabbedTargetId) {
          rig.leftArm.rotation.x = -2.5;
          rig.rightArm.rotation.x = -2.5;
        } else if (p.punchTimer > 0) {
          const swing = Math.sin((p.punchTimer / 0.24) * Math.PI);
          rig.rightArm.rotation.x = -1.9 * swing;
          rig.leftArm.rotation.x = 0.55 * swing;
        } else {
          rig.leftArm.rotation.x = -Math.sin(walkCycle) * 0.55 * moveAmt;
          rig.rightArm.rotation.x = p.heldWeaponType ? -0.8 : Math.sin(walkCycle) * 0.55 * moveAmt;
        }
      }

      rig.iceBlock.visible = p.frozenTimer > 0;
      setRigWeapon(rig, p.heldWeaponType);

      label.sprite.position.set(lp.x, lp.y + 1.98, lp.z);
    }

    for (const [id, rig] of this.playerRigs) {
      if (!activePlayerIds.has(id)) {
        this.scene.remove(rig.root);
        this.scene.remove(rig.teamRing);
        this.scene.remove(rig.blobShadow);
        this.playerRigs.delete(id);
        const lbl = this.playerLabels.get(id);
        if (lbl) {
          this.scene.remove(lbl.sprite);
          lbl.tex.dispose();
          this.playerLabels.delete(id);
        }
        this.playerLerpPos.delete(id);
        this.playerLerpQuat.delete(id);
      }
    }

    // World items synced with real cannon-es Quaternions!
    const seenItems = new Set<string>();
    for (const it of snapshot.items) {
      if (it.holderId) continue;
      seenItems.add(it.id);
      let entry = this.itemMeshes.get(it.id);
      if (!entry || entry.type !== it.type) {
        if (entry) this.scene.remove(entry.group);
        const group = new THREE.Group();
        group.add(createWeaponMesh(it.type));
        this.scene.add(group);
        entry = { group, type: it.type };
        this.itemMeshes.set(it.id, entry);
      }

      entry.group.position.set(it.x, it.y, it.z);
      entry.group.quaternion.set(it.qx, it.qy, it.qz, it.qw);

      if (it.armedTimer > 0) {
        const pulse = 1 + Math.sin(this.animTime * (24 - Math.min(18, it.armedTimer * 5))) * 0.24;
        entry.group.scale.setScalar(pulse);
      } else {
        entry.group.scale.setScalar(1);
      }
    }
    for (const [id, entry] of this.itemMeshes) {
      if (!seenItems.has(id)) {
        this.scene.remove(entry.group);
        this.itemMeshes.delete(id);
      }
    }

    // Tumbling Gummies synced with real Quaternions!
    const seenGummies = new Set<string>();
    for (const gm of snapshot.gummies) {
      seenGummies.add(gm.id);
      let mesh = this.gummyMeshes.get(gm.id);
      if (!mesh) {
        mesh = this.createGummyMesh(gm.isGiant);
        this.scene.add(mesh);
        this.gummyMeshes.set(gm.id, mesh);
      }
      mesh.position.set(gm.x, gm.y, gm.z);
      mesh.quaternion.set(gm.qx, gm.qy, gm.qz, gm.qw);
    }
    for (const [id, mesh] of this.gummyMeshes) {
      if (!seenGummies.has(id)) {
        this.scene.remove(mesh);
        this.gummyMeshes.delete(id);
      }
    }

    // Rolling Soccer Ball synced with real Quaternion!
    if (snapshot.ball) {
      if (!this.ballMesh) {
        this.ballMesh = this.createBallMesh();
        this.scene.add(this.ballMesh);
      }
      this.ballMesh.visible = true;
      this.ballMesh.position.set(snapshot.ball.x, snapshot.ball.y, snapshot.ball.z);
      this.ballMesh.quaternion.set(
        snapshot.ball.qx,
        snapshot.ball.qy,
        snapshot.ball.qz,
        snapshot.ball.qw
      );
    } else if (this.ballMesh) {
      this.ballMesh.visible = false;
    }

    // Projectiles
    const seenProj = new Set<string>();
    for (const pr of snapshot.projectiles) {
      seenProj.add(pr.id);
      let mesh = this.projMeshes.get(pr.id);
      if (!mesh) {
        const color =
          pr.kind === 'freeze_bolt' ? '#38bdf8' : pr.kind === 'spec_bomb' ? '#ef4444' : '#facc15';
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(pr.kind === 'freeze_bolt' ? 0.28 : 0.34, 10, 10),
          this.getParticleMat(color)
        );
        this.scene.add(mesh);
        this.projMeshes.set(pr.id, mesh);
      }
      mesh.position.set(pr.x, pr.y, pr.z);
    }
    for (const [id, mesh] of this.projMeshes) {
      if (!seenProj.has(id)) {
        this.scene.remove(mesh);
        this.projMeshes.delete(id);
      }
    }

    // Spectator Reticle
    if (
      snapshot.phase === 'playing' &&
      snapshot.mode === 'last_stand' &&
      localPlayer &&
      !localPlayer.alive
    ) {
      this.specReticle.visible = true;
      this.specReticle.position.set(localPlayer.specX, 0.15, localPlayer.specZ);
      this.specReticle.rotation.y = this.animTime * 2.4;
    } else {
      this.specReticle.visible = false;
    }

    // Step pooled particles
    for (let i = 0; i < this.particlePool.length; i++) {
      const pt = this.particlePool[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const frac = Math.max(0.05, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(pt.scale0 * frac);
    }

    // Smooth Party Animals framing camera
    let focusX = 0;
    let focusZ = 0;
    let camHeight = 15.5;
    let camBack = 16.5;

    if (snapshot.mapId === 'beast_ball' || snapshot.mapId === 'gummy_heist') {
      camHeight = 18.8;
      camBack = 19.5;
    }
    if (localPlayer && localPlayer.alive) {
      focusX = localPlayer.x * 0.35;
      focusZ = localPlayer.z * 0.3;
    } else if (snapshot.ball) {
      focusX = snapshot.ball.x * 0.35;
      focusZ = snapshot.ball.z * 0.25;
    }

    this.scratchTarget.set(focusX, 0.5, focusZ);
    this.camTarget.lerp(this.scratchTarget, Math.min(1, dt * 5));
    this.scratchDesired.set(focusX * 0.8, camHeight, focusZ * 0.5 + camBack);
    this.camPos.lerp(this.scratchDesired, Math.min(1, dt * 4));

    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.8);
    const sx = (Math.random() - 0.5) * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * this.shakeIntensity;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camTarget);

    this.renderer.render(this.scene, this.camera);
  }

  private isOverSolidFloor(x: number, z: number, snapshot: MatchSnapshot): boolean {
    if (snapshot.mapId === 'submarine') {
      return Math.abs(x) <= 8.8 && Math.abs(z) <= 4.1;
    }
    if (snapshot.mapId === 'iceberg') {
      return snapshot.iceTiles.some(
        (t) => t.state !== 'fallen' && Math.hypot(x - t.x, z - t.z) <= 2.1
      );
    }
    if (snapshot.mapId === 'gummy_heist') {
      return Math.abs(x) <= 12.0 && Math.abs(z) <= 7.0;
    }
    return true;
  }

  public dispose() {
    window.removeEventListener('resize', this.handleResize);
    this.clearDynamicEntities();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
