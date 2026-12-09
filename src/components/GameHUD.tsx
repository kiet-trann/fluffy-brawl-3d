import React from 'react';
import {
  ArrowLeft,
  Crown,
  Flame,
  Gauge,
  RotateCcw,
  Skull,
  Snowflake,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ANIMALS, MatchSnapshot, WeaponType } from '../game/types';
import { QualityLevel } from '../game/renderer';

const WEAPON_INFO: Record<WeaponType, { label: string; emoji: string; hint: string }> = {
  pan: { label: 'Chảo Rán', emoji: '🍳', hint: 'Chuột trái / J: Đập choáng ngay!' },
  freeze_gun: { label: 'Súng Băng', emoji: '❄️', hint: 'Chuột trái / J: Bắn đóng băng!' },
  bomb: { label: 'Bom Hẹn Giờ', emoji: '💣', hint: 'Chuột trái / J: Ném bom!' },
  bat: { label: 'Gậy Bóng Chày', emoji: '🏏', hint: 'Chuột trái / J: Đập bay!' },
  banana: { label: 'Vỏ Chuối', emoji: '🍌', hint: 'Chuột trái / J: Thả bẫy trượt!' },
};

interface GameHUDProps {
  snapshot: MatchSnapshot;
  localId: string;
  isHost: boolean;
  muted: boolean;
  quality: QualityLevel;
  fps: number;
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
  onToggleMute,
  onToggleQuality,
  onRestartMatch,
  onReturnLobby,
}) => {
  const me = snapshot.players.find((p) => p.id === localId);
  const myAnimal = ANIMALS.find((a) => a.id === me?.species) ?? ANIMALS[0];
  const mins = Math.floor(snapshot.timeLeft / 60);
  const secs = Math.floor(snapshot.timeLeft % 60);
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  const sortedPlayers = [...snapshot.players].sort(
    (a, b) => b.wins - a.wins || b.kos - a.kos
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-4">
        {/* Left: Mini controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onReturnLobby}
            className="toy-btn bg-white/95 text-[#1f2430] px-3 py-1.5 rounded-xl font-extrabold text-xs flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isHost ? 'Phòng chờ' : 'Rời phòng'}
          </button>
          <button
            onClick={onToggleMute}
            className="toy-btn bg-white/95 text-[#1f2430] p-1.5 rounded-xl cursor-pointer"
            title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onToggleQuality}
            className="toy-btn bg-white/95 text-[#1f2430] px-2.5 py-1.5 rounded-xl font-extrabold text-xs flex items-center gap-1 cursor-pointer"
            title="Chuyển chế độ đồ họa"
          >
            <Gauge className="w-3.5 h-3.5 text-emerald-600" />
            {quality === 'fast' ? 'Mượt' : 'Cao'} • {fps} FPS
          </button>
        </div>

        {/* Center: Scoreboard & Timer */}
        <div className="flex flex-col items-center gap-2">
          {snapshot.mode === 'last_stand' ? (
            <div className="toy-card rounded-2xl px-4 py-2 flex items-center gap-4">
              <div className="text-center">
                <div className="text-[10px] font-extrabold uppercase text-slate-500">Vòng</div>
                <div className="font-display text-lg font-extrabold leading-none">
                  {snapshot.roundNumber}
                </div>
              </div>
              <div className="h-7 w-0.5 bg-slate-200" />
              <div className="font-display text-2xl font-extrabold tabular-nums text-slate-900">
                {timeStr}
              </div>
              <div className="h-7 w-0.5 bg-slate-200" />
              <div className="flex items-center gap-1.5">
                {snapshot.players.map((p) => {
                  const a = ANIMALS.find((x) => x.id === p.species) ?? ANIMALS[0];
                  return (
                    <div
                      key={p.id}
                      title={`${p.name} (${p.wins} thắng)`}
                      className={`relative px-2 py-1 rounded-xl border-2 flex items-center gap-1 text-xs font-extrabold ${
                        p.alive
                          ? 'bg-amber-50 border-[#1f2430]'
                          : 'bg-slate-200 border-slate-400 opacity-50 grayscale'
                      }`}
                    >
                      <span>{a.emoji}</span>
                      <span>{p.wins}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="toy-card rounded-2xl px-5 py-2 flex items-center gap-5">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-red-500 border-2 border-[#1f2430]" />
                <span className="font-extrabold text-sm text-red-600">ĐỘI ĐỎ</span>
                <span className="font-display text-3xl font-extrabold text-red-600 leading-none">
                  {snapshot.redScore}
                </span>
              </div>
              <div className="px-3 py-1 rounded-xl bg-slate-900 text-white font-display text-xl font-extrabold tabular-nums">
                {timeStr}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-display text-3xl font-extrabold text-blue-600 leading-none">
                  {snapshot.blueScore}
                </span>
                <span className="font-extrabold text-sm text-blue-600">ĐỘI XANH</span>
                <span className="w-3.5 h-3.5 rounded-full bg-blue-500 border-2 border-[#1f2430]" />
              </div>
            </div>
          )}

          {/* Dynamic Hazard Alert */}
          {snapshot.steamVentWarning && (
            <div className="px-4 py-1 rounded-full bg-red-500 text-white font-extrabold text-xs border-2 border-[#1f2430] animate-bounce flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" /> VAN HƠI NƯỚC SẮP PHUN! TRÁNH XA!
            </div>
          )}
          {snapshot.mapId === 'iceberg' &&
            snapshot.iceTiles.some((t) => t.state === 'shaking') && (
              <div className="px-4 py-1 rounded-full bg-sky-500 text-white font-extrabold text-xs border-2 border-[#1f2430] animate-pulse flex items-center gap-1.5">
                <Snowflake className="w-3.5 h-3.5" /> TẢNG BĂNG ĐỎ SẮP RƠI! CHẠY VÀO TRONG!
              </div>
            )}
        </div>

        {/* Right spacer */}
        <div className="w-28" />
      </div>

      {/* CENTER POP BANNER (Countdown / Goal / Round Win) */}
      {snapshot.bannerText && snapshot.phase !== 'match_over' && (
        <div className="my-auto flex flex-col items-center text-center animate-pop">
          <div className="font-display text-5xl md:text-6xl font-extrabold text-amber-300 text-stroke">
            {snapshot.bannerText}
          </div>
          {snapshot.bannerSubtext && (
            <div className="mt-2 px-5 py-1.5 rounded-full bg-slate-900/85 text-white font-extrabold text-lg border-2 border-white/30">
              {snapshot.bannerSubtext}
            </div>
          )}
        </div>
      )}

      {/* MATCH OVER PODIUM OVERLAY */}
      {snapshot.phase === 'match_over' && (
        <div className="fixed inset-0 z-30 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
          <div className="toy-card rounded-3xl p-6 w-full max-w-lg animate-pop text-center space-y-4">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-400 border-3 border-[#1f2430] shadow-[0_4px_0_#1f2430] text-4xl">
              🏆
            </div>
            <div>
              <h2 className="font-display text-3xl font-extrabold text-slate-900">
                {snapshot.mode === 'last_stand'
                  ? `NHÀ VÔ ĐỊCH: ${sortedPlayers[0]?.name ?? ''}!`
                  : snapshot.redScore > snapshot.blueScore
                    ? 'ĐỘI ĐỎ CHIẾN THẮNG!'
                    : snapshot.blueScore > snapshot.redScore
                      ? 'ĐỘI XANH CHIẾN THẮNG!'
                      : 'TRẬN ĐẤU HÒA!'}
              </h2>
              <p className="text-sm font-bold text-slate-500 mt-0.5">
                Bảng xếp hạng trận đấu
              </p>
            </div>

            <div className="space-y-2 text-left">
              {sortedPlayers.map((p, idx) => {
                const a = ANIMALS.find((x) => x.id === p.species) ?? ANIMALS[0];
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-4 py-2.5 rounded-2xl border-2 ${
                      idx === 0
                        ? 'bg-amber-100 border-[#1f2430]'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-display text-xl font-extrabold w-6 text-center">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                      </span>
                      <span className="text-2xl">{a.emoji}</span>
                      <div>
                        <div className="font-extrabold text-sm flex items-center gap-1.5">
                          {p.name}
                          {p.team !== 'none' && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded text-white ${
                                p.team === 'red' ? 'bg-red-500' : 'bg-blue-500'
                              }`}
                            >
                              {p.team === 'red' ? 'ĐỎ' : 'XANH'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-bold text-slate-500">
                          Hạ gục (KO): {p.kos}
                        </div>
                      </div>
                    </div>
                    <div className="font-display text-lg font-extrabold text-amber-700 flex items-center gap-1">
                      <Crown className="w-4 h-4" /> {p.wins}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              {isHost && (
                <button
                  onClick={onRestartMatch}
                  className="toy-btn px-6 py-3 rounded-2xl bg-amber-400 text-[#1f2430] font-display text-lg font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5" />
                  Chơi Lại Ngay
                </button>
              )}
              <button
                onClick={onReturnLobby}
                className="toy-btn px-6 py-3 rounded-2xl bg-white text-[#1f2430] font-display text-lg font-extrabold cursor-pointer"
              >
                {isHost ? 'Đổi Map / Về Phòng' : 'Rời Phòng'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM BAR */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom Left: Local Player Status / Spectator Sabotage */}
        {me && (
          <div className="toy-card rounded-2xl p-3 min-w-[270px]">
            {me.alive ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{myAnimal.emoji}</span>
                    <div>
                      <div className="font-extrabold text-sm leading-tight flex items-center gap-1.5">
                        {me.name}
                        {me.exhaustedTimer > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500 text-white">
                            MỆT!
                          </span>
                        )}
                        {me.koTimer > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500 text-white animate-pulse">
                            CHOÁNG! Bấm SPACE!
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-slate-500">
                        {me.grabbedTargetId
                          ? '💪 Đang ôm! Bấm Chuột trái / J để NÉM (vào kho tự thả)'
                          : me.heldWeaponType
                            ? `${WEAPON_INFO[me.heldWeaponType].emoji} ${WEAPON_INFO[me.heldWeaponType].label} (${me.heldWeaponAmmo}) — ${WEAPON_INFO[me.heldWeaponType].hint}`
                            : 'Chạy chạm vào vũ khí hoặc kẹo để TỰ NHẶT!'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stamina & KO Bars */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-[10px] font-extrabold text-slate-500 mb-0.5">
                      <span>THỂ LỰC (STAMINA)</span>
                      <span>{Math.round(me.stamina)}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden border border-slate-400">
                      <div
                        className={`h-full transition-all ${
                          me.exhaustedTimer > 0
                            ? 'bg-rose-500'
                            : me.stamina < 25
                              ? 'bg-orange-400'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${me.stamina}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] font-extrabold text-slate-500 mb-0.5">
                      <span>CHOÁNG (KO)</span>
                      <span>{Math.round(me.koDamage)}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden border border-slate-400">
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${me.koDamage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : snapshot.mode === 'last_stand' ? (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-300 border-2 border-[#1f2430] flex items-center justify-center">
                  <Skull className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-extrabold text-sm text-rose-600">
                    CHẾ ĐỘ KHÁN GIẢ PHÁ RỐI! 🍌💣
                  </div>
                  <div className="text-xs font-bold text-slate-600">
                    Di chuyển tâm vàng bằng <strong>WASD</strong>, bấm <strong>SPACE / J</strong> để ném bom phá!
                    {me.specCooldown > 0
                      ? ` (Hồi: ${me.specCooldown.toFixed(1)}s)`
                      : ' — SẴN SÀNG NÉM!'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-sm font-extrabold text-slate-700">
                ⏳ Đang hồi sinh sau {Math.ceil(me.respawnTimer)}s...
              </div>
            )}
          </div>
        )}

        {/* Bottom Right: LoL Mouse + WASD legend */}
        <div className="hidden md:flex items-center gap-2 toy-card-dark rounded-2xl px-3.5 py-2 text-xs font-extrabold">
          <span><kbd className="px-1.5 py-0.5 rounded bg-white/15">RMB / WASD</kbd> Chạy</span>
          <span className="text-white/30">|</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-white/15">LMB / Q</kbd> Đấm & Ném</span>
          <span className="text-white/30">|</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-white/15">Shift / F</kbd> Húc / Ôm</span>
          <span className="text-white/30">|</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-white/15">Space</kbd> Nhảy</span>
          <span className="text-white/30">|</span>
          <span className="text-amber-300">✨ Chạm đồ tự nhặt</span>
        </div>
      </div>
    </div>
  );
};
