import * as CANNON from 'cannon-es';
import {
  BallEntity,
  GameEvent,
  GameMode,
  GamePhase,
  GummyEntity,
  IceTileState,
  ItemEntity,
  LobbyPlayer,
  MapId,
  MAPS,
  MatchSnapshot,
  PlayerInput,
  PlayerState,
  ProjectileEntity,
  TeamId,
  WeaponType,
} from './types';
import { computeBotInput } from './botAI';

const EMPTY_INPUT: PlayerInput = {
  moveX: 0,
  moveZ: 0,
  jump: false,
  punch: false,
  grab: false,
  dash: false,
  specX: 0,
  specZ: 0,
  specThrow: false,
};

const WEAPON_POOL: WeaponType[] = ['pan', 'freeze_gun', 'bomb', 'bat', 'banana'];
const GROUP_WORLD = 1;
const GROUP_PLAYER = 2;
const GROUP_PROP = 4;
const GROUP_CARRIED = 8;

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export class GameEngine {
  public phase: GamePhase = 'lobby';
  public mapId: MapId = 'submarine';
  public mode: GameMode = 'last_stand';
  public roundNumber = 1;
  public targetWins = 3;
  public timeLeft = 90;
  public countdown = 3;
  public roundOverTimer = 0;

  public waterLevel = -2.0;
  public steamTimer = 8;
  public steamVentWarning = false;
  public steamVentActive = false;

  public redScore = 0;
  public blueScore = 0;
  public bannerText = '';
  public bannerSubtext = '';
  private bannerTimer = 0;

  public players: PlayerState[] = [];
  public items: ItemEntity[] = [];
  public gummies: GummyEntity[] = [];
  public ball: BallEntity | null = null;
  public projectiles: ProjectileEntity[] = [];
  public iceTiles: IceTileState[] = [];
  public events: GameEvent[] = [];

  private world!: CANNON.World;
  private groundMat!: CANNON.Material;
  private iceMat!: CANNON.Material;
  private animalMat!: CANNON.Material;
  private propMat!: CANNON.Material;
  private ballMat!: CANNON.Material;
  private bumperMat!: CANNON.Material;

  private playerBodies = new Map<string, CANNON.Body>();
  private playerRagdollTimer = new Map<string, number>();
  private groundedBodyIds = new Set<number>();
  private playerCoyoteTimer = new Map<string, number>();
  private itemBodies = new Map<string, CANNON.Body>();
  private itemPickupCooldown = new Map<string, number>();
  private gummyBodies = new Map<string, CANNON.Body>();
  private gummyPickupCooldown = new Map<string, number>();
  private iceTileBodies = new Map<number, CANNON.Body>();
  private ballBody: CANNON.Body | null = null;

  private inputs = new Map<string, PlayerInput>();
  private prevActionPressed = new Map<
    string,
    { punch: boolean; grab: boolean; dash: boolean; jump: boolean; specThrow: boolean }
  >();
  private bananaGrace = new Map<string, number>();
  private grabImmuneTimer = new Map<string, number>();
  private nextId = 1;
  private nextEventId = 1;
  private itemSpawnTimer = 4.5;
  private iceCrackTimer = 7.5;
  private elapsed = 0;
  private lastCountdownInt = 4;

  constructor() {
    this.initPhysicsWorld();
    this.buildMapColliders();
  }

  private initPhysicsWorld() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -25, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    (this.world.solver as CANNON.GSSolver).iterations = 8;

    this.groundMat = new CANNON.Material('ground');
    this.iceMat = new CANNON.Material('ice');
    this.animalMat = new CANNON.Material('animal');
    this.propMat = new CANNON.Material('prop');
    this.ballMat = new CANNON.Material('ball');
    this.bumperMat = new CANNON.Material('bumper');

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.animalMat, this.groundMat, {
        friction: 0.0,
        restitution: 0.08,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.animalMat, this.iceMat, {
        friction: 0.0,
        restitution: 0.14,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.animalMat, this.animalMat, {
        friction: 0.2,
        restitution: 0.12,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.animalMat, this.bumperMat, {
        friction: 0.05,
        restitution: 1.05,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.propMat, this.groundMat, {
        friction: 0.5,
        restitution: 0.3,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.propMat, this.iceMat, {
        friction: 0.06,
        restitution: 0.3,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.propMat, this.animalMat, {
        friction: 0.25,
        restitution: 0.25,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.ballMat, this.groundMat, {
        friction: 0.2,
        restitution: 0.76,
      })
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.ballMat, this.animalMat, {
        friction: 0.15,
        restitution: 0.84,
      })
    );

    this.playerBodies.clear();
    this.playerRagdollTimer.clear();
    this.groundedBodyIds.clear();
    this.playerCoyoteTimer.clear();
    this.itemBodies.clear();
    this.itemPickupCooldown.clear();
    this.gummyBodies.clear();
    this.gummyPickupCooldown.clear();
    this.iceTileBodies.clear();
    this.ballBody = null;
  }

  // Extra-spacious 3D Arenas for longer, hilarious 5–8 player brawls!
  private buildMapColliders() {
    if (this.mapId === 'submarine') {
      // Extra-Spacious Submarine Deck: 36 x 18 (top surface at y = 0)
      const deck = new CANNON.Body({
        mass: 0,
        material: this.groundMat,
        shape: new CANNON.Box(new CANNON.Vec3(18.0, 0.5, 9.0)),
        position: new CANNON.Vec3(0, -0.5, 0),
      });
      this.world.addBody(deck);

      // Conning tower at back-center (0, 1.5, -5.8)
      const tower = new CANNON.Body({
        mass: 0,
        material: this.groundMat,
        shape: new CANNON.Cylinder(1.95, 2.25, 3.0, 14),
        position: new CANNON.Vec3(0, 1.5, -5.8),
      });
      this.world.addBody(tower);

      // Deck railings along corners with wide open middle drop zone (x in [-8.6, +8.6])
      const railSegments: [number, number, number, number][] = [
        [-12.8, -8.85, 4.2, 0.14],
        [12.8, -8.85, 4.2, 0.14],
        [-12.8, 8.85, 4.2, 0.14],
        [12.8, 8.85, 4.2, 0.14],
      ];
      for (const [rx, rz, hw, hd] of railSegments) {
        const rail = new CANNON.Body({
          mass: 0,
          material: this.groundMat,
          shape: new CANNON.Box(new CANNON.Vec3(hw, 0.42, hd)),
          position: new CANNON.Vec3(rx, 0.42, rz),
        });
        this.world.addBody(rail);
      }
    } else if (this.mapId === 'iceberg') {
      // Extra-Big Hex Tiles (R = 3.9 -> ~32m across!)
      const hexR = 3.9;
      const dx = Math.sqrt(3) * hexR;
      const dz = 1.5 * hexR;
      let tid = 1;
      for (let q = -2; q <= 2; q++) {
        for (let r = -2; r <= 2; r++) {
          const s = -q - r;
          const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
          if (ring <= 2) {
            const x = dx * (q + r * 0.5);
            const z = dz * r;
            const id = tid++;
            this.iceTiles.push({ id, x, z, ring, state: 'solid', fallY: 0 });
            const tileBody = new CANNON.Body({
              mass: 0,
              type: CANNON.Body.KINEMATIC,
              material: this.iceMat,
              // Slight overlap (R = 3.91) eliminates internal hex seam bumps!
              shape: new CANNON.Cylinder(3.91, 3.72, 0.9, 6),
              position: new CANNON.Vec3(x, -0.45, z),
              collisionFilterGroup: GROUP_WORLD,
              collisionFilterMask: GROUP_PLAYER | GROUP_PROP | GROUP_CARRIED,
            });
            tileBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 6);
            this.world.addBody(tileBody);
            this.iceTileBodies.set(id, tileBody);
          }
        }
      }
    } else if (this.mapId === 'gummy_heist') {
      // Extra-Spacious Candy Arena: 44 x 26
      const floor = new CANNON.Body({
        mass: 0,
        material: this.groundMat,
        shape: new CANNON.Box(new CANNON.Vec3(22.0, 0.6, 13.0)),
        position: new CANNON.Vec3(0, -0.6, 0),
      });
      this.world.addBody(floor);

      // Jelly bumpers
      for (const bz of [-8.2, 8.2]) {
        const bumper = new CANNON.Body({
          mass: 0,
          material: this.bumperMat,
          shape: new CANNON.Cylinder(1.35, 1.48, 1.5, 14),
          position: new CANNON.Vec3(0, 0.75, bz),
        });
        this.world.addBody(bumper);
      }

      // Vault pillars & backstop walls at x = +-17.5
      for (const vx of [-17.5, 17.5]) {
        for (const pz of [-5.2, 5.2]) {
          const pillar = new CANNON.Body({
            mass: 0,
            material: this.groundMat,
            shape: new CANNON.Cylinder(0.6, 0.6, 2.8, 10),
            position: new CANNON.Vec3(vx, 1.4, pz),
          });
          this.world.addBody(pillar);
        }
        const backX = vx < 0 ? -21.7 : 21.7;
        const backWall = new CANNON.Body({
          mass: 0,
          material: this.groundMat,
          shape: new CANNON.Box(new CANNON.Vec3(0.3, 1.5, 5.5)),
          position: new CANNON.Vec3(backX, 1.5, 0),
        });
        this.world.addBody(backWall);
      }
    } else if (this.mapId === 'beast_ball') {
      // Grand Stadium Pitch: 46 x 28
      const floor = new CANNON.Body({
        mass: 0,
        material: this.groundMat,
        shape: new CANNON.Box(new CANNON.Vec3(26.5, 0.5, 15.0)),
        position: new CANNON.Vec3(0, -0.5, 0),
      });
      this.world.addBody(floor);

      for (const wz of [-14.2, 14.2]) {
        const wall = new CANNON.Body({
          mass: 0,
          material: this.groundMat,
          shape: new CANNON.Box(new CANNON.Vec3(23.4, 2.4, 0.35)),
          position: new CANNON.Vec3(0, 2.4, wz),
        });
        this.world.addBody(wall);
      }
      // Goal opening z in [-5.4, +5.4]
      for (const wx of [-23.2, 23.2]) {
        for (const wz of [-9.8, 9.8]) {
          const ew = new CANNON.Body({
            mass: 0,
            material: this.groundMat,
            shape: new CANNON.Box(new CANNON.Vec3(0.35, 2.4, 4.4)),
            position: new CANNON.Vec3(wx, 2.4, wz),
          });
          this.world.addBody(ew);
        }
        for (const pz of [-5.4, 5.4]) {
          const post = new CANNON.Body({
            mass: 0,
            material: this.groundMat,
            shape: new CANNON.Cylinder(0.28, 0.28, 4.0, 8),
            position: new CANNON.Vec3(wx, 2.0, pz),
          });
          this.world.addBody(post);
        }
        const crossbar = new CANNON.Body({
          mass: 0,
          material: this.groundMat,
          shape: new CANNON.Box(new CANNON.Vec3(0.28, 0.28, 5.5)),
          position: new CANNON.Vec3(wx, 4.0, 0),
        });
        this.world.addBody(crossbar);

        // Full Goal Net Enclosure (back net, side nets, top net)
        const dir = wx < 0 ? -1 : 1;
        const backNet = new CANNON.Body({
          mass: 0,
          material: this.groundMat,
          shape: new CANNON.Box(new CANNON.Vec3(0.2, 2.1, 5.6)),
          position: new CANNON.Vec3(wx + dir * 2.5, 2.1, 0),
        });
        const topNet = new CANNON.Body({
          mass: 0,
          material: this.groundMat,
          shape: new CANNON.Box(new CANNON.Vec3(1.35, 0.2, 5.6)),
          position: new CANNON.Vec3(wx + dir * 1.25, 4.1, 0),
        });
        this.world.addBody(backNet);
        this.world.addBody(topNet);
        for (const sz of [-5.5, 5.5]) {
          const sideNet = new CANNON.Body({
            mass: 0,
            material: this.groundMat,
            shape: new CANNON.Box(new CANNON.Vec3(1.35, 2.1, 0.2)),
            position: new CANNON.Vec3(wx + dir * 1.25, 2.1, sz),
          });
          this.world.addBody(sideNet);
        }
      }
    }
  }

  private createAnimalBody(p: PlayerState): CANNON.Body {
    const body = new CANNON.Body({
      mass: 18,
      material: this.animalMat,
      linearDamping: 0.04,
      angularDamping: 0.3,
      fixedRotation: true,
      position: new CANNON.Vec3(p.x, p.y, p.z),
      collisionFilterGroup: GROUP_PLAYER,
      collisionFilterMask: GROUP_WORLD | GROUP_PLAYER | GROUP_PROP,
    });
    body.addShape(new CANNON.Sphere(0.5), new CANNON.Vec3(0, -0.26, 0));
    body.addShape(new CANNON.Sphere(0.46), new CANNON.Vec3(0, 0.34, 0));
    body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), p.rotY);
    this.world.addBody(body);
    return body;
  }

  private setCarriedCollision(body: CANNON.Body, isCarried: boolean, normalGroup: number) {
    if (isCarried) {
      // Collide only with world obstacles/walls while carried -> ZERO self-collision jitter with holder's head!
      body.collisionFilterGroup = GROUP_CARRIED;
      body.collisionFilterMask = GROUP_WORLD;
    } else {
      body.collisionFilterGroup = normalGroup;
      body.collisionFilterMask = GROUP_WORLD | GROUP_PLAYER | GROUP_PROP;
    }
  }

  private setBodyRagdoll(p: PlayerState, body: CANNON.Body, ragdoll: boolean, duration = 0) {
    if (duration > 0) {
      const cur = this.playerRagdollTimer.get(p.id) ?? 0;
      this.playerRagdollTimer.set(p.id, Math.max(cur, duration));
    }
    const shouldFree = ragdoll || p.koTimer > 0 || p.frozenTimer > 0 || Boolean(p.grabbedById);
    if (shouldFree && body.fixedRotation) {
      body.fixedRotation = false;
      body.updateMassProperties();
    } else if (!shouldFree && !body.fixedRotation) {
      body.fixedRotation = true;
      body.angularVelocity.set(0, 0, 0);
      body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), p.rotY);
      body.updateMassProperties();
      // ONLY pop up onto feet if actually touching a solid floor (NEVER teleport up out of ocean/void!)
      if (this.groundedBodyIds.has(body.id) && body.position.y >= -0.05 && body.position.y < 1.05) {
        body.position.y = Math.max(body.position.y, 0.8);
        body.velocity.y = Math.max(body.velocity.y, 2.6);
      }
    }
  }

  // Playable 3D Lobby Warmup! Syncs live lobby roster so players can walk/punch/test BEFORE starting!
  public syncLobbyWarmup(lobbyPlayers: LobbyPlayer[], mapId: MapId) {
    const mapChanged = this.mapId !== mapId || this.phase !== 'lobby';
    this.phase = 'lobby';
    const mapDef = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
    this.mapId = mapDef.id;
    this.mode = mapDef.mode;
    this.waterLevel = this.mapId === 'submarine' ? -2.0 : -2.2;
    this.bannerText = '';
    this.bannerSubtext = '';
    this.steamVentWarning = false;
    this.steamVentActive = false;

    if (mapChanged) {
      this.items = [];
      this.gummies = [];
      this.projectiles = [];
      this.ball = null;
      this.iceTiles = [];
      this.events = [];
      this.initPhysicsWorld();
      this.buildMapColliders();
      this.players = [];

      if (this.mapId === 'beast_ball') this.resetBall();
      if (this.mapId === 'gummy_heist') {
        this.spawnGummy(0, -1.5, true);
        this.spawnGummy(0, 1.5, false);
      }
      this.spawnRandomWeapon();
      this.spawnRandomWeapon();
    }

    const activeIds = new Set(lobbyPlayers.map((lp) => lp.id));
    // Remove disconnected players from warmup stage
    for (let i = this.players.length - 1; i >= 0; i--) {
      const p = this.players[i];
      if (!activeIds.has(p.id)) {
        const b = this.playerBodies.get(p.id);
        if (b) this.world.removeBody(b);
        this.playerBodies.delete(p.id);
        this.players.splice(i, 1);
      }
    }

    // Add or update lobby players on warmup stage
    lobbyPlayers.forEach((lp, idx) => {
      const existing = this.players.find((p) => p.id === lp.id);
      const team: TeamId = this.mode === 'last_stand' ? 'none' : lp.team;
      if (existing) {
        existing.name = lp.name;
        existing.species = lp.species;
        existing.team = team;
      } else {
        const fresh: PlayerState = {
          id: lp.id,
          name: lp.name,
          species: lp.species,
          team,
          isBot: false,
          x: 0,
          y: 1.2,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rotY: 0,
          qx: 0,
          qy: 0,
          qz: 0,
          qw: 1,
          avx: 0,
          avy: 0,
          avz: 0,
          tiltX: 0,
          tiltZ: 0,
          hp: 100,
          struggle: 0,
          stamina: 100,
          exhaustedTimer: 0,
          koDamage: 0,
          koTimer: 0,
          frozenTimer: 0,
          alive: true,
          respawnTimer: 0,
          punchTimer: 0,
          dashTimer: 0,
          heldWeaponId: null,
          heldWeaponType: null,
          heldWeaponAmmo: 0,
          grabbedTargetId: null,
          grabbedById: null,
          specCooldown: 0,
          specX: 0,
          specZ: 0,
          wins: 0,
          kos: 0,
        };
        this.players.push(fresh);
        this.resetPlayerForSpawn(fresh, idx);
      }
    });
  }

  public startMatch(lobbyPlayers: LobbyPlayer[], mapId: MapId, targetWins: number) {
    const mapDef = MAPS.find((m) => m.id === mapId) ?? MAPS[0];
    this.mapId = mapDef.id;
    this.mode = mapDef.mode;
    this.targetWins = this.mode === 'last_stand' ? targetWins : 1;
    this.roundNumber = 1;

    const isTeamMode = this.mode !== 'last_stand';
    this.players = lobbyPlayers.map((lp, idx) => {
      let team: TeamId = 'none';
      if (isTeamMode) {
        team = lp.team !== 'none' ? lp.team : idx % 2 === 0 ? 'red' : 'blue';
      }
      return {
        id: lp.id,
        name: lp.name,
        species: lp.species,
        team,
        isBot: lp.isBot,
        x: 0,
        y: 1,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotY: 0,
        qx: 0,
        qy: 0,
        qz: 0,
        qw: 1,
        avx: 0,
        avy: 0,
        avz: 0,
        tiltX: 0,
        tiltZ: 0,
        hp: 100,
        struggle: 0,
        stamina: 100,
        exhaustedTimer: 0,
        koDamage: 0,
        koTimer: 0,
        frozenTimer: 0,
        alive: true,
        respawnTimer: 0,
        punchTimer: 0,
        dashTimer: 0,
        heldWeaponId: null,
        heldWeaponType: null,
        heldWeaponAmmo: 0,
        grabbedTargetId: null,
        grabbedById: null,
        specCooldown: 0,
        specX: 0,
        specZ: 0,
        wins: 0,
        kos: 0,
      };
    });

    if (isTeamMode && this.players.length >= 2) {
      const hasRed = this.players.some((p) => p.team === 'red');
      const hasBlue = this.players.some((p) => p.team === 'blue');
      if (!hasRed) this.players[0].team = 'red';
      if (!hasBlue) this.players[this.players.length - 1].team = 'blue';
    }

    this.setupRound();
  }

  private setupRound() {
    this.phase = 'countdown';
    this.countdown = 3.1;
    this.lastCountdownInt = 4;
    this.timeLeft = this.mode === 'last_stand' ? 110 : 135;
    this.waterLevel = this.mapId === 'submarine' ? -2.0 : -2.2;
    this.steamTimer = 9.5;
    this.steamVentWarning = false;
    this.steamVentActive = false;
    this.redScore = 0;
    this.blueScore = 0;
    this.bannerText = `VÒNG ${this.roundNumber}`;
    this.bannerSubtext = MAPS.find((m) => m.id === this.mapId)?.name ?? '';
    this.bannerTimer = 0;

    this.items = [];
    this.gummies = [];
    this.projectiles = [];
    this.ball = null;
    this.iceTiles = [];
    this.bananaGrace.clear();
    this.grabImmuneTimer.clear();
    this.prevActionPressed.clear();
    this.itemSpawnTimer = 3.2;
    this.iceCrackTimer = 10.0;
    this.events = [];

    this.initPhysicsWorld();
    this.buildMapColliders();

    this.players.forEach((p, idx) => {
      this.resetPlayerForSpawn(p, idx);
    });

    if (this.mapId === 'gummy_heist') {
      this.spawnGummy(0, -2.4, true);
      this.spawnGummy(0, 2.4, true);
      this.spawnGummy(0, -6.2, false);
      this.spawnGummy(0, 6.2, false);
      this.spawnGummy(-5.4, 0, false);
      this.spawnGummy(5.4, 0, false);
      this.spawnGummy(-4.5, -4.5, false);
      this.spawnGummy(4.5, 4.5, false);
      this.spawnGummy(0, 0, false);
    }

    if (this.mapId === 'beast_ball') {
      this.resetBall();
    }

    this.spawnRandomWeapon();
    this.spawnRandomWeapon();
    this.spawnRandomWeapon();
    this.spawnRandomWeapon();
  }

  private resetPlayerForSpawn(p: PlayerState, idx: number) {
    if (p.heldWeaponId) {
      const item = this.items.find((i) => i.id === p.heldWeaponId);
      if (item) {
        item.holderId = null;
        const ib = this.itemBodies.get(item.id);
        if (ib) {
          ib.collisionResponse = true;
          ib.type = CANNON.Body.DYNAMIC;
          ib.mass = 3.5;
          ib.updateMassProperties();
        }
      }
    }
    if (p.grabbedTargetId) {
      if (p.grabbedTargetId.startsWith('gummy_')) {
        const gm = this.gummies.find((g) => g.id === p.grabbedTargetId);
        if (gm) gm.holderId = null;
      } else {
        const vic = this.players.find((o) => o.id === p.grabbedTargetId);
        if (vic) vic.grabbedById = null;
      }
    }
    if (p.grabbedById) {
      const holder = this.players.find((o) => o.id === p.grabbedById);
      if (holder && holder.grabbedTargetId === p.id) holder.grabbedTargetId = null;
    }

    let sx = 0;
    let sz = 0;
    if (this.mode === 'last_stand') {
      const angle = (idx / Math.max(this.players.length, 1)) * Math.PI * 2;
      const rad = this.mapId === 'submarine' ? 9.2 : 8.2;
      sx = Math.cos(angle) * rad;
      sz = Math.sin(angle) * (this.mapId === 'submarine' ? 4.8 : rad);
      if (this.mapId === 'submarine' && Math.hypot(sx, sz + 5.8) < 3.6) {
        sz = 2.6;
      }
    } else {
      const teamPlayers = this.players.filter((o) => o.team === p.team);
      const tIdx = Math.max(0, teamPlayers.findIndex((o) => o.id === p.id));
      const baseX = p.team === 'red' ? -12.5 : 12.5;
      sx = baseX;
      sz = (tIdx - (teamPlayers.length - 1) / 2) * 3.6;
    }

    p.x = sx;
    p.y = 1.25;
    p.z = sz;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.rotY = p.team === 'red' ? Math.PI / 2 : p.team === 'blue' ? -Math.PI / 2 : 0;
    p.qx = 0;
    p.qy = Math.sin(p.rotY / 2);
    p.qz = 0;
    p.qw = Math.cos(p.rotY / 2);
    p.avx = 0;
    p.avy = 0;
    p.avz = 0;
    p.hp = 100;
    p.struggle = 0;
    p.stamina = 100;
    p.exhaustedTimer = 0;
    p.koDamage = 0;
    p.koTimer = 0;
    p.frozenTimer = 0;
    p.alive = true;
    p.respawnTimer = 0;
    p.punchTimer = 0;
    p.dashTimer = 0;
    p.heldWeaponId = null;
    p.heldWeaponType = null;
    p.heldWeaponAmmo = 0;
    p.grabbedTargetId = null;
    p.grabbedById = null;
    p.specCooldown = 1.8;
    p.specX = 0;
    p.specZ = 0;
    this.playerRagdollTimer.set(p.id, 0);
    this.playerCoyoteTimer.set(p.id, 0);
    this.grabImmuneTimer.set(p.id, 0);

    let body = this.playerBodies.get(p.id);
    if (!body) {
      body = this.createAnimalBody(p);
      this.playerBodies.set(p.id, body);
    } else {
      body.position.set(p.x, p.y, p.z);
      body.velocity.set(0, 0, 0);
      body.angularVelocity.set(0, 0, 0);
      body.fixedRotation = true;
      body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), p.rotY);
      body.collisionResponse = true;
      this.setCarriedCollision(body, false, GROUP_PLAYER);
      body.type = CANNON.Body.DYNAMIC;
      body.mass = 18;
      body.updateMassProperties();
      body.wakeUp();
    }
  }

  private resetBall() {
    if (this.ballBody) {
      this.world.removeBody(this.ballBody);
    }
    const body = new CANNON.Body({
      mass: 4.5,
      material: this.ballMat,
      shape: new CANNON.Sphere(1.25),
      position: new CANNON.Vec3(0, 2.5, 0),
      linearDamping: 0.14,
      angularDamping: 0.15,
      collisionFilterGroup: GROUP_PROP,
      collisionFilterMask: GROUP_WORLD | GROUP_PLAYER | GROUP_PROP,
    });
    this.world.addBody(body);
    this.ballBody = body;

    this.ball = {
      x: 0,
      y: 2.5,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
      lastTouchTeam: 'none',
      lastTouchPlayerId: null,
    };
  }

  private spawnGummy(x: number, z: number, isGiant: boolean) {
    const id = `gummy_${this.nextId++}`;
    const r = isGiant ? 0.72 : 0.45;
    const body = new CANNON.Body({
      mass: isGiant ? 13 : 4.5,
      material: this.propMat,
      shape: new CANNON.Sphere(r),
      position: new CANNON.Vec3(x, 1.6, z),
      linearDamping: 0.3,
      angularDamping: 0.38,
      collisionFilterGroup: GROUP_PROP,
      collisionFilterMask: GROUP_WORLD | GROUP_PLAYER | GROUP_PROP,
    });
    this.world.addBody(body);
    this.gummyBodies.set(id, body);

    this.gummies.push({
      id,
      x,
      y: 1.6,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
      value: isGiant ? 25 : 10,
      isGiant,
      holderId: null,
      scoredTeam: 'none',
    });
  }

  private spawnRandomWeapon() {
    if (this.items.filter((i) => !i.activeTrap && i.armedTimer <= 0).length >= 8) return;
    const type = WEAPON_POOL[Math.floor(Math.random() * WEAPON_POOL.length)];
    let x = 0;
    let z = 0;
    if (this.mapId === 'submarine') {
      x = (Math.random() - 0.5) * 26;
      z = (Math.random() - 0.5) * 12.5;
      if (Math.hypot(x, z + 5.8) < 3.8) z = 3.2;
    } else if (this.mapId === 'iceberg') {
      const solid = this.iceTiles.filter((t) => t.state === 'solid');
      if (solid.length === 0) return;
      const pick = solid[Math.floor(Math.random() * solid.length)];
      x = pick.x + (Math.random() - 0.5) * 2.0;
      z = pick.z + (Math.random() - 0.5) * 2.0;
    } else {
      x = (Math.random() - 0.5) * 28;
      z = (Math.random() - 0.5) * 16;
    }

    const id = `item_${this.nextId++}`;
    const ammo = type === 'bomb' || type === 'banana' ? 1 : 3;
    const body = new CANNON.Body({
      mass: 3.5,
      material: this.propMat,
      shape: new CANNON.Sphere(0.42),
      position: new CANNON.Vec3(x, 3.2, z),
      linearDamping: 0.25,
      angularDamping: 0.35,
      collisionFilterGroup: GROUP_PROP,
      collisionFilterMask: GROUP_WORLD | GROUP_PLAYER | GROUP_PROP,
    });
    this.world.addBody(body);
    this.itemBodies.set(id, body);

    this.items.push({
      id,
      type,
      x,
      y: 3.2,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: Math.random() * Math.PI * 2,
      qx: 0,
      qy: 0,
      qz: 0,
      qw: 1,
      ammo,
      holderId: null,
      armedTimer: 0,
      activeTrap: false,
      ownerId: null,
    });
  }

  private removeItem(id: string) {
    const body = this.itemBodies.get(id);
    if (body) {
      this.world.removeBody(body);
      this.itemBodies.delete(id);
    }
    this.bananaGrace.delete(id);
    this.itemPickupCooldown.delete(id);
    this.items = this.items.filter((i) => i.id !== id);
  }

  private emit(
    type: GameEvent['type'],
    x: number,
    y: number,
    z: number,
    text?: string,
    color?: string
  ) {
    this.events.push({ id: this.nextEventId++, type, x, y, z, text, color });
    if (this.events.length > 12) this.events.shift();
  }

  public setInput(playerId: string, input: PlayerInput) {
    this.inputs.set(playerId, input);
  }

  public removeDisconnectedPlayer(playerId: string) {
    const p = this.players.find((o) => o.id === playerId);
    if (!p) return;
    if (p.grabbedTargetId) this.releaseGrab(p, false);
    if (p.heldWeaponId) this.dropWeapon(p, false);
    const b = this.playerBodies.get(playerId);
    if (b) {
      this.world.removeBody(b);
      this.playerBodies.delete(playerId);
    }
    this.inputs.delete(playerId);
    this.prevActionPressed.delete(playerId);
    this.grabImmuneTimer.delete(playerId);
    this.players = this.players.filter((o) => o.id !== playerId);
  }

  public step(dt: number) {
    const fixedDt = Math.min(dt, 0.033);
    this.elapsed += fixedDt;

    if (this.phase === 'match_over') return;

    // LOBBY WARMUP: full playable 3D playground before the match starts!
    if (this.phase === 'lobby') {
      for (const p of this.players) {
        this.updatePlayerForces(p, fixedDt);
      }
      this.world.step(fixedDt);
      this.updateGroundedContacts();
      this.syncBodiesToState();
      this.postPhysicsPlayerChecks(fixedDt, true);
      this.updateItems(fixedDt);
      this.updateProjectiles(fixedDt);
      if (this.mapId === 'gummy_heist') this.updateGummies();
      return;
    }

    if (this.phase === 'countdown') {
      this.world.step(fixedDt);
      this.updateGroundedContacts();
      this.syncBodiesToState();

      this.countdown -= fixedDt;
      const curInt = Math.ceil(this.countdown);
      if (curInt < this.lastCountdownInt && curInt >= 1) {
        this.lastCountdownInt = curInt;
        this.bannerText = `${curInt}`;
        this.emit('countdown', 0, 2, 0, `${curInt}`);
      }
      if (this.countdown <= 0) {
        this.phase = 'playing';
        this.bannerText = 'CHIẾN!!';
        this.bannerSubtext = '';
        this.bannerTimer = 1.1;
        this.emit('countdown', 0, 2, 0, 'GO!');
      }
      return;
    }

    if (this.phase === 'round_over') {
      this.world.step(fixedDt);
      this.updateGroundedContacts();
      this.syncBodiesToState();
      this.roundOverTimer -= fixedDt;
      if (this.roundOverTimer <= 0) {
        const hasChampion =
          this.mode !== 'last_stand' ||
          this.players.some((p) => p.wins >= this.targetWins);
        if (hasChampion) {
          this.phase = 'match_over';
        } else {
          this.roundNumber += 1;
          this.setupRound();
        }
      }
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= fixedDt;
      if (this.bannerTimer <= 0) {
        this.bannerText = '';
        this.bannerSubtext = '';
      }
    }

    this.timeLeft = Math.max(0, this.timeLeft - fixedDt);

    this.itemSpawnTimer -= fixedDt;
    if (this.itemSpawnTimer <= 0) {
      this.spawnRandomWeapon();
      this.itemSpawnTimer = 5.5;
    }

    this.updateMapHazards(fixedDt);

    for (const p of this.players) {
      if (p.isBot) {
        const botIn = computeBotInput(
          p,
          this.players,
          this.items,
          this.gummies,
          this.ball,
          this.iceTiles,
          this.mapId,
          this.elapsed,
          this.steamVentWarning || this.steamVentActive
        );
        this.inputs.set(p.id, botIn);
      }
    }

    for (const p of this.players) {
      this.updatePlayerForces(p, fixedDt);
    }

    this.world.step(fixedDt);
    this.clampPhysicsVelocities();
    this.updateGroundedContacts();
    this.syncBodiesToState();
    this.postPhysicsPlayerChecks(fixedDt, false);
    this.updateItems(fixedDt);
    this.updateProjectiles(fixedDt);

    if (this.mapId === 'gummy_heist') this.updateGummies();
    if (this.mapId === 'beast_ball') this.updateBall();

    this.checkWinCondition();
  }

  private clampPhysicsVelocities() {
    const maxLin = 22;
    const maxAng = 14;
    for (const b of this.world.bodies) {
      if (b.type !== CANNON.Body.DYNAMIC) continue;
      const spd = b.velocity.length();
      if (spd > maxLin) b.velocity.scale(maxLin / spd, b.velocity);
      const aspd = b.angularVelocity.length();
      if (aspd > maxAng) b.angularVelocity.scale(maxAng / aspd, b.angularVelocity);
    }
  }

  private updateGroundedContacts() {
    this.groundedBodyIds.clear();
    for (const c of this.world.contacts) {
      if (c.ni.y > 0.45) this.groundedBodyIds.add(c.bj.id);
      else if (c.ni.y < -0.45) this.groundedBodyIds.add(c.bi.id);
    }
  }

  private syncBodiesToState() {
    for (const p of this.players) {
      const b = this.playerBodies.get(p.id);
      if (!b || !p.alive) continue;
      p.x = b.position.x;
      p.y = b.position.y;
      p.z = b.position.z;
      p.vx = b.velocity.x;
      p.vy = b.velocity.y;
      p.vz = b.velocity.z;
      p.qx = b.quaternion.x;
      p.qy = b.quaternion.y;
      p.qz = b.quaternion.z;
      p.qw = b.quaternion.w;
      p.avx = b.angularVelocity.x;
      p.avy = b.angularVelocity.y;
      p.avz = b.angularVelocity.z;
    }
    for (const it of this.items) {
      const b = this.itemBodies.get(it.id);
      if (!b || it.holderId) continue;
      it.x = b.position.x;
      it.y = b.position.y;
      it.z = b.position.z;
      it.vx = b.velocity.x;
      it.vy = b.velocity.y;
      it.vz = b.velocity.z;
      it.qx = b.quaternion.x;
      it.qy = b.quaternion.y;
      it.qz = b.quaternion.z;
      it.qw = b.quaternion.w;
    }
    for (const gm of this.gummies) {
      const b = this.gummyBodies.get(gm.id);
      if (!b) continue;
      gm.x = b.position.x;
      gm.y = b.position.y;
      gm.z = b.position.z;
      gm.vx = b.velocity.x;
      gm.vy = b.velocity.y;
      gm.vz = b.velocity.z;
      gm.qx = b.quaternion.x;
      gm.qy = b.quaternion.y;
      gm.qz = b.quaternion.z;
      gm.qw = b.quaternion.w;
    }
    if (this.ball && this.ballBody) {
      this.ball.x = this.ballBody.position.x;
      this.ball.y = this.ballBody.position.y;
      this.ball.z = this.ballBody.position.z;
      this.ball.vx = this.ballBody.velocity.x;
      this.ball.vy = this.ballBody.velocity.y;
      this.ball.vz = this.ballBody.velocity.z;
      this.ball.qx = this.ballBody.quaternion.x;
      this.ball.qy = this.ballBody.quaternion.y;
      this.ball.qz = this.ballBody.quaternion.z;
      this.ball.qw = this.ballBody.quaternion.w;
    }
  }

  private updateMapHazards(dt: number) {
    if (this.mapId === 'submarine') {
      const elapsedRound = 110 - this.timeLeft;
      if (elapsedRound > 18) {
        this.waterLevel = Math.min(-0.68, -2.0 + (elapsedRound - 18) * 0.016);
      }

      this.steamTimer -= dt;
      if (this.steamTimer <= 0) {
        if (!this.steamVentWarning && !this.steamVentActive) {
          this.steamVentWarning = true;
          this.steamTimer = 2.3;
        } else if (this.steamVentWarning) {
          this.steamVentWarning = false;
          this.steamVentActive = true;
          this.steamTimer = 1.0;
          this.emit('steam_burst', -9.6, 0.2, 1.4);
          this.emit('steam_burst', 9.6, 0.2, 1.4);
          for (const p of this.players) {
            if (!p.alive) continue;
            const body = this.playerBodies.get(p.id);
            if (!body) continue;
            for (const vx of [-9.6, 9.6]) {
              const d = Math.hypot(body.position.x - vx, body.position.z - 1.4);
              if (d < 2.8) {
                const pushX = (body.position.x - vx) / (d || 1);
                const pushZ = (body.position.z - 1.4) / (d || 1);
                this.setBodyRagdoll(p, body, true, 0.7);
                body.applyImpulse(
                  new CANNON.Vec3(pushX * 95, 145, pushZ * 95),
                  new CANNON.Vec3(0, -0.3, 0)
                );
                this.addKoDamage(p, 42, undefined, 18);
              }
            }
          }
        } else {
          this.steamVentActive = false;
          this.steamTimer = 8.8;
        }
      }
    } else if (this.mapId === 'iceberg') {
      for (const tile of this.iceTiles) {
        const tb = this.iceTileBodies.get(tile.id);
        if (tile.state === 'fallen') {
          tile.fallY = Math.max(-9, tile.fallY - dt * 8.5);
          if (tb) tb.position.y = -0.45 + tile.fallY;
        }
      }
      this.iceCrackTimer -= dt;
      if (this.iceCrackTimer <= 0) {
        const shaking = this.iceTiles.filter((t) => t.state === 'shaking');
        if (shaking.length > 0) {
          for (const t of shaking) {
            t.state = 'fallen';
            this.emit('splash', t.x, -1.2, t.z);
          }
          this.iceCrackTimer = 6.2;
        } else {
          const solid = this.iceTiles.filter((t) => t.state === 'solid');
          if (solid.length > 3) {
            const maxRing = Math.max(...solid.map((t) => t.ring));
            const candidates = solid.filter((t) => t.ring === maxRing);
            const count = Math.min(candidates.length, maxRing === 2 ? 3 : 2, solid.length - 3);
            for (let i = 0; i < count; i++) {
              const pickIdx = Math.floor(Math.random() * candidates.length);
              candidates[pickIdx].state = 'shaking';
              candidates.splice(pickIdx, 1);
            }
          }
          this.iceCrackTimer = 3.0;
        }
      }
    }
  }

  private updatePlayerForces(p: PlayerState, dt: number) {
    const inp = this.inputs.get(p.id) ?? EMPTY_INPUT;
    const prev = this.prevActionPressed.get(p.id) ?? {
      punch: false,
      grab: false,
      dash: false,
      jump: false,
      specThrow: false,
    };
    const justPunch = inp.punch && !prev.punch;
    const justGrab = inp.grab && !prev.grab;
    const justDash = inp.dash && !prev.dash;
    const justJump = inp.jump && !prev.jump;
    const justSpecThrow = inp.specThrow && !prev.specThrow;
    this.prevActionPressed.set(p.id, {
      punch: inp.punch,
      grab: inp.grab,
      dash: inp.dash,
      jump: inp.jump,
      specThrow: inp.specThrow,
    });

    if (!p.alive) {
      if (this.phase === 'lobby' || this.mode !== 'last_stand') {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          const idx = this.players.findIndex((o) => o.id === p.id);
          this.resetPlayerForSpawn(p, idx);
        }
      } else {
        p.specCooldown = Math.max(0, p.specCooldown - dt);
        p.specX = clamp(p.specX + inp.moveX * 16 * dt, -17.5, 17.5);
        p.specZ = clamp(p.specZ + inp.moveZ * 16 * dt, -11.5, 11.5);
        if (p.isBot && (inp.specX !== 0 || inp.specZ !== 0)) {
          p.specX = inp.specX;
          p.specZ = inp.specZ;
        }
        if ((justSpecThrow || justPunch || justJump) && p.specCooldown <= 0) {
          p.specCooldown = 4.0;
          const isBomb = Math.random() < 0.5;
          this.projectiles.push({
            id: `proj_${this.nextId++}`,
            kind: isBomb ? 'spec_bomb' : 'spec_banana',
            ownerId: p.id,
            x: p.specX,
            y: 12,
            z: p.specZ,
            vx: 0,
            vy: -13.5,
            vz: 0,
            life: 2.5,
          });
          this.emit('throw', p.specX, 6, p.specZ);
        }
      }
      return;
    }

    const body = this.playerBodies.get(p.id);
    if (!body) return;

    p.punchTimer = Math.max(0, p.punchTimer - dt);
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.exhaustedTimer = Math.max(0, p.exhaustedTimer - dt);
    p.frozenTimer = Math.max(0, p.frozenTimer - dt);

    const immune = Math.max(0, (this.grabImmuneTimer.get(p.id) ?? 0) - dt);
    this.grabImmuneTimer.set(p.id, immune);

    // Gentle HP regen in Lobby Warmup so players can practice endlessly
    if (this.phase === 'lobby' && p.hp < 100) {
      p.hp = Math.min(100, p.hp + dt * 10);
    }

    if (p.koTimer <= 0) {
      p.koDamage = Math.max(0, p.koDamage - dt * 12);
    } else {
      p.koTimer -= dt;
      if (justJump || justPunch) p.koTimer -= 0.28;
      if (p.koTimer <= 0) {
        p.koTimer = 0;
        p.koDamage = 0;
      }
    }

    if (p.grabbedById) {
      const holder = this.players.find((o) => o.id === p.grabbedById);
      const holderBody = holder ? this.playerBodies.get(holder.id) : null;
      if (!holder || !holderBody || !holder.alive || holder.koTimer > 0 || holder.frozenTimer > 0) {
        p.grabbedById = null;
        p.struggle = 0;
        this.setCarriedCollision(body, false, GROUP_PLAYER);
      } else {
        this.setCarriedCollision(body, true, GROUP_PLAYER);
        const fx = Math.sin(holder.rotY);
        const fz = Math.cos(holder.rotY);
        // Cleanly above holder's head (no interpenetration!)
        const targetX = holderBody.position.x + fx * 0.55;
        const targetY = holderBody.position.y + 1.65;
        const targetZ = holderBody.position.z + fz * 0.55;
        const dx = targetX - body.position.x;
        const dy = targetY - body.position.y;
        const dz = targetZ - body.position.z;
        body.applyForce(
          new CANNON.Vec3(
            dx * 420 + (holderBody.velocity.x - body.velocity.x) * 34,
            dy * 420 + (holderBody.velocity.y - body.velocity.y) * 34 + 450,
            dz * 420 + (holderBody.velocity.z - body.velocity.z) * 34
          )
        );

        // ACTIVE STRUGGLE & COUNTER-BREAKOUT:
        // Mash Space / LMB / Q / Shift / E or pull against holder with WASD!
        const mashAction = justJump || justPunch || justDash || justGrab;
        const moveMag = Math.hypot(inp.moveX, inp.moveZ);
        if (mashAction) {
          const gain = p.koTimer > 0 ? 18 : 26;
          p.struggle = Math.min(100, p.struggle + gain);
          holder.stamina = Math.max(0, holder.stamina - 10);
          body.applyTorque(
            new CANNON.Vec3((Math.random() - 0.5) * 85, 0, (Math.random() - 0.5) * 85)
          );
          // Visible struggle recoil on carrier!
          holderBody.velocity.x *= 0.84;
          holderBody.velocity.z *= 0.84;
          this.emit('hit', body.position.x, body.position.y, body.position.z);
        } else if (moveMag > 0.25) {
          p.struggle = Math.min(100, p.struggle + dt * 16);
          // Pull gently against carrier's movement
          holderBody.applyForce(new CANNON.Vec3(inp.moveX * 85, 0, inp.moveZ * 85));
        } else {
          p.struggle = Math.max(0, p.struggle - dt * 9);
        }

        // COUNTER-BREAKOUT! Burst free, stagger & counter-damage the grabber + gain 1.6s grab immunity!
        if (p.struggle >= 100 || holder.stamina <= 0) {
          const isFullBreakout = p.struggle >= 100;
          holder.grabbedTargetId = null;
          p.grabbedById = null;
          p.struggle = 0;
          p.koTimer = 0;
          p.koDamage = Math.min(p.koDamage, 30);
          this.grabImmuneTimer.set(p.id, 1.6);
          this.setCarriedCollision(body, false, GROUP_PLAYER);
          this.setBodyRagdoll(p, body, false);

          const awayX = fx;
          const awayZ = fz;
          body.position.set(
            holderBody.position.x + awayX * 1.15,
            Math.max(holderBody.position.y + 0.55, 1.05),
            holderBody.position.z + awayZ * 1.15
          );
          body.velocity.set(awayX * 5.2, 5.2, awayZ * 5.2);

          if (isFullBreakout) {
            holder.stamina = Math.max(0, holder.stamina - 28);
            this.setBodyRagdoll(holder, holderBody, true, 0.7);
            holderBody.applyImpulse(
              new CANNON.Vec3(-awayX * 95, 44, -awayZ * 95),
              new CANNON.Vec3(0, 0.25, 0)
            );
            this.addKoDamage(holder, 40, p, 12);
            this.emit('hit', holderBody.position.x, holderBody.position.y + 0.5, holderBody.position.z);
          }
        }
        return;
      }
    } else if (p.struggle > 0) {
      p.struggle = Math.max(0, p.struggle - dt * 40);
    }

    // Carrying Gummy Bear -> Auto-drop & score cleanly into Team Vault!
    if (p.grabbedTargetId?.startsWith('gummy_')) {
      const gm = this.gummies.find((g) => g.id === p.grabbedTargetId);
      const gBody = this.gummyBodies.get(p.grabbedTargetId);
      if (gm && gBody) {
        const inOwnVault =
          (p.team === 'red' && body.position.x <= -14.2 && Math.abs(body.position.z) <= 5.2) ||
          (p.team === 'blue' && body.position.x >= 14.2 && Math.abs(body.position.z) <= 5.2);
        if (inOwnVault) {
          p.grabbedTargetId = null;
          gm.holderId = null;
          this.setCarriedCollision(gBody, false, GROUP_PROP);
          gBody.position.set(
            p.team === 'red' ? -17.5 : 17.5,
            1.1,
            clamp(body.position.z + (Math.random() - 0.5) * 1.6, -3.8, 3.8)
          );
          gBody.velocity.set(0, 0, 0);
          gBody.angularVelocity.set(0, 0, 0);
          this.gummyPickupCooldown.set(gm.id, 1.2);
        } else {
          this.setCarriedCollision(gBody, true, GROUP_PROP);
          const targetX = body.position.x + Math.sin(p.rotY) * 0.5;
          const targetY = body.position.y + (gm.isGiant ? 1.65 : 1.42);
          const targetZ = body.position.z + Math.cos(p.rotY) * 0.5;
          gBody.applyForce(
            new CANNON.Vec3(
              (targetX - gBody.position.x) * 320 + (body.velocity.x - gBody.velocity.x) * 28,
              (targetY - gBody.position.y) * 320 + (body.velocity.y - gBody.velocity.y) * 28 + gBody.mass * 25,
              (targetZ - gBody.position.z) * 320 + (body.velocity.z - gBody.velocity.z) * 28
            )
          );
        }
      }
    }

    if (p.grabbedTargetId) {
      const drain = p.grabbedTargetId.startsWith('gummy_') ? 5.0 : 14;
      p.stamina = Math.max(0, p.stamina - drain * dt);
      if (p.stamina <= 0) {
        p.exhaustedTimer = 1.2;
        this.releaseGrab(p, false);
      }
    } else if (p.exhaustedTimer <= 0) {
      p.stamina = Math.min(100, p.stamina + 28 * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + 15 * dt);
    }

    const isIce = this.mapId === 'iceberg';
    const isPhysicallyGrounded = this.groundedBodyIds.has(body.id);
    if (isPhysicallyGrounded) {
      this.playerCoyoteTimer.set(p.id, 0.09);
    } else {
      const curCoyote = Math.max(0, (this.playerCoyoteTimer.get(p.id) ?? 0) - dt);
      this.playerCoyoteTimer.set(p.id, curCoyote);
    }
    const isGrounded = isPhysicallyGrounded;
    const canCoyoteJump = (this.playerCoyoteTimer.get(p.id) ?? 0) > 0;

    const ragTimer = Math.max(0, (this.playerRagdollTimer.get(p.id) ?? 0) - dt);
    this.playerRagdollTimer.set(p.id, ragTimer);

    if (p.koTimer > 0) {
      this.setBodyRagdoll(p, body, true);
      body.angularDamping = 0.48;
      body.linearDamping = 0.08;
      if (isGrounded) {
        const slideDrag = Math.exp((isIce ? -1.4 : -6.5) * dt);
        body.velocity.x *= slideDrag;
        body.velocity.z *= slideDrag;
        if (!isIce && Math.hypot(body.velocity.x, body.velocity.z) < 0.25) {
          body.velocity.x = 0;
          body.velocity.z = 0;
        }
      }
      return;
    }

    if (p.frozenTimer > 0) {
      this.setBodyRagdoll(p, body, true);
      body.angularDamping = 0.22;
      body.linearDamping = 0.02;
      if (isGrounded) {
        const slideDrag = Math.exp((isIce ? -0.55 : -1.8) * dt);
        body.velocity.x *= slideDrag;
        body.velocity.z *= slideDrag;
      }
      return;
    }

    if (ragTimer > 0) {
      this.setBodyRagdoll(p, body, true);
      body.angularDamping = 0.42;
      body.linearDamping = 0.06;
      if (isGrounded) {
        const slideDrag = Math.exp((isIce ? -1.5 : -7.2) * dt);
        body.velocity.x *= slideDrag;
        body.velocity.z *= slideDrag;
      }
      return;
    }

    // Awake & standing: TIGHT, PLANTED, NON-SLIPPERY LOCOMOTION!
    this.setBodyRagdoll(p, body, false);
    body.linearDamping = 0.01;

    // AUTO-PICKUP WEAPONS & GUMMIES ON HITBOX TOUCH!
    this.autoPickupOnContact(p, body);

    const mag = Math.hypot(inp.moveX, inp.moveZ);
    let nx = 0;
    let nz = 0;
    if (mag > 0.08) {
      nx = inp.moveX / Math.max(1, mag);
      nz = inp.moveZ / Math.max(1, mag);
      // Keep facing locked briefly during punch swing so LoL cursor-aimed attacks look crisp!
      if (p.punchTimer <= 0.12) {
        const targetRot = Math.atan2(nx, nz);
        let diff = targetRot - p.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.rotY += diff * Math.min(1, dt * 22);
      }
    }

    // Keep physics collider cleanly upright (pure Yaw) while standing/dashing
    // so collider NEVER dips into floor on Dropkick start/end (visual pitch is applied in renderer!)
    body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), p.rotY);

    if (p.dashTimer <= 0) {
      // Plush-proportioned speed: ~4.6 m/s matches ~0.62m physical stride length!
      let maxSpeed = 4.6;
      if (p.exhaustedTimer > 0) maxSpeed *= 0.62;
      if (p.grabbedTargetId) {
        const g = this.gummies.find((x) => x.id === p.grabbedTargetId);
        maxSpeed *= g?.isGiant ? 0.72 : 0.85;
      }

      const desiredVx = nx * maxSpeed;
      const desiredVz = nz * maxSpeed;
      // Super snappy, planted foot grip on solid floors (zero buttery gliding!)
      const accelRate = isIce
        ? isGrounded
          ? mag > 0.08
            ? 5.2
            : 3.6
          : 2.0
        : isGrounded
          ? mag > 0.08
            ? 34.0
            : 44.0
          : 7.5;
      const blend = 1 - Math.exp(-accelRate * dt);
      body.velocity.x += (desiredVx - body.velocity.x) * blend;
      body.velocity.z += (desiredVz - body.velocity.z) * blend;

      if (!isIce && isGrounded && mag <= 0.08) {
        if (Math.hypot(body.velocity.x, body.velocity.z) < 0.5) {
          body.velocity.x = 0;
          body.velocity.z = 0;
        }
      }

      if (justJump && canCoyoteJump) {
        body.velocity.y = 9.2;
        this.playerCoyoteTimer.set(p.id, 0);
      }

      // Simplified Action 1: Punch / Use Weapon / Throw Carried Target (LMB aims toward cursor!)
      if (justPunch && p.punchTimer <= 0) {
        if (inp.aimAngle !== undefined) {
          p.rotY = inp.aimAngle;
          body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), p.rotY);
        }
        if (p.grabbedTargetId) {
          this.releaseGrab(p, true);
        } else {
          this.performAttack(p, body);
        }
      }

      // Simplified Action 2: Grab / Drop (E or K)
      if (justGrab) {
        if (p.grabbedTargetId) {
          this.releaseGrab(p, true);
        } else if (this.tryGrabOpponent(p, body)) {
          // Hoisted a stunned/close enemy!
        } else if (p.heldWeaponId) {
          this.dropWeapon(p, true);
        }
      }

      // Dropkick Dash (Shift dashes straight forward in facing / WASD direction!)
      if (justDash && p.stamina >= 22 && p.exhaustedTimer <= 0 && !p.grabbedTargetId) {
        if (!this.tryGrabOpponent(p, body, true)) {
          if (inp.aimAngle !== undefined) {
            p.rotY = inp.aimAngle;
          } else if (mag > 0.08) {
            p.rotY = Math.atan2(nx, nz);
          }
          body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), p.rotY);
          p.stamina = Math.max(0, p.stamina - 32);
          if (p.stamina <= 0) p.exhaustedTimer = 1.3;
          p.dashTimer = 0.28;
          const fx = Math.sin(p.rotY);
          const fz = Math.cos(p.rotY);
          body.velocity.set(fx * 9.2, Math.max(body.velocity.y, 3.8), fz * 9.2);
          this.emit('hit', body.position.x, body.position.y, body.position.z);
        }
      }
    }

    // Active Dropkick physical impact
    if (p.dashTimer > 0.06) {
      const fx = Math.sin(p.rotY);
      const fz = Math.cos(p.rotY);
      for (const other of this.players) {
        if (other.id === p.id || !other.alive || other.grabbedById) continue;
        if (this.phase !== 'lobby' && this.mode !== 'last_stand' && other.team === p.team) continue;
        const ob = this.playerBodies.get(other.id);
        if (!ob) continue;
        if (body.position.distanceTo(ob.position) < 1.52) {
          this.setBodyRagdoll(other, ob, true, 0.55);
          ob.applyImpulse(
            new CANNON.Vec3(fx * 115, 58, fz * 115),
            new CANNON.Vec3(0, 0.28, 0)
          );
          this.addKoDamage(other, 52, p, 20);
          p.dashTimer = 0;
          body.velocity.scale(0.25, body.velocity);
          this.emit('hit', ob.position.x, ob.position.y, ob.position.z);
          break;
        }
      }
      if (this.ballBody && this.ball) {
        if (body.position.distanceTo(this.ballBody.position) < 2.3) {
          this.ballBody.applyImpulse(new CANNON.Vec3(fx * 100, 26, fz * 100));
          this.ball.lastTouchTeam = p.team;
          this.ball.lastTouchPlayerId = p.id;
          this.emit('bat_homerun', this.ballBody.position.x, this.ballBody.position.y, this.ballBody.position.z);
          p.dashTimer = 0;
        }
      }
    }
  }

  // Run into Weapon or Gummy hitbox -> AUTOMATICALLY PICK UP!
  private autoPickupOnContact(p: PlayerState, body: CANNON.Body) {
    // 1. Auto-pickup Gummy Bear when walking into it (if not already holding a gummy/player)
    if (this.mapId === 'gummy_heist' && !p.grabbedTargetId) {
      for (const gm of this.gummies) {
        if (gm.holderId) continue;
        if (gm.scoredTeam === p.team) continue; // Don't accidentally pick up your own banked candy!
        if ((this.gummyPickupCooldown.get(gm.id) ?? 0) > 0) continue;
        const gb = this.gummyBodies.get(gm.id);
        if (!gb) continue;
        const d = Math.hypot(body.position.x - gb.position.x, body.position.z - gb.position.z);
        if (d < (gm.isGiant ? 1.45 : 1.2) && Math.abs(body.position.y - gb.position.y) < 1.4) {
          if (p.heldWeaponId) this.dropWeapon(p, false);
          gm.holderId = p.id;
          gm.scoredTeam = 'none';
          p.grabbedTargetId = gm.id;
          this.emit('grab', gm.x, gm.y, gm.z);
          return;
        }
      }
    }

    // 2. Auto-pickup Weapon when walking into its hitbox (if hands are empty)
    if (!p.heldWeaponId && !p.grabbedTargetId) {
      for (const it of this.items) {
        if (it.holderId || it.activeTrap) continue;
        if ((this.itemPickupCooldown.get(it.id) ?? 0) > 0) continue;
        const ib = this.itemBodies.get(it.id);
        if (!ib) continue;
        const d = Math.hypot(body.position.x - ib.position.x, body.position.z - ib.position.z);
        if (d < 1.25 && Math.abs(body.position.y - ib.position.y) < 1.4) {
          it.holderId = p.id;
          ib.collisionResponse = false;
          ib.type = CANNON.Body.KINEMATIC;
          ib.velocity.set(0, 0, 0);
          ib.angularVelocity.set(0, 0, 0);
          p.heldWeaponId = it.id;
          p.heldWeaponType = it.type;
          p.heldWeaponAmmo = it.ammo;
          this.emit('grab', it.x, it.y, it.z);
          return;
        }
      }
    }
  }

  private tryGrabOpponent(p: PlayerState, body: CANNON.Body, onlyStunned = false): boolean {
    let bestVictim: PlayerState | null = null;
    let bestVD = 2.25;
    for (const other of this.players) {
      if (other.id === p.id || !other.alive || other.grabbedById) continue;
      if ((this.grabImmuneTimer.get(other.id) ?? 0) > 0) continue;
      if (this.phase !== 'lobby' && this.mode !== 'last_stand' && other.team === p.team) continue;
      const ob = this.playerBodies.get(other.id);
      if (!ob) continue;
      const d = body.position.distanceTo(ob.position);
      const isVulnerable = other.koTimer > 0 || other.frozenTimer > 0 || other.exhaustedTimer > 0;
      if (onlyStunned && !isVulnerable) continue;
      const canGrab = isVulnerable || d < 1.6;
      if (d < bestVD && canGrab && p.stamina >= 16) {
        bestVD = d;
        bestVictim = other;
      }
    }
    if (bestVictim) {
      if (p.heldWeaponId) this.dropWeapon(p, false);
      p.grabbedTargetId = bestVictim.id;
      bestVictim.grabbedById = p.id;
      bestVictim.struggle = 0;
      const vb = this.playerBodies.get(bestVictim.id);
      if (vb) this.setBodyRagdoll(bestVictim, vb, true, 0.6);
      if (bestVictim.grabbedTargetId) this.releaseGrab(bestVictim, false);
      this.emit('grab', bestVictim.x, bestVictim.y, bestVictim.z);
      return true;
    }
    return false;
  }

  private eliminatePlayer(
    p: PlayerState,
    isLobby: boolean,
    attacker?: PlayerState,
    reason: 'fall' | 'hp' = 'hp'
  ) {
    if (!p.alive) return;
    p.alive = false;
    p.hp = 0;
    p.struggle = 0;
    p.respawnTimer = isLobby ? 1.2 : 3.0;
    if (p.grabbedTargetId) this.releaseGrab(p, false);
    if (p.grabbedById) {
      const holder = this.players.find((o) => o.id === p.grabbedById);
      if (holder && holder.grabbedTargetId === p.id) holder.grabbedTargetId = null;
      p.grabbedById = null;
    }
    if (p.heldWeaponId) this.dropWeapon(p, false);
    if (attacker && attacker.id !== p.id && this.phase === 'playing') {
      attacker.kos += 1;
    }

    const b = this.playerBodies.get(p.id);
    const ex = b ? b.position.x : p.x;
    const ey = b ? b.position.y : p.y;
    const ez = b ? b.position.z : p.z;
    if (b) {
      b.collisionResponse = false;
      b.type = CANNON.Body.KINEMATIC;
      b.velocity.set(0, 0, 0);
      b.angularVelocity.set(0, 0, 0);
      b.position.set(0, -25, 0);
    }
    if (reason === 'fall') {
      this.emit('splash', ex, this.waterLevel, ez);
    } else {
      this.emit('ko', ex, ey + 0.6, ez, 'HẾT MÁU!');
    }
  }

  private postPhysicsPlayerChecks(_dt: number, isLobby: boolean) {
    const deathY = this.mapId === 'submarine' ? Math.max(-2.4, this.waterLevel - 0.5) : -3.0;
    for (const p of this.players) {
      if (!p.alive) continue;
      const b = this.playerBodies.get(p.id);
      if (!b) continue;
      if (b.position.y < deathY) {
        this.eliminatePlayer(p, isLobby, undefined, 'fall');
      }
    }
  }

  private addKoDamage(
    target: PlayerState,
    amount: number,
    attacker?: PlayerState,
    hpDamage = 0
  ) {
    if (!target.alive) return;

    // 1. Apply real HP damage (0 HP eliminates player immediately in live matches!)
    if (hpDamage > 0) {
      if (this.phase === 'playing') {
        target.hp = Math.max(0, target.hp - hpDamage);
        if (target.hp <= 0) {
          this.eliminatePlayer(target, false, attacker, 'hp');
          return;
        }
      } else if (this.phase === 'lobby') {
        target.hp = Math.max(15, target.hp - hpDamage * 0.5);
      }
    }

    // 2. Apply stun / KO buildup (causes temporary ragdoll stun if still alive!)
    if (target.koTimer > 0 || amount <= 0) return;
    target.koDamage += amount;
    if (target.koDamage >= 100) {
      target.koDamage = 100;
      target.koTimer = 3.0;
      if (target.grabbedTargetId) this.releaseGrab(target, false);
      if (target.heldWeaponId) this.dropWeapon(target, false);
      if (attacker && attacker.id !== target.id && this.phase === 'playing') attacker.kos += 1;
      const tb = this.playerBodies.get(target.id);
      if (tb) {
        this.setBodyRagdoll(target, tb, true, 3.0);
        tb.angularVelocity.x += (Math.random() - 0.5) * 7;
        tb.angularVelocity.z += (Math.random() - 0.5) * 7;
      }
      this.emit('ko', target.x, target.y, target.z);
    }
  }

  private performAttack(p: PlayerState, body: CANNON.Body) {
    const fx = Math.sin(p.rotY);
    const fz = Math.cos(p.rotY);

    if (p.heldWeaponId && p.heldWeaponType) {
      const item = this.items.find((i) => i.id === p.heldWeaponId);
      if (p.heldWeaponType === 'freeze_gun') {
        p.punchTimer = 0.26;
        this.projectiles.push({
          id: `proj_${this.nextId++}`,
          kind: 'freeze_bolt',
          ownerId: p.id,
          x: body.position.x + fx * 1.0,
          y: body.position.y + 0.2,
          z: body.position.z + fz * 1.0,
          vx: fx * 22,
          vy: 0,
          vz: fz * 22,
          life: 1.2,
        });
        this.emit('freeze', body.position.x + fx * 0.9, body.position.y, body.position.z + fz * 0.9);
        this.consumeWeaponAmmo(p, item);
        return;
      }

      if (p.heldWeaponType === 'bomb') {
        p.punchTimer = 0.24;
        if (item) {
          item.holderId = null;
          item.ownerId = p.id;
          item.armedTimer = item.armedTimer > 0 ? item.armedTimer : 2.3;
          this.itemPickupCooldown.set(item.id, 0.45);
          const ib = this.itemBodies.get(item.id);
          if (ib) {
            ib.type = CANNON.Body.DYNAMIC;
            ib.mass = 3.5;
            ib.updateMassProperties();
            ib.collisionResponse = true;
            ib.position.set(body.position.x + fx * 0.6, body.position.y + 0.55, body.position.z + fz * 0.6);
            ib.velocity.set(fx * 13 + body.velocity.x * 0.35, 6.8, fz * 13 + body.velocity.z * 0.35);
            ib.angularVelocity.set(6, 3, -5);
            ib.wakeUp();
          }
        }
        p.heldWeaponId = null;
        p.heldWeaponType = null;
        p.heldWeaponAmmo = 0;
        this.emit('throw', body.position.x, body.position.y, body.position.z);
        return;
      }

      if (p.heldWeaponType === 'banana') {
        p.punchTimer = 0.2;
        if (item) {
          item.holderId = null;
          item.ownerId = p.id;
          item.activeTrap = true;
          const ib = this.itemBodies.get(item.id);
          if (ib) {
            ib.type = CANNON.Body.DYNAMIC;
            ib.mass = 1.5;
            ib.updateMassProperties();
            ib.collisionResponse = true;
            ib.position.set(body.position.x - fx * 1.35, body.position.y, body.position.z - fz * 1.35);
            ib.velocity.set(0, 1, 0);
            ib.wakeUp();
          }
          this.bananaGrace.set(item.id, 0.95);
        }
        p.heldWeaponId = null;
        p.heldWeaponType = null;
        p.heldWeaponAmmo = 0;
        this.emit('grab', body.position.x, body.position.y, body.position.z);
        return;
      }

      p.punchTimer = 0.28;
      const isPan = p.heldWeaponType === 'pan';
      const reach = isPan ? 2.4 : 2.65;
      let hitSomething = false;

      for (const other of this.players) {
        if (other.id === p.id || !other.alive || other.grabbedById) continue;
        if (this.phase !== 'lobby' && this.mode !== 'last_stand' && other.team === p.team) continue;
        const ob = this.playerBodies.get(other.id);
        if (!ob) continue;
        const dx = ob.position.x - body.position.x;
        const dz = ob.position.z - body.position.z;
        const d = Math.hypot(dx, dz);
        if (d < reach) {
          const dot = (dx * fx + dz * fz) / (d || 1);
          if (dot > 0.05) {
            const kb = isPan ? 85 : 165;
            const up = isPan ? 42 : 78;
            this.setBodyRagdoll(other, ob, true, isPan ? 3.1 : 0.75);
            ob.applyImpulse(new CANNON.Vec3(fx * kb, up, fz * kb), new CANNON.Vec3(0, 0.3, 0));
            this.addKoDamage(other, isPan ? 100 : 62, p, isPan ? 22 : 26);
            this.emit(isPan ? 'pan_clang' : 'bat_homerun', ob.position.x, ob.position.y, ob.position.z);
            hitSomething = true;
          }
        }
      }

      if (this.ballBody && this.ball && body.position.distanceTo(this.ballBody.position) < 2.9) {
        const power = isPan ? 95 : 155;
        this.ballBody.applyImpulse(new CANNON.Vec3(fx * power, isPan ? 25 : 55, fz * power));
        this.ball.lastTouchTeam = p.team;
        this.ball.lastTouchPlayerId = p.id;
        this.emit(isPan ? 'pan_clang' : 'bat_homerun', this.ballBody.position.x, this.ballBody.position.y, this.ballBody.position.z);
        hitSomething = true;
      }

      if (hitSomething) {
        this.consumeWeaponAmmo(p, item);
      } else {
        this.emit('hit', body.position.x + fx, body.position.y, body.position.z + fz);
      }
      return;
    }

    if (p.stamina < 10) {
      p.exhaustedTimer = 0.9;
      return;
    }
    p.stamina = Math.max(0, p.stamina - 12);
    if (p.stamina <= 0) p.exhaustedTimer = 1.1;
    p.punchTimer = 0.22;
    body.applyImpulse(new CANNON.Vec3(fx * 28, 0, fz * 28));

    for (const other of this.players) {
      if (other.id === p.id || !other.alive || other.grabbedById) continue;
      if ((this.grabImmuneTimer.get(other.id) ?? 0) > 0) continue;
      if (this.phase !== 'lobby' && this.mode !== 'last_stand' && other.team === p.team) continue;
      const ob = this.playerBodies.get(other.id);
      if (!ob) continue;
      const dx = ob.position.x - body.position.x;
      const dz = ob.position.z - body.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.15) {
        const dot = (dx * fx + dz * fz) / (d || 1);
        if (dot > 0.1) {
          this.setBodyRagdoll(other, ob, true, 0.28);
          ob.applyImpulse(new CANNON.Vec3(fx * 95, 34, fz * 95), new CANNON.Vec3(0, 0.22, 0));
          this.addKoDamage(other, 34, p, 14);
          this.emit('hit', ob.position.x, ob.position.y, ob.position.z);
        }
      }
    }

    if (this.ballBody && this.ball && body.position.distanceTo(this.ballBody.position) < 2.55) {
      this.ballBody.applyImpulse(new CANNON.Vec3(fx * 92, 24, fz * 92));
      this.ball.lastTouchTeam = p.team;
      this.ball.lastTouchPlayerId = p.id;
      this.emit('hit', this.ballBody.position.x, this.ballBody.position.y, this.ballBody.position.z);
    }
  }

  private consumeWeaponAmmo(p: PlayerState, item?: ItemEntity) {
    if (!item) return;
    item.ammo -= 1;
    p.heldWeaponAmmo = item.ammo;
    if (item.ammo <= 0) {
      this.removeItem(item.id);
      p.heldWeaponId = null;
      p.heldWeaponType = null;
      p.heldWeaponAmmo = 0;
    }
  }

  private releaseGrab(p: PlayerState, throwForward: boolean) {
    const tid = p.grabbedTargetId;
    if (!tid) return;
    p.grabbedTargetId = null;
    const fx = Math.sin(p.rotY);
    const fz = Math.cos(p.rotY);
    const pBody = this.playerBodies.get(p.id);

    if (tid.startsWith('gummy_')) {
      const gm = this.gummies.find((g) => g.id === tid);
      const gb = this.gummyBodies.get(tid);
      if (gm && gb) {
        gm.holderId = null;
        this.setCarriedCollision(gb, false, GROUP_PROP);
        this.gummyPickupCooldown.set(gm.id, 0.7);
        if (throwForward) {
          const throwSpd = gm.isGiant ? 9.5 : 13.5;
          gb.velocity.set(
            fx * throwSpd + (pBody?.velocity.x ?? 0) * 0.4,
            5.6,
            fz * throwSpd + (pBody?.velocity.z ?? 0) * 0.4
          );
          gb.angularVelocity.set(4, 2, -4);
          this.emit('throw', gm.x, gm.y, gm.z);
        }
      }
      return;
    }

    const victim = this.players.find((o) => o.id === tid);
    const vb = victim ? this.playerBodies.get(victim.id) : null;
    if (victim && vb) {
      victim.grabbedById = null;
      this.setCarriedCollision(vb, false, GROUP_PLAYER);
      if (throwForward) {
        this.setBodyRagdoll(victim, vb, true, 0.95);
        vb.velocity.set(
          fx * 9.8 + (pBody?.velocity.x ?? 0) * 0.4,
          5.6,
          fz * 9.8 + (pBody?.velocity.z ?? 0) * 0.4
        );
        vb.angularVelocity.set((Math.random() - 0.5) * 7, 3, (Math.random() - 0.5) * 7);
        this.emit('throw', victim.x, victim.y, victim.z);
      } else {
        vb.velocity.y = Math.max(vb.velocity.y, 2.5);
      }
    }
  }

  private dropWeapon(p: PlayerState, toss: boolean) {
    const item = this.items.find((i) => i.id === p.heldWeaponId);
    const pBody = this.playerBodies.get(p.id);
    p.heldWeaponId = null;
    p.heldWeaponType = null;
    p.heldWeaponAmmo = 0;
    if (!item || !pBody) return;
    item.holderId = null;
    this.itemPickupCooldown.set(item.id, 0.85);
    const ib = this.itemBodies.get(item.id);
    if (!ib) return;
    const fx = Math.sin(p.rotY);
    const fz = Math.cos(p.rotY);
    ib.type = CANNON.Body.DYNAMIC;
    ib.mass = 3.5;
    ib.updateMassProperties();
    ib.collisionResponse = true;
    ib.position.set(pBody.position.x + fx * 0.6, pBody.position.y + 0.5, pBody.position.z + fz * 0.6);
    if (toss) {
      ib.velocity.set(fx * 9.5, 4.8, fz * 9.5);
      ib.angularVelocity.set(5, 3, -5);
    }
    ib.wakeUp();
  }

  private updateItems(dt: number) {
    for (const [id, cd] of this.itemPickupCooldown) {
      if (cd - dt <= 0) this.itemPickupCooldown.delete(id);
      else this.itemPickupCooldown.set(id, cd - dt);
    }
    for (const [id, cd] of this.gummyPickupCooldown) {
      if (cd - dt <= 0) this.gummyPickupCooldown.delete(id);
      else this.gummyPickupCooldown.set(id, cd - dt);
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.holderId) {
        const holder = this.players.find((p) => p.id === it.holderId);
        if (!holder || !holder.alive || holder.heldWeaponId !== it.id) {
          it.holderId = null;
          const ib = this.itemBodies.get(it.id);
          if (ib) {
            ib.type = CANNON.Body.DYNAMIC;
            ib.mass = 3.5;
            ib.updateMassProperties();
            ib.collisionResponse = true;
          }
        } else {
          it.x = holder.x;
          it.y = holder.y;
          it.z = holder.z;
          if (it.armedTimer > 0) {
            it.armedTimer -= dt;
            if (it.armedTimer <= 0) {
              holder.heldWeaponId = null;
              holder.heldWeaponType = null;
              holder.heldWeaponAmmo = 0;
              this.explodeAt(it.x, it.y, it.z, it.ownerId);
              this.removeItem(it.id);
            }
          }
          continue;
        }
      }

      if (it.y < -4.5) {
        this.removeItem(it.id);
        continue;
      }

      if (it.armedTimer > 0) {
        it.armedTimer -= dt;
        if (it.armedTimer <= 0) {
          this.explodeAt(it.x, it.y, it.z, it.ownerId);
          this.removeItem(it.id);
          continue;
        }
      }

      if (it.activeTrap) {
        const grace = (this.bananaGrace.get(it.id) ?? 0) - dt;
        if (grace > 0) this.bananaGrace.set(it.id, grace);
        else this.bananaGrace.delete(it.id);

        for (const p of this.players) {
          if (!p.alive || p.grabbedById || p.koTimer > 0) continue;
          if (grace > 0 && p.id === it.ownerId) continue;
          const pb = this.playerBodies.get(p.id);
          if (!pb) continue;
          if (Math.hypot(pb.position.x - it.x, pb.position.z - it.z) < 1.05 && pb.position.y < 1.45) {
            this.setBodyRagdoll(p, pb, true, 1.9);
            pb.applyImpulse(new CANNON.Vec3(pb.velocity.x * 7, 115, pb.velocity.z * 7), new CANNON.Vec3(0, -0.45, 0));
            const trapOwner = this.players.find((o) => o.id === it.ownerId);
            this.addKoDamage(p, 100, trapOwner, 8);
            if (p.alive) p.koTimer = 1.9;
            if (p.grabbedTargetId) this.releaseGrab(p, false);
            this.emit('banana_slip', pb.position.x, pb.position.y, pb.position.z);
            this.removeItem(it.id);
            break;
          }
        }
      }
    }
  }

  private explodeAt(x: number, y: number, z: number, ownerId: string | null) {
    const owner = this.players.find((p) => p.id === ownerId);
    this.emit('bomb_explode', x, y, z);
    const radius = 5.4;
    for (const p of this.players) {
      if (!p.alive) continue;
      const pb = this.playerBodies.get(p.id);
      if (!pb) continue;
      const dx = pb.position.x - x;
      const dz = pb.position.z - z;
      const d = Math.hypot(dx, dz);
      if (d < radius) {
        const strength = 1 - d / radius;
        const nx = dx / (d || 0.1);
        const nz = dz / (d || 0.1);
        this.setBodyRagdoll(p, pb, true, 0.85);
        pb.applyImpulse(
          new CANNON.Vec3(nx * (95 + 100 * strength), 70 + 55 * strength, nz * (95 + 100 * strength)),
          new CANNON.Vec3(0, 0.25, 0)
        );
        this.addKoDamage(p, 75 + 40 * strength, owner, Math.round(24 + 18 * strength));
      }
    }
    if (this.ballBody) {
      const dx = this.ballBody.position.x - x;
      const dz = this.ballBody.position.z - z;
      const d = Math.hypot(dx, dz);
      if (d < radius) {
        this.ballBody.applyImpulse(new CANNON.Vec3((dx / (d || 0.1)) * 120, 48, (dz / (d || 0.1)) * 120));
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;

      if (pr.kind === 'freeze_bolt') {
        let hit = this.projectileHitsObstacle(pr.x, pr.y, pr.z);
        if (hit) {
          this.emit('freeze', pr.x, pr.y, pr.z);
        } else {
          for (const p of this.players) {
            if (p.id === pr.ownerId || !p.alive || p.grabbedById) continue;
            const pb = this.playerBodies.get(p.id);
            if (!pb) continue;
            if (Math.hypot(pb.position.x - pr.x, pb.position.z - pr.z) < 1.15 && Math.abs(pb.position.y - pr.y) < 1.35) {
              const shooter = this.players.find((o) => o.id === pr.ownerId);
              this.addKoDamage(p, 0, shooter, 10);
              if (p.alive) {
                p.frozenTimer = 3.5;
                if (p.grabbedTargetId) this.releaseGrab(p, false);
                this.setBodyRagdoll(p, pb, true, 3.5);
                pb.applyImpulse(new CANNON.Vec3(pr.vx * 3.0, 20, pr.vz * 3.0));
              }
              this.emit('freeze', pb.position.x, pb.position.y, pb.position.z);
              hit = true;
              break;
            }
          }
        }
        if (hit || pr.life <= 0) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (pr.y <= 0.3) {
          if (pr.kind === 'spec_bomb') {
            this.explodeAt(pr.x, 0.3, pr.z, pr.ownerId);
          } else {
            const id = `item_${this.nextId++}`;
            const b = new CANNON.Body({
              mass: 1.5,
              material: this.propMat,
              shape: new CANNON.Sphere(0.34),
              position: new CANNON.Vec3(pr.x, 0.4, pr.z),
            });
            this.world.addBody(b);
            this.itemBodies.set(id, b);
            this.items.push({
              id,
              type: 'banana',
              x: pr.x,
              y: 0.4,
              z: pr.z,
              vx: 0,
              vy: 0,
              vz: 0,
              rotY: Math.random() * Math.PI * 2,
              qx: 0,
              qy: 0,
              qz: 0,
              qw: 1,
              ammo: 1,
              holderId: null,
              armedTimer: 0,
              activeTrap: true,
              ownerId: pr.ownerId,
            });
            this.emit('banana_slip', pr.x, 0.3, pr.z);
          }
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private projectileHitsObstacle(x: number, y: number, z: number): boolean {
    if (this.mapId === 'submarine') {
      // Conning tower at (0, -5.8) radius 2.25
      if (Math.hypot(x, z + 5.8) < 2.3 && y < 3.1) return true;
    } else if (this.mapId === 'gummy_heist') {
      for (const bz of [-8.2, 8.2]) {
        if (Math.hypot(x, z - bz) < 1.5 && y < 1.6) return true;
      }
      if (Math.abs(x) > 21.5 && Math.abs(z) < 5.6 && y < 3.0) return true;
    } else if (this.mapId === 'beast_ball') {
      if (Math.abs(z) > 14.0 || (Math.abs(x) > 23.0 && Math.abs(z) >= 5.4)) return true;
    }
    return false;
  }

  private updateGummies() {
    let redTotal = 0;
    let blueTotal = 0;

    for (const gm of this.gummies) {
      const gb = this.gummyBodies.get(gm.id);
      if (!gb) continue;
      if (gm.holderId) {
        const holder = this.players.find((p) => p.id === gm.holderId);
        if (!holder || !holder.alive || holder.koTimer > 0 || holder.grabbedTargetId !== gm.id) {
          gm.holderId = null;
          this.setCarriedCollision(gb, false, GROUP_PROP);
        }
        continue;
      }

      if (gb.position.y < -3.5) {
        gb.position.set((Math.random() - 0.5) * 3, 3.2, (Math.random() - 0.5) * 3);
        gb.velocity.set(0, 0, 0);
        gb.angularVelocity.set(0, 0, 0);
      }

      // Enlarged Vault zones: Red [-21.6, -13.8], Blue [13.8, 21.6], z in [-5.6, 5.6]
      const prevTeam = gm.scoredTeam;
      if (gb.position.x <= -13.8 && gb.position.x >= -21.8 && Math.abs(gb.position.z) <= 5.6) {
        gm.scoredTeam = 'red';
        redTotal += gm.value;
      } else if (gb.position.x >= 13.8 && gb.position.x <= 21.8 && Math.abs(gb.position.z) <= 5.6) {
        gm.scoredTeam = 'blue';
        blueTotal += gm.value;
      } else {
        gm.scoredTeam = 'none';
      }

      if (gm.scoredTeam !== 'none' && prevTeam !== gm.scoredTeam) {
        this.emit(
          'gummy_score',
          gb.position.x,
          gb.position.y + 1,
          gb.position.z,
          `+${gm.value}`,
          gm.scoredTeam === 'red' ? '#ef4444' : '#3b82f6'
        );
      }
    }

    this.redScore = redTotal;
    this.blueScore = blueTotal;
  }

  private updateBall() {
    const b = this.ballBody;
    if (!b || !this.ball) return;

    const inGoalZ = Math.abs(b.position.z) < 5.3 && b.position.y < 3.95;
    if (b.position.x < -23.2 && inGoalZ) {
      this.blueScore += 1;
      this.emit('goal', -23, 1.5, 0, 'VÀOOO! ĐỘI XANH', '#3b82f6');
      this.bannerText = 'VÀOOO!! ĐỘI XANH +1';
      this.bannerSubtext = `${this.redScore} - ${this.blueScore}`;
      this.bannerTimer = 2.0;
      this.resetBall();
      this.players.forEach((p, idx) => this.resetPlayerForSpawn(p, idx));
    } else if (b.position.x > 23.2 && inGoalZ) {
      this.redScore += 1;
      this.emit('goal', 23, 1.5, 0, 'VÀOOO! ĐỘI ĐỎ', '#ef4444');
      this.bannerText = 'VÀOOO!! ĐỘI ĐỎ +1';
      this.bannerSubtext = `${this.redScore} - ${this.blueScore}`;
      this.bannerTimer = 2.0;
      this.resetBall();
      this.players.forEach((p, idx) => this.resetPlayerForSpawn(p, idx));
    } else if (b.position.y < -3) {
      this.resetBall();
    }
  }

  private checkWinCondition() {
    if (this.mode === 'last_stand') {
      const alive = this.players.filter((p) => p.alive);
      if (alive.length <= 1 || this.timeLeft <= 0) {
        this.phase = 'round_over';
        this.roundOverTimer = 3.2;
        if (alive.length === 1) {
          alive[0].wins += 1;
          this.bannerText = `👑 ${alive[0].name} THẮNG VÒNG ${this.roundNumber}!`;
          this.bannerSubtext = `Điểm: ${alive[0].wins} / ${this.targetWins}`;
          this.emit('round_win', alive[0].x, alive[0].y, alive[0].z);
        } else {
          this.bannerText = 'HÒA VÒNG!';
          this.bannerSubtext = 'Không ai trụ lại cuối cùng!';
        }
      }
    } else if (this.mode === 'team_heist') {
      if (this.redScore >= 85 || this.blueScore >= 85 || this.timeLeft <= 0) {
        this.phase = 'round_over';
        this.roundOverTimer = 3.5;
        if (this.redScore > this.blueScore) {
          this.bannerText = '🏆 ĐỘI ĐỎ THẮNG CƯỚP KẸO!';
          this.players.filter((p) => p.team === 'red').forEach((p) => (p.wins += 1));
        } else if (this.blueScore > this.redScore) {
          this.bannerText = '🏆 ĐỘI XANH THẮNG CƯỚP KẸO!';
          this.players.filter((p) => p.team === 'blue').forEach((p) => (p.wins += 1));
        } else {
          this.bannerText = 'HÒA NHAU!';
        }
        this.bannerSubtext = `ĐỎ ${this.redScore} - ${this.blueScore} XANH`;
        this.emit('round_win', 0, 2, 0);
      }
    } else if (this.mode === 'team_soccer') {
      if (this.redScore >= 5 || this.blueScore >= 5 || this.timeLeft <= 0) {
        this.phase = 'round_over';
        this.roundOverTimer = 3.5;
        if (this.redScore > this.blueScore) {
          this.bannerText = '⚽ ĐỘI ĐỎ VÔ ĐỊCH SÂN CỎ!';
          this.players.filter((p) => p.team === 'red').forEach((p) => (p.wins += 1));
        } else if (this.blueScore > this.redScore) {
          this.bannerText = '⚽ ĐỘI XANH VÔ ĐỊCH SÂN CỎ!';
          this.players.filter((p) => p.team === 'blue').forEach((p) => (p.wins += 1));
        } else {
          this.bannerText = '⚽ HÒA NHAU!';
        }
        this.bannerSubtext = `ĐỎ ${this.redScore} - ${this.blueScore} XANH`;
        this.emit('round_win', 0, 2, 0);
      }
    }
  }

  public getSnapshot(): MatchSnapshot {
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const r3 = (n: number) => Math.round(n * 1000) / 1000;
    return {
      phase: this.phase,
      mapId: this.mapId,
      mode: this.mode,
      roundNumber: this.roundNumber,
      targetWins: this.targetWins,
      timeLeft: r2(this.timeLeft),
      countdown: r2(this.countdown),
      waterLevel: r2(this.waterLevel),
      steamVentWarning: this.steamVentWarning,
      steamVentActive: this.steamVentActive,
      redScore: this.redScore,
      blueScore: this.blueScore,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      players: this.players.map((p) => ({
        ...p,
        x: r2(p.x),
        y: r2(p.y),
        z: r2(p.z),
        vx: r2(p.vx),
        vy: r2(p.vy),
        vz: r2(p.vz),
        rotY: r2(p.rotY),
        qx: r3(p.qx),
        qy: r3(p.qy),
        qz: r3(p.qz),
        qw: r3(p.qw),
        avx: r2(p.avx),
        avy: r2(p.avy),
        avz: r2(p.avz),
        hp: Math.round(p.hp),
        struggle: Math.round(p.struggle),
        stamina: Math.round(p.stamina),
        koDamage: Math.round(p.koDamage),
      })),
      items: this.items.map((i) => ({
        ...i,
        x: r2(i.x),
        y: r2(i.y),
        z: r2(i.z),
        qx: r3(i.qx),
        qy: r3(i.qy),
        qz: r3(i.qz),
        qw: r3(i.qw),
      })),
      gummies: this.gummies.map((g) => ({
        ...g,
        x: r2(g.x),
        y: r2(g.y),
        z: r2(g.z),
        qx: r3(g.qx),
        qy: r3(g.qy),
        qz: r3(g.qz),
        qw: r3(g.qw),
      })),
      ball: this.ball
        ? {
            ...this.ball,
            x: r2(this.ball.x),
            y: r2(this.ball.y),
            z: r2(this.ball.z),
            qx: r3(this.ball.qx),
            qy: r3(this.ball.qy),
            qz: r3(this.ball.qz),
            qw: r3(this.ball.qw),
          }
        : null,
      projectiles: this.projectiles.map((pr) => ({
        ...pr,
        x: r2(pr.x),
        y: r2(pr.y),
        z: r2(pr.z),
      })),
      iceTiles: this.iceTiles.map((t) => ({ ...t, fallY: r2(t.fallY) })),
      events: [...this.events],
    };
  }
}
