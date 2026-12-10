import React, { useState } from 'react';
import {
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
import { ANIMAL_ARCHIVE_META, AnimalSilhouette } from './AnimalIcons';

const MAP_SWATCHES: Record<MapId, [string, string, string, string]> = {
  submarine: ['#D07A3A', '#4A6B8A', '#B13A2E', '#0D0D0D'],
  iceberg: ['#4A6B8A', '#F6F6F6', '#38BDF8', '#56734D'],
  gummy_heist: ['#B13A2E', '#6B4D8E', '#D07A3A', '#F6F6F6'],
  beast_ball: ['#56734D', '#D07A3A', '#4A6B8A', '#B13A2E'],
};

const MAP_CODES: Record<MapId, string> = {
  submarine: 'SÀN 01',
  iceberg: 'SÀN 02',
  gummy_heist: 'SÀN 03',
  beast_ball: 'SÀN 04',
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
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col md:flex-row justify-between p-3 md:p-5 gap-2.5 md:gap-4">
      {/* LEFT / CENTER STAGE OVERLAY: Keeps live 3D arena open on Desktop (~70%) AND Mobile (top ~42%) */}
      <div className="flex flex-col justify-between items-start min-w-0 flex-1">
        {/* Top-Left Brand Plaque & Utility Controls (NO box-notch on header chrome!) */}
        <div className="w-full md:w-auto flex flex-wrap items-start justify-between md:justify-start gap-2 pointer-events-auto">
          <div className="ui-surface archive-board flex overflow-hidden max-w-full">
            <div className="px-3 py-2 md:px-4 md:py-2.5 flex items-center gap-3">
              <div className="w-10 h-10 md:w-11 md:h-11 bg-[#0D0D0D] text-[#F6F6F6] rounded-[2px] flex items-center justify-center shrink-0">
                <AnimalSilhouette species={activeSpecies} className="w-8 h-8" />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-[26px] md:text-[36px] font-extrabold uppercase tracking-[0.02em] leading-[1.04] text-[#0D0D0D] truncate">
                  FLUFFY BRAWL 3D
                </h1>
                <p className="text-[11px] font-bold text-[#1E1712] mt-0.5 leading-tight truncate">
                  Chạy thử trực tiếp trên sàn 3D trong khi chờ phòng
                </p>
              </div>
            </div>
            <div className="swatch-column" aria-hidden="true">
              <span className="swatch-chip" style={{ backgroundColor: '#56734D' }} />
              <span className="swatch-chip" style={{ backgroundColor: '#4A6B8A' }} />
              <span className="swatch-chip" style={{ backgroundColor: '#6B4D8E' }} />
              <span className="swatch-chip" style={{ backgroundColor: '#B13A2E' }} />
            </div>
          </div>

          {/* Utility Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              onClick={() => setPanelCollapsed((v) => !v)}
              className="ui-surface archive-btn archive-btn-tissue px-2.5 md:px-3 py-1.5 md:py-2 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              {panelCollapsed ? (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  Mở Tủ Hộp
                </>
              ) : (
                <>
                  <ChevronRight className="w-4 h-4" />
                  Thu gọn
                </>
              )}
            </button>

            <button
              onClick={onToggleQuality}
              className="ui-surface archive-btn archive-btn-tissue px-2.5 md:px-3 py-1.5 md:py-2 text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="Chuyển mức đồ họa"
            >
              <Gauge className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {quality === 'fast' ? 'Siêu mượt' : 'Đồ họa Cao'}
              </span>
              <span className="sm:hidden">{quality === 'fast' ? 'Mượt' : 'Cao'}</span>
            </button>

            <button
              onClick={onToggleMute}
              className="ui-surface archive-btn archive-btn-tissue p-1.5 md:p-2 cursor-pointer"
              title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {inRoom && (
              <button
                onClick={onLeaveRoom}
                className="ui-surface archive-btn bg-[#B13A2E] text-[#F6F6F6] hover:bg-[#962E24] px-2.5 md:px-3 py-1.5 md:py-2 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Rời
              </button>
            )}
          </div>
        </div>

        {/* Bottom-Left Controls Slip & Collapsed Quick-Start */}
        <div className="flex flex-col items-start gap-2 max-w-full">
          {panelCollapsed && inRoom && isHost && (
            <button
              onClick={onStartMatch}
              disabled={players.length + settings.botCount < 2}
              className="ui-surface pointer-events-auto archive-btn archive-btn-ink px-5 py-2.5 font-display text-xl font-extrabold uppercase tracking-wide flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current text-[#D07A3A]" />
              Bắt đầu chiến
            </button>
          )}

          <div className="ui-surface archive-tissue px-3.5 py-2 hidden md:flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#0D0D0D]">
            <span>
              <kbd className="font-mono-spec px-1.5 py-0.5 bg-[#0D0D0D] text-[#F6F6F6] rounded-[2px] text-[10px]">
                RMB / WASD
              </kbd>{' '}
              Chạy
            </span>
            <span className="text-[#0D0D0D]/30">/</span>
            <span>
              <kbd className="font-mono-spec px-1.5 py-0.5 bg-[#0D0D0D] text-[#F6F6F6] rounded-[2px] text-[10px]">
                LMB / Q
              </kbd>{' '}
              Đấm &amp; Ném
            </span>
            <span className="text-[#0D0D0D]/30">/</span>
            <span>
              <kbd className="font-mono-spec px-1.5 py-0.5 bg-[#0D0D0D] text-[#F6F6F6] rounded-[2px] text-[10px]">
                Shift
              </kbd>{' '}
              Húc thẳng
            </span>
            <span className="text-[#0D0D0D]/30">/</span>
            <span>
              <kbd className="font-mono-spec px-1.5 py-0.5 bg-[#0D0D0D] text-[#F6F6F6] rounded-[2px] text-[10px]">
                E / K
              </kbd>{' '}
              Kéo (khi choáng)
            </span>
            <span className="text-[#0D0D0D]/30">/</span>
            <span>
              <kbd className="font-mono-spec px-1.5 py-0.5 bg-[#0D0D0D] text-[#F6F6F6] rounded-[2px] text-[10px]">
                Space
              </kbd>{' '}
              Nhảy
            </span>
            <span className="text-[#0D0D0D]/30">/</span>
            <span>
              <kbd className="font-mono-spec px-1.5 py-0.5 bg-[#D07A3A] text-[#0D0D0D] border border-[#0D0D0D] rounded-[2px] text-[10px]">
                Lăn chuột
              </kbd>{' '}
              Zoom
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT-DOCKED PLUSHIE BOX ARCHIVE RAIL (Bottom compact drawer on mobile so top ~42% 3D stage stays visible!) */}
      {!panelCollapsed ? (
        <aside className="w-full max-w-full md:w-[408px] min-w-0 max-h-[54vh] md:max-h-none md:h-full flex flex-col gap-2 pointer-events-auto animate-archive-rail shrink-0">
          {!inRoom ? (
            <>
              {/* HOME BOX 1: Play Online + Join + Display Name */}
              <div className="md:pl-5 shrink-0">
                <div className="ui-surface archive-board flex overflow-hidden">
                  <div className="flex-1 px-3.5 py-3 space-y-2.5 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="font-display text-[22px] font-extrabold uppercase leading-[1.08] text-[#0D0D0D]">
                        VÀO SÀN ĐẤU
                      </h2>
                      <span className="font-mono-spec text-[11px] font-bold text-[#1E1712]">
                        2–8 NGƯỜI
                      </span>
                    </div>

                    {/* Primary CTA */}
                    <button
                      onClick={() => onCreateOnline(localName, localSpecies)}
                      disabled={status === 'connecting'}
                      className="archive-btn archive-btn-ink w-full py-2 px-3.5 flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-display text-xl font-bold uppercase tracking-wide flex items-center gap-2">
                        <Crown className="w-4 h-4 text-[#D07A3A]" />
                        Tạo Phòng Online
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {/* Hairline divider */}
                    <div className="border-t border-[#0D0D0D]/30 pt-2 space-y-1.5">
                      {/* Display Name */}
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="fb-player-name"
                          className="text-[11px] font-bold text-[#1E1712] w-16 shrink-0"
                        >
                          Tên thú
                        </label>
                        <input
                          id="fb-player-name"
                          value={localName}
                          onChange={(e) => handleNameChange(e.target.value)}
                          maxLength={14}
                          placeholder="Nhập tên của bạn..."
                          className="archive-input flex-1 min-w-0 px-2.5 py-1 text-xs font-bold"
                        />
                      </div>

                      {/* Room Code / Invite Link */}
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="fb-room-code"
                          className="text-[11px] font-bold text-[#1E1712] w-16 shrink-0"
                        >
                          Mã phòng
                        </label>
                        <div className="flex flex-1 min-w-0 gap-1.5">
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
                            className="archive-input font-mono-spec flex-1 min-w-0 px-2.5 py-1 text-xs font-bold uppercase tracking-wider"
                          />
                          <button
                            onClick={() => onJoinOnline(joinCode, localName, localSpecies)}
                            disabled={!joinCode.trim() || status === 'connecting'}
                            className="archive-btn archive-btn-tissue px-3 py-1 text-xs font-extrabold uppercase cursor-pointer shrink-0"
                          >
                            {status === 'connecting' ? '...' : 'Vào'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {statusMsg && (
                      <div
                        className={`text-xs font-bold px-3 py-1.5 rounded-[2px] border border-[#0D0D0D] ${
                          status === 'error'
                            ? 'bg-[#B13A2E] text-[#F6F6F6]'
                            : 'bg-[#4A6B8A] text-[#F6F6F6]'
                        }`}
                      >
                        {statusMsg}
                      </div>
                    )}
                  </div>

                  <div className="swatch-column" aria-hidden="true">
                    <span className="swatch-chip" style={{ backgroundColor: '#56734D' }} />
                    <span className="swatch-chip" style={{ backgroundColor: '#4A6B8A' }} />
                    <span className="swatch-chip" style={{ backgroundColor: '#6B4D8E' }} />
                    <span className="swatch-chip" style={{ backgroundColor: '#B13A2E' }} />
                  </div>
                </div>
              </div>

              {/* HOME BOX 2: Edge-to-Edge Recessed Collector Plushie Stack */}
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="md:pl-5">
                  <div className="archive-ink px-3 py-1.5 flex items-baseline justify-between rounded-b-none border-b-0">
                    <h2 className="font-display text-lg font-bold uppercase tracking-wide text-[#F6F6F6] leading-[1.08]">
                      KỆ THÚ BÔNG
                    </h2>
                    <span className="font-mono-spec text-[10px] font-bold text-[#D07A3A]">
                      06 MẪU • CUỘN CHỌN
                    </span>
                  </div>
                </div>

                {/* Recessed dark shelf pocket: prevents hollow ocean gaps & frames the pulled drawer */}
                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-visible archive-scroll md:pl-5">
                  <div className="archive-shelf-stack">
                    {ANIMALS.map((a) => {
                      const active = localSpecies === a.id;
                      const meta = ANIMAL_ARCHIVE_META[a.id];
                      return (
                        <div key={a.id} className="archive-shelf-slot">
                          <button
                            type="button"
                            onClick={() => handleSpeciesPick(a.id)}
                            aria-pressed={active}
                            className={`ui-surface drawer-box w-full text-left flex overflow-hidden cursor-pointer ${
                              active ? 'archive-tissue drawer-box-pulled' : 'archive-board'
                            }`}
                          >
                            <div className="box-notch" />
                            <div className="flex-1 px-3 pt-2.5 pb-2 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-display text-xl font-extrabold uppercase leading-[1.08] text-[#0D0D0D] truncate">
                                    {a.name}
                                  </div>
                                  <div className="text-[11px] font-semibold text-[#261D17] mt-0.5 truncate">
                                    {a.tagline}
                                  </div>
                                </div>
                                <AnimalSilhouette
                                  species={a.id}
                                  className="w-11 h-9 shrink-0 text-[#0D0D0D]"
                                />
                              </div>

                              <div className="mt-1.5 pt-1 border-t border-[#0D0D0D]/25 flex items-center justify-between text-[10px] font-mono-spec font-semibold text-[#1E1712]">
                                <span className="truncate">
                                  {meta.code} • {meta.colorway}
                                </span>
                                <span className="shrink-0 ml-2 font-bold">
                                  {active ? 'ĐANG CHỌN' : 'CHỌN MẪU'}
                                </span>
                              </div>
                            </div>

                            <div className="swatch-column" aria-hidden="true">
                              {meta.swatches.map((hex, i) => (
                                <span
                                  key={i}
                                  className="swatch-chip"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* HOME BOX 3: Solo Bot Quick Launch */}
              <div className="md:pl-5 shrink-0">
                <button
                  onClick={() => onStartSolo(localName, localSpecies)}
                  className="ui-surface archive-btn archive-btn-ink w-full px-4 py-2.5 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-display text-xl font-bold uppercase tracking-wide flex items-center gap-2">
                    <Bot className="w-4 h-4 text-[#D07A3A]" />
                    Chơi Nhanh Với Bot
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            /* IN-ROOM LOBBY RAIL */
            <>
              {/* ROOM BOX 1: Room Code Header (un-notched) */}
              <div className="md:pl-5 shrink-0">
                <div className="ui-surface archive-ink px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#D07A3A] leading-[1.08]">
                        Mã Phòng Trận Đấu
                      </h2>
                      <div className="font-mono-spec text-2xl md:text-3xl font-bold tracking-[0.18em] text-[#F6F6F6] leading-none mt-1">
                        {roomCode}
                      </div>
                    </div>
                    {roomCode !== 'SOLO' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={copyCode}
                          className="archive-btn archive-btn-board px-2.5 py-1.5 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          {copied === 'code' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copied === 'code' ? 'Đã chép' : 'Mã'}
                        </button>
                        <button
                          onClick={copyInviteLink}
                          className="archive-btn archive-btn-tissue px-2.5 py-1.5 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          {copied === 'link' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5" />
                          )}
                          {copied === 'link' ? 'Đã chép' : 'Link Mời'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* ROOM MIDDLE SCROLLABLE STACK: Roster + Edge-to-Edge Arena Boxes */}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-visible archive-scroll md:pl-5 space-y-2">
                {/* Roster Tissue Slip (un-notched) */}
                <div className="ui-surface archive-tissue px-3.5 py-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-extrabold uppercase leading-[1.08] text-[#0D0D0D]">
                      DANH SÁCH THÚ ({players.length}/8)
                    </h3>
                    {isTeamMap && me && (
                      <div className="flex items-center gap-1 text-[11px] font-bold">
                        <button
                          onClick={() => onUpdateProfile({ team: 'red' })}
                          className={`px-2 py-0.5 rounded-[2px] border border-[#0D0D0D] cursor-pointer ${
                            me.team === 'red'
                              ? 'bg-[#B13A2E] text-[#F6F6F6]'
                              : 'bg-[#F6F6F6] text-[#0D0D0D]'
                          }`}
                        >
                          ĐỎ
                        </button>
                        <button
                          onClick={() => onUpdateProfile({ team: 'blue' })}
                          className={`px-2 py-0.5 rounded-[2px] border border-[#0D0D0D] cursor-pointer ${
                            me.team === 'blue'
                              ? 'bg-[#4A6B8A] text-[#F6F6F6]'
                              : 'bg-[#F6F6F6] text-[#0D0D0D]'
                          }`}
                        >
                          XANH
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Player List */}
                  <div className="divide-y divide-[#0D0D0D]/15 border-t border-b border-[#0D0D0D]/25 max-h-28 overflow-y-auto archive-scroll">
                    {players.map((p) => (
                      <div key={p.id} className="flex items-center justify-between py-1.5 gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <AnimalSilhouette
                            species={p.species}
                            className="w-7 h-6 shrink-0 text-[#0D0D0D]"
                          />
                          <span className="font-bold text-xs text-[#0D0D0D] truncate">
                            {p.name}
                          </span>
                          {p.id === localId && (
                            <span className="font-mono-spec text-[10px] font-bold px-1.5 py-0.5 bg-[#D07A3A] text-[#0D0D0D] border border-[#0D0D0D] rounded-[2px]">
                              BẠN
                            </span>
                          )}
                          {p.isHost && (
                            <Crown className="w-3.5 h-3.5 text-[#B56226] shrink-0" />
                          )}
                        </div>
                        {isTeamMap && (
                          <span
                            className={`font-mono-spec text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] text-[#F6F6F6] ${
                              p.team === 'blue' ? 'bg-[#4A6B8A]' : 'bg-[#B13A2E]'
                            }`}
                          >
                            {p.team === 'blue' ? 'XANH' : 'ĐỎ'}
                          </span>
                        )}
                      </div>
                    ))}
                    {settings.botCount > 0 && (
                      <div className="flex items-center justify-between py-1.5 text-xs font-bold text-[#261D17]">
                        <span className="flex items-center gap-1.5">
                          <Bot className="w-3.5 h-3.5" /> + {settings.botCount} Bot AI
                        </span>
                        <span className="font-mono-spec text-[11px]">
                          TỔNG {Math.min(8, players.length + settings.botCount)}/8
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Quick Species Switcher */}
                  <div className="grid grid-cols-6 gap-1">
                    {ANIMALS.map((a) => {
                      const picked = activeSpecies === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => handleSpeciesPick(a.id)}
                          title={a.name}
                          aria-label={a.name}
                          className={`py-1 rounded-[2px] border border-[#0D0D0D] flex items-center justify-center cursor-pointer transition-colors ${
                            picked
                              ? 'bg-[#0D0D0D] text-[#F6F6F6]'
                              : 'bg-[#D07A3A]/35 text-[#0D0D0D] hover:bg-[#D07A3A]/70'
                          }`}
                        >
                          <AnimalSilhouette species={a.id} className="w-7 h-5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Arena Box Stack (Edge-to-Edge Recessed Shelf) */}
                <div>
                  <div className="archive-ink px-3 py-1.5 flex items-baseline justify-between rounded-b-none border-b-0">
                    <h3 className="font-display text-lg font-bold uppercase tracking-wide text-[#F6F6F6] leading-[1.08]">
                      CHỌN ĐẤU TRƯỜNG
                    </h3>
                    {!isHost && (
                      <span className="font-mono-spec text-[10px] font-bold text-[#D07A3A]">
                        CHỦ PHÒNG CHỌN
                      </span>
                    )}
                  </div>

                  <div className="archive-shelf-stack">
                    {MAPS.map((m) => {
                      const active = settings.mapId === m.id;
                      const swatches = MAP_SWATCHES[m.id];
                      return (
                        <div key={m.id} className="archive-shelf-slot">
                          <button
                            type="button"
                            disabled={!isHost}
                            onClick={() => onUpdateSettings({ mapId: m.id as MapId })}
                            className={`ui-surface drawer-box w-full text-left flex overflow-hidden ${
                              active ? 'archive-tissue drawer-box-pulled' : 'archive-board'
                            } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-95'}`}
                          >
                            <div className="box-notch" />
                            <div className="flex-1 px-3 pt-2.5 pb-2 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-lg font-extrabold uppercase leading-[1.08] text-[#0D0D0D]">
                                  {m.name}
                                </span>
                                <span
                                  className={`font-mono-spec text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] text-[#F6F6F6] shrink-0 ${
                                    m.mode === 'last_stand' ? 'bg-[#0D0D0D]' : 'bg-[#4A6B8A]'
                                  }`}
                                >
                                  {m.mode === 'last_stand' ? 'ĐỘC LẬP' : 'TEAM'}
                                </span>
                              </div>
                              <p className="text-[11px] font-semibold text-[#261D17] mt-0.5 leading-snug">
                                {m.description}
                              </p>

                              {active && (
                                <div className="mt-1.5 pt-1.5 border-t border-[#0D0D0D]/25 flex items-start gap-1.5 text-[11px] font-semibold text-[#0D0D0D]">
                                  <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#56734D]" />
                                  <span>{m.tacticalTip}</span>
                                </div>
                              )}

                              <div className="mt-1 flex items-center justify-between font-mono-spec text-[10px] font-semibold text-[#1E1712]">
                                <span>{MAP_CODES[m.id]}</span>
                                <span className="font-bold">
                                  {active ? 'ĐÃ CHỌN' : m.modeLabel}
                                </span>
                              </div>
                            </div>

                            <div className="swatch-column" aria-hidden="true">
                              {swatches.map((hex, i) => (
                                <span
                                  key={i}
                                  className="swatch-chip"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* ROOM PINNED BOTTOM: Match Settings Slip (always visible without scrolling!) + Launch CTA */}
              <div className="shrink-0 md:pl-5 space-y-2">
                <div className="ui-surface archive-board px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase text-[#0D0D0D]">
                      Bot AI:
                    </span>
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ botCount: n })}
                        className={`font-mono-spec w-6 h-6 rounded-[2px] text-xs font-bold border border-[#0D0D0D] ${
                          settings.botCount === n
                            ? 'bg-[#0D0D0D] text-[#F6F6F6]'
                            : 'bg-[#F6F6F6] text-[#0D0D0D]'
                        } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  {selectedMap.mode === 'last_stand' && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-extrabold uppercase text-[#0D0D0D]">
                        Vòng:
                      </span>
                      {[1, 2, 3].map((w) => (
                        <button
                          key={w}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ targetWins: w })}
                          className={`font-mono-spec w-6 h-6 rounded-[2px] text-xs font-bold border border-[#0D0D0D] ${
                            settings.targetWins === w
                              ? 'bg-[#0D0D0D] text-[#F6F6F6]'
                              : 'bg-[#F6F6F6] text-[#0D0D0D]'
                          } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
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
                    className="ui-surface archive-btn archive-btn-ink w-full px-5 py-2.5 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-display text-2xl font-extrabold uppercase tracking-wide flex items-center gap-2">
                      <Play className="w-5 h-5 fill-current text-[#D07A3A]" />
                      BẮT ĐẦU CHIẾN!
                    </span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                ) : (
                  <div className="ui-surface archive-tissue w-full px-4 py-2.5 text-center text-xs font-bold text-[#0D0D0D]">
                    Đang chờ chủ phòng bấm Bắt đầu...
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      ) : (
        /* COLLAPSED PULL-TAB ON RIGHT EDGE */
        <div className="flex items-center justify-end pointer-events-auto">
          <button
            onClick={() => setPanelCollapsed(false)}
            className="ui-surface archive-board px-3 py-4 flex flex-col items-center gap-2 cursor-pointer hover:-translate-x-1 transition-transform"
          >
            <ChevronLeft className="w-4 h-4 text-[#0D0D0D]" />
            <span className="font-display text-base font-extrabold uppercase tracking-wider text-[#0D0D0D] [writing-mode:vertical-rl]">
              {inRoom ? `PHÒNG ${roomCode}` : 'MỞ TỦ HỘP'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
