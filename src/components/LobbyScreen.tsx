import React, { useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Gauge,
  Link2,
  LogOut,
  Play,
  Shield,
  Snowflake,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ANIMALS,
  AnimalSpecies,
  LobbyPlayer,
  MAPS,
  MapId,
  RoomSettings,
  TeamId,
} from '../game/types';
import { QualityLevel } from '../game/renderer';
import { ANIMAL_THEME, AnimalPortrait } from './AnimalIcons';

interface MapVisualTheme {
  gradient: string;
  accent: string;
  softBg: string;
  badgeText: string;
  icon: React.ReactNode;
}

const MAP_VISUALS: Record<MapId, MapVisualTheme> = {
  submarine: {
    gradient: 'linear-gradient(135deg, #0EA5E9 0%, #F59E0B 100%)',
    accent: '#0284C7',
    softBg: '#F0F9FF',
    badgeText: '#075985',
    icon: <Anchor className="w-4 h-4 text-white" />,
  },
  iceberg: {
    gradient: 'linear-gradient(135deg, #38BDF8 0%, #6366F1 100%)',
    accent: '#2563EB',
    softBg: '#EFF6FF',
    badgeText: '#1E40AF',
    icon: <Snowflake className="w-4 h-4 text-white" />,
  },
  gummy_heist: {
    gradient: 'linear-gradient(135deg, #F472B6 0%, #8B5CF6 100%)',
    accent: '#DB2777',
    softBg: '#FDF2F8',
    badgeText: '#9D174D',
    icon: <Sparkles className="w-4 h-4 text-white" />,
  },
  beast_ball: {
    gradient: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
    accent: '#059669',
    softBg: '#ECFDF5',
    badgeText: '#065F46',
    icon: <Trophy className="w-4 h-4 text-white" />,
  },
};

interface LobbyScreenProps {
  inRoom: boolean;
  isHost: boolean;
  roomCode: string;
  localId: string;
  players: LobbyPlayer[];
  settings: RoomSettings;
  status: 'idle' | 'connecting' | 'connected' | 'error';
  statusMsg: string;
  muted: boolean;
  quality: QualityLevel;
  initialJoinCode: string;
  localName: string;
  localSpecies: AnimalSpecies;
  onChangeLocalPreview: (name: string, species: AnimalSpecies) => void;
  onToggleMute: () => void;
  onToggleQuality: () => void;
  onCreateOnline: (name: string, species: AnimalSpecies) => void;
  onJoinOnline: (code: string, name: string, species: AnimalSpecies) => void;
  onStartSolo: (name: string, species: AnimalSpecies) => void;
  onUpdateProfile: (patch: { name?: string; species?: AnimalSpecies; team?: TeamId }) => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  inRoom,
  isHost,
  roomCode,
  localId,
  players,
  settings,
  status,
  statusMsg,
  muted,
  quality,
  initialJoinCode,
  localName,
  localSpecies,
  onChangeLocalPreview,
  onToggleMute,
  onToggleQuality,
  onCreateOnline,
  onJoinOnline,
  onStartSolo,
  onUpdateProfile,
  onUpdateSettings,
  onStartMatch,
  onLeaveRoom,
}) => {
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  const selectedMap = MAPS.find((m) => m.id === settings.mapId) ?? MAPS[0];
  const isTeamMap = selectedMap.mode !== 'last_stand';
  const me = players.find((p) => p.id === localId);
  const activeSpecies = me?.species ?? localSpecies;
  const activeAnimal = ANIMALS.find((a) => a.id === activeSpecies) ?? ANIMALS[0];
  const theme = ANIMAL_THEME[activeSpecies];

  const handleNameChange = (v: string) => {
    localStorage.setItem('fb3d_name', v);
    onChangeLocalPreview(v, localSpecies);
    if (inRoom) onUpdateProfile({ name: v });
  };

  const handleSpeciesPick = (sp: AnimalSpecies) => {
    onChangeLocalPreview(localName, sp);
    if (inRoom) onUpdateProfile({ species: sp });
  };

  const copyCode = () => {
    navigator.clipboard.writeText(roomCode).catch(() => {});
    setCopied('code');
    setTimeout(() => setCopied(null), 1800);
  };

  const copyInviteLink = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied('link');
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col md:flex-row justify-between p-3 md:p-6 gap-3 md:gap-5 overflow-hidden"
      style={
        {
          '--hero-accent': theme.accent,
          '--hero-deep': theme.deep,
          '--hero-soft': theme.soft,
          '--hero-glow': theme.glow,
        } as React.CSSProperties
      }
    >
      {/* LEFT / CENTER STAGE OVERLAY: Wide-open sunlit 3D Hero Plushie showcase */}
      <div className="flex flex-col justify-between items-start min-w-0 flex-1">
        {/* Top Floating Brand Emblem + Sleek Utility Pills */}
        <div className="w-full flex flex-wrap items-center justify-between md:justify-start gap-2.5 pointer-events-auto">
          {/* Sculptural Floating Party Emblem (no heavy opaque box blocking the sky!) */}
          <div className="ui-surface flex items-center gap-2.5 md:gap-3.5 min-w-0">
            <div
              className="w-11 h-11 md:w-14 md:h-14 rounded-2xl flex items-center justify-center shrink-0 border-2 border-white shadow-lg transition-colors duration-300"
              style={{
                background: `linear-gradient(145deg, ${theme.accent} 0%, ${theme.deep} 100%)`,
                boxShadow: `0 10px 24px ${theme.glow}`,
              }}
            >
              <AnimalPortrait species={activeSpecies} className="w-9 h-9 md:w-12 md:h-12 drop-shadow-sm" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-[26px] sm:text-[32px] md:text-[42px] font-extrabold uppercase tracking-tight leading-[0.96] party-logo-text truncate">
                FLUFFY BRAWL 3D
              </h1>
              <div className="hidden sm:inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full bg-slate-900/55 backdrop-blur-md border border-white/25 text-[11px] font-bold text-white shadow-sm">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: theme.accent }}
                />
                <span>Chạy thử tự do bằng Chuột Phải hoặc WASD</span>
              </div>
            </div>
          </div>

          {/* Utility Pills */}
          <div className="flex items-center gap-1.5 md:ml-2 shrink-0">
            <button
              onClick={() => setPanelCollapsed((v) => !v)}
              className="ui-surface party-btn party-pill px-2.5 md:px-3.5 py-1.5 md:py-2 text-xs font-extrabold flex items-center gap-1 cursor-pointer text-slate-800"
            >
              {panelCollapsed ? (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Mở Bảng</span>
                </>
              ) : (
                <>
                  <ChevronRight className="w-4 h-4" />
                  <span className="hidden sm:inline">Thu gọn</span>
                </>
              )}
            </button>

            <button
              onClick={onToggleQuality}
              className="ui-surface party-btn party-pill px-2.5 md:px-3 py-1.5 md:py-2 text-xs font-extrabold flex items-center gap-1 cursor-pointer text-slate-800"
              title="Chuyển mức đồ họa"
            >
              <Gauge className="w-3.5 h-3.5" style={{ color: theme.deep }} />
              <span className="hidden sm:inline">
                {quality === 'fast' ? 'Siêu mượt' : 'Đồ họa Cao'}
              </span>
              <span className="sm:hidden">{quality === 'fast' ? 'Mượt' : 'Cao'}</span>
            </button>

            <button
              onClick={onToggleMute}
              className="ui-surface party-btn party-pill p-1.5 md:p-2 cursor-pointer text-slate-800"
              title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {inRoom && (
              <button
                onClick={onLeaveRoom}
                className="ui-surface party-btn party-btn-danger rounded-full px-2.5 md:px-3.5 py-1.5 md:py-2 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Rời</span>
              </button>
            )}
          </div>
        </div>

        {/* Bottom-Left Stage Controls: Character Showcase Dock (Desktop) + Controls Legend */}
        <div className="hidden md:flex flex-col items-start gap-2.5 max-w-full">
          {panelCollapsed && inRoom && isHost && (
            <button
              onClick={onStartMatch}
              disabled={players.length + settings.botCount < 2}
              className="ui-surface pointer-events-auto party-btn party-btn-hero btn-sheen px-6 py-3 font-display text-2xl font-extrabold uppercase tracking-wide flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              Bắt đầu chiến!
            </button>
          )}

          {/* Horizontal Sculpted 6-Plushie Showcase Dock */}
          <div className="ui-surface pointer-events-auto party-panel px-2.5 pt-2.5 pb-2 flex items-center gap-2">
            {ANIMALS.map((a) => {
              const active = activeSpecies === a.id;
              const aTheme = ANIMAL_THEME[a.id];
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleSpeciesPick(a.id)}
                  aria-pressed={active}
                  title={`${a.name} — ${a.tagline}`}
                  className={`plush-tile px-2.5 py-2 flex flex-col items-center gap-1 min-w-[76px] cursor-pointer border-2 ${
                    active ? 'plush-tile-active' : 'bg-white/65 border-transparent hover:bg-white'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: aTheme.soft,
                          borderColor: aTheme.accent,
                          boxShadow: `0 10px 24px ${aTheme.glow}`,
                        }
                      : undefined
                  }
                >
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center transition-transform"
                    style={{
                      backgroundColor: active ? '#FFFFFF' : aTheme.soft,
                    }}
                  >
                    <AnimalPortrait species={a.id} className="w-11 h-11" />
                  </div>
                  <span
                    className="font-display text-[13px] font-extrabold leading-none truncate max-w-[74px]"
                    style={{ color: active ? aTheme.badgeText : '#334155' }}
                  >
                    {a.name.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sleek Translucent Broadcast Keycap Bar */}
          <div className="ui-surface party-hud-dark px-4 py-2 rounded-full flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-100">
            <span className="flex items-center gap-1.5">
              <kbd
                className="font-mono-spec px-1.5 py-0.5 rounded-md text-[10px] font-bold text-slate-950"
                style={{ backgroundColor: theme.accent }}
              >
                RMB / WASD
              </kbd>
              <span>Chạy</span>
            </span>
            <span className="text-white/25">•</span>
            <span className="flex items-center gap-1.5">
              <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white text-[10px] font-bold">
                LMB / Q
              </kbd>
              <span>Đấm &amp; Ném</span>
            </span>
            <span className="text-white/25">•</span>
            <span className="flex items-center gap-1.5">
              <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white text-[10px] font-bold">
                Shift
              </kbd>
              <span>Húc</span>
            </span>
            <span className="text-white/25">•</span>
            <span className="flex items-center gap-1.5">
              <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white text-[10px] font-bold">
                E / K
              </kbd>
              <span>Kéo (khi choáng)</span>
            </span>
            <span className="text-white/25">•</span>
            <span className="flex items-center gap-1.5">
              <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white text-[10px] font-bold">
                Space
              </kbd>
              <span>Nhảy</span>
            </span>
            <span className="text-white/25">•</span>
            <span className="flex items-center gap-1.5">
              <kbd className="font-mono-spec px-1.5 py-0.5 rounded-md bg-white/15 text-white text-[10px] font-bold">
                Lăn chuột
              </kbd>
              <span>Zoom</span>
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT FLOATING PLAY HUB / ROOM STAGING PANEL */}
      {!panelCollapsed ? (
        <aside className="w-full max-w-full md:w-[378px] min-w-0 max-h-[58vh] md:max-h-full flex flex-col justify-end md:justify-center gap-2.5 pointer-events-auto animate-party-in shrink-0">
          {!inRoom ? (
            /* HOME PLAY HUB */
            <div className="ui-surface party-panel p-4 md:p-5 flex flex-col gap-3.5 overflow-y-auto party-scroll">
              {/* Active Mascot Spotlight + Name Input */}
              <div
                className="rounded-2xl p-3 border flex items-center gap-3 transition-colors duration-300"
                style={{
                  backgroundColor: theme.soft,
                  borderColor: `${theme.accent}55`,
                }}
              >
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0 animate-float-slow">
                  <AnimalPortrait species={activeSpecies} className="w-12 h-12" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      className="font-display text-2xl font-extrabold leading-none truncate"
                      style={{ color: theme.badgeText }}
                    >
                      {activeAnimal.name}
                    </h2>
                    <span
                      className="font-mono-spec text-[10px] font-bold px-2 py-0.5 rounded-full bg-white shrink-0 border"
                      style={{ color: theme.badgeText, borderColor: `${theme.accent}66` }}
                    >
                      2–8 NGƯỜI
                    </span>
                  </div>
                  <p
                    className="text-[11px] font-bold mt-0.5 truncate"
                    style={{ color: theme.badgeText, opacity: 0.85 }}
                  >
                    {activeAnimal.tagline}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <label htmlFor="fb-player-name" className="sr-only">
                      Tên thú bông của bạn
                    </label>
                    <input
                      id="fb-player-name"
                      value={localName}
                      onChange={(e) => handleNameChange(e.target.value)}
                      maxLength={14}
                      placeholder="Đặt tên thú bông..."
                      className="party-input w-full min-w-0 px-3 py-1.5 text-xs font-extrabold"
                    />
                  </div>
                </div>
              </div>

              {/* Mobile-Only Compact Horizontal Character Strip (Desktop uses bottom Showcase Dock) */}
              <div className="grid grid-cols-6 gap-1.5 md:hidden">
                {ANIMALS.map((a) => {
                  const picked = activeSpecies === a.id;
                  const aTheme = ANIMAL_THEME[a.id];
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handleSpeciesPick(a.id)}
                      aria-label={a.name}
                      aria-pressed={picked}
                      className="rounded-xl p-1 flex items-center justify-center border-2 cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: picked ? aTheme.soft : '#F8FAFC',
                        borderColor: picked ? aTheme.accent : 'rgba(15,23,42,0.1)',
                      }}
                    >
                      <AnimalPortrait species={a.id} className="w-8 h-8" />
                    </button>
                  );
                })}
              </div>

              {/* Primary Hero CTA: Create Online Room */}
              <button
                onClick={() => onCreateOnline(localName, localSpecies)}
                disabled={status === 'connecting'}
                className="party-btn party-btn-hero btn-sheen w-full py-3.5 px-5 flex items-center justify-between cursor-pointer"
              >
                <span className="font-display text-[22px] font-extrabold uppercase tracking-wide flex items-center gap-2.5 leading-none">
                  <Crown className="w-5 h-5 shrink-0" />
                  <span>Tạo Phòng Online</span>
                </span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </button>

              {/* Join Room by Code or Invite Link */}
              <div className="space-y-1.5">
                <label
                  htmlFor="fb-room-code"
                  className="text-[11px] font-extrabold text-slate-600 flex items-center gap-1.5 px-0.5"
                >
                  <Users className="w-3.5 h-3.5" style={{ color: theme.deep }} />
                  <span>Hoặc vào phòng bạn bè bằng mã / link mời</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="fb-room-code"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && joinCode.trim() && status !== 'connecting') {
                        onJoinOnline(joinCode, localName, localSpecies);
                      }
                    }}
                    placeholder="K7M2 hoặc dán link..."
                    className="party-input font-mono-spec flex-1 min-w-0 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider"
                  />
                  <button
                    onClick={() => onJoinOnline(joinCode, localName, localSpecies)}
                    disabled={!joinCode.trim() || status === 'connecting'}
                    className="party-btn party-btn-navy px-4 py-2.5 font-display text-base font-extrabold uppercase tracking-wide cursor-pointer shrink-0"
                  >
                    {status === 'connecting' ? '...' : 'Vào'}
                  </button>
                </div>
              </div>

              {statusMsg && (
                <div
                  className={`text-xs font-bold px-3.5 py-2 rounded-xl border ${
                    status === 'error'
                      ? 'bg-rose-50 text-rose-800 border-rose-300'
                      : 'bg-sky-50 text-sky-900 border-sky-300'
                  }`}
                >
                  {statusMsg}
                </div>
              )}

              {/* Divider */}
              <div className="flex items-center gap-2.5 py-0.5">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-bold text-slate-500">Chơi liền tay</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              {/* Solo Bot Quick Launch */}
              <button
                onClick={() => onStartSolo(localName, localSpecies)}
                className="party-btn party-btn-emerald w-full py-3 px-5 flex items-center justify-between cursor-pointer"
              >
                <span className="font-display text-xl font-extrabold uppercase tracking-wide flex items-center gap-2.5 leading-none">
                  <Bot className="w-5 h-5 shrink-0" />
                  <span>Chơi Nhanh Với Bot</span>
                </span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </button>
            </div>
          ) : (
            /* IN-ROOM LOBBY STAGING RAIL */
            <div className="flex flex-col gap-2.5 h-full max-h-full min-h-0">
              {/* ROOM TICKET HEADER */}
              <div className="ui-surface party-hud-dark px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-300 leading-none">
                    Mã phòng trận đấu
                  </div>
                  <div
                    className="font-mono-spec text-2xl md:text-3xl font-extrabold tracking-[0.2em] leading-none mt-1"
                    style={{ color: theme.accent }}
                  >
                    {roomCode}
                  </div>
                </div>
                {roomCode !== 'SOLO' && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={copyCode}
                      className="party-btn party-btn-porcelain px-2.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      {copied === 'code' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copied === 'code' ? 'Đã chép' : 'Mã'}</span>
                    </button>
                    <button
                      onClick={copyInviteLink}
                      className="party-btn party-btn-hero px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      {copied === 'link' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                      <span>{copied === 'link' ? 'Đã chép' : 'Link Mời'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* MIDDLE SCROLLABLE AREA: Roster + 4 Vibrant Arena Cards */}
              <div className="flex-1 min-h-0 overflow-y-auto party-scroll space-y-2.5 pr-0.5">
                {/* Roster Porcelain Card */}
                <div className="ui-surface party-panel p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-extrabold uppercase leading-none text-slate-900">
                      Danh sách thú ({players.length}/8)
                    </h2>
                    {isTeamMap && me && (
                      <div className="flex items-center gap-1 text-[11px] font-extrabold">
                        <button
                          onClick={() => onUpdateProfile({ team: 'red' })}
                          className={`px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                            me.team === 'red'
                              ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-rose-50'
                          }`}
                        >
                          ĐỎ
                        </button>
                        <button
                          onClick={() => onUpdateProfile({ team: 'blue' })}
                          className={`px-2.5 py-1 rounded-full border cursor-pointer transition-colors ${
                            me.team === 'blue'
                              ? 'bg-sky-600 text-white border-sky-700 shadow-sm'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-sky-50'
                          }`}
                        >
                          XANH
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Player Rows (flat list inside porcelain panel — no nested cards!) */}
                  <div className="divide-y divide-slate-200/80 border-t border-b border-slate-200/80 max-h-28 overflow-y-auto party-scroll">
                    {players.map((p) => {
                      const pTheme = ANIMAL_THEME[p.species];
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between py-1.5 px-1 gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                              style={{ backgroundColor: pTheme.soft }}
                            >
                              <AnimalPortrait species={p.species} className="w-6 h-6" />
                            </div>
                            <span className="font-bold text-xs text-slate-900 truncate">
                              {p.name}
                            </span>
                            {p.id === localId && (
                              <span
                                className="font-mono-spec text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white shrink-0"
                                style={{ backgroundColor: pTheme.deep }}
                              >
                                BẠN
                              </span>
                            )}
                            {p.isHost && (
                              <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            )}
                          </div>
                          {isTeamMap && (
                            <span
                              className={`font-mono-spec text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0 ${
                                p.team === 'blue' ? 'bg-sky-600' : 'bg-rose-600'
                              }`}
                            >
                              {p.team === 'blue' ? 'XANH' : 'ĐỎ'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                    {settings.botCount > 0 && (
                      <div className="flex items-center justify-between py-1.5 px-1 text-xs font-bold text-emerald-800">
                        <span className="flex items-center gap-1.5">
                          <Bot className="w-3.5 h-3.5 text-emerald-600" />+ {settings.botCount} Bot AI
                        </span>
                        <span className="font-mono-spec text-[11px]">
                          TỔNG {Math.min(8, players.length + settings.botCount)}/8
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Mobile Quick Animal Picker inside Room Roster */}
                  <div className="grid grid-cols-6 gap-1.5 md:hidden pt-1">
                    {ANIMALS.map((a) => {
                      const picked = activeSpecies === a.id;
                      const aTheme = ANIMAL_THEME[a.id];
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => handleSpeciesPick(a.id)}
                          aria-label={a.name}
                          className="py-1 rounded-xl border-2 flex items-center justify-center cursor-pointer"
                          style={{
                            backgroundColor: picked ? aTheme.soft : '#F8FAFC',
                            borderColor: picked ? aTheme.accent : 'rgba(15,23,42,0.1)',
                          }}
                        >
                          <AnimalPortrait species={a.id} className="w-7 h-7" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4 Vibrant Themed Arena Cards */}
                <div className="ui-surface party-panel p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-extrabold uppercase leading-none text-slate-900">
                      Chọn đấu trường
                    </h3>
                    {!isHost && (
                      <span className="text-[11px] font-bold text-slate-500">
                        Chủ phòng chọn
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-slate-200/75 border-t border-slate-200/75">
                    {MAPS.map((m) => {
                      const active = settings.mapId === m.id;
                      const vis = MAP_VISUALS[m.id];
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ mapId: m.id as MapId })}
                          className={`w-full text-left px-2.5 py-2.5 transition-colors flex items-start gap-3 first:mt-1 ${
                            active ? 'rounded-2xl' : 'hover:bg-slate-50/90 rounded-xl'
                          } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                          style={{
                            backgroundColor: active ? vis.softBg : undefined,
                            boxShadow: active ? `inset 0 0 0 1.5px ${vis.accent}` : undefined,
                          }}
                        >
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-sm mt-0.5"
                            style={{ background: vis.gradient }}
                          >
                            {vis.icon}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="font-display text-lg font-extrabold leading-tight truncate"
                                style={{ color: active ? vis.badgeText : '#0F172A' }}
                              >
                                {m.name}
                              </span>
                              <span
                                className={`font-mono-spec text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0 ${
                                  m.mode === 'last_stand' ? 'bg-slate-800' : 'bg-sky-600'
                                }`}
                              >
                                {m.mode === 'last_stand' ? 'ĐỘC LẬP' : 'TEAM'}
                              </span>
                            </div>
                            <p
                              className="text-[11px] font-semibold mt-0.5 leading-snug"
                              style={{ color: active ? vis.badgeText : '#475569' }}
                            >
                              {m.description}
                            </p>
                            {active && (
                              <div
                                className="mt-2 pt-1.5 border-t flex items-start gap-1.5 text-[11px] font-bold"
                                style={{
                                  borderColor: `${vis.accent}33`,
                                  color: vis.badgeText,
                                }}
                              >
                                <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>{m.tacticalTip}</span>
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* PINNED BOTTOM SETTINGS & LAUNCH BAR */}
              <div className="shrink-0 space-y-2">
                <div className="ui-surface party-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase text-slate-700">
                      Bot AI:
                    </span>
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ botCount: n })}
                        className={`font-mono-spec w-7 h-7 rounded-lg text-xs font-extrabold transition-colors ${
                          settings.botCount === n
                            ? 'text-white shadow-sm'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                        style={
                          settings.botCount === n
                            ? { backgroundColor: theme.deep }
                            : undefined
                        }
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  {selectedMap.mode === 'last_stand' && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-extrabold uppercase text-slate-700">
                        Vòng:
                      </span>
                      {[1, 2, 3].map((w) => (
                        <button
                          key={w}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ targetWins: w })}
                          className={`font-mono-spec w-7 h-7 rounded-lg text-xs font-extrabold transition-colors ${
                            settings.targetWins === w
                              ? 'text-white shadow-sm'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                          style={
                            settings.targetWins === w
                              ? { backgroundColor: theme.deep }
                              : undefined
                          }
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {isHost ? (
                  <button
                    onClick={onStartMatch}
                    disabled={players.length + settings.botCount < 2}
                    className="ui-surface party-btn party-btn-hero btn-sheen w-full px-5 py-3.5 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-display text-2xl font-extrabold uppercase tracking-wide flex items-center gap-2.5 leading-none">
                      <Play className="w-5 h-5 fill-current" />
                      <span>Bắt đầu chiến!</span>
                    </span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                ) : (
                  <div className="ui-surface party-panel w-full px-4 py-3 text-center text-xs font-extrabold text-slate-700">
                    Đang chờ chủ phòng bấm Bắt đầu...
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      ) : (
        /* COLLAPSED PULL-TAB ON RIGHT EDGE */
        <div className="flex items-center justify-end pointer-events-auto">
          <button
            onClick={() => setPanelCollapsed(false)}
            className="ui-surface party-btn party-panel px-3 py-4 flex flex-col items-center gap-2 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" style={{ color: theme.deep }} />
            <span className="font-display text-base font-extrabold uppercase tracking-wider text-slate-900 [writing-mode:vertical-rl]">
              {inRoom ? `PHÒNG ${roomCode}` : 'MỞ BẢNG'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
