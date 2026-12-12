import React, { useState } from 'react';
import {
  Bot,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Dice5,
  Globe,
  Info,
  Loader2,
  Play,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { voiceService } from '../audio/voiceService.ts';
import { DETECTIVE_PRESETS } from '../game/constants.ts';
import { PlayerSetupConfig } from '../game/engine.ts';
import { DecryptionMode, Mystery, PlayMode } from '../game/types.ts';
import { MysteryIllustration } from './MysteryIllustration.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export interface OnlineLobbyState {
  connected: boolean;
  roomCode: string | null;
  hostClientId: string | null;
  clientId: string;
  members: Array<{
    clientId: string;
    name: string;
    presetId: string;
    isAI: boolean;
    connected: boolean;
  }>;
  error: string | null;
}

interface LobbySetupProps {
  mysteries: Mystery[];
  selectedMystery: Mystery;
  onSelectMystery: (m: Mystery) => void;
  onMysteryGenerated: (m: Mystery) => void;
  playMode: PlayMode;
  onChangePlayMode: (m: PlayMode) => void;
  decryptionMode: DecryptionMode;
  onChangeDecryptionMode: (m: DecryptionMode) => void;
  players: PlayerSetupConfig[];
  onChangePlayers: (players: PlayerSetupConfig[]) => void;
  onStartLocalGame: () => void;
  onlineState: OnlineLobbyState;
  customWsUrl: string;
  onChangeCustomWsUrl: (url: string) => void;
  onCreateOnlineRoom: (playerName: string, presetId: string) => void;
  onJoinOnlineRoom: (code: string, playerName: string, presetId: string) => void;
  onOnlineAddBot: () => void;
  onOnlineRemoveBot: (botId: string) => void;
  onOnlineStartGame: () => void;
  onReplayIntro?: () => void;
}

export const LobbySetup: React.FC<LobbySetupProps> = ({
  mysteries,
  selectedMystery,
  onSelectMystery,
  onMysteryGenerated,
  playMode,
  onChangePlayMode,
  decryptionMode,
  onChangeDecryptionMode,
  players,
  onChangePlayers,
  onStartLocalGame,
  onlineState,
  customWsUrl,
  onChangeCustomWsUrl,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onOnlineAddBot,
  onOnlineRemoveBot,
  onOnlineStartGame,
  onReplayIntro,
}) => {
  const [playersModalOpen, setPlayersModalOpen] = useState(false);
  const [mysteryModalOpen, setMysteryModalOpen] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);

  const [themeInput, setThemeInput] = useState('');
  const [genDifficulty, setGenDifficulty] = useState<Mystery['difficulty']>('Détective');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [onlineName, setOnlineName] = useState(DETECTIVE_PRESETS[0].name);
  const [onlinePresetId, setOnlinePresetId] = useState(DETECTIVE_PRESETS[0].id);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [isNarrating, setIsNarrating] = useState(voiceService.speaking);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(voiceService.notice);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  // Garde le code du Salon en ligne intact tout en le masquant du menu principal
  const showOnlineSalonUi = false;

  React.useEffect(() => {
    return voiceService.subscribe(() => {
      setIsNarrating(voiceService.speaking);
      setVoiceNotice(voiceService.notice);
    });
  }, []);

  const syncPlayModeFromRoster = (nextPlayers: PlayerSetupConfig[]) => {
    onChangePlayers(nextPlayers);
    const humanCount = nextPlayers.filter((p) => !p.isAI).length;
    onChangePlayMode(humanCount > 1 ? 'pass_and_play' : 'solo');
  };

  const applyLocalPreset = (humans: number, bots: number) => {
    const next: PlayerSetupConfig[] = [];
    for (let i = 0; i < humans; i++) {
      const preset = DETECTIVE_PRESETS[i % DETECTIVE_PRESETS.length];
      next.push({ presetId: preset.id, name: preset.name, isAI: false });
    }
    for (let j = 0; j < bots; j++) {
      const preset = DETECTIVE_PRESETS[(humans + j) % DETECTIVE_PRESETS.length];
      next.push({ presetId: preset.id, name: `${preset.name} (IA)`, isAI: true });
    }
    syncPlayModeFromRoster(next);
  };

  const addPlayerSlot = () => {
    if (players.length >= 6) return;
    const used = new Set(players.map((p) => p.presetId));
    const preset =
      DETECTIVE_PRESETS.find((p) => !used.has(p.id)) ??
      DETECTIVE_PRESETS[players.length % DETECTIVE_PRESETS.length];
    const hasMultipleHumans = players.filter((p) => !p.isAI).length > 1;
    const isBot = !hasMultipleHumans;
    syncPlayModeFromRoster([
      ...players,
      {
        presetId: preset.id,
        name: isBot ? `${preset.name} (IA)` : preset.name,
        isAI: isBot,
      },
    ]);
  };

  const removePlayerSlot = (idx: number) => {
    if (players.length <= 2) return;
    const filtered = players.filter((_, i) => i !== idx);
    if (!filtered.some((p) => !p.isAI)) {
      const p0 = filtered[0];
      const preset =
        DETECTIVE_PRESETS.find((d) => d.id === p0.presetId) ?? DETECTIVE_PRESETS[0];
      filtered[0] = { ...p0, isAI: false, name: preset.name };
    }
    syncPlayModeFromRoster(filtered);
  };

  const updatePlayer = (idx: number, patch: Partial<PlayerSetupConfig>) => {
    const next = players.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    if (!next.some((p) => !p.isAI)) {
      return;
    }
    syncPlayModeFromRoster(next);
  };

  const handleGenerateMystery = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setGenError(null);
    try {
      const resp = await fetch('./api/mysteries/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme: themeInput.trim() || 'Mystère insolite dans les rues de Pékin',
          difficulty: genDifficulty,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Le générateur IA nécessite le serveur Node actif. Les 12 énigmes du livret restent jouables hors-ligne !',
        );
      }
      const data = await resp.json();
      if (!resp.ok || !data.mystery) {
        throw new Error(data.error || 'Impossible de générer l’énigme.');
      }
      onMysteryGenerated(data.mystery);
      setThemeInput('');
      setGeneratorOpen(false);
      setMysteryModalOpen(true);
    } catch (err) {
      setGenError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la génération (serveur indisponible hors-ligne).',
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenMysteryDetail = (m: Mystery) => {
    onSelectMystery(m);
    setMysteryModalOpen(true);
  };

  return (
    <div
      className="min-h-dvh w-full bg-[#22110E] text-[#FFF3D6] overflow-y-auto pekin-scroll"
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 12%, rgba(245, 158, 11, 0.16), transparent 45%), radial-gradient(circle at 85% 20%, rgba(217, 56, 41, 0.16), transparent 48%)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* TOP HEADER + PLAY MODE BAR */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b-2 border-amber-500/25 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-amber-300 tracking-wide">
                Pékin aux Lanternes · Plateau 3D · 2 à 6 Détectives
              </div>
              <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-[#FFF8E6] drop-shadow-[0_2px_0_rgba(20,7,5,0.8)]">
                Les Mystères de Pékin
              </h1>
            </div>
            <div className="lg:hidden">
              <PWAInstallButton compact />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="hidden lg:block">
              <PWAInstallButton />
            </div>

            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#381A13] hover:bg-[#4A2218] border border-amber-400/45 text-xs font-bold text-amber-200 hover:text-white cursor-pointer shadow whitespace-nowrap transition-colors"
                title="Revoir l'introduction animée"
              >
                <Play className="w-3.5 h-3.5 text-amber-300" />
                <span>Revoir l’intro</span>
              </button>
            )}

            {/* Merged Top-Level Play Mode Controls (Online Salon hidden without removing logic) */}
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#341914] border-2 border-amber-500/35 shadow-md">
              <button
                type="button"
                onClick={() => {
                  const humanCount = players.filter((p) => !p.isAI).length;
                  onChangePlayMode(humanCount > 1 ? 'pass_and_play' : 'solo');
                  setPlayersModalOpen(true);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  !showOnlineSalonUi || playMode !== 'online'
                    ? 'bg-[#D93829] text-[#FFF8E6] shadow'
                    : 'text-amber-100/80 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Partie Locale (Solo / Amis)</span>
              </button>
              {showOnlineSalonUi && (
                <button
                  type="button"
                  onClick={() => {
                    onChangePlayMode('online');
                    setPlayersModalOpen(true);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    playMode === 'online'
                      ? 'bg-[#D93829] text-[#FFF8E6] shadow'
                      : 'text-amber-100/80 hover:text-white'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  <span>Salon en ligne</span>
                </button>
              )}
            </div>

            {/* Quick Player / Room Summary Chip */}
            <button
              type="button"
              onClick={() => setPlayersModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/45 text-xs font-bold text-amber-200 cursor-pointer shadow whitespace-nowrap"
            >
              <Settings2 className="w-4 h-4 text-amber-300" />
              <span>
                {showOnlineSalonUi && playMode === 'online'
                  ? onlineState.roomCode
                    ? `Salon ${onlineState.roomCode} (${onlineState.members.length})`
                    : 'Configurer le Salon'
                  : `${players.length} Détectives`}
              </span>
            </button>
          </div>
        </header>

        {/* STREAMLINED MYSTERY DIRECTORY RIGHT BELOW THE MODE BAR */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFF8E6] flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-amber-400" />
              <span>Livret des Énigmes ({mysteries.length})</span>
            </h2>
            <span className="text-xs font-semibold text-amber-200/80">
              Touchez une énigme pour consulter le dossier et lancer la partie
            </span>
          </div>

          {/* Mystery Cards with Translucent Own-Illustration Backdrop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {mysteries.map((m) => {
              const active = m.id === selectedMystery.id;
              const useImgThumb = Boolean(m.imagePath) && !failedThumbIds[m.id];
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleOpenMysteryDetail(m)}
                  className={`group relative overflow-hidden p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 min-h-[88px] ${
                    active
                      ? 'border-amber-300 bg-[#4A2118] shadow-[0_4px_0_rgba(20,7,5,0.75)]'
                      : 'border-amber-500/25 bg-[#311712] hover:border-amber-400/70 hover:bg-[#3B1D16]'
                  }`}
                >
                  {/* Translucent illustration frame from the mystery's own artwork */}
                  <div
                    className="absolute inset-0 pointer-events-none overflow-hidden"
                    aria-hidden="true"
                  >
                    {useImgThumb ? (
                      <img
                        src={m.imagePath}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedThumbIds((prev) => ({ ...prev, [m.id]: true }))
                        }
                        className="w-full h-full object-cover opacity-65 group-hover:opacity-85 group-hover:scale-105 transition-all duration-300"
                      />
                    ) : (
                      <div className="w-full h-full opacity-65 group-hover:opacity-80 transition-opacity">
                        <MysteryIllustration
                          mystery={m}
                          className="w-full h-full border-0 rounded-none"
                        />
                      </div>
                    )}
                    <div
                      className={`absolute inset-0 ${
                        active
                          ? 'bg-gradient-to-r from-[#2D100A]/82 via-[#2D100A]/45 to-transparent'
                          : 'bg-gradient-to-r from-[#1D0B08]/84 via-[#1D0B08]/48 to-transparent'
                      }`}
                    />
                  </div>

                  <div className="relative z-10 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                      <span className="font-mono-nums px-2 py-0.5 rounded bg-[#22100C]/90 border border-amber-500/40">
                        N°{m.number}
                      </span>
                      <span>{m.difficulty}</span>
                      {m.isCustom && (
                        <span className="text-emerald-300">· Inédite</span>
                      )}
                    </div>
                    <div className="font-display font-bold text-base text-[#FFF8E6] group-hover:text-amber-200 transition-colors line-clamp-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.92)]">
                      {m.title}
                    </div>
                  </div>
                  <div className="relative z-10 shrink-0 w-9 h-9 rounded-xl bg-[#22100C]/85 border border-amber-400/35 flex items-center justify-center text-amber-300 group-hover:bg-[#D93829] group-hover:text-white transition-colors shadow">
                    <Dice5 className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Collapsible Inedited Mystery Generator */}
          <div className="rounded-2xl border-2 border-amber-400/30 bg-[#311712] overflow-hidden shadow-lg">
            <button
              type="button"
              onClick={() => setGeneratorOpen((o) => !o)}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#3A1B15] transition-colors cursor-pointer"
            >
              <span className="font-display text-base font-bold text-[#FFF8E6] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Créer une nouvelle énigme inédite</span>
              </span>
              {generatorOpen ? (
                <ChevronUp className="w-4 h-4 text-amber-300" />
              ) : (
                <ChevronDown className="w-4 h-4 text-amber-300" />
              )}
            </button>

            {generatorOpen && (
              <form
                onSubmit={handleGenerateMystery}
                className="px-5 pb-5 pt-2 border-t border-amber-500/20 space-y-3"
              >
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={themeInput}
                    onChange={(e) => setThemeInput(e.target.value)}
                    placeholder="Ex : Vol d’un cerf-volant impérial pendant la fête des lanternes..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#200E0B] border border-amber-500/30 text-sm text-[#FFF3D6] placeholder:text-amber-200/40 focus:outline-none focus:border-amber-400"
                  />
                  <select
                    value={genDifficulty}
                    onChange={(e) =>
                      setGenDifficulty(e.target.value as Mystery['difficulty'])
                    }
                    className="px-3 py-2.5 rounded-xl bg-[#200E0B] border border-amber-500/30 text-sm font-semibold text-[#FFF3D6] focus:outline-none focus:border-amber-400"
                  >
                    <option value="Initié">Initié (1 menteur)</option>
                    <option value="Détective">Détective (2 menteurs)</option>
                    <option value="Maître">Maître (2 menteurs)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={generating}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:bg-[#3B231E] text-[#FFF8E6] font-display text-sm font-bold shadow-[0_3px_0_#064E3B] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Rédaction...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Créer</span>
                      </>
                    )}
                  </button>
                </div>

                {genError && (
                  <p className="text-xs font-semibold text-red-300">{genError}</p>
                )}
              </form>
            )}
          </div>
        </section>
      </div>

      {/* ========================================================================
       * POPUP 1: MYSTERY DOSSIER (Illustration + Story + Decryption Mode + 1 Start CTA)
       * ======================================================================== */}
      {mysteryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#140805]/86 p-3 sm:p-4 overflow-y-auto pekin-scroll">
          <div className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-paper p-5 sm:p-6 shadow-2xl space-y-5 my-auto relative">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-[#B91C1C]">
                  <span className="font-mono-nums">
                    Énigme N°{selectedMystery.number}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedMystery.difficulty}</span>
                  {selectedMystery.isCustom && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Création inédite</span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#2D120B]">
                  {selectedMystery.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  voiceService.stop();
                  setMysteryModalOpen(false);
                }}
                className="p-2 rounded-xl bg-[#8C4A1C]/15 hover:bg-[#8C4A1C]/25 text-[#4A180E] cursor-pointer shrink-0"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-stretch">
              <div className="md:col-span-2">
                <MysteryIllustration
                  mystery={selectedMystery}
                  className="h-48 md:h-full min-h-[176px] w-full border-2 border-[#7C3A1D]"
                />
              </div>
              <div className="md:col-span-3 flex flex-col justify-between space-y-3">
                <div className="space-y-2.5">
                  <p className="text-sm sm:text-base font-medium text-[#4B2317] leading-relaxed">
                    {selectedMystery.story}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (isNarrating) {
                        voiceService.stop();
                      } else {
                        voiceService.speak(
                          `${selectedMystery.title}. ${selectedMystery.story}`,
                          'narrator',
                          true,
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8C4A1C]/15 hover:bg-[#8C4A1C]/25 border border-[#8C4A1C]/35 text-xs font-bold text-[#4A180E] cursor-pointer"
                  >
                    {isNarrating ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-[#B91C1C]" />
                        <span>Arrêter la narration</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-[#B91C1C]" />
                        <span>Écouter l’histoire</span>
                      </>
                    )}
                  </button>
                  {voiceNotice && (
                    <p className="text-[11px] font-semibold text-[#9A3412] leading-snug">
                      {voiceNotice}
                    </p>
                  )}
                </div>
                {selectedMystery.storyHint && (
                  <div className="text-xs font-bold text-[#0F766E] pt-2 border-t border-[#8C4A1C]/25">
                    Rumeur de quartier : {selectedMystery.storyHint}
                  </div>
                )}
              </div>
            </div>

            {/* Decryption Mode Selection */}
            <div className="pt-3 border-t-2 border-[#8C4A1C]/20 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-[#2D120B]">
                  Mode de décryptage des témoins
                </span>
                <span className="text-xs font-bold text-[#9A3412]">
                  {decryptionMode === 'classic'
                    ? 'Accessoires de plateau'
                    : 'Énigmes tactiles 3D'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onChangeDecryptionMode('classic')}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    decryptionMode === 'classic'
                      ? 'border-[#D93829] bg-[#D93829] text-[#FFF8E6] shadow-[0_3px_0_#7F1D1D]'
                      : 'border-[#B4692B]/50 bg-[#FFFDF7]/75 text-[#3A1810] hover:border-[#D93829]'
                  }`}
                >
                  <div className="font-display font-bold text-sm">
                    Mode Classique (Plateau MB)
                  </div>
                  <p
                    className={`text-xs mt-0.5 ${
                      decryptionMode === 'classic' ? 'text-amber-100' : 'text-[#6B331B]'
                    }`}
                  >
                    Loupe rouge, miroir vertical du Sage et grille perforée de l’Espion.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDecryptionMode('tactile')}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    decryptionMode === 'tactile'
                      ? 'border-[#0F766E] bg-[#0F766E] text-[#FFF8E6] shadow-[0_3px_0_#064E3B]'
                      : 'border-[#B4692B]/50 bg-[#FFFDF7]/75 text-[#3A1810] hover:border-[#0F766E]'
                  }`}
                >
                  <div className="font-display font-bold text-sm">
                    Mode Moderne (Énigmes)
                  </div>
                  <p
                    className={`text-xs mt-0.5 ${
                      decryptionMode === 'tactile' ? 'text-emerald-50' : 'text-[#6B331B]'
                    }`}
                  >
                    Taquin impérial, suites logiques, réseau de lanternes et engrenages couplés.
                  </p>
                </button>
              </div>
            </div>

            {/* Single Primary Launch Action */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setMysteryModalOpen(false);
                  setPlayersModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8C4A1C]/15 hover:bg-[#8C4A1C]/25 text-[#3A1810] text-xs font-bold cursor-pointer"
              >
                <Settings2 className="w-4 h-4" />
                <span>
                  {showOnlineSalonUi && playMode === 'online'
                    ? 'Salon en ligne'
                    : `Détectives (${players.length})`}
                </span>
              </button>

              {!showOnlineSalonUi || playMode !== 'online' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMysteryModalOpen(false);
                    onStartLocalGame();
                  }}
                  className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-[#FFF8E6] font-display text-base font-bold shadow-[0_4px_0_#7F1D1D] transition-colors cursor-pointer"
                >
                  <Dice5 className="w-5 h-5" />
                  <span>Lancer l’Enquête en 3D</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMysteryModalOpen(false);
                    if (
                      onlineState.roomCode &&
                      onlineState.hostClientId === onlineState.clientId
                    ) {
                      onOnlineStartGame();
                    } else {
                      setPlayersModalOpen(true);
                    }
                  }}
                  className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-[#FFF8E6] font-display text-base font-bold shadow-[0_4px_0_#7F1D1D] transition-colors cursor-pointer"
                >
                  <Globe className="w-5 h-5" />
                  <span>
                    {onlineState.roomCode &&
                    onlineState.hostClientId === onlineState.clientId
                      ? 'Démarrer le Salon avec cette Énigme'
                      : 'Ouvrir le Salon en ligne'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
       * POPUP 2: PLAYERS / AI BOTS / ONLINE ROOM CONFIGURATION
       * ======================================================================== */}
      {playersModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#140805]/86 p-3 sm:p-4 overflow-y-auto pekin-scroll">
          <div className="w-full max-w-xl max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-amber-400/55 bg-[#291410] p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between gap-3 border-b border-amber-500/25 pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#FFF8E6]">
                  {showOnlineSalonUi && playMode === 'online'
                    ? 'Salon Multijoueur en Ligne'
                    : 'Partie Locale — Solo contre IA ou Amis'}
                </h2>
                <p className="text-xs text-amber-200/75">
                  {showOnlineSalonUi && playMode === 'online'
                    ? `Énigme choisie : N°${selectedMystery.number} · ${selectedMystery.title}`
                    : 'Composez librement votre table : jouez seul contre des bots IA ou à plusieurs sur le même écran.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlayersModalOpen(false)}
                className="p-1.5 rounded-lg text-amber-200/75 hover:text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!showOnlineSalonUi || playMode !== 'online' ? (
              <div className="space-y-4">
                {/* 1-click Local & Solo presets */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyLocalPreset(1, 2)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#3A1C15] hover:bg-[#4A2218] border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                  >
                    Solo + 2 IA
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLocalPreset(1, 3)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#3A1C15] hover:bg-[#4A2218] border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                  >
                    Solo + 3 IA
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLocalPreset(2, 0)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#3A1C15] hover:bg-[#4A2218] border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                  >
                    2 Amis sur cet écran
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLocalPreset(2, 2)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#3A1C15] hover:bg-[#4A2218] border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                  >
                    2 Amis + 2 IA
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300">
                    Détectives ({players.length}/6)
                  </span>
                  {players.length < 6 && (
                    <button
                      type="button"
                      onClick={addPlayerSlot}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-xs font-bold text-amber-200 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter un détective</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {players.map((p, idx) => {
                    const preset =
                      DETECTIVE_PRESETS.find((d) => d.id === p.presetId) ??
                      DETECTIVE_PRESETS[0];
                    const humanCount = players.filter((pl) => !pl.isAI).length;
                    const lockAsHuman = !p.isAI && humanCount <= 1;
                    return (
                      <div
                        key={idx}
                        className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-xl bg-[#22100C] border border-amber-500/25"
                      >
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-white/50"
                          style={{ backgroundColor: preset.hex }}
                        />

                        <select
                          value={p.presetId}
                          onChange={(e) => {
                            const nextPreset = DETECTIVE_PRESETS.find(
                              (d) => d.id === e.target.value,
                            )!;
                            updatePlayer(idx, {
                              presetId: nextPreset.id,
                              name: p.isAI
                                ? `${nextPreset.name} (IA)`
                                : nextPreset.name,
                            });
                          }}
                          className="bg-[#381B15] text-xs font-bold text-[#FFF3D6] rounded-lg px-2 py-1.5 border border-amber-500/25"
                        >
                          {DETECTIVE_PRESETS.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) =>
                            updatePlayer(idx, { name: e.target.value })
                          }
                          className="flex-1 min-w-[110px] bg-transparent border-b border-amber-400/30 px-1.5 py-1 text-xs font-semibold text-[#FFF3D6] focus:outline-none focus:border-amber-400"
                        />

                        <button
                          type="button"
                          disabled={lockAsHuman}
                          onClick={() =>
                            updatePlayer(idx, {
                              isAI: !p.isAI,
                              name: !p.isAI
                                ? `${preset.name} (IA)`
                                : preset.name,
                            })
                          }
                          title={lockAsHuman ? 'Au moins un détective humain requis' : 'Basculer Humain / Bot IA'}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                            p.isAI
                              ? 'bg-[#0F766E]/60 text-emerald-100 border border-emerald-400/45'
                              : 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                          } ${lockAsHuman ? 'opacity-65 cursor-not-allowed' : ''}`}
                        >
                          {p.isAI ? (
                            <>
                              <Bot className="w-3 h-3" />
                              <span>Bot IA</span>
                            </>
                          ) : (
                            <>
                              <User className="w-3 h-3" />
                              <span>Humain</span>
                            </>
                          )}
                        </button>

                        {players.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removePlayerSlot(idx)}
                            className="p-1.5 text-amber-200/60 hover:text-red-400 cursor-pointer"
                            aria-label="Retirer ce joueur"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setPlayersModalOpen(false)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white font-display font-bold text-sm shadow cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Valider et choisir l’énigme</span>
                  </button>
                </div>
              </div>
            ) : !onlineState.roomCode ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-amber-200/90 space-y-1">
                    <span>Votre nom de détective</span>
                    <input
                      type="text"
                      value={onlineName}
                      onChange={(e) => setOnlineName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#22100C] border border-amber-500/30 text-sm text-[#FFF3D6]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-amber-200/90 space-y-1">
                    <span>Pion Pousse-Pousse</span>
                    <select
                      value={onlinePresetId}
                      onChange={(e) => setOnlinePresetId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#22100C] border border-amber-500/30 text-sm text-[#FFF3D6]"
                    >
                      {DETECTIVE_PRESETS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.colorName})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => onCreateOnlineRoom(onlineName, onlinePresetId)}
                  className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-[#FFF8E6] font-display font-bold text-base shadow-[0_3px_0_#7F1D1D] transition-colors cursor-pointer"
                >
                  Créer un Salon avec cette Énigme
                </button>

                <div className="flex items-center gap-2 pt-2 border-t border-amber-500/20">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) =>
                      setJoinCodeInput(e.target.value.toUpperCase())
                    }
                    placeholder="Code salon (ex: A7K9P)"
                    maxLength={6}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#22100C] border border-amber-500/30 text-sm font-mono-nums uppercase text-[#FFF3D6]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onJoinOnlineRoom(joinCodeInput, onlineName, onlinePresetId)
                    }
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#2D120B] font-display font-bold text-sm transition-colors cursor-pointer"
                  >
                    Rejoindre
                  </button>
                </div>

                <div className="rounded-xl bg-amber-950/55 border border-amber-400/35 p-3 text-xs text-amber-100/90 space-y-1.5 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-bold text-amber-300">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>
                      {typeof window !== 'undefined' &&
                      window.location.hostname.endsWith('github.io')
                        ? 'GitHub Pages · Mode Salon en ligne'
                        : 'Fonctionnement du Salon en ligne'}
                    </span>
                  </div>
                  <p>
                    GitHub Pages héberge uniquement des fichiers statiques et ne fait pas
                    tourner le serveur Node.js temps réel. C’est pourquoi la création d’un salon
                    en ligne ne répond pas sur <strong>github.io</strong> sans serveur externe.
                  </p>
                  <p className="text-amber-200/80">
                    Pour jouer en ligne depuis GitHub Pages, indiquez ci-dessous l’adresse{' '}
                    <code className="text-amber-300 font-mono-nums">wss://…/ws</code> d’un
                    serveur Node hébergé (Render, Railway, Fly.io). Sinon, le mode{' '}
                    <strong>Partie Locale (Solo + IA ou Amis)</strong> fonctionne à 100 % hors
                    serveur !
                  </p>
                </div>

                <div className="pt-2 border-t border-amber-500/20 space-y-1.5">
                  <label className="text-[11px] font-semibold text-amber-200/80 block">
                    Adresse du serveur multijoueur (laisser vide si hébergé via Node)
                  </label>
                  <input
                    type="url"
                    value={customWsUrl}
                    onChange={(e) => onChangeCustomWsUrl(e.target.value)}
                    placeholder="wss://mon-serveur-pekin.onrender.com/ws"
                    className="w-full px-3 py-2 rounded-xl bg-[#22100C] border border-amber-500/25 text-xs text-[#FFF3D6] placeholder:text-amber-200/35"
                  />
                </div>

                {onlineState.error && (
                  <p className="text-xs font-semibold text-red-300">
                    {onlineState.error}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#22100C] border-2 border-amber-400/50">
                  <div>
                    <div className="text-xs text-amber-200/75">
                      Code du salon à partager
                    </div>
                    <div className="font-mono-nums text-2xl font-bold text-amber-300 tracking-widest">
                      {onlineState.roomCode}
                    </div>
                  </div>
                  {onlineState.hostClientId === onlineState.clientId &&
                    onlineState.members.length < 6 && (
                      <button
                        type="button"
                        onClick={onOnlineAddBot}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-xs font-bold text-emerald-50 cursor-pointer"
                      >
                        <Bot className="w-3.5 h-3.5" />
                        <span>+ Bot IA</span>
                      </button>
                    )}
                </div>

                <div className="space-y-2">
                  {onlineState.members.map((m) => {
                    const preset =
                      DETECTIVE_PRESETS.find((d) => d.id === m.presetId) ??
                      DETECTIVE_PRESETS[0];
                    return (
                      <div
                        key={m.clientId}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#22100C]/80 border border-amber-500/20 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: preset.hex }}
                          />
                          <span className="font-bold text-[#FFF3D6]">
                            {m.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-amber-200/70">
                            {m.isAI
                              ? 'Bot IA'
                              : m.connected
                                ? 'Connecté'
                                : 'Hors-ligne'}
                          </span>
                          {m.isAI &&
                            onlineState.hostClientId === onlineState.clientId && (
                              <button
                                type="button"
                                onClick={() => onOnlineRemoveBot(m.clientId)}
                                className="text-red-400 hover:text-red-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {onlineState.hostClientId === onlineState.clientId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPlayersModalOpen(false);
                      onOnlineStartGame();
                    }}
                    className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-[#FFF8E6] font-display font-bold text-base shadow-[0_3px_0_#7F1D1D] cursor-pointer"
                  >
                    Démarrer la Partie (complète avec IA si seul)
                  </button>
                ) : (
                  <p className="text-xs text-center text-amber-200/75">
                    En attente du lancement par l’hôte...
                  </p>
                )}

                {onlineState.error && (
                  <p className="text-xs font-semibold text-red-300">
                    {onlineState.error}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
