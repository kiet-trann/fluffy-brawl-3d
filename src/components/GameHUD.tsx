import React from 'react';
import {
  ArrowLeft,
  Crown,
  Flame,
  Gauge,
  Hand,
  RotateCcw,
  Skull,
  Snowflake,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { MatchSnapshot, NetStats, WeaponType } from '../game/types';
import { QualityLevel } from '../game/renderer';
import { ANIMAL_ARCHIVE_META, AnimalSilhouette, WeaponGlyph } from './AnimalIcons';

const WEAPON_INFO: Record<WeaponType, { label: string; hint: string }> = {
  pan: { label: 'Chảo Rán', hint: 'LMB / Q: Đập choáng ngay' },
  freeze_gun: { label: 'Súng Băng', hint: 'LMB / Q: Bắn đóng băng' },
  bomb: { label: 'Bom Hẹn Giờ', hint: 'LMB / Q: Ném bom nổ' },
  bat: { label: 'Gậy Bóng Chày', hint: 'LMB / Q: Đập văng xa' },
  banana: { label: 'Vỏ Chuối', hint: 'LMB / Q: Thả bẫy trượt' },
};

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
  const myMeta = me ? ANIMAL_ARCHIVE_META[me.species] : ANIMAL_ARCHIVE_META.corgi;
  const mins = Math.floor(snapshot.timeLeft / 60);
  const secs = Math.floor(snapshot.timeLeft % 60);
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  const sortedPlayers = [...snapshot.players].sort(
    (a, b) => b.wins - a.wins || b.kos - a.kos
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3.5 md:p-4">
      {/* TOP BAR: True mathematical centering with 1fr auto 1fr grid */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        {/* Left: Compact Utility Controls */}
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto justify-self-start">
          <button
            onClick={onReturnLobby}
            className="ui-surface archive-btn archive-btn-tissue px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isHost ? 'Phòng chờ' : 'Rời phòng'}
          </button>

          <button
            onClick={onToggleMute}
            className="ui-surface archive-btn archive-btn-tissue p-1.5 cursor-pointer"
            title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onToggleQuality}
            className="ui-surface archive-btn archive-btn-tissue px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="Chuyển chế độ đồ họa"
          >
            <Gauge className="w-3.5 h-3.5" />
            <span className="font-mono-spec text-[11px]">
              {quality === 'fast' ? 'MƯỢT' : 'CAO'} • {fps} FPS
            </span>
          </button>

          {netStats.transport !== 'local' && (
            <div
              className="ui-surface archive-tissue px-2.5 py-1.5 flex items-center gap-1.5 font-mono-spec text-[11px] font-bold"
              title={
                netStats.transport === 'p2p'
                  ? 'Kết nối P2P trực tiếp'
                  : 'Kết nối qua WSS Relay chống lag/tường lửa'
              }
            >
              <Wifi
                className="w-3.5 h-3.5"
                style={{
                  color:
                    netStats.pingMs > 220
                      ? '#B13A2E'
                      : netStats.pingMs > 120
                        ? '#B56226'
                        : '#56734D',
                }}
              />
              <span>
                {netStats.transport === 'p2p' ? 'P2P' : 'RELAY'}
                {netStats.pingMs > 0 ? ` ${netStats.pingMs}MS` : ` ${netStats.sendHz}HZ`}
              </span>
            </div>
          )}
        </div>

        {/* Center: Scoreboard Tissue Slip (un-notched, dead-center!) */}
        <div className="flex flex-col items-center gap-2 justify-self-center">
          {snapshot.mode === 'last_stand' ? (
            <div className="ui-surface archive-tissue px-4 py-2 flex items-center gap-3.5">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-base font-extrabold uppercase text-[#261D17] leading-none">
                  VÒNG
                </span>
                <span className="font-mono-spec text-lg font-bold text-[#0D0D0D] leading-none">
                  {String(snapshot.roundNumber).padStart(2, '0')}
                </span>
              </div>

              <div className="h-6 w-px bg-[#0D0D0D]/25" />

              <div className="font-mono-spec text-xl font-bold text-[#0D0D0D] leading-none">
                {timeStr}
              </div>

              <div className="h-6 w-px bg-[#0D0D0D]/25" />

              <div className="flex items-center gap-1.5">
                {snapshot.players.map((p) => {
                  const isMe = p.id === localId;
                  return (
                    <div
                      key={p.id}
                      title={`${p.name}${isMe ? ' (Bạn)' : ''} — ${p.wins} thắng`}
                      className={`relative px-2 py-1 rounded-[2px] border flex items-center gap-1 text-xs font-mono-spec font-bold ${
                        !p.alive
                          ? 'bg-[#EAE6DF] border-[#0D0D0D]/50 text-[#261D17] opacity-45 line-through'
                          : isMe
                            ? 'bg-[#0D0D0D] border-[#0D0D0D] text-[#F6F6F6] ring-2 ring-[#D07A3A]'
                            : 'bg-[#D07A3A]/55 border-[#0D0D0D] text-[#0D0D0D]'
                      }`}
                    >
                      <AnimalSilhouette species={p.species} className="w-5 h-4 shrink-0" />
                      <span>{p.wins}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="ui-surface archive-tissue px-4 py-2 flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-[2px] bg-[#B13A2E] text-[#F6F6F6] font-display text-sm font-extrabold uppercase tracking-wide">
                  ĐỘI ĐỎ
                </span>
                <span className="font-mono-spec text-2xl font-bold text-[#B13A2E] leading-none">
                  {snapshot.redScore}
                </span>
              </div>

              <div className="px-3 py-1 rounded-[2px] bg-[#0D0D0D] text-[#F6F6F6] font-mono-spec text-lg font-bold leading-none">
                {timeStr}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono-spec text-2xl font-bold text-[#4A6B8A] leading-none">
                  {snapshot.blueScore}
                </span>
                <span className="px-2 py-0.5 rounded-[2px] bg-[#4A6B8A] text-[#F6F6F6] font-display text-sm font-extrabold uppercase tracking-wide">
                  ĐỘI XANH
                </span>
              </div>
            </div>
          )}

          {/* Dynamic Hazard Alert Strips */}
          {snapshot.steamVentWarning && (
            <div className="ui-surface px-3.5 py-1.5 rounded-[2px] bg-[#B13A2E] text-[#F6F6F6] border border-[#0D0D0D] shadow-md font-display text-base font-extrabold uppercase tracking-wide flex items-center gap-1.5 animate-stamp">
              <Flame className="w-4 h-4" />
              VAN HƠI NƯỚC SẮP PHUN — TRÁNH XA
            </div>
          )}
          {snapshot.mapId === 'iceberg' &&
            snapshot.iceTiles.some((t) => t.state === 'shaking') && (
              <div className="ui-surface px-3.5 py-1.5 rounded-[2px] bg-[#4A6B8A] text-[#F6F6F6] border border-[#0D0D0D] shadow-md font-display text-base font-extrabold uppercase tracking-wide flex items-center gap-1.5 animate-stamp">
                <Snowflake className="w-4 h-4" />
                TẢNG BĂNG ĐỎ SẮP RƠI — CHẠY VÀO TRONG
              </div>
            )}
        </div>

        {/* Right grid balancer */}
        <div aria-hidden="true" />
      </div>

      {/* ACTIVE STRUGGLE / COUNTER-BREAKOUT PROMPT WHEN GRABBED */}
      {me && me.alive && me.grabbedById && snapshot.phase !== 'match_over' && (
        <div className="mt-4 mb-auto flex flex-col items-center animate-stamp">
          <div className="ui-surface archive-ink px-4 py-2.5 w-[320px] max-w-[92vw] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-lg font-extrabold uppercase tracking-wide text-[#D07A3A] leading-none">
                BỊ TÓM — PHẢN KHÁNG NGAY!
              </span>
              <span className="font-mono-spec text-xs font-bold text-[#F6F6F6]">
                {Math.round(me.struggle)}%
              </span>
            </div>
            <div className="relative h-3 rounded-[2px] bg-[#261D17] border border-[#F6F6F6]/40 overflow-hidden">
              <div
                className="h-full transition-all"
                style={{ width: `${me.struggle}%`, backgroundColor: '#D07A3A' }}
              />
            </div>
            <div className="text-[11px] font-bold text-[#F6F6F6]">
              Bấm liên tục{' '}
              <kbd className="font-mono-spec px-1 py-0.5 rounded-[2px] bg-[#D07A3A] text-[#0D0D0D]">
                SPACE
              </kbd>{' '}
              /{' '}
              <kbd className="font-mono-spec px-1 py-0.5 rounded-[2px] bg-[#F6F6F6] text-[#0D0D0D]">
                CHUỘT TRÁI
              </kbd>{' '}
              để vùng thoát &amp; phản đòn!
            </div>
          </div>
        </div>
      )}

      {/* UPPER-CENTER COUNTDOWN / ROUND STAMP (Un-notched & positioned clear of center player nametags) */}
      {snapshot.bannerText && snapshot.phase !== 'match_over' && !(me && me.alive && me.grabbedById) && (
        <div className="mt-5 mb-auto flex flex-col items-center text-center animate-stamp">
          <div className="inline-flex items-center gap-3 archive-ink px-5 py-2.5">
            <span className="font-display text-4xl md:text-5xl font-extrabold uppercase tracking-wide leading-none text-[#D07A3A]">
              {snapshot.bannerText}
            </span>
            {snapshot.bannerSubtext && (
              <>
                <span className="h-7 w-px bg-[#F6F6F6]/25" />
                <span className="font-display text-xl md:text-2xl font-bold uppercase tracking-wide text-[#F6F6F6] leading-none">
                  {snapshot.bannerSubtext}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* MATCH OVER COLLECTOR PODIUM OVERLAY */}
      {snapshot.phase === 'match_over' && (
        <div className="fixed inset-0 z-30 bg-[#0D0D0D]/68 backdrop-blur-[3px] flex items-center justify-center p-4 pointer-events-auto">
          <div className="ui-surface archive-board flex w-full max-w-lg overflow-hidden animate-stamp">
            <div className="flex-1 p-5 space-y-4">
              {/* Podium Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#0D0D0D]/30 pb-3">
                <div>
                  <h2 className="font-display text-3xl font-extrabold uppercase leading-[1.08] text-[#0D0D0D]">
                    {snapshot.mode === 'last_stand'
                      ? `VÔ ĐỊCH: ${sortedPlayers[0]?.name ?? ''}`
                      : snapshot.redScore > snapshot.blueScore
                        ? 'ĐỘI ĐỎ CHIẾN THẮNG'
                        : snapshot.blueScore > snapshot.redScore
                          ? 'ĐỘI XANH CHIẾN THẮNG'
                          : 'TRẬN ĐẤU HÒA'}
                  </h2>
                  <p className="text-xs font-bold text-[#1E1712] mt-1">
                    Bảng xếp hạng tổng kết trận đấu
                  </p>
                </div>
                <div className="w-11 h-11 rounded-[2px] bg-[#0D0D0D] text-[#D07A3A] flex items-center justify-center shrink-0">
                  <Trophy className="w-6 h-6" />
                </div>
              </div>

              {/* Ranked Archive Slips */}
              <div className="space-y-2 max-h-64 overflow-y-auto archive-scroll pr-1">
                {sortedPlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-3 py-2 rounded-[2px] border border-[#0D0D0D] ${
                      idx === 0 ? 'bg-[#F6F6F6] shadow-md' : 'bg-[#F6F6F6]/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`font-mono-spec text-xs font-bold w-7 h-7 rounded-[2px] flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-[#0D0D0D] text-[#F6F6F6]'
                            : 'bg-[#D07A3A]/50 text-[#0D0D0D] border border-[#0D0D0D]'
                        }`}
                      >
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <AnimalSilhouette
                        species={p.species}
                        className="w-8 h-7 shrink-0 text-[#0D0D0D]"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#0D0D0D] flex items-center gap-1.5 truncate">
                          <span className="truncate">{p.name}</span>
                          {p.team !== 'none' && (
                            <span
                              className={`font-mono-spec text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] text-[#F6F6F6] shrink-0 ${
                                p.team === 'red' ? 'bg-[#B13A2E]' : 'bg-[#4A6B8A]'
                              }`}
                            >
                              {p.team === 'red' ? 'ĐỎ' : 'XANH'}
                            </span>
                          )}
                        </div>
                        <div className="font-mono-spec text-[11px] font-semibold text-[#261D17]">
                          HẠ GỤC: {p.kos}
                        </div>
                      </div>
                    </div>

                    <div className="font-mono-spec text-base font-bold text-[#0D0D0D] flex items-center gap-1 shrink-0">
                      <Crown className="w-4 h-4 text-[#B56226]" />
                      {p.wins}
                    </div>
                  </div>
                ))}
              </div>

              {/* Podium Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#0D0D0D]/30">
                <button
                  onClick={onReturnLobby}
                  className="archive-btn archive-btn-tissue px-4 py-2.5 font-display text-lg font-bold uppercase tracking-wide cursor-pointer"
                >
                  {isHost ? 'Đổi Map / Về Phòng' : 'Rời Phòng'}
                </button>
                {isHost && (
                  <button
                    onClick={onRestartMatch}
                    className="archive-btn archive-btn-ink px-5 py-2.5 font-display text-lg font-bold uppercase tracking-wide flex items-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 text-[#D07A3A]" />
                    Chơi Lại Ngay
                  </button>
                )}
              </div>
            </div>

            <div className="swatch-column" aria-hidden="true">
              <span className="swatch-chip" style={{ backgroundColor: '#56734D' }} />
              <span className="swatch-chip" style={{ backgroundColor: '#4A6B8A' }} />
              <span className="swatch-chip" style={{ backgroundColor: '#6B4D8E' }} />
              <span className="swatch-chip" style={{ backgroundColor: '#B13A2E' }} />
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM BAR */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom Left: Local Player Tag / Spectator Sabotage (un-notched, thickened h-3 gauges!) */}
        {me && (
          <div className="ui-surface flex overflow-hidden min-w-[304px] max-w-[372px]">
            {me.alive ? (
              <div className="archive-tissue flex w-full overflow-hidden">
                <div className="flex-1 px-3.5 py-3 space-y-2.5 min-w-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-9 rounded-[2px] bg-[#D07A3A]/35 border border-[#0D0D0D] flex items-center justify-center shrink-0">
                      <AnimalSilhouette species={me.species} className="w-8 h-7 text-[#0D0D0D]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-xl font-extrabold uppercase leading-[1.08] text-[#0D0D0D] truncate">
                          {me.name}
                        </span>
                        {me.exhaustedTimer > 0 && (
                          <span className="font-mono-spec text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#B13A2E] text-[#F6F6F6]">
                            MỆT
                          </span>
                        )}
                        {me.koTimer > 0 && (
                          <span className="font-mono-spec text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#0D0D0D] text-[#D07A3A]">
                            CHOÁNG • SPACE
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] font-semibold text-[#261D17] mt-0.5 flex items-center gap-1.5 truncate">
                        {me.grabbedById ? (
                          <span className="truncate font-extrabold text-[#B13A2E]">
                            Bị kéo đi! Bấm liên tục SPACE / LMB để phản đòn!
                          </span>
                        ) : me.grabbedTargetId ? (
                          <>
                            <Hand className="w-3.5 h-3.5 shrink-0 text-[#B56226]" />
                            <span className="truncate">Đang ôm — LMB / Q để ném</span>
                          </>
                        ) : me.heldWeaponType ? (
                          <>
                            <WeaponGlyph
                              type={me.heldWeaponType}
                              className="w-3.5 h-3.5 shrink-0 text-[#0D0D0D]"
                            />
                            <span className="truncate">
                              {WEAPON_INFO[me.heldWeaponType].label} (
                              <span className="font-mono-spec">{me.heldWeaponAmmo}</span>) —{' '}
                              {WEAPON_INFO[me.heldWeaponType].hint}
                            </span>
                          </>
                        ) : (
                          <span className="truncate">Chạm vũ khí hoặc kẹo để tự nhặt</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* HP (Health) Primary Combat Gauge */}
                  <div className="pt-2 border-t border-[#0D0D0D]/20 space-y-2">
                    <div>
                      <div className="flex justify-between font-mono-spec text-[10px] font-bold text-[#0D0D0D] mb-1">
                        <span>MÁU (HP)</span>
                        <span>{Math.round(me.hp)} / 100</span>
                      </div>
                      <div className="relative h-3 rounded-[2px] bg-[#EAE6DF] border border-[#0D0D0D] overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${me.hp}%`,
                            backgroundColor:
                              me.hp <= 30 ? '#B13A2E' : me.hp <= 60 ? '#D07A3A' : '#56734D',
                          }}
                        />
                        <div className="pointer-events-none absolute inset-0 grid grid-cols-4 divide-x divide-[#0D0D0D]/20">
                          <span />
                          <span />
                          <span />
                          <span />
                        </div>
                      </div>
                    </div>

                    {/* Thickened h-3 Stamina & KO Precision Bars */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <div className="flex justify-between font-mono-spec text-[10px] font-bold text-[#0D0D0D] mb-1">
                          <span>THỂ LỰC</span>
                          <span>{Math.round(me.stamina)}%</span>
                        </div>
                        <div className="relative h-2.5 rounded-[2px] bg-[#EAE6DF] border border-[#0D0D0D] overflow-hidden">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${me.stamina}%`,
                              backgroundColor:
                                me.exhaustedTimer > 0
                                  ? '#B13A2E'
                                  : me.stamina < 25
                                    ? '#D07A3A'
                                    : '#4A6B8A',
                            }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between font-mono-spec text-[10px] font-bold text-[#0D0D0D] mb-1">
                          <span>CHOÁNG KO</span>
                          <span>{Math.round(me.koDamage)}%</span>
                        </div>
                        <div className="relative h-2.5 rounded-[2px] bg-[#EAE6DF] border border-[#0D0D0D] overflow-hidden">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${me.koDamage}%`,
                              backgroundColor: '#B13A2E',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="swatch-column" aria-hidden="true">
                  {myMeta.swatches.map((hex, i) => (
                    <span key={i} className="swatch-chip" style={{ backgroundColor: hex }} />
                  ))}
                </div>
              </div>
            ) : snapshot.mode === 'last_stand' ? (
              <div className="archive-board flex w-full overflow-hidden">
                <div className="flex items-center gap-3 px-3.5 py-3">
                  <div className="w-10 h-10 rounded-[2px] bg-[#0D0D0D] text-[#D07A3A] flex items-center justify-center shrink-0">
                    <Skull className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-display text-lg font-extrabold uppercase leading-[1.08] text-[#0D0D0D]">
                      KHÁN GIẢ PHÁ RỐI
                    </div>
                    <div className="text-[11px] font-bold text-[#1E1712] mt-1 leading-snug">
                      WASD di tâm • SPACE / LMB ném bom phá
                      <span className="font-mono-spec ml-1.5 px-1.5 py-0.5 rounded-[2px] bg-[#0D0D0D] text-[#F6F6F6] text-[10px]">
                        {me.specCooldown > 0 ? `${me.specCooldown.toFixed(1)}S` : 'SẴN SÀNG'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="archive-tissue px-4 py-3 font-mono-spec text-xs font-bold text-[#0D0D0D]">
                HỒI SINH SAU {Math.ceil(me.respawnTimer)}S...
              </div>
            )}
          </div>
        )}

        {/* Bottom Right: Compact Ink Controls Legend (100% Vietnamese!) */}
        <div className="ui-surface hidden lg:flex items-center gap-2.5 archive-ink px-3.5 py-2 text-[11px] font-semibold">
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-[2px] bg-[#D07A3A] text-[#0D0D0D] font-bold">
              RMB / WASD
            </kbd>{' '}
            Chạy
          </span>
          <span className="text-[#F6F6F6]/30">/</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-[2px] bg-[#F6F6F6]/15 text-[#F6F6F6]">
              LMB / Q
            </kbd>{' '}
            Đấm
          </span>
          <span className="text-[#F6F6F6]/30">/</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-[2px] bg-[#F6F6F6]/15 text-[#F6F6F6]">
              Shift
            </kbd>{' '}
            Húc
          </span>
          <span className="text-[#F6F6F6]/30">/</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-[2px] bg-[#F6F6F6]/15 text-[#F6F6F6]">
              E / K
            </kbd>{' '}
            Kéo (choáng)
          </span>
          <span className="text-[#F6F6F6]/30">/</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-[2px] bg-[#F6F6F6]/15 text-[#F6F6F6]">
              Space
            </kbd>{' '}
            Nhảy
          </span>
          <span className="text-[#F6F6F6]/30">/</span>
          <span>
            <kbd className="font-mono-spec px-1.5 py-0.5 rounded-[2px] bg-[#F6F6F6]/15 text-[#F6F6F6]">
              Lăn chuột
            </kbd>{' '}
            Zoom
          </span>
        </div>
      </div>
    </div>
  );
};
