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

  const [inRoom, setInRoom] = useState(false);
  const [isHost, setIsHost] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [localId, setLocalId] = useState('local-host');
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

  const [snapshot, setSnapshot] = useState<MatchSnapshot | null>(null);
  const snapshotRef = useRef<MatchSnapshot | null>(null);
  const isPlayingRef = useRef(false);
  const lastGuestUiSyncRef = useRef(0);

  const [initialJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 6);
  });

  // Real-time PC keyboard + mouse + edge-triggered input latching (zero dropped taps!)
  const keysRef = useRef<Set<string>>(new Set());
  const mouseRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const latchRef = useRef({
    jump: false,
    punch: false,
    grab: false,
    dash: false,
    specThrow: false,
  });

  const consumeLocalInput = useCallback((): PlayerInput => {
    const k = keysRef.current;
    const lat = latchRef.current;
    let moveX = 0;
    let moveZ = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) moveX -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) moveX += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) moveZ -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) moveZ += 1;

    const input: PlayerInput = {
      moveX,
      moveZ,
      jump: lat.jump || k.has('Space'),
      punch: lat.punch || k.has('KeyJ') || k.has('KeyF') || mouseRef.current.left,
      grab: lat.grab || k.has('KeyK') || k.has('KeyE') || k.has('KeyG') || mouseRef.current.right,
      dash: lat.dash || k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyL'),
      specX: 0,
      specZ: 0,
      specThrow: lat.specThrow || k.has('Space') || k.has('KeyJ') || mouseRef.current.left,
    };

    lat.jump = false;
    lat.punch = false;
    lat.grab = false;
    lat.dash = false;
    lat.specThrow = false;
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
        snapshotRef.current = snap.phase === 'lobby' ? null : snap;
        isPlayingRef.current = snap.phase !== 'lobby';

        // Throttle React HUD re-renders on Guest to 10Hz (always immediate on phase change!)
        const now = performance.now();
        if (phaseChanged || now - lastGuestUiSyncRef.current >= 100) {
          lastGuestUiSyncRef.current = now;
          setSnapshot(snap.phase === 'lobby' ? null : snap);
        }
      },
      onPeerInput: (peerId, input) => {
        engineRef.current.setInput(peerId, input);
      },
      onStatus: (st, msg) => {
        setStatus(st);
        setStatusMsg(msg || '');
        if (st === 'error' && net.role === 'none') {
          setInRoom(false);
          snapshotRef.current = null;
          setSnapshot(null);
          isPlayingRef.current = false;
        }
      },
    });
    netRef.current = net;
    return () => {
      net.disconnect();
    };
  }, []);

  // Keyboard & Mouse listeners with input latching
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
        if (e.code === 'KeyJ' || e.code === 'KeyF') {
          latchRef.current.punch = true;
          latchRef.current.specThrow = true;
        }
        if (e.code === 'KeyK' || e.code === 'KeyE' || e.code === 'KeyG') {
          latchRef.current.grab = true;
        }
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyL') {
          latchRef.current.dash = true;
        }
      }
      keysRef.current.add(e.code);
      sound.unlock();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (!isPlayingRef.current) return;
      if ((e.target as HTMLElement)?.closest('button')) return;
      sound.unlock();
      if (e.button === 0) {
        mouseRef.current.left = true;
        latchRef.current.punch = true;
        latchRef.current.specThrow = true;
      }
      if (e.button === 2) {
        mouseRef.current.right = true;
        latchRef.current.grab = true;
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) mouseRef.current.left = false;
      if (e.button === 2) mouseRef.current.right = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      if (isPlayingRef.current) e.preventDefault();
    };
    const onBlur = () => {
      keysRef.current.clear();
      mouseRef.current.left = false;
      mouseRef.current.right = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Main Fixed-Timestep 60Hz Physics + Render Loop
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

      if (net && isPlayingRef.current) {
        if (net.role === 'host') {
          physAccum += dt;
          let steps = 0;
          while (physAccum >= FIXED_DT && steps < 3) {
            engine.setInput(net.localId, consumeLocalInput());
            engine.step(FIXED_DT);
            physAccum -= FIXED_DT;
            steps++;
          }
          if (physAccum > FIXED_DT * 2) physAccum = 0;

          const snap = engine.getSnapshot();
          const prevPhase = snapshotRef.current?.phase;
          snapshotRef.current = snap;

          netAccum += dt;
          if (netAccum >= 1 / 22 || prevPhase !== snap.phase) {
            netAccum = 0;
            net.broadcastSnapshot(snap);
          }

          uiAccum += dt;
          if (uiAccum >= 0.1 || prevPhase !== snap.phase) {
            uiAccum = 0;
            setSnapshot(snap);
          }
        } else if (net.role === 'guest') {
          netAccum += dt;
          if (netAccum >= 1 / 25) {
            netAccum = 0;
            net.sendInput(consumeLocalInput());
          }
        }
      }

      renderer.render(snapshotRef.current, net?.localId ?? 'local-host', dt);

      fpsUiAccum += dt;
      if (fpsUiAccum >= 0.6) {
        fpsUiAccum = 0;
        setFps(renderer.currentFps);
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
    isPlayingRef.current = true;
    net.broadcastSnapshot(snap);
  };

  const handleReturnLobby = () => {
    const net = netRef.current;
    if (net?.role === 'host') {
      engineRef.current.phase = 'lobby';
      const lobbySnap = engineRef.current.getSnapshot();
      net.broadcastSnapshot(lobbySnap);
    }
    isPlayingRef.current = false;
    snapshotRef.current = null;
    setSnapshot(null);
  };

  const handleLeaveRoom = () => {
    netRef.current?.disconnect();
    isPlayingRef.current = false;
    snapshotRef.current = null;
    setSnapshot(null);
    setInRoom(false);
    setStatus('idle');
    setStatusMsg('');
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
          onToggleMute={handleToggleMute}
          onToggleQuality={handleToggleQuality}
          onRestartMatch={handleStartMatch}
          onReturnLobby={handleReturnLobby}
        />
      )}
    </div>
  );
}
