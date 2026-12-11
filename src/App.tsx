import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { GameRenderer, QualityLevel } from './game/renderer';
import { NetworkManager } from './game/network';
import { sound } from './game/sound';
import {
  ANIMALS,
  AnimalSpecies,
  LobbyPlayer,
  MatchSnapshot,
  NetStats,
  PlayerInput,
  RoomSettings,
  TeamId,
} from './game/types';
import { LobbyScreen } from './components/LobbyScreen';
import { GameHUD } from './components/GameHUD';

const BOT_NAMES = ['Béo Corgi', 'Mèo Quạu', 'Vịt Lầy', 'Dino Ngố', 'Cá Mập', 'Pao Trúc', 'Bông Xù'];
const FIXED_DT = 1 / 60;

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<GameRenderer | null>(null);
  const engineRef = useRef<GameEngine>(new GameEngine());
  const netRef = useRef<NetworkManager | null>(null);

  const [localName, setLocalName] = useState(
    () => localStorage.getItem('fb3d_name') || `ThúBông${Math.floor(10 + Math.random() * 89)}`
  );
  const [localSpecies, setLocalSpecies] = useState<AnimalSpecies>('corgi');

  const [inRoom, setInRoom] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [localId, setLocalId] = useState('local-preview');
  const [lobbyPlayers, setLobbyPlayers] = useState<LobbyPlayer[]>([]);
  const [settings, setSettings] = useState<RoomSettings>({
    mapId: 'submarine',
    botCount: 4,
    targetWins: 3,
  });
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [statusMsg, setStatusMsg] = useState('');
  const [muted, setMuted] = useState(false);
  const [quality, setQuality] = useState<QualityLevel>('high');
  const [fps, setFps] = useState(60);
  const [netStats, setNetStats] = useState<NetStats>({
    transport: 'local',
    pingMs: 0,
    sendHz: 0,
    guestCount: 0,
  });
  const lowFpsStreakRef = useRef(0);
  const autoDowngradedRef = useRef(false);

  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const snapshotRef = useRef<MatchSnapshot | null>(null);
  const lastGuestUiSyncRef = useRef(0);

  const [initialJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 6);
  });

  // League of Legends style mouse waypoint + WASD hybrid + input latching
  const keysRef = useRef<Set<string>>(new Set());
  const mouseRef = useRef<{
    left: boolean;
    right: boolean;
    clientX: number;
    clientY: number;
    hasMoved: boolean;
  }>({ left: false, right: false, clientX: 0, clientY: 0, hasMoved: false });

  // Active LoL Right-Click-to-Move destination on 3D floor!
  const moveTargetRef = useRef<{ x: number; z: number } | null>(null);

  const latchRef = useRef({
    jump: false,
    punch: false,
    grab: false,
    dash: false,
    specThrow: false,
    aimFromClick: false,
  });

  // Keep Lobby 3D Warmup Arena synced
  useEffect(() => {
    const net = netRef.current;
    if (net?.role === 'guest') return;
    if (engineRef.current.phase !== 'lobby') return;

    if (inRoom && lobbyPlayers.length > 0) {
      engineRef.current.syncLobbyWarmup(lobbyPlayers, settings.mapId);
    } else {
      engineRef.current.syncLobbyWarmup(
        [
          {
            id: 'local-preview',
            name: localName || 'Bạn',
            species: localSpecies,
            team: 'none',
            isBot: false,
            isHost: true,
            ready: true,
            wins: 0,
          },
        ],
        settings.mapId
      );
    }
    const snap = engineRef.current.getSnapshot();
    snapshotRef.current = snap;
  }, [inRoom, lobbyPlayers, settings.mapId, localName, localSpecies]);

  const consumeLocalInput = useCallback((): PlayerInput => {
    const k = keysRef.current;
    const lat = latchRef.current;
    const m = mouseRef.current;
    const renderer = rendererRef.current;
    const snap = snapshotRef.current;
    const myId =
      netRef.current?.role === 'none'
        ? 'local-preview'
        : (netRef.current?.localId ?? 'local-preview');
    const me = snap?.players.find((p) => p.id === myId);
    // On Guests, use 0ms live predicted position for LoL click-to-move arrival & cursor aiming!
    const predPos = netRef.current?.role === 'guest' ? renderer?.getPredictedLocalPos() : null;
    const myX = predPos ? predPos.x : (me?.x ?? 0);
    const myZ = predPos ? predPos.z : (me?.z ?? 0);

    let moveX = 0;
    let moveZ = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) moveX -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) moveX += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) moveZ -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) moveZ += 1;

    // Any WASD keypress cancels LoL click-to-move waypoint immediately!
    if (moveX !== 0 || moveZ !== 0) {
      moveTargetRef.current = null;
      renderer?.setMouseMarker(0, 0, false);
    } else if (me && me.alive && renderer) {
      // Holding Right Mouse Button continuously updates LoL waypoint (just like dragging RMB in LoL!)
      if (m.right && m.hasMoved) {
        const pt = renderer.screenToWorldFloor(m.clientX, m.clientY);
        if (pt) {
          moveTargetRef.current = { x: pt.x, z: pt.z };
          renderer.setMouseMarker(pt.x, pt.z, true, false);
        }
      }

      // Walk smoothly toward LoL click-to-move waypoint until arrived!
      const tgt = moveTargetRef.current;
      if (tgt) {
        const dx = tgt.x - myX;
        const dz = tgt.z - myZ;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.48) {
          moveTargetRef.current = null;
          renderer.setMouseMarker(0, 0, false);
        } else {
          moveX = dx / dist;
          moveZ = dz / dist;
          renderer.setMouseMarker(tgt.x, tgt.z, true, false);
        }
      } else {
        renderer.setMouseMarker(0, 0, false);
      }
    } else {
      moveTargetRef.current = null;
      renderer?.setMouseMarker(0, 0, false);
    }

    // Only aim toward mouse cursor when explicitly triggered by a mouse click (LMB / MMB),
    // NOT when pressing keyboard Shift so Shift ALWAYS dashes straight forward!
    let aimAngle: number | undefined;
    if (lat.aimFromClick && m.hasMoved && renderer && me && me.alive) {
      const pt = renderer.screenToWorldFloor(m.clientX, m.clientY);
      if (pt) {
        const dx = pt.x - myX;
        const dz = pt.z - myZ;
        if (Math.hypot(dx, dz) > 0.2) {
          aimAngle = Math.atan2(dx, dz);
        }
      }
    }

    const input: PlayerInput = {
      moveX,
      moveZ,
      jump: lat.jump || k.has('Space'),
      punch: lat.punch || k.has('KeyJ') || k.has('KeyQ') || m.left,
      grab: lat.grab || k.has('KeyK') || k.has('KeyE'),
      dash: lat.dash || k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyF'),
      aimAngle,
      specX: 0,
      specZ: 0,
      specThrow: lat.specThrow || k.has('Space') || k.has('KeyJ') || m.left,
    };

    lat.jump = false;
    lat.punch = false;
    lat.grab = false;
    lat.dash = false;
    lat.specThrow = false;
    lat.aimFromClick = false;
    return input;
  }, []);

  // Initialize NetworkManager once
  useEffect(() => {
    const net = new NetworkManager({
      onLobbyUpdate: (players, newSettings, code) => {
        setLobbyPlayers(players);
        setSettings(newSettings);
        setRoomCode(code);
        setLocalId(net.localId);
        setIsHost(net.role === 'host');
        setInRoom(true);
      },
      onSnapshot: (snap) => {
        const phaseChanged = snapshotRef.current?.phase !== snap.phase;
        snapshotRef.current = snap;
        if (phaseChanged) moveTargetRef.current = null;

        const now = performance.now();
        if (phaseChanged || now - lastGuestUiSyncRef.current >= 100) {
          lastGuestUiSyncRef.current = now;
          setSnapshot(snap);
        }
      },
      onPeerInput: (peerId, input) => {
        engineRef.current.setInput(peerId, input);
      },
      onPeerLeft: (peerId) => {
        engineRef.current.removeDisconnectedPlayer(peerId);
      },
      onResyncRequested: () => {
        if (net.role === 'host') {
          const snap = engineRef.current.getSnapshot();
          snapshotRef.current = snap;
          net.broadcastSnapshot(snap, true);
        }
      },
      onStatus: (st, msg) => {
        setStatus(st);
        setStatusMsg(msg || '');
        if (st === 'error' && net.role === 'none') {
          moveTargetRef.current = null;
          setInRoom(false);
          setIsHost(false);
          setLocalId('local-preview');
          engineRef.current.phase = 'lobby';
          engineRef.current.syncLobbyWarmup(
            [
              {
                id: 'local-preview',
                name: localStorage.getItem('fb3d_name') || 'Bạn',
                species: 'corgi',
                team: 'none',
                isBot: false,
                isHost: true,
                ready: true,
                wins: 0,
              },
            ],
            'submarine'
          );
          const snap = engineRef.current.getSnapshot();
          snapshotRef.current = snap;
          setSnapshot(snap);
        }
      },
    });
    netRef.current = net;
    return () => {
      net.disconnect();
    };
  }, []);

  // Keyboard & LoL Mouse listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (e.code === 'Space') {
          latchRef.current.jump = true;
          latchRef.current.specThrow = true;
        }
        if (e.code === 'KeyJ' || e.code === 'KeyQ') {
          latchRef.current.punch = true;
          latchRef.current.specThrow = true;
        }
        if (e.code === 'KeyK' || e.code === 'KeyE') {
          latchRef.current.grab = true;
        }
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') {
          latchRef.current.dash = true;
        }
      }
      keysRef.current.add(e.code);
      sound.unlock();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current.clientX = e.clientX;
      mouseRef.current.clientY = e.clientY;
      mouseRef.current.hasMoved = true;
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, input, .ui-surface')) return;
      sound.unlock();
      mouseRef.current.clientX = e.clientX;
      mouseRef.current.clientY = e.clientY;
      mouseRef.current.hasMoved = true;

      if (e.button === 0) {
        // Left Click: LoL skillshot punch/use weapon/throw toward cursor!
        mouseRef.current.left = true;
        latchRef.current.punch = true;
        latchRef.current.specThrow = true;
        latchRef.current.aimFromClick = true;
      } else if (e.button === 2) {
        // Right Click: LoL Click-to-Move (tap or hold!) with pulsing green target ring!
        mouseRef.current.right = true;
        const pt = rendererRef.current?.screenToWorldFloor(e.clientX, e.clientY);
        if (pt) {
          moveTargetRef.current = { x: pt.x, z: pt.z };
          rendererRef.current?.setMouseMarker(pt.x, pt.z, true, true);
        }
      } else if (e.button === 1) {
        // Middle Click: Dropkick / Grab toward cursor
        e.preventDefault();
        latchRef.current.dash = true;
        latchRef.current.aimFromClick = true;
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) mouseRef.current.left = false;
      if (e.button === 2) mouseRef.current.right = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('input')) e.preventDefault();
    };
    const onBlur = () => {
      keysRef.current.clear();
      mouseRef.current.left = false;
      mouseRef.current.right = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Main Fixed-Timestep 60Hz Loop
  useEffect(() => {
    if (!mountRef.current) return;
    const renderer = new GameRenderer(mountRef.current);
    rendererRef.current = renderer;

    let rafId = 0;
    let lastTime = performance.now();
    let physAccum = 0;
    let netAccum = 0;
    let uiAccum = 0;
    let fpsUiAccum = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const net = netRef.current;
      const engine = engineRef.current;
      const role = net?.role ?? 'none';
      const myPlayerId = role === 'none' ? 'local-preview' : net!.localId;

      let guestMove: { moveX: number; moveZ: number } | undefined;
      if (role === 'host' || role === 'none') {
        physAccum += dt;
        let steps = 0;
        while (physAccum >= FIXED_DT && steps < 3) {
          engine.setInput(myPlayerId, consumeLocalInput());
          engine.step(FIXED_DT);
          physAccum -= FIXED_DT;
          steps++;
        }
        if (physAccum > FIXED_DT * 2) physAccum = 0;

        const snap = engine.getSnapshot();
        const prevPhase = snapshotRef.current?.phase;
        if (prevPhase !== snap.phase) moveTargetRef.current = null;
        snapshotRef.current = snap;

        if (role === 'host') {
          netAccum += dt;
          const sendInterval = net!.getSnapshotInterval(snap.phase);
          const phaseChanged = prevPhase !== snap.phase;
          if (netAccum >= sendInterval || phaseChanged) {
            netAccum = 0;
            net!.broadcastSnapshot(snap, phaseChanged);
          }
        }

        uiAccum += dt;
        if (uiAccum >= 0.1 || prevPhase !== snap.phase) {
          uiAccum = 0;
          setSnapshot(snap);
        }
      } else if (role === 'guest') {
        // Consume input once per frame: send lean compact input to Host AND drive 0ms local prediction!
        const localInp = consumeLocalInput();
        guestMove = { moveX: localInp.moveX, moveZ: localInp.moveZ };
        net!.sendInput(localInp);
      }

      renderer.render(snapshotRef.current, myPlayerId, dt, role !== 'guest', guestMove);

      fpsUiAccum += dt;
      if (fpsUiAccum >= 0.7) {
        fpsUiAccum = 0;
        const curFps = renderer.currentFps;
        setFps(curFps);
        if (net) setNetStats(net.getNetStats());

        // Auto-protect laptops in crowded 6–8 player brawls if FPS stays < 30 for ~3.5s
        if (!autoDowngradedRef.current && curFps > 0 && curFps < 30) {
          lowFpsStreakRef.current += 1;
          if (lowFpsStreakRef.current >= 5) {
            autoDowngradedRef.current = true;
            setQuality('fast');
            renderer.setQuality('fast');
          }
        } else {
          lowFpsStreakRef.current = 0;
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    };
  }, [consumeLocalInput]);

  const handleToggleMute = () => {
    sound.muted = !sound.muted;
    setMuted(sound.muted);
  };

  const handleToggleQuality = () => {
    const next: QualityLevel = quality === 'high' ? 'fast' : 'high';
    setQuality(next);
    rendererRef.current?.setQuality(next);
  };

  const handleStartMatch = () => {
    sound.unlock();
    moveTargetRef.current = null;
    const net = netRef.current;
    if (!net || net.role !== 'host') return;

    const curPlayers = net.getLobbyPlayers();
    const curSettings = net.getSettings();
    const usedSpecies = new Set(curPlayers.map((p) => p.species));
    const allSpecies: AnimalSpecies[] = ANIMALS.map((a) => a.id);

    const matchRoster: LobbyPlayer[] = [...curPlayers];
    const botsToAdd = Math.min(curSettings.botCount, Math.max(0, 8 - matchRoster.length));

    for (let i = 0; i < botsToAdd; i++) {
      const avail = allSpecies.filter((s) => !usedSpecies.has(s));
      const sp = avail.length > 0 ? avail[0] : allSpecies[i % allSpecies.length];
      usedSpecies.add(sp);
      const redCount = matchRoster.filter((p) => p.team === 'red').length;
      const blueCount = matchRoster.filter((p) => p.team === 'blue').length;
      matchRoster.push({
        id: `bot-${i + 1}`,
        name: BOT_NAMES[i % BOT_NAMES.length],
        species: sp,
        team: redCount <= blueCount ? 'red' : 'blue',
        isBot: true,
        isHost: false,
        ready: true,
        wins: 0,
      });
    }

    engineRef.current.startMatch(matchRoster, curSettings.mapId, curSettings.targetWins);
    const snap = engineRef.current.getSnapshot();
    snapshotRef.current = snap;
    setSnapshot(snap);
    net.broadcastSnapshot(snap, true);
  };

  const handleReturnLobby = () => {
    moveTargetRef.current = null;
    const net = netRef.current;
    if (net?.role === 'host') {
      engineRef.current.syncLobbyWarmup(net.getLobbyPlayers(), net.getSettings().mapId);
      const lobbySnap = engineRef.current.getSnapshot();
      snapshotRef.current = lobbySnap;
      setSnapshot(lobbySnap);
      net.broadcastSnapshot(lobbySnap, true);
    } else {
      handleLeaveRoom();
    }
  };

  const handleLeaveRoom = () => {
    moveTargetRef.current = null;
    netRef.current?.disconnect();
    setInRoom(false);
    setLocalId('local-preview');
    setStatus('idle');
    setStatusMsg('');
    engineRef.current.phase = 'lobby';
    engineRef.current.syncLobbyWarmup(
      [
        {
          id: 'local-preview',
          name: localName || 'Bạn',
          species: localSpecies,
          team: 'none',
          isBot: false,
          isHost: true,
          ready: true,
          wins: 0,
        },
      ],
      settings.mapId
    );
    const snap = engineRef.current.getSnapshot();
    snapshotRef.current = snap;
    setSnapshot(snap);
  };

  const inMatch = snapshot !== null && snapshot.phase !== 'lobby';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#60a5fa]">
      <div ref={mountRef} className="w-full h-full" />

      {!inMatch ? (
        <LobbyScreen
          inRoom={inRoom}
          isHost={isHost}
          roomCode={roomCode}
          localId={localId}
          players={lobbyPlayers}
          settings={settings}
          status={status}
          statusMsg={statusMsg}
          muted={muted}
          quality={quality}
          initialJoinCode={initialJoinCode}
          localName={localName}
          localSpecies={localSpecies}
          onChangeLocalPreview={(n, sp) => {
            setLocalName(n);
            setLocalSpecies(sp);
          }}
          onToggleMute={handleToggleMute}
          onToggleQuality={handleToggleQuality}
          onCreateOnline={(n, sp) => {
            sound.unlock();
            netRef.current?.createOnlineRoom(n, sp);
          }}
          onJoinOnline={(code, n, sp) => {
            sound.unlock();
            netRef.current?.joinOnlineRoom(code, n, sp);
          }}
          onStartSolo={(n, sp) => {
            sound.unlock();
            netRef.current?.startLocalSolo(n, sp);
          }}
          onUpdateProfile={(patch: { name?: string; species?: AnimalSpecies; team?: TeamId }) => {
            netRef.current?.updateLocalProfile(patch);
          }}
          onUpdateSettings={(patch) => {
            netRef.current?.updateSettings(patch);
          }}
          onStartMatch={handleStartMatch}
          onLeaveRoom={handleLeaveRoom}
        />
      ) : (
        <GameHUD
          snapshot={snapshot}
          localId={localId}
          isHost={isHost}
          muted={muted}
          quality={quality}
          fps={fps}
          netStats={netStats}
          onToggleMute={handleToggleMute}
          onToggleQuality={handleToggleQuality}
          onRestartMatch={handleStartMatch}
          onReturnLobby={handleReturnLobby}
        />
      )}
    </div>
  );
}
