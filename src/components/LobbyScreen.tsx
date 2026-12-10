import React, { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Gamepad2,
  Gauge,
  Link2,
  LogOut,
  Play,
  Shield,
  Sparkles,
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
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-4 md:p-5 pointer-events-none">
      {/* Top Bar */}
      <div className="w-full max-w-6xl flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-400 border-3 border-[#1f2430] shadow-[0_4px_0_#1f2430] flex items-center justify-center text-2xl animate-float">
            🐾
          </div>
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold tracking-tight text-amber-300 text-stroke leading-none">
              FLUFFY BRAWL 3D
            </h1>
            <p className="text-xs font-extrabold text-white/95 text-stroke-sm mt-0.5">
              Chạy thử ngay bằng WASD hoặc Chuột trong khi chờ phòng!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setPanelCollapsed((v) => !v)}
            className="toy-btn bg-amber-300 text-[#1f2430] px-3 py-2 rounded-xl font-extrabold flex items-center gap-1.5 text-xs md:text-sm cursor-pointer"
          >
            {panelCollapsed ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {panelCollapsed ? 'Hiện Menu' : 'Thu gọn để chạy thử'}
          </button>
          <button
            onClick={onToggleQuality}
            className="toy-btn bg-white text-[#1f2430] px-3 py-2 rounded-xl font-extrabold flex items-center gap-1.5 text-xs md:text-sm cursor-pointer"
          >
            <Gauge className="w-4 h-4 text-emerald-600" />
            {quality === 'fast' ? 'Siêu mượt' : 'Đồ họa Cao'}
          </button>
          <button
            onClick={onToggleMute}
            className="toy-btn bg-white text-[#1f2430] p-2 rounded-xl cursor-pointer"
            title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {inRoom && (
            <button
              onClick={onLeaveRoom}
              className="toy-btn bg-rose-500 text-white px-3 py-2 rounded-xl font-extrabold flex items-center gap-1.5 text-xs md:text-sm cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Rời
            </button>
          )}
        </div>
      </div>

      {/* Main Content (hideable so you can freely run around the 3D arena before match!) */}
      {!panelCollapsed &&
        (!inRoom ? (
          <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-4 my-auto pointer-events-auto animate-pop">
            {/* Left: Character Picker */}
            <div className="md:col-span-7 toy-card rounded-3xl p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-extrabold flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  Chọn Thú Của Bạn
                </h2>
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                  Chạm đồ là tự nhặt!
                </span>
              </div>

              <div>
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Tên hiển thị
                </label>
                <input
                  value={localName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  maxLength={14}
                  placeholder="Nhập tên của bạn..."
                  className="mt-1 w-full px-3.5 py-2 rounded-2xl bg-slate-100 border-2 border-[#1f2430] font-extrabold text-base focus:outline-none focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {ANIMALS.map((a) => {
                  const active = localSpecies === a.id;
                  return (
                    <button
                      key={a.id}
                      onClick={() => handleSpeciesPick(a.id)}
                      className={`rounded-2xl p-2 text-left border-3 transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-100 border-[#1f2430] shadow-[0_4px_0_#1f2430] -translate-y-0.5'
                          : 'bg-white border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{a.emoji}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-full border-2 border-[#1f2430]"
                          style={{ backgroundColor: a.primaryColor }}
                        />
                      </div>
                      <div className="font-display font-extrabold text-sm mt-1 leading-tight">
                        {a.name}
                      </div>
                      <div className="text-[11px] font-bold text-slate-500 leading-snug">
                        {a.tagline}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Play Online / Join / Solo */}
            <div className="md:col-span-5 toy-card rounded-3xl p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <h2 className="font-display text-2xl font-extrabold flex items-center gap-2">
                  <Users className="w-5 h-5 text-sky-500" />
                  Vào Chơi Chung
                </h2>

                <button
                  onClick={() => onCreateOnline(localName, localSpecies)}
                  disabled={status === 'connecting'}
                  className="toy-btn w-full py-3 px-4 rounded-2xl bg-amber-400 text-[#1f2430] font-display text-xl font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Crown className="w-5 h-5" />
                  Tạo Phòng Online (2–8 người)
                </button>

                <div className="p-3 rounded-2xl bg-slate-100 border-2 border-slate-300 space-y-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Nhập mã phòng hoặc dán Link Mời
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinCode.trim() && status !== 'connecting') {
                          onJoinOnline(joinCode, localName, localSpecies);
                        }
                      }}
                      placeholder="VD: K7M2 hoặc dán link..."
                      className="flex-1 px-3 py-2 rounded-xl bg-white border-2 border-[#1f2430] font-extrabold text-center tracking-wider focus:outline-none"
                    />
                    <button
                      onClick={() => onJoinOnline(joinCode, localName, localSpecies)}
                      disabled={!joinCode.trim() || status === 'connecting'}
                      className="toy-btn px-4 py-2 rounded-xl bg-sky-400 text-[#1f2430] font-extrabold cursor-pointer"
                    >
                      {status === 'connecting' ? '...' : 'Vào'}
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => onStartSolo(localName, localSpecies)}
                  className="toy-btn w-full py-2.5 px-4 rounded-2xl bg-emerald-400 text-[#1f2430] font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Bot className="w-5 h-5" />
                  Chơi Nhanh Với Bot
                </button>
              </div>

              {statusMsg && (
                <div
                  className={`text-xs font-extrabold px-3 py-2 rounded-xl border-2 ${
                    status === 'error'
                      ? 'bg-rose-100 border-rose-400 text-rose-800'
                      : 'bg-sky-100 border-sky-400 text-sky-900'
                  }`}
                >
                  {statusMsg}
                </div>
              )}

              <div className="text-[11px] font-bold text-slate-600 bg-amber-50 border border-amber-200 rounded-xl p-2.5 leading-relaxed">
                <strong className="text-slate-800">Điều khiển kiểu Liên Minh / WASD:</strong>{' '}
                <kbd className="px-1 bg-white rounded border">Chuột phải</kbd> (nhấp hoặc giữ) hoặc <kbd className="px-1 bg-white rounded border">WASD</kbd> để chạy •{' '}
                <strong>Chạm đồ/kẹo tự nhặt!</strong> •{' '}
                <kbd className="px-1 bg-white rounded border">Chuột trái</kbd>/<kbd className="px-1 bg-white rounded border">Q</kbd> Đấm & Ném về hướng chuột •{' '}
                <kbd className="px-1 bg-white rounded border">Shift</kbd>/<kbd className="px-1 bg-white rounded border">F</kbd> Húc bay / Ôm •{' '}
                <kbd className="px-1 bg-white rounded border">Space</kbd> Nhảy
              </div>
            </div>
          </div>
        ) : (
          /* IN-ROOM LOBBY */
          <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-4 my-auto pointer-events-auto animate-pop">
            <div className="lg:col-span-5 toy-card rounded-3xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between bg-slate-900 text-white rounded-2xl p-3 border-2 border-[#1f2430]">
                <div>
                  <div className="text-[11px] uppercase font-bold text-amber-300 tracking-wider">
                    Mã Phòng
                  </div>
                  <div className="font-display text-3xl font-extrabold tracking-widest leading-none">
                    {roomCode}
                  </div>
                </div>
                {roomCode !== 'SOLO' && (
                  <div className="flex gap-1.5">
                    <button
                      onClick={copyCode}
                      className="toy-btn bg-amber-400 text-[#1f2430] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      {copied === 'code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied === 'code' ? 'Đã chép' : 'Mã'}
                    </button>
                    <button
                      onClick={copyInviteLink}
                      className="toy-btn bg-sky-400 text-[#1f2430] px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      {copied === 'link' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                      {copied === 'link' ? 'Đã chép!' : 'Link Mời'}
                    </button>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Người chơi ({players.length}/8)
                  </span>
                  {isTeamMap && me && (
                    <div className="flex items-center gap-1 text-xs font-extrabold">
                      <span className="text-slate-500">Phe:</span>
                      <button
                        onClick={() => onUpdateProfile({ team: 'red' })}
                        className={`px-2 py-0.5 rounded-lg border-2 cursor-pointer ${
                          me.team === 'red'
                            ? 'bg-red-500 text-white border-[#1f2430]'
                            : 'bg-red-100 text-red-700 border-red-300'
                        }`}
                      >
                        ĐỎ
                      </button>
                      <button
                        onClick={() => onUpdateProfile({ team: 'blue' })}
                        className={`px-2 py-0.5 rounded-lg border-2 cursor-pointer ${
                          me.team === 'blue'
                            ? 'bg-blue-500 text-white border-[#1f2430]'
                            : 'bg-blue-100 text-blue-700 border-blue-300'
                        }`}
                      >
                        XANH
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {players.map((p) => {
                    const a = ANIMALS.find((x) => x.id === p.species) ?? ANIMALS[0];
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white border-2 border-slate-200"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{a.emoji}</span>
                          <div>
                            <div className="font-extrabold text-sm flex items-center gap-1.5">
                              {p.name}
                              {p.id === localId && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                                  BẠN
                                </span>
                              )}
                              {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-500" />}
                            </div>
                          </div>
                        </div>
                        {isTeamMap && (
                          <span
                            className={`text-[11px] font-extrabold px-2 py-0.5 rounded-lg text-white ${
                              p.team === 'blue' ? 'bg-blue-500' : 'bg-red-500'
                            }`}
                          >
                            {p.team === 'blue' ? 'XANH' : 'ĐỎ'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {settings.botCount > 0 && (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-50 border-2 border-dashed border-emerald-300 text-emerald-800 text-xs font-extrabold">
                      <span className="flex items-center gap-1.5">
                        <Bot className="w-4 h-4" /> + {settings.botCount} Bot AI
                      </span>
                      <span>Tổng: {Math.min(8, players.length + settings.botCount)} thú</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Đổi nhân vật nhanh
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {ANIMALS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => handleSpeciesPick(a.id)}
                      title={a.name}
                      className={`py-1.5 rounded-xl text-xl border-2 cursor-pointer transition-transform ${
                        (me?.species ?? localSpecies) === a.id
                          ? 'bg-amber-200 border-[#1f2430] scale-105'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {a.emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 toy-card rounded-3xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="font-display text-2xl font-extrabold flex items-center gap-2">
                    <Gamepad2 className="w-5 h-5 text-indigo-500" />
                    Chọn Đấu Trường (Sân Rộng)
                  </h2>
                  {!isHost && (
                    <span className="text-xs font-extrabold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">
                      Chủ phòng đang chọn map...
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MAPS.map((m) => {
                    const active = settings.mapId === m.id;
                    return (
                      <button
                        key={m.id}
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ mapId: m.id as MapId })}
                        className={`text-left p-2.5 rounded-2xl border-3 transition-all ${
                          active
                            ? 'bg-amber-50 border-[#1f2430] shadow-[0_4px_0_#1f2430]'
                            : 'bg-white border-slate-200 hover:border-slate-400'
                        } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-extrabold text-base leading-tight">
                            {m.name}
                          </span>
                          <span
                            className="text-[10px] font-extrabold px-2 py-0.5 rounded-full text-white shrink-0"
                            style={{ backgroundColor: m.badgeColor }}
                          >
                            {m.mode === 'last_stand' ? 'ĐỘC LẬP' : 'CHIA TEAM'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-600 mt-1 leading-snug">
                          {m.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 p-2.5 rounded-2xl bg-indigo-50 border-2 border-indigo-200 flex items-start gap-2 text-xs font-bold text-indigo-900">
                  <Shield className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-extrabold">Mẹo: </span>
                    {selectedMap.tacticalTip}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t-2 border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-600">Bot:</span>
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ botCount: n })}
                        className={`w-7 h-7 rounded-lg text-xs font-extrabold border-2 ${
                          settings.botCount === n
                            ? 'bg-emerald-400 border-[#1f2430] text-[#1f2430]'
                            : 'bg-white border-slate-300 text-slate-600'
                        } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  {selectedMap.mode === 'last_stand' && (
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-extrabold text-slate-600">Vòng:</span>
                      {[1, 2, 3].map((w) => (
                        <button
                          key={w}
                          disabled={!isHost}
                          onClick={() => onUpdateSettings({ targetWins: w })}
                          className={`w-7 h-7 rounded-lg text-xs font-extrabold border-2 ${
                            settings.targetWins === w
                              ? 'bg-amber-400 border-[#1f2430] text-[#1f2430]'
                              : 'bg-white border-slate-300 text-slate-600'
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
                    className="toy-btn px-7 py-3 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-400 text-[#1f2430] font-display text-xl font-extrabold flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    BẮT ĐẦU CHIẾN!
                  </button>
                ) : (
                  <div className="px-4 py-2.5 rounded-2xl bg-slate-200 font-extrabold text-sm text-slate-700">
                    ⏳ Đang chờ chủ phòng bấm Bắt đầu...
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

      {/* Bottom warm-up tip */}
      <div className="flex items-center gap-3 pointer-events-auto">
        {panelCollapsed && inRoom && isHost && (
          <button
            onClick={onStartMatch}
            disabled={players.length + settings.botCount < 2}
            className="toy-btn px-6 py-2.5 rounded-2xl bg-amber-400 text-[#1f2430] font-display text-lg font-extrabold flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            BẮT ĐẦU CHIẾN!
          </button>
        )}
        <div className="text-xs font-extrabold text-white/95 text-stroke-sm pointer-events-none">
          🖱️ Click/Giữ Chuột phải (như Liên Minh) hoặc WASD để chạy • Chuột trái Đấm/Ném theo hướng chuột • Shift Húc/Ôm • Space Nhảy • Chạm đồ tự nhặt!
        </div>
      </div>
    </div>
  );
};
