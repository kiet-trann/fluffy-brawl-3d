import React from 'react';
import {
  ArrowLeft,
  Crown,
  Flame,
  Gauge,
  Hand,
  Heart,
  RotateCcw,
  Skull,
  Snowflake,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  Zap,
} from 'lucide-react';
import { MatchSnapshot, NetStats, WeaponType } from '../game/types';
import { QualityLevel } from '../game/renderer';
import { ANIMAL_THEME, AnimalPortrait, WeaponGlyph } from './AnimalIcons';

const WEAPON_INFO: Record<WeaponType, { label: string; hint: string }> = {
  pan: { label: 'Chảo Rán', hint: 'LMB / Q: Đập choáng ngay' },
  freeze_gun: { label: 'Súng Băng', hint: 'LMB / Q: Bắn đóng băng' },
  bomb: { label: 'Bom Hẹn Giờ', hint: 'LMB / Q: Ném bom nổ' },
  bat: { label: 'Gậy Bóng Chày', hint: 'LMB / Q: Đập văng xa' },
  banana: { label: 'Vỏ Chuối', hint: 'LMB / Q: Thả bẫy trượt' },
};

const CONFETTI_COLORS = [
  '#F59E0B',
  '#F472B6',
  '#38BDF8',
  '#10B981',
  '#FACC15',
  '#A855F7',
  '#FB7185',
];

const CONFETTI_PIECES = Array.from({ length: 30 }, (_, i) => ({
  id: i,
  left: `${(i * 3.35 + (i % 3) * 1.4) % 98}%`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  width: 7 + (i % 4) * 2.5,
  height: 11 + (i % 3) * 3,
  delay: `${-((i * 0.37) % 4.8).toFixed(2)}s`,
  duration: `${(3.6 + (i % 5) * 0.65).toFixed(2)}s`,
}));

interface GameHUDProps {
  snapshot: MatchSnapshot;
  localId: string;
  isHost: boolean;
  muted: boolean;
  quality: QualityLevel;
  fps: number;
  netStats: NetStats;
  onToggleMute: () => void;
  onToggleQuality: () => void;
  onRestartMatch: () => void;
  onReturnLobby: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  snapshot,
  localId,
  isHost,
  muted,
  quality,
  fps,
  netStats,
  onToggleMute,
  onToggleQuality,
  onRestartMatch,
  onReturnLobby,
}) => {
  const me = snapshot.players.find((p) => p.id === localId);
  const myTheme = me ? ANIMAL_THEME[me.species] : ANIMAL_THEME.corgi;
  const mins = Math.floor(snapshot.timeLeft / 60);
  const secs = Math.floor(snapshot.timeLeft % 60);
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  const sortedPlayers = [...snapshot.players].sort(
    (a, b) => b.wins - a.wins || b.kos - a.kos
  );

  // Arrange top 3 on classic 3-step victory podium: #2 Left, #1 Center, #3 Right
  const podiumSlots = [
    { rank: 2, player: sortedPlayers[1], heightClass: 'h-20', medalBg: 'linear-gradient(180deg, #E2E8F0 0%, #94A3B8 100%)', ring: '#94A3B8' },
    { rank: 1, player: sortedPlayers[0], heightClass: 'h-28', medalBg: 'linear-gradient(180deg, #FDE047 0%, #F59E0B 100%)', ring: '#F59E0B' },
    { rank: 3, player: sortedPlayers[2], heightClass: 'h-14', medalBg: 'linear-gradient(180deg, #FDBA74 0%, #C2410C 100%)', ring: '#EA580C' },
  ].filter((slot) => Boolean(slot.player));

  const restPlayers = sortedPlayers.slice(3);

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 md:p-4 overflow-hidden"
      style={
        {
          '--hero-accent': myTheme.accent,
          '--hero-deep': myTheme.deep,
          '--hero-soft': myTheme.soft,
          '--hero-glow': myTheme.glow,
        } as React.CSSProperties
      }
    >
      {/* TOP BAR: True mathematical centering with 1fr auto 1fr grid */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 md:gap-3">
        {/* Left: Sleek Porcelain Utility Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto justify-self-start">
          <button
            onClick={onReturnLobby}
            className="ui-surface party-btn party-pill px-3 py-1.5 text-xs font-extrabold text-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isHost ? 'Phòng chờ' : 'Rời phòng'}</span>
          </button>

          <button
            onClick={onToggleMute}
            className="ui-surface party-btn party-pill p-1.5 text-slate-800 cursor-pointer"
            title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onToggleQuality}
            className="ui-surface party-btn party-pill px-2.5 py-1.5 text-xs font-extrabold text-slate-800 hidden sm:flex items-center gap-1.5 cursor-pointer"
            title="Chuyển chế độ đồ họa"
          >
            <Gauge className="w-3.5 h-3.5" style={{ color: myTheme.deep }} />
            <span className="font-mono-spec text-[11px]">
              {quality === 'fast' ? 'MƯỢT' : 'CAO'} • {fps} FPS
            </span>
          </button>

          {netStats.transport !== 'local' && (
            <div
              className="ui-surface party-pill px-2.5 py-1.5 flex items-center gap-1.5 font-mono-spec text-[11px] font-bold text-slate-800"
              title={
                netStats.transport === 'p2p'
                  ? 'Kết nối UDP P2P trực tiếp siêu mượt'
                  : 'Kết nối qua WSS Relay chống lag/tường lửa'
              }
            >
              <Wifi
                className="w-3.5 h-3.5"
                style={{
                  color:
                    netStats.pingMs > 220
                      ? '#DC2626'
                      : netStats.pingMs > 120
                        ? '#D97706'
                        : '#059669',
                }}
              />
              <span>
                {netStats.transport === 'p2p' ? 'P2P' : 'RELAY'}
                {netStats.pingMs > 0 ? ` ${netStats.pingMs}MS` : ` ${netStats.sendHz}HZ`}
              </span>
            </div>
          )}
        </div>

        {/* Center: Glossy Broadcast Scoreboard Capsule */}
        <div className="flex flex-col items-center gap-2 justify-self-center">
          {snapshot.mode === 'last_stand' ? (
            <div className="ui-surface party-hud-dark rounded-full px-4 py-1.5 flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs font-extrabold uppercase text-amber-400 tracking-wide">
                  VÒNG
                </span>
                <span className="font-mono-spec text-base font-extrabold text-white leading-none">
                  {String(snapshot.roundNumber).padStart(2, '0')}
                </span>
              </div>

              <div className="h-5 w-px bg-white/15" />

              <div className="font-mono-spec text-lg md:text-xl font-extrabold text-white leading-none tracking-tight">
                {timeStr}
              </div>

              <div className="h-5 w-px bg-white/15 hidden sm:block" />

              <div className="hidden sm:flex items-center gap-1.5">
                {snapshot.players.map((p) => {
                  const isMe = p.id === localId;
                  const pTheme = ANIMAL_THEME[p.species];
                  return (
                    <div
                      key={p.id}
                      title={`${p.name}${isMe ? ' (Bạn)' : ''} — ${p.wins} thắng`}
                      className={`relative pl-1 pr-2 py-0.5 rounded-full flex items-center gap-1 text-xs font-mono-spec font-extrabold border transition-all ${
                        !p.alive
                          ? 'bg-slate-800/70 border-white/10 text-slate-400 opacity-45 grayscale line-through'
                          : isMe
                            ? 'bg-white text-slate-900 border-amber-400 shadow-md scale-105'
                            : 'bg-slate-800/90 text-white border-white/20'
                      }`}
                      style={
                        p.alive && isMe
                          ? { boxShadow: `0 0 12px ${pTheme.glow}` }
                          : undefined
                      }
                    >
                      <AnimalPortrait species={p.species} className="w-5 h-5 shrink-0" />
                      <span>{p.wins}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="ui-surface party-hud-dark rounded-full px-3.5 py-1.5 flex items-center gap-3.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-b from-rose-500 to-rose-600 text-white font-display text-xs font-extrabold uppercase tracking-wide shadow-sm">
                  ĐỘI ĐỎ
                </span>
                <span className="font-mono-spec text-2xl font-extrabold text-rose-400 leading-none">
                  {snapshot.redScore}
                </span>
              </div>

              <div className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-white font-mono-spec text-base md:text-lg font-extrabold leading-none">
                {timeStr}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono-spec text-2xl font-extrabold text-sky-400 leading-none">
                  {snapshot.blueScore}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-b from-sky-500 to-sky-600 text-white font-display text-xs font-extrabold uppercase tracking-wide shadow-sm">
                  ĐỘI XANH
                </span>
              </div>
            </div>
          )}

          {/* Dynamic Hazard Alert Pills */}
          {snapshot.steamVentWarning && (
            <div className="ui-surface px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-600 to-orange-500 text-white border border-white/40 shadow-lg font-display text-base font-extrabold uppercase tracking-wide flex items-center gap-1.5 animate-banner-in">
              <Flame className="w-4 h-4 shrink-0" />
              <span>Van hơi nước sắp phun — Tránh xa!</span>
            </div>
          )}
          {snapshot.mapId === 'iceberg' &&
            snapshot.iceTiles.some((t) => t.state === 'shaking') && (
              <div className="ui-surface px-4 py-1.5 rounded-full bg-gradient-to-r from-sky-600 to-indigo-600 text-white border border-white/40 shadow-lg font-display text-base font-extrabold uppercase tracking-wide flex items-center gap-1.5 animate-banner-in">
                <Snowflake className="w-4 h-4 shrink-0" />
                <span>Tảng băng đỏ sắp rơi — Chạy vào trong!</span>
              </div>
            )}
        </div>

        {/* Right grid balancer */}
        <div aria-hidden="true" />
      </div>

      {/* ACTIVE STRUGGLE / COUNTER-BREAKOUT PROMPT WHEN GRABBED */}
      {me && me.alive && me.grabbedById && snapshot.phase !== 'match_over' && (
        <div className="mt-4 mb-auto flex flex-col items-center animate-banner-in">
          <div className="ui-surface party-hud-dark px-5 py-3 w-[340px] max-w-[92vw] space-y-2 border-amber-400/70">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-lg font-extrabold uppercase tracking-wide text-amber-300 leading-none flex items-center gap-1.5">
                <Zap className="w-4 h-4 fill-current" />
                BỊ TÓM — PHẢN KHÁNG NGAY!
              </span>
              <span className="font-mono-spec text-sm font-extrabold text-white">
                {Math.round(me.struggle)}%
              </span>
            </div>
            <div className="relative h-3.5 rounded-full bg-slate-800 border border-white/25 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: `${me.struggle}%`,
                  background: 'linear-gradient(90deg, #F59E0B 0%, #EF4444 100%)',
                }}
              />
            </div>
            <div className="text-[11px] font-bold text-slate-100 text-center">
              Bấm liên tục{' '}
              <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 font-extrabold">
                SPACE
              </kbd>{' '}
              /{' '}
              <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white text-slate-950 font-extrabold">
                CHUỘT TRÁI
              </kbd>{' '}
              để vùng thoát &amp; phản đòn!
            </div>
          </div>
        </div>
      )}

      {/* UPPER-CENTER COUNTDOWN / ROUND BANNER */}
      {snapshot.bannerText &&
        snapshot.phase !== 'match_over' &&
        !(me && me.alive && me.grabbedById) && (
          <div className="mt-5 mb-auto flex flex-col items-center text-center animate-banner-in">
            <div className="inline-flex items-center gap-3 party-hud-dark rounded-full px-6 py-2.5 border-white/30">
              <span
                className="font-display text-4xl md:text-5xl font-extrabold uppercase tracking-wide leading-none drop-shadow-sm"
                style={{ color: myTheme.accent }}
              >
                {snapshot.bannerText}
              </span>
              {snapshot.bannerSubtext && (
                <>
                  <span className="h-7 w-px bg-white/25" />
                  <span className="font-display text-xl md:text-2xl font-extrabold uppercase tracking-wide text-white leading-none">
                    {snapshot.bannerSubtext}
                  </span>
                </>
              )}
            </div>
          </div>
        )}

      {/* CELEBRATORY 3-STEP VICTORY PODIUM + LIVE CONFETTI SHOWER */}
      {snapshot.phase === 'match_over' && (
        <div className="fixed inset-0 z-30 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto overflow-hidden">
          {/* Confetti Rain */}
          <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
            {CONFETTI_PIECES.map((c) => (
              <span
                key={c.id}
                className="confetti-piece"
                style={{
                  left: c.left,
                  width: `${c.width}px`,
                  height: `${c.height}px`,
                  backgroundColor: c.color,
                  animationDelay: c.delay,
                  animationDuration: c.duration,
                }}
              />
            ))}
          </div>

          <div className="relative ui-surface party-panel w-full max-w-xl p-5 md:p-6 space-y-5 animate-banner-in overflow-hidden">
            {/* Subtle Radiant Sunburst Behind Podium Header */}
            <div
              className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[420px] h-[420px] opacity-20 animate-sunburst"
              aria-hidden="true"
              style={{
                background:
                  'conic-gradient(from 0deg, #F59E0B 0deg 18deg, transparent 18deg 36deg, #F59E0B 36deg 54deg, transparent 54deg 72deg, #F59E0B 72deg 90deg, transparent 90deg 108deg, #F59E0B 108deg 126deg, transparent 126deg 144deg, #F59E0B 144deg 162deg, transparent 162deg 180deg, #F59E0B 180deg 198deg, transparent 198deg 216deg, #F59E0B 216deg 234deg, transparent 234deg 252deg, #F59E0B 252deg 270deg, transparent 270deg 288deg, #F59E0B 288deg 306deg, transparent 306deg 324deg, #F59E0B 324deg 342deg, transparent 342deg 360deg)',
                maskImage: 'radial-gradient(circle, black 10%, transparent 68%)',
                WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 68%)',
              }}
            />

            {/* Champion Title */}
            <div className="relative text-center space-y-1">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 text-white shadow-lg mb-1">
                <Trophy className="w-6 h-6" />
              </div>
              <h2 className="font-display text-3xl md:text-4xl font-extrabold uppercase leading-none text-slate-900">
                {snapshot.mode === 'last_stand'
                  ? `VÔ ĐỊCH: ${sortedPlayers[0]?.name ?? ''}`
                  : snapshot.redScore > snapshot.blueScore
                    ? 'ĐỘI ĐỎ CHIẾN THẮNG!'
                    : snapshot.blueScore > snapshot.redScore
                      ? 'ĐỘI XANH CHIẾN THẮNG!'
                      : 'TRẬN ĐẤU HÒA!'}
              </h2>
              <p className="text-xs font-bold text-slate-600">
                Bục vinh quang tổng kết trận đấu
              </p>
            </div>

            {/* 3-Step Victory Podium (#2 Left, #1 Center Elevated, #3 Right) */}
            <div className="relative grid grid-cols-3 items-end gap-2.5 md:gap-3 pt-4">
              {podiumSlots.map(({ rank, player, heightClass, medalBg, ring }) => {
                if (!player) return null;
                const pTheme = ANIMAL_THEME[player.species];
                const isChamp = rank === 1;
                return (
                  <div key={player.id} className="flex flex-col items-center">
                    {isChamp && (
                      <Crown className="w-6 h-6 text-amber-500 fill-amber-400 mb-1 animate-float-slow" />
                    )}
                    <div
                      className={`rounded-2xl flex items-center justify-center border-2 shadow-md mb-2 ${
                        isChamp ? 'w-16 h-16 md:w-20 md:h-20' : 'w-13 h-13 md:w-16 md:h-16'
                      }`}
                      style={{
                        backgroundColor: pTheme.soft,
                        borderColor: ring,
                      }}
                    >
                      <AnimalPortrait
                        species={player.species}
                        className={isChamp ? 'w-14 h-14 md:w-16 md:h-16' : 'w-11 h-11 md:w-13 md:h-13'}
                      />
                    </div>

                    <div className="font-bold text-xs md:text-sm text-slate-900 truncate max-w-full px-1 text-center">
                      {player.name}
                    </div>
                    <div className="font-mono-spec text-[10px] font-bold text-slate-500 mb-2">
                      {player.wins} THẮNG • {player.kos} KO
                    </div>

                    {/* Podium Pedestal Step */}
                    <div
                      className={`w-full ${heightClass} rounded-t-2xl flex flex-col items-center justify-center ring-1 ring-inset ring-white/40`}
                      style={{
                        background: medalBg,
                        boxShadow: 'inset 0 2px 6px rgba(255, 255, 255, 0.45)',
                      }}
                    >
                      <span className="font-display text-2xl md:text-3xl font-extrabold text-white drop-shadow-sm">
                        #{rank}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Ranks #4–#8 Compact Pills */}
            {restPlayers.length > 0 && (
              <div className="relative space-y-1.5 max-h-28 overflow-y-auto party-scroll pr-1">
                {restPlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-spec font-extrabold text-slate-500 w-6">
                        #{idx + 4}
                      </span>
                      <AnimalPortrait species={p.species} className="w-6 h-6 shrink-0" />
                      <span className="font-bold text-slate-900 truncate">{p.name}</span>
                    </div>
                    <span className="font-mono-spec text-[11px] font-bold text-slate-600 shrink-0">
                      {p.wins} thắng • {p.kos} KO
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Podium Action Buttons */}
            <div className="relative flex flex-wrap items-center justify-center gap-2.5 pt-2 border-t border-slate-200">
              <button
                onClick={onReturnLobby}
                className="party-btn party-btn-porcelain px-5 py-2.5 font-display text-lg font-extrabold uppercase tracking-wide cursor-pointer"
              >
                {isHost ? 'Đổi Map / Về Phòng' : 'Rời Phòng'}
              </button>
              {isHost && (
                <button
                  onClick={onRestartMatch}
                  className="party-btn party-btn-hero btn-sheen px-6 py-2.5 font-display text-lg font-extrabold uppercase tracking-wide flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Chơi Lại Ngay</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM BAR */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom Left: Local Player Combat Pod / Spectator Sabotage */}
        {me && (
          <div className="ui-surface min-w-[292px] max-w-[366px]">
            {me.alive ? (
              <div className="party-panel p-3.5 space-y-2.5">
                {/* Portrait + Name + Weapon / Grab Strip */}
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border-2 shadow-sm"
                    style={{
                      backgroundColor: myTheme.soft,
                      borderColor: myTheme.accent,
                    }}
                  >
                    <AnimalPortrait species={me.species} className="w-10 h-10" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-xl font-extrabold uppercase leading-none text-slate-900 truncate">
                        {me.name}
                      </span>
                      {me.exhaustedTimer > 0 && (
                        <span className="font-mono-spec text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                          MỆT
                        </span>
                      )}
                      {me.koTimer > 0 && (
                        <span className="font-mono-spec text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-slate-950">
                          CHOÁNG • SPACE
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] font-bold text-slate-600 mt-1 flex items-center gap-1.5 truncate">
                      {me.grabbedById ? (
                        <span className="truncate font-extrabold text-rose-600">
                          Bị kéo đi! Bấm liên tục SPACE / LMB!
                        </span>
                      ) : me.grabbedTargetId ? (
                        <>
                          <Hand className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                          <span className="truncate text-amber-800">
                            Đang ôm — LMB / Q để ném
                          </span>
                        </>
                      ) : me.heldWeaponType ? (
                        <>
                          <WeaponGlyph
                            type={me.heldWeaponType}
                            className="w-4 h-4 shrink-0"
                          />
                          <span className="truncate text-slate-800">
                            {WEAPON_INFO[me.heldWeaponType].label} (
                            <span className="font-mono-spec font-extrabold">
                              {me.heldWeaponAmmo}
                            </span>
                            ) — {WEAPON_INFO[me.heldWeaponType].hint}
                          </span>
                        </>
                      ) : (
                        <span className="truncate">Chạm vũ khí hoặc kẹo để tự nhặt</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Primary Health (HP) Segmented Glossy Bar */}
                <div className="space-y-2 pt-2 border-t border-slate-200/80">
                  <div>
                    <div className="flex justify-between items-center font-mono-spec text-[11px] font-extrabold text-slate-800 mb-1">
                      <span className="flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                        MÁU (HP)
                      </span>
                      <span>{Math.round(me.hp)} / 100</span>
                    </div>
                    <div className="relative h-3.5 rounded-full bg-slate-200/90 overflow-hidden shadow-inner p-[2px]">
                      <div
                        className="h-full rounded-full transition-all duration-150"
                        style={{
                          width: `${me.hp}%`,
                          background:
                            me.hp <= 30
                              ? 'linear-gradient(90deg, #EF4444 0%, #DC2626 100%)'
                              : me.hp <= 60
                                ? 'linear-gradient(90deg, #F59E0B 0%, #EA580C 100%)'
                                : 'linear-gradient(90deg, #34D399 0%, #10B981 100%)',
                        }}
                      />
                      <div className="pointer-events-none absolute inset-0 grid grid-cols-4 divide-x divide-white/35">
                        <span />
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>
                  </div>

                  {/* Stamina & KO Precision Bars */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="flex justify-between font-mono-spec text-[11px] font-extrabold text-slate-700 mb-1">
                        <span>THỂ LỰC</span>
                        <span>{Math.round(me.stamina)}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-200/90 overflow-hidden p-[1.5px]">
                        <div
                          className="h-full rounded-full transition-all duration-100"
                          style={{
                            width: `${me.stamina}%`,
                            background:
                              me.exhaustedTimer > 0
                                ? '#EF4444'
                                : me.stamina < 25
                                  ? '#F59E0B'
                                  : 'linear-gradient(90deg, #38BDF8 0%, #0284C7 100%)',
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between font-mono-spec text-[11px] font-extrabold text-slate-700 mb-1">
                        <span>CHOÁNG KO</span>
                        <span>{Math.round(me.koDamage)}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-200/90 overflow-hidden p-[1.5px]">
                        <div
                          className="h-full rounded-full transition-all duration-100"
                          style={{
                            width: `${me.koDamage}%`,
                            background: 'linear-gradient(90deg, #FB7185 0%, #E11D48 100%)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : snapshot.mode === 'last_stand' ? (
              <div className="party-panel p-3.5 flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
                  <Skull className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display text-lg font-extrabold uppercase leading-none text-slate-900">
                    Khán giả phá rối
                  </div>
                  <div className="text-[11px] font-bold text-slate-600 mt-1 leading-snug">
                    WASD di tâm • SPACE / LMB ném bom phá
                    <span className="font-mono-spec ml-1.5 px-2 py-0.5 rounded-full bg-slate-900 text-amber-300 text-[10px]">
                      {me.specCooldown > 0 ? `${me.specCooldown.toFixed(1)}S` : 'SẴN SÀNG'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="party-hud-dark rounded-full px-4 py-2.5 font-mono-spec text-xs font-extrabold text-white">
                HỒI SINH SAU {Math.ceil(me.respawnTimer)}S...
              </div>
            )}
          </div>
        )}

        {/* Bottom Right: Translucent Broadcast Controls Capsule */}
        <div className="ui-surface hidden lg:flex items-center gap-2.5 party-hud-dark rounded-full px-4 py-2 text-[11px] font-semibold text-slate-100">
          <span>
            <kbd
              className="font-mono-spec px-1.5 py-0.5 rounded-md font-bold text-slate-950"
              style={{ backgroundColor: myTheme.accent }}
            >
              RMB / WASD
            </kbd>{' '}
            Chạy
          </span>
          <span className="text-white/25">•</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white">
              LMB / Q
            </kbd>{' '}
            Đấm
          </span>
          <span className="text-white/25">•</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white">
              Shift
            </kbd>{' '}
            Húc
          </span>
          <span className="text-white/25">•</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white">
              E / K
            </kbd>{' '}
            Kéo (choáng)
          </span>
          <span className="text-white/25">•</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white">
              Space
            </kbd>{' '}
            Nhảy
          </span>
          <span className="text-white/25">•</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white">
              Lăn chuột
            </kbd>{' '}
            Zoom
          </span>
        </div>
      </div>
    </div>
  );
};
