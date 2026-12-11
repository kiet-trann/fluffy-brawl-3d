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
  private playerStridePhase = new Map<string, number>();
  private playerDustTimer = new Map<string, number>();

  private itemMeshes = new Map<string, { group: THREE.Group; type: WeaponType }>();
  private gummyMeshes = new Map<string, THREE.Group>();
  private projMeshes = new Map<string, THREE.Mesh>();
  private ballMesh: THREE.Group | null = null;

  // 2-snapshot interpolation buffer + 0ms Guest local prediction state
  private prevSnapRef: MatchSnapshot | null = null;
  private currSnapRef: MatchSnapshot | null = null;
  private interpElapsed = 0;
  private avgSnapInterval = 0.055;
  private predictedLocalPos: { x: number; z: number } | null = null;
  private predictedLocalRotY = 0;
  private predRotInit = false;

  // Shared GPU geometries/materials to avoid GC micro-stutters during 8-player brawls
  private sharedIceGeo = new THREE.CylinderGeometry(3.88, 3.68, 0.9, 6);
  private sharedHaloGeo = new THREE.RingGeometry(0.55, 0.72, 18);
  private sharedHaloMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
  });
  private sharedBoltGeo = new THREE.SphereGeometry(0.28, 10, 10);
  private sharedBombProjGeo = new THREE.SphereGeometry(0.34, 10, 10);

  private specReticle: THREE.Group;
  private moveMarker: THREE.Group;
  private movePulseRing: THREE.Mesh;
  private moveMarkerPulse = 0;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.76);
  private rayHit = new THREE.Vector3();

  private particlePool: PooledParticle[] = [];
  private particleMaterials = new Map<string, THREE.MeshBasicMaterial>();
  private particleGeo = new THREE.DodecahedronGeometry(0.18, 0);
  private shockRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; maxLife: number; maxScale: number }[] = [];
  private shockRingGeo = new THREE.RingGeometry(0.55, 0.85, 28);
  private lobbyWarmupMovingTimer = 0;

  private processedEvents = new Set<number>();
  private shakeIntensity = 0;
  private animTime = 0;
  private clouds: THREE.Group[] = [];

  private camTarget = new THREE.Vector3(0, 0.5, 0);
  private camPos = new THREE.Vector3(0, 20, 22);
  private zoomFactor = 1.0;
  private targetZoom = 1.0;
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
    this.renderer.toneMappingExposure = 1.16;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#bae6fd', 56, 130);

    this.camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.5,
      190
    );
    this.camera.position.copy(this.camPos);

    this.setupLights();
    this.setupClouds();
    this.setupParticlePool();
    this.scene.add(this.mapGroup);

    // Spectator aiming reticle
    this.specReticle = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.25, 24),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
    );
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 14),
      new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide })
    );
    inner.rotation.x = -Math.PI / 2;
    this.specReticle.add(outer, inner);
    this.specReticle.visible = false;
    this.scene.add(this.specReticle);

    // League-of-Legends style emerald-green right-click move waypoint indicator!
    this.moveMarker = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 24),
      new THREE.MeshBasicMaterial({
        color: '#4ade80',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    outerRing.rotation.x = -Math.PI / 2;
    this.movePulseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.3, 20),
      new THREE.MeshBasicMaterial({
        color: '#bbf7d0',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      })
    );
    this.movePulseRing.rotation.x = -Math.PI / 2;
    const centerDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 12),
      new THREE.MeshBasicMaterial({ color: '#22c55e', side: THREE.DoubleSide, depthWrite: false })
    );
    centerDot.rotation.x = -Math.PI / 2;
    this.moveMarker.add(outerRing, this.movePulseRing, centerDot);
    this.moveMarker.visible = false;
    this.scene.add(this.moveMarker);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const step = Math.sign(e.deltaY) * 0.09;
    this.targetZoom = Math.max(0.48, Math.min(1.65, this.targetZoom + step));
  };

  // Project PC screen cursor coordinates directly onto the 3D arena floor!
  public screenToWorldFloor(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.rayHit);
    if (!hit) return null;
    return { x: hit.x, z: hit.z };
  }

  public setMouseMarker(x: number, z: number, visible: boolean, triggerPulse = false) {
    this.moveMarker.visible = visible;
    if (visible) {
      this.moveMarker.position.set(x, 0.055, z);
      if (triggerPulse) this.moveMarkerPulse = 1.0;
    }
  }

  public getPredictedLocalPos(): { x: number; z: number } | null {
    return this.predictedLocalPos;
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
    const hemi = new THREE.HemisphereLight('#ffffff', '#38bdf8', 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff8e7', 1.65);
    sun.position.set(20, 34, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 105;
    const d = 34;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0008;
    this.sunLight = sun;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#fde68a', 0.72);
    rim.position.set(-22, 16, -20);
    this.scene.add(rim);
  }

  private setupClouds() {
    const cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    const geo = new THREE.SphereGeometry(2.4, 8, 8);
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(geo, cloudMat);
        puff.position.set((j - 1.5) * 1.6, (j % 2) * 0.5, (j % 3 - 1) * 0.45);
        puff.scale.set(0.85 + (j % 2) * 0.25, 0.58, 0.85);
        g.add(puff);
      }
      g.position.set((Math.random() - 0.5) * 85, 16 + Math.random() * 7, -30 - Math.random() * 28);
      this.clouds.push(g);
      this.scene.add(g);
    }
  }

  private setupParticlePool() {
    const defaultMat = this.getParticleMat('#fde047');
    for (let i = 0; i < 84; i++) {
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

  private setSky(top: string, mid: string, horizon: string, fogColor: string) {
    if (this.skyDome) this.scene.remove(this.skyDome);
    this.skyDome = createSkyDome(top, mid, horizon);
    this.scene.add(this.skyDome);
    this.scene.fog = new THREE.Fog(fogColor, 58, 136);
  }

  // Enlarged 3D Arenas matching engine.ts colliders 1-to-1!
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
      this.setSky('#0284c7', '#38bdf8', '#fef9c3', '#bae6fd');

      const waterGeo = new THREE.PlaneGeometry(210, 210, 48, 48);
      waterGeo.rotateX(-Math.PI / 2);
      this.oceanMat = createOceanMaterial('#22d3ee', '#0284c7');
      this.oceanMesh = new THREE.Mesh(waterGeo, this.oceanMat);
      this.oceanMesh.position.y = -2.0;
      this.mapGroup.add(this.oceanMesh);

      const hullMat = new THREE.MeshPhongMaterial({ color: '#f59e0b', shininess: 55, specular: '#fde68a' });
      const darkSteelMat = new THREE.MeshPhongMaterial({ color: '#334155', shininess: 45 });
      const trimMat = new THREE.MeshPhongMaterial({ color: '#ea580c', shininess: 45 });
      const brassMat = new THREE.MeshPhongMaterial({ color: '#fbbf24', shininess: 110, specular: '#ffffff' });

      // Extra-Spacious Submarine Hull (sits cleanly BELOW the 36 x 18 steel deck!)
      const subBody = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.2, 32.0, 24), hullMat);
      subBody.rotation.z = Math.PI / 2;
      subBody.scale.set(0.44, 1.0, 1.12); // vertical half-height = 8.4 * 0.44 = 3.70
      subBody.position.set(0, -4.18, 0); // top = -4.18 + 3.70 = -0.48 < 0.0!
      this.mapGroup.add(subBody);

      [-16.0, 16.0].forEach((x) => {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(8.3, 18, 14), hullMat);
        cap.scale.set(0.68, 0.44, 1.12);
        cap.position.set(x, -4.18, 0);
        this.mapGroup.add(cap);
      });

      const glassMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
      [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5].forEach((px) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 8, 16), brassMat);
        ring.position.set(px, -2.05, 9.25);
        const glass = new THREE.Mesh(new THREE.CircleGeometry(0.54, 14), glassMat);
        glass.position.set(px, -2.05, 9.28);
        this.mapGroup.add(ring, glass);
      });

      this.propellerGroup = new THREE.Group();
      this.propellerGroup.position.set(-22.1, -3.1, 0);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.95, 10), brassMat);
      hub.rotation.z = Math.PI / 2;
      this.propellerGroup.add(hub);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.62), brassMat);
        blade.rotation.x = (i * Math.PI) / 2;
        blade.position.y = Math.cos((i * Math.PI) / 2) * 1.4;
        blade.position.z = Math.sin((i * Math.PI) / 2) * 1.4;
        this.propellerGroup.add(blade);
      }
      this.mapGroup.add(this.propellerGroup);

      // Extra-Spacious Walkable Steel Deck: 36 x 18 (top exactly y = 0.0)
      const deckTex = getSubmarineDeckTexture();
      const deckMat = new THREE.MeshPhongMaterial({ map: deckTex, shininess: 35 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(36.0, 0.72, 18.0), deckMat);
      deck.position.set(0, -0.36, 0);
      deck.receiveShadow = true;
      this.mapGroup.add(deck);

      // Matching Deck Railings (corners, huge open middle gap!)
      const railMat = new THREE.MeshPhongMaterial({ color: '#e2e8f0', shininess: 70 });
      const railSegments: [number, number, number][] = [
        [-12.8, -8.85, 8.4],
        [12.8, -8.85, 8.4],
        [-12.8, 8.85, 8.4],
        [12.8, 8.85, 8.4],
      ];
      for (const [rx, rz, len] of railSegments) {
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, len, 8), railMat);
        topBar.rotation.z = Math.PI / 2;
        topBar.position.set(rx, 0.78, rz);
        const midBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 8), railMat);
        midBar.rotation.z = Math.PI / 2;
        midBar.position.set(rx, 0.42, rz);
        this.mapGroup.add(topBar, midBar);
        for (const px of [-len * 0.46, 0, len * 0.46]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.82, 8), darkSteelMat);
          post.position.set(rx + px, 0.41, rz);
          this.mapGroup.add(post);
        }
      }

      // Conning tower at (0, 1.5, -5.8)
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.25, 3.0, 18), hullMat);
      tower.position.set(0, 1.5, -5.8);
      tower.castShadow = true;
      tower.receiveShadow = true;
      this.mapGroup.add(tower);

      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.25, 16), darkSteelMat);
      hatch.position.set(0, 3.05, -5.8);
      this.mapGroup.add(hatch);

      const buoy = new THREE.Mesh(
        new THREE.TorusGeometry(0.65, 0.18, 10, 18),
        new THREE.MeshPhongMaterial({ color: '#ef4444', shininess: 40 })
      );
      buoy.position.set(0, 1.6, -3.68);
      this.mapGroup.add(buoy);

      this.periscopeGroup = new THREE.Group();
      this.periscopeGroup.position.set(0, 3.15, -5.8);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.85, 10), darkSteelMat);
      pipe.position.y = 0.92;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.72), trimMat);
      eye.position.set(0, 1.8, 0.24);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      lens.position.set(0, 1.8, 0.61);
      this.periscopeGroup.add(pipe, eye, lens);
      this.mapGroup.add(this.periscopeGroup);

      // Flush steam vent grates at (-9.6, 1.4) & (9.6, 1.4)
      [-9.6, 9.6].forEach((vx) => {
        const vent = new THREE.Mesh(
          new THREE.CylinderGeometry(1.45, 1.5, 0.05, 16),
          new THREE.MeshPhongMaterial({ color: '#475569', emissive: '#000000', shininess: 65 })
        );
        vent.position.set(vx, 0.025, 1.4);
        this.steamVentMeshes.push(vent);
        this.mapGroup.add(vent);
      });
    } else if (mapId === 'iceberg') {
      this.setSky('#0284c7', '#7dd3fc', '#f0f9ff', '#e0f2fe');

      const waterGeo = new THREE.PlaneGeometry(220, 220, 44, 44);
      waterGeo.rotateX(-Math.PI / 2);
      this.oceanMat = createOceanMaterial('#0284c7', '#0c4a6e');
      this.oceanMesh = new THREE.Mesh(waterGeo, this.oceanMat);
      this.oceanMesh.position.y = -2.2;
      this.mapGroup.add(this.oceanMesh);

      const bergMat = new THREE.MeshPhongMaterial({ color: '#f0f9ff', shininess: 55, flatShading: true });
      [
        [-38, -28, 6.8],
        [40, -26, 7.5],
        [-41, 18, 6.0],
        [38, 22, 6.4],
        [0, -40, 8.2],
      ].forEach(([bx, bz, s]) => {
        const berg = new THREE.Mesh(new THREE.ConeGeometry(s, s * 1.45, 6), bergMat);
        berg.position.set(bx, s * 0.28 - 2.0, bz);
        this.mapGroup.add(berg);
      });
    } else if (mapId === 'gummy_heist') {
      this.setSky('#ec4899', '#f9a8d4', '#fef3c7', '#fce7f3');

      // Extra-Spacious 44 x 26 Candy Arena
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(44, 1.2, 26),
        new THREE.MeshPhongMaterial({ map: getCandyFloorTexture(), shininess: 25 })
      );
      floor.position.y = -0.6;
      floor.receiveShadow = true;
      this.mapGroup.add(floor);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(45.0, 0.85, 27.0),
        new THREE.MeshPhongMaterial({ color: '#f472b6', shininess: 40 })
      );
      trim.position.y = -0.95;
      this.mapGroup.add(trim);

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.5, 0.04, 24),
        new THREE.MeshPhongMaterial({ color: '#fde047', shininess: 75 })
      );
      ped.position.y = 0.02;
      ped.receiveShadow = true;
      this.mapGroup.add(ped);

      [
        { x: -17.5, color: '#ef4444', pad: '#fecaca' },
        { x: 17.5, color: '#3b82f6', pad: '#bfdbfe' },
      ].forEach((v) => {
        const zone = new THREE.Mesh(
          new THREE.BoxGeometry(7.8, 0.03, 11.0),
          new THREE.MeshPhongMaterial({
            color: v.pad,
            emissive: v.color,
            emissiveIntensity: 0.25,
          })
        );
        zone.position.set(v.x, 0.015, 0);
        this.mapGroup.add(zone);

        const backWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 2.8, 11.0),
          new THREE.MeshPhongMaterial({ color: v.color, transparent: true, opacity: 0.72, shininess: 60 })
        );
        backWall.position.set(v.x < 0 ? -21.7 : 21.7, 1.4, 0);
        this.mapGroup.add(backWall);

        [-5.2, 5.2].forEach((pz) => {
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.6, 0.6, 2.8, 14),
            new THREE.MeshPhongMaterial({ color: v.color, shininess: 60 })
          );
          pillar.position.set(v.x, 1.4, pz);
          pillar.castShadow = true;
          const cap = new THREE.Mesh(
            new THREE.SphereGeometry(0.68, 12, 10),
            new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 80 })
          );
          cap.position.set(v.x, 2.85, pz);
          this.mapGroup.add(pillar, cap);
        });
      });

      [
        [0, -8.2],
        [0, 8.2],
      ].forEach(([bx, bz]) => {
        const bumper = new THREE.Mesh(
          new THREE.CylinderGeometry(1.35, 1.48, 1.5, 16),
          new THREE.MeshPhongMaterial({ color: '#a855f7', shininess: 95, specular: '#f5d0fe' })
        );
        bumper.position.set(bx, 0.75, bz);
        bumper.castShadow = true;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.38, 0.14, 8, 20),
          new THREE.MeshBasicMaterial({ color: '#facc15' })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(bx, 1.0, bz);
        this.mapGroup.add(bumper, ring);
      });
    } else if (mapId === 'beast_ball') {
      this.setSky('#0284c7', '#38bdf8', '#fef9c3', '#bae6fd');

      // Grand 46 x 28 Stadium Pitch
      const pitch = new THREE.Mesh(
        new THREE.BoxGeometry(46, 1.0, 28),
        new THREE.MeshPhongMaterial({ map: getTurfTexture(), shininess: 18 })
      );
      pitch.position.y = -0.5;
      pitch.receiveShadow = true;
      this.mapGroup.add(pitch);

      [-24.4, 24.4].forEach((gx) => {
        const goalFloor = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 1.0, 11.2),
          new THREE.MeshLambertMaterial({ color: '#24ad4e' })
        );
        goalFloor.position.set(gx, -0.5, 0);
        goalFloor.receiveShadow = true;
        this.mapGroup.add(goalFloor);
      });

      const border = new THREE.Mesh(
        new THREE.BoxGeometry(47.6, 0.7, 29.6),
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
      [-14.2, 14.2].forEach((wz) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(46.4, 1.6, 0.35), wallMat);
        wall.position.set(0, 0.8, wz);
        this.mapGroup.add(wall);
      });

      [-23.2, 23.2].forEach((wx) => {
        [-9.8, 9.8].forEach((wz) => {
          const ew = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.6, 8.8), wallMat);
          ew.position.set(wx, 0.8, wz);
          this.mapGroup.add(ew);
        });
      });

      [
        { x: -23.2, dir: -1, color: '#ef4444' },
        { x: 23.2, dir: 1, color: '#3b82f6' },
      ].forEach((g) => {
        const postMat = new THREE.MeshPhongMaterial({ color: g.color, shininess: 60 });
        const netMat = new THREE.MeshBasicMaterial({
          color: g.color,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
        });
        [-5.4, 5.4].forEach((pz) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.0, 10), postMat);
          post.position.set(g.x, 2.0, pz);
          post.castShadow = true;
          this.mapGroup.add(post);
        });
        const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 11.0, 10), postMat);
        crossbar.rotation.x = Math.PI / 2;
        crossbar.position.set(g.x, 4.0, 0);
        this.mapGroup.add(crossbar);

        const netBack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.9, 10.8), netMat);
        netBack.position.set(g.x + g.dir * 1.25, 1.95, 0);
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
    const s = isGiant ? 1.2 : 0.7;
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
      new THREE.IcosahedronGeometry(1.25, 2),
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
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 5), patchMat);
      p.position.set(dx * 1.22, dy * 1.22, dz * 1.22);
      p.lookAt(dx * 3, dy * 3, dz * 3);
      p.rotateX(Math.PI / 2);
      g.add(p);
    });
    return g;
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count = 10, speed = 7, scaleMult = 1) {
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
      const up = (1.5 + Math.random() * speed * 0.7) * scaleMult;
      const r = (0.3 + Math.random() * 0.7) * speed;
      pt.vx = Math.cos(a) * r;
      pt.vy = up;
      pt.vz = Math.sin(a) * r;
      pt.maxLife = (0.4 + Math.random() * 0.25) * scaleMult;
      pt.life = pt.maxLife;
      pt.scale0 = (0.65 + Math.random() * 0.7) * scaleMult;
      pt.mesh.scale.setScalar(pt.scale0);
      spawned++;
    }
  }

  private spawnShockRing(x: number, y: number, z: number, color: string, maxScale = 3.2, maxLife = 0.36) {
    if (this.shockRings.length >= 16) return;
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockRingGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, Math.max(0.08, y), z);
    mesh.scale.setScalar(0.35);
    this.scene.add(mesh);
    this.shockRings.push({ mesh, mat, life: maxLife, maxLife, maxScale });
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
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#fef08a', 7, 5.5);
          this.spawnShockRing(ev.x, ev.y, ev.z, '#fef08a', 2.2, 0.24);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
          break;
        case 'pan_clang':
          sound.playPanClang();
          this.spawnBurst(ev.x, ev.y + 0.5, ev.z, '#facc15', 16, 8.5);
          this.spawnShockRing(ev.x, ev.y, ev.z, '#facc15', 3.4, 0.34);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
          break;
        case 'bat_homerun':
          sound.playBatHomeRun();
          this.spawnBurst(ev.x, ev.y + 0.5, ev.z, '#fb923c', 18, 10.5);
          this.spawnShockRing(ev.x, ev.y, ev.z, '#fb923c', 3.8, 0.36);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.48);
          break;
        case 'freeze':
          sound.playFreeze();
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#7dd3fc', 14, 7.5);
          this.spawnShockRing(ev.x, ev.y, ev.z, '#38bdf8', 2.8, 0.32);
          break;
        case 'bomb_explode':
          sound.playExplosion();
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#f97316', 20, 12.5);
          this.spawnBurst(ev.x, ev.y + 0.6, ev.z, '#fde047', 14, 9.5);
          this.spawnShockRing(ev.x, 0.12, ev.z, '#fb923c', 6.2, 0.42);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.68);
          break;
        case 'splash':
          sound.playSplash();
          this.spawnBurst(ev.x, ev.y + 0.4, ev.z, '#e0f2fe', 16, 9);
          this.spawnShockRing(ev.x, ev.y + 0.08, ev.z, '#bae6fd', 4.0, 0.45);
          break;
        case 'ko':
          sound.playKO();
          this.spawnBurst(ev.x, ev.y + 0.8, ev.z, '#fde047', 14, 7.5);
          this.spawnShockRing(ev.x, ev.y, ev.z, '#f43f5e', 3.6, 0.36);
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

  public render(
    snapshot: MatchSnapshot | null,
    localPlayerId: string,
    dt: number,
    isLocalHost = true,
    localMove?: { moveX: number; moveZ: number }
  ) {
    this.animTime += dt;

    this.fpsFrames++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    if (this.oceanMat) this.oceanMat.uniforms.uTime.value = this.animTime;
    if (this.propellerGroup) this.propellerGroup.rotation.x = this.animTime * 4.5;

    // Animate LoL-style green right-click waypoint ring!
    if (this.moveMarker.visible) {
      this.moveMarkerPulse = Math.max(0, this.moveMarkerPulse - dt * 2.6);
      const s = 0.7 + this.moveMarkerPulse * 1.15 + Math.sin(this.animTime * 8) * 0.1;
      this.movePulseRing.scale.setScalar(s);
    }

    for (const c of this.clouds) {
      c.position.x += dt * 0.4;
      if (c.position.x > 46) c.position.x = -46;
    }

    // Smooth mouse-wheel zoom interpolation
    this.zoomFactor += (this.targetZoom - this.zoomFactor) * Math.min(1, dt * 10);

    if (!snapshot) {
      if (this.currentMapId !== 'submarine') this.buildMap('submarine');
      const a = this.animTime * 0.14;
      this.camera.position.set(
        Math.sin(a) * 26 * this.zoomFactor,
        15 * this.zoomFactor,
        Math.cos(a) * 26 * this.zoomFactor
      );
      this.camera.lookAt(0, 0.5, 0);
      if (this.oceanMesh) this.oceanMesh.position.y = -1.85;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.currentMapId !== snapshot.mapId) {
      this.buildMap(snapshot.mapId);
      this.prevSnapRef = null;
      this.currSnapRef = null;
      this.predRotInit = false;
    }

    // 2-snapshot interpolation buffer with dynamic arrival-interval pacing (eliminates jitter/stutter!)
    if (snapshot !== this.currSnapRef) {
      if (this.currSnapRef && this.currSnapRef.mapId === snapshot.mapId) {
        const measured = Math.max(0.028, Math.min(0.14, this.interpElapsed || 0.05));
        this.avgSnapInterval = this.avgSnapInterval * 0.72 + measured * 0.28;
        this.prevSnapRef = this.currSnapRef;
      } else {
        this.prevSnapRef = null;
      }
      this.currSnapRef = snapshot;
      this.interpElapsed = 0;
    } else {
      this.interpElapsed = Math.min(0.2, this.interpElapsed + dt);
    }

    this.handleEvents(snapshot.events);

    if (this.oceanMesh) this.oceanMesh.position.y = snapshot.waterLevel;
    if (this.periscopeGroup) this.periscopeGroup.rotation.y = Math.sin(this.animTime * 0.9) * 1.4;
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
            this.sharedIceGeo,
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
        mesh.position.set(tile.x + jitterX, -0.45 + tile.fallY, tile.z + jitterZ);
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
    let localVisualPos: THREE.Vector3 | null = null;
    // Smooth interpolation factor across [prevSnap -> currSnap] for zero-jitter Guest rendering!
    const interpT = isLocalHost ? 1 : Math.min(1, this.interpElapsed / Math.max(0.032, this.avgSnapInterval));
    const lateCoast = isLocalHost ? 0 : Math.min(0.045, Math.max(0, this.interpElapsed - this.avgSnapInterval));
    const remoteAlpha = isLocalHost ? 1.0 : 1 - Math.exp(-24 * dt);
    const propAlpha = isLocalHost ? 1.0 : 1 - Math.exp(-22 * dt);
    const crowdedOrLowFps =
      this.quality === 'fast' || this.currentFps < 40 || snapshot.players.length >= 6;

    const prevPlayersById =
      !isLocalHost && this.prevSnapRef
        ? new Map(this.prevSnapRef.players.map((pp) => [pp.id, pp]))
        : null;

    for (const p of snapshot.players) {
      activePlayerIds.add(p.id);
      const isMe = p.id === localPlayerId;
      if (isMe) localPlayer = p;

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

      let lp = this.playerLerpPos.get(p.id);
      if (!lp) {
        lp = new THREE.Vector3(p.x, p.y, p.z);
        this.playerLerpPos.set(p.id, lp);
      }
      let lq = this.playerLerpQuat.get(p.id);
      if (!lq) {
        lq = new THREE.Quaternion(p.qx, p.qy, p.qz, p.qw);
        this.playerLerpQuat.set(p.id, lq);
      }

      let visualHorizSpeed = Math.hypot(p.vx, p.vz);

      if (isLocalHost) {
        lp.set(p.x, p.y, p.z);
        lq.set(p.qx, p.qy, p.qz, p.qw);
      } else if (isMe && p.alive) {
        // 0ms CLIENT-SIDE PREDICTION FOR GUEST'S OWN CHARACTER!
        const canControl =
          p.koTimer <= 0 &&
          p.frozenTimer <= 0 &&
          !p.grabbedById &&
          p.dashTimer <= 0 &&
          p.y > -0.25 &&
          (snapshot.phase === 'playing' || snapshot.phase === 'lobby');

        const mx = localMove?.moveX ?? 0;
        const mz = localMove?.moveZ ?? 0;
        const moveMag = Math.hypot(mx, mz);

        if (canControl && moveMag > 0.08) {
          let predSpeed = 4.6;
          if (p.exhaustedTimer > 0) predSpeed *= 0.62;
          if (p.grabbedTargetId) predSpeed *= 0.78;
          const nx = mx / Math.max(1, moveMag);
          const nz = mz / Math.max(1, moveMag);
          lp.x += nx * predSpeed * dt;
          lp.z += nz * predSpeed * dt;
          visualHorizSpeed = Math.max(visualHorizSpeed, predSpeed);

          // Instant 0ms visual facing rotation!
          const targetRot = Math.atan2(nx, nz);
          if (!this.predRotInit) {
            this.predictedLocalRotY = targetRot;
            this.predRotInit = true;
          } else {
            let diff = targetRot - this.predictedLocalRotY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.predictedLocalRotY += diff * Math.min(1, dt * 22);
          }
          this.scratchQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.predictedLocalRotY);
          lq.slerp(this.scratchQuat, 1 - Math.exp(-26 * dt));
        } else {
          this.scratchQuat.set(p.qx, p.qy, p.qz, p.qw);
          lq.slerp(this.scratchQuat, remoteAlpha);
          this.predictedLocalRotY = p.rotY;
          this.predRotInit = true;
        }

        // Gentle authoritative reconciliation toward Host state (never snaps unless knocked far / respawned!)
        this.scratchPos.set(p.x, p.y, p.z);
        const errSq = lp.distanceToSquared(this.scratchPos);
        if (errSq > 36) {
          lp.copy(this.scratchPos);
        } else {
          const movingNow = canControl && moveMag > 0.08;
          const horizErr = Math.hypot(lp.x - p.x, lp.z - p.z);
          const corrRate = !canControl
            ? 20
            : movingNow
              ? horizErr > 2.2
                ? 14
                : 4.5
              : 14;
          const alpha = 1 - Math.exp(-corrRate * dt);
          lp.x += (p.x - lp.x) * alpha;
          lp.z += (p.z - lp.z) * alpha;
          lp.y += (p.y - lp.y) * (1 - Math.exp(-20 * dt));
        }

        this.predictedLocalPos = { x: lp.x, z: lp.z };
      } else {
        // True 2-snapshot interpolation for remote players -> ZERO jitter/stutter!
        const prevP = prevPlayersById?.get(p.id);
        if (prevP && prevP.alive && Math.hypot(p.x - prevP.x, p.z - prevP.z) < 5.0) {
          const ix = prevP.x + (p.x - prevP.x) * interpT + p.vx * lateCoast;
          const iy = prevP.y + (p.y - prevP.y) * interpT + p.vy * lateCoast * 0.4;
          const iz = prevP.z + (p.z - prevP.z) * interpT + p.vz * lateCoast;
          this.scratchPos.set(ix, iy, iz);
        } else {
          this.scratchPos.set(
            p.x + p.vx * lateCoast,
            p.y + p.vy * lateCoast * 0.4,
            p.z + p.vz * lateCoast
          );
        }
        if (lp.distanceToSquared(this.scratchPos) > 25) {
          lp.copy(this.scratchPos);
        } else {
          lp.lerp(this.scratchPos, remoteAlpha);
        }
        this.scratchQuat.set(p.qx, p.qy, p.qz, p.qw);
        lq.slerp(this.scratchQuat, remoteAlpha);
      }

      if (isMe) localVisualPos = lp;

      const overFloor = this.isOverSolidFloor(lp.x, lp.z, snapshot);
      rig.root.visible = p.alive;
      rig.teamRing.visible = p.alive && overFloor && lp.y > -0.1;
      rig.blobShadow.visible = p.alive && overFloor && lp.y > -0.1;

      const inSoloShowcase =
        snapshot.phase === 'lobby' &&
        snapshot.players.length <= 1 &&
        this.lobbyWarmupMovingTimer <= 0;

      const label = this.getOrCreateNameLabel(p);
      label.sprite.visible = p.alive && !inSoloShowcase;
      rig.barGroup.visible = p.alive && !inSoloShowcase;

      // STRIDE-MATCHED WALK CYCLE (ZERO FOOT SKATING!)
      const horizSpeed = visualHorizSpeed;
      const isStanding = p.koTimer <= 0 && p.frozenTimer <= 0 && !p.grabbedById && p.dashTimer <= 0;
      const onFloor = lp.y <= 1.05 && overFloor;
      let stride = this.playerStridePhase.get(p.id) ?? 0;

      if (isStanding && onFloor && horizSpeed > 0.25) {
        // Exact physical stride math: 1 step (PI rad) = 0.62m leg arc length -> ZERO foot skating!
        stride += horizSpeed * dt * (Math.PI / 0.62);
        this.playerStridePhase.set(p.id, stride);

        // Emit subtle footstep dust puffs on brisk steps (auto-skipped when crowded/low FPS)
        if (!crowdedOrLowFps) {
          let dustCd = (this.playerDustTimer.get(p.id) ?? 0) - dt;
          if (dustCd <= 0 && horizSpeed > 2.8) {
            dustCd = 0.24;
            this.spawnBurst(lp.x, 0.08, lp.z, '#f1f5f9', 2, 1.5, 0.48);
          }
          this.playerDustTimer.set(p.id, dustCd);
        }
      } else {
        stride = 0;
        this.playerStridePhase.set(p.id, 0);
      }

      const stepHop = isStanding && onFloor && horizSpeed > 0.25 ? Math.abs(Math.sin(stride)) * 0.11 : 0;
      rig.root.position.set(lp.x, lp.y + stepHop, lp.z);
      rig.physicsGroup.quaternion.copy(lq);
      if (p.dashTimer > 0) {
        // Pure visual flying Dropkick tilt (physics collider stays cleanly upright -> zero end-of-dash floor pop!)
        rig.physicsGroup.rotateX(0.92);
      } else if (isStanding && onFloor && horizSpeed > 0.25) {
        rig.physicsGroup.rotateX(Math.min(0.14, horizSpeed * 0.025));
        rig.physicsGroup.rotateZ(Math.sin(stride) * 0.1);
      }

      rig.teamRing.position.set(lp.x, 0.032, lp.z);
      rig.blobShadow.position.set(lp.x, 0.024, lp.z);
      const shadowScale = Math.max(0.45, 1.0 - Math.max(0, lp.y - 0.8) * 0.14);
      rig.blobShadow.scale.setScalar(shadowScale);

      rig.barGroup.quaternion.copy(this.camera.quaternion);
      const hpRatio = Math.max(0.01, Math.min(1, p.hp / 100));
      rig.hpFill.scale.x = hpRatio;
      rig.hpMat.color.set(hpRatio < 0.3 ? '#ef4444' : hpRatio < 0.6 ? '#f59e0b' : '#22c55e');

      const stamRatio = Math.max(0.01, Math.min(1, p.stamina / 100));
      rig.staminaFill.scale.x = stamRatio;
      rig.staminaMat.color.set(
        p.exhaustedTimer > 0 ? '#ef4444' : stamRatio < 0.25 ? '#fb923c' : '#38bdf8'
      );

      const isStruggling = Boolean(p.grabbedById);
      const showKo = isStruggling || p.koDamage > 2 || p.koTimer > 0;
      rig.koBg.visible = showKo;
      rig.koFill.visible = showKo;
      if (showKo) {
        if (isStruggling) {
          rig.koMat.color.set('#facc15');
          rig.koFill.scale.x = Math.max(0.04, Math.min(1, p.struggle / 100));
        } else {
          rig.koMat.color.set('#f43f5e');
          rig.koFill.scale.x = p.koTimer > 0 ? 1 : Math.max(0.01, Math.min(1, p.koDamage / 100));
        }
      }

      const angSpeed = Math.hypot(p.avx, p.avy, p.avz);
      const isPanicking = Boolean(p.grabbedById) || p.y > 1.85 || angSpeed > 4.2;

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

      const earBounce = Math.max(-0.45, Math.min(0.45, -p.vy * 0.055));
      if (rig.leftEar) rig.leftEar.rotation.z = earBounce;
      if (rig.rightEar) rig.rightEar.rotation.z = -earBounce;
      rig.headGroup.rotation.x = Math.max(-0.28, Math.min(0.28, p.vy * 0.025));

      if (p.frozenTimer > 0) {
        rig.leftLeg.rotation.x = 0;
        rig.rightLeg.rotation.x = 0;
        rig.tail.rotation.y = 0;
      } else if (p.koTimer > 0 || p.grabbedById) {
        const flail = Math.sin(this.animTime * 16 + p.x);
        rig.leftArm.rotation.x = -1.6 + flail * 0.8;
        rig.rightArm.rotation.x = -1.6 - flail * 0.8;
        rig.leftLeg.rotation.x = flail * 0.6;
        rig.rightLeg.rotation.x = -flail * 0.6;
      } else {
        const moveAmt = horizSpeed > 0.25 ? Math.min(1, horizSpeed / 4.2) : 0;
        const legSwing = Math.sin(stride) * 0.92 * moveAmt;
        rig.leftLeg.rotation.x = legSwing;
        rig.rightLeg.rotation.x = -legSwing;
        rig.tail.rotation.y = Math.sin(this.animTime * 8 + stride) * (0.25 + 0.25 * moveAmt);

        if (p.grabbedTargetId) {
          rig.leftArm.rotation.x = -2.5;
          rig.rightArm.rotation.x = -2.5;
        } else if (p.punchTimer > 0) {
          const swing = Math.sin((p.punchTimer / 0.24) * Math.PI);
          rig.rightArm.rotation.x = -1.9 * swing;
          rig.leftArm.rotation.x = 0.55 * swing;
        } else if (snapshot.phase === 'lobby' && horizSpeed < 0.2 && isMe && this.lobbyWarmupMovingTimer <= 0) {
          // Adorable playful wave & bounce while hero-showcased on the Home screen!
          const wave = Math.sin(this.animTime * 6.2);
          rig.rightArm.rotation.x = -2.35 + wave * 0.32;
          rig.leftArm.rotation.x = -0.2 + Math.sin(this.animTime * 3.1) * 0.14;
          rig.headGroup.rotation.z = Math.sin(this.animTime * 2.4) * 0.08;
        } else {
          rig.headGroup.rotation.z = 0;
          rig.leftArm.rotation.x = -Math.sin(stride) * 0.68 * moveAmt;
          rig.rightArm.rotation.x = p.heldWeaponType ? -0.82 : Math.sin(stride) * 0.68 * moveAmt;
        }
      }

      rig.iceBlock.visible = p.frozenTimer > 0;
      setRigWeapon(rig, p.heldWeaponType);

      label.sprite.position.set(lp.x, lp.y + stepHop + 1.98, lp.z);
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
        this.playerStridePhase.delete(id);
        this.playerDustTimer.delete(id);
      }
    }

    // World items (shared ring geometry + smooth Guest interpolation!)
    const seenItems = new Set<string>();
    for (const it of snapshot.items) {
      if (it.holderId) continue;
      seenItems.add(it.id);
      let entry = this.itemMeshes.get(it.id);
      let isNew = false;
      if (!entry || entry.type !== it.type) {
        if (entry) this.scene.remove(entry.group);
        const group = new THREE.Group();
        group.add(createWeaponMesh(it.type));
        if (!it.activeTrap && it.armedTimer <= 0) {
          const halo = new THREE.Mesh(this.sharedHaloGeo, this.sharedHaloMat);
          halo.rotation.x = -Math.PI / 2;
          halo.position.y = -0.32;
          group.add(halo);
        }
        this.scene.add(group);
        entry = { group, type: it.type };
        this.itemMeshes.set(it.id, entry);
        isNew = true;
      }

      this.scratchPos.set(it.x, it.y, it.z);
      this.scratchQuat.set(it.qx, it.qy, it.qz, it.qw);
      if (isNew || propAlpha >= 1 || entry.group.position.distanceToSquared(this.scratchPos) > 25) {
        entry.group.position.copy(this.scratchPos);
        entry.group.quaternion.copy(this.scratchQuat);
      } else {
        entry.group.position.lerp(this.scratchPos, propAlpha);
        entry.group.quaternion.slerp(this.scratchQuat, propAlpha);
      }

      if (it.armedTimer > 0) {
        const pulse = 1 + Math.sin(this.animTime * (24 - Math.min(18, it.armedTimer * 5))) * 0.24;
        entry.group.scale.setScalar(pulse);
      } else {
        entry.group.scale.setScalar(1.1);
      }
    }
    for (const [id, entry] of this.itemMeshes) {
      if (!seenItems.has(id)) {
        this.scene.remove(entry.group);
        this.itemMeshes.delete(id);
      }
    }

    // Gummies (smooth Guest interpolation)
    const seenGummies = new Set<string>();
    for (const gm of snapshot.gummies) {
      seenGummies.add(gm.id);
      let mesh = this.gummyMeshes.get(gm.id);
      let isNew = false;
      if (!mesh) {
        mesh = this.createGummyMesh(gm.isGiant);
        this.scene.add(mesh);
        this.gummyMeshes.set(gm.id, mesh);
        isNew = true;
      }
      this.scratchPos.set(gm.x, gm.y, gm.z);
      this.scratchQuat.set(gm.qx, gm.qy, gm.qz, gm.qw);
      if (isNew || propAlpha >= 1 || mesh.position.distanceToSquared(this.scratchPos) > 25) {
        mesh.position.copy(this.scratchPos);
        mesh.quaternion.copy(this.scratchQuat);
      } else {
        mesh.position.lerp(this.scratchPos, propAlpha);
        mesh.quaternion.slerp(this.scratchQuat, propAlpha);
      }
    }
    for (const [id, mesh] of this.gummyMeshes) {
      if (!seenGummies.has(id)) {
        this.scene.remove(mesh);
        this.gummyMeshes.delete(id);
      }
    }

    // Ball (velocity dead-reckoning + smooth interpolation on Guests!)
    if (snapshot.ball) {
      let isNewBall = false;
      if (!this.ballMesh) {
        this.ballMesh = this.createBallMesh();
        this.scene.add(this.ballMesh);
        isNewBall = true;
      }
      this.ballMesh.visible = true;
      const prevBall = !isLocalHost ? this.prevSnapRef?.ball : null;
      if (prevBall && Math.hypot(snapshot.ball.x - prevBall.x, snapshot.ball.z - prevBall.z) < 8) {
        this.scratchPos.set(
          prevBall.x + (snapshot.ball.x - prevBall.x) * interpT + snapshot.ball.vx * lateCoast,
          prevBall.y + (snapshot.ball.y - prevBall.y) * interpT + snapshot.ball.vy * lateCoast * 0.5,
          prevBall.z + (snapshot.ball.z - prevBall.z) * interpT + snapshot.ball.vz * lateCoast
        );
      } else {
        this.scratchPos.set(
          snapshot.ball.x + snapshot.ball.vx * lateCoast,
          snapshot.ball.y + snapshot.ball.vy * lateCoast * 0.5,
          snapshot.ball.z + snapshot.ball.vz * lateCoast
        );
      }
      this.scratchQuat.set(
        snapshot.ball.qx,
        snapshot.ball.qy,
        snapshot.ball.qz,
        snapshot.ball.qw
      );
      if (isNewBall || propAlpha >= 1 || this.ballMesh.position.distanceToSquared(this.scratchPos) > 36) {
        this.ballMesh.position.copy(this.scratchPos);
        this.ballMesh.quaternion.copy(this.scratchQuat);
      } else {
        this.ballMesh.position.lerp(this.scratchPos, propAlpha);
        this.ballMesh.quaternion.slerp(this.scratchQuat, propAlpha);
      }
    } else if (this.ballMesh) {
      this.ballMesh.visible = false;
    }

    // Projectiles (shared geometry + velocity dead-reckoning on Guests!)
    const seenProj = new Set<string>();
    for (const pr of snapshot.projectiles) {
      seenProj.add(pr.id);
      let mesh = this.projMeshes.get(pr.id);
      let isNew = false;
      if (!mesh) {
        const color =
          pr.kind === 'freeze_bolt' ? '#38bdf8' : pr.kind === 'spec_bomb' ? '#ef4444' : '#facc15';
        mesh = new THREE.Mesh(
          pr.kind === 'freeze_bolt' ? this.sharedBoltGeo : this.sharedBombProjGeo,
          this.getParticleMat(color)
        );
        this.scene.add(mesh);
        this.projMeshes.set(pr.id, mesh);
        isNew = true;
      }
      this.scratchPos.set(
        pr.x + pr.vx * lateCoast,
        pr.y + pr.vy * lateCoast,
        pr.z + pr.vz * lateCoast
      );
      if (isNew || propAlpha >= 1) {
        mesh.position.copy(this.scratchPos);
      } else {
        mesh.position.lerp(this.scratchPos, propAlpha);
      }
    }
    for (const [id, mesh] of this.projMeshes) {
      if (!seenProj.has(id)) {
        this.scene.remove(mesh);
        this.projMeshes.delete(id);
      }
    }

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

    // Update expanding 3D hit shockwave rings
    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const sr = this.shockRings[i];
      sr.life -= dt;
      if (sr.life <= 0) {
        this.scene.remove(sr.mesh);
        sr.mat.dispose();
        this.shockRings.splice(i, 1);
        continue;
      }
      const prog = 1 - sr.life / sr.maxLife;
      sr.mesh.scale.setScalar(0.35 + prog * sr.maxScale);
      sr.mat.opacity = (1 - prog) * 0.85;
    }

    // Hero Showcase Lobby Camera (Pixar 3/4 closeup when idle on Home -> smoothly swoops out on move/match!)
    if (snapshot.phase === 'lobby' && localPlayer && localPlayer.alive) {
      const spd = Math.hypot(localPlayer.vx, localPlayer.vz);
      const hasMoveInput = Math.hypot(localMove?.moveX ?? 0, localMove?.moveZ ?? 0) > 0.1;
      if (spd > 0.35 || hasMoveInput || localPlayer.punchTimer > 0 || localPlayer.dashTimer > 0) {
        this.lobbyWarmupMovingTimer = 4.5;
      } else {
        this.lobbyWarmupMovingTimer = Math.max(0, this.lobbyWarmupMovingTimer - dt);
      }
    } else {
      this.lobbyWarmupMovingTimer = 0;
    }

    const useHeroLobbyCam =
      snapshot.phase === 'lobby' &&
      localPlayer &&
      localPlayer.alive &&
      snapshot.players.length <= 1 &&
      this.lobbyWarmupMovingTimer <= 0;

    if (useHeroLobbyCam && localPlayer) {
      const px = localVisualPos ? localVisualPos.x : localPlayer.x;
      const py = localVisualPos ? localVisualPos.y : localPlayer.y;
      const pz = localVisualPos ? localVisualPos.z : localPlayer.z;
      const isPortrait = this.camera.aspect < 1.0;
      const orbitSway = Math.sin(this.animTime * 0.45) * (isPortrait ? 0.65 : 1.05);

      if (isPortrait) {
        // Mobile portrait: center plushie horizontally & elevate into upper open 40% above bottom Play Hub!
        this.scratchTarget.set(px, py - 1.25, pz);
        this.scratchDesired.set(
          px + orbitSway,
          (py + 2.85) * this.zoomFactor,
          pz + 8.8 * this.zoomFactor
        );
      } else {
        // Desktop landscape: Pixar 3/4 closeup placing giant waving plushie in open left-center hero stage!
        this.scratchTarget.set(px + 1.45, py + 0.55, pz);
        this.scratchDesired.set(
          px + 2.1 + orbitSway,
          (py + 3.45) * this.zoomFactor,
          pz + 7.1 * this.zoomFactor
        );
      }

      if (this.animTime < 0.35) {
        // Snap immediately on first load so players get the WOW hero closeup on Frame 1!
        this.camTarget.copy(this.scratchTarget);
        this.camPos.copy(this.scratchDesired);
      } else {
        this.camTarget.lerp(this.scratchTarget, Math.min(1, dt * 4.8));
        this.camPos.lerp(this.scratchDesired, Math.min(1, dt * 4.4));
      }
    } else {
      // Spacious tactical camera smoothly tracking the local player across extra-large maps!
      let focusX = 0;
      let focusZ = 0;
      let camHeight = 22.5;
      let camBack = 23.5;

      if (snapshot.mapId === 'beast_ball' || snapshot.mapId === 'gummy_heist') {
        camHeight = 25.5;
        camBack = 26.5;
      }
      if (localPlayer && localPlayer.alive) {
        const fx = localVisualPos ? localVisualPos.x : localPlayer.x;
        const fz = localVisualPos ? localVisualPos.z : localPlayer.z;
        focusX = fx * 0.64;
        focusZ = fz * 0.54;
      } else if (snapshot.ball) {
        focusX = snapshot.ball.x * 0.52;
        focusZ = snapshot.ball.z * 0.42;
      }

      this.scratchTarget.set(focusX, 0.5, focusZ);
      this.camTarget.lerp(this.scratchTarget, Math.min(1, dt * 6));
      this.scratchDesired.set(
        focusX * 0.88,
        camHeight * this.zoomFactor,
        focusZ * 0.72 + camBack * this.zoomFactor
      );
      this.camPos.lerp(this.scratchDesired, Math.min(1, dt * 5));
    }

    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.8);
    const sx = (Math.random() - 0.5) * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * this.shakeIntensity;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camTarget);

    this.renderer.render(this.scene, this.camera);
  }

  private isOverSolidFloor(x: number, z: number, snapshot: MatchSnapshot): boolean {
    if (snapshot.mapId === 'submarine') {
      return Math.abs(x) <= 18.0 && Math.abs(z) <= 9.0;
    }
    if (snapshot.mapId === 'iceberg') {
      return snapshot.iceTiles.some(
        (t) => t.state !== 'fallen' && Math.hypot(x - t.x, z - t.z) <= 3.88
      );
    }
    if (snapshot.mapId === 'gummy_heist') {
      return Math.abs(x) <= 22.0 && Math.abs(z) <= 13.0;
    }
    return true;
  }

  public dispose() {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
