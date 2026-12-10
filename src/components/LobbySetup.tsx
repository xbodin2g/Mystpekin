import React, { useState } from 'react';
import {
  Bot,
  BookOpen,
  Dice5,
  Globe,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  User,
  Users,
} from 'lucide-react';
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
  onCreateOnlineRoom: (playerName: string, presetId: string) => void;
  onJoinOnlineRoom: (code: string, playerName: string, presetId: string) => void;
  onOnlineAddBot: () => void;
  onOnlineRemoveBot: (botId: string) => void;
  onOnlineStartGame: () => void;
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
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onOnlineAddBot,
  onOnlineRemoveBot,
  onOnlineStartGame,
}) => {
  const [themeInput, setThemeInput] = useState('');
  const [genDifficulty, setGenDifficulty] = useState<Mystery['difficulty']>('Détective');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [onlineName, setOnlineName] = useState(DETECTIVE_PRESETS[0].name);
  const [onlinePresetId, setOnlinePresetId] = useState(DETECTIVE_PRESETS[0].id);
  const [joinCodeInput, setJoinCodeInput] = useState('');

  const handleModeSelect = (nextMode: PlayMode) => {
    onChangePlayMode(nextMode);
    if (nextMode === 'solo') {
      const firstHuman: PlayerSetupConfig = {
        presetId: players[0]?.presetId ?? DETECTIVE_PRESETS[0].id,
        name: players[0]?.name ?? DETECTIVE_PRESETS[0].name,
        isAI: false,
      };
      const bots = players.slice(1).map((p, idx) => ({
        ...p,
        isAI: true,
        name: p.name.includes('(IA)') ? p.name : `${DETECTIVE_PRESETS[(idx + 1) % 6].name} (IA)`,
      }));
      if (bots.length === 0) {
        bots.push({
          presetId: DETECTIVE_PRESETS[1].id,
          name: `${DETECTIVE_PRESETS[1].name} (IA)`,
          isAI: true,
        });
      }
      onChangePlayers([firstHuman, ...bots]);
    } else if (nextMode === 'pass_and_play') {
      if (players.length < 2) {
        onChangePlayers([
          { presetId: DETECTIVE_PRESETS[0].id, name: DETECTIVE_PRESETS[0].name, isAI: false },
          { presetId: DETECTIVE_PRESETS[1].id, name: DETECTIVE_PRESETS[1].name, isAI: false },
        ]);
      }
    }
  };

  const addPlayerSlot = () => {
    if (players.length >= 6) return;
    const used = new Set(players.map((p) => p.presetId));
    const preset =
      DETECTIVE_PRESETS.find((p) => !used.has(p.id)) ??
      DETECTIVE_PRESETS[players.length % DETECTIVE_PRESETS.length];
    const isBot = playMode === 'solo';
    onChangePlayers([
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
    onChangePlayers(players.filter((_, i) => i !== idx));
  };

  const updatePlayer = (idx: number, patch: Partial<PlayerSetupConfig>) => {
    onChangePlayers(
      players.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    );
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
          "Le générateur IA nécessite le serveur Node actif (hors hébergement statique GitHub Pages). Les 12 énigmes du livret restent jouables !",
        );
      }
      const data = await resp.json();
      if (!resp.ok || !data.mystery) {
        throw new Error(data.error || 'Impossible de générer l’énigme.');
      }
      onMysteryGenerated(data.mystery);
      setThemeInput('');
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

  return (
    <div
      className="min-h-screen w-full bg-[#22110E] text-[#FFF3D6]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 12%, rgba(245, 158, 11, 0.16), transparent 45%), radial-gradient(circle at 85% 20%, rgba(217, 56, 41, 0.16), transparent 48%)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Top Title Strip */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-amber-500/25 pb-6">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-amber-300 tracking-wide">
              Pékin aux Lanternes · Plateau 3D Cel-Shading · 2 à 6 Détectives
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#FFF8E6] text-balance drop-shadow-[0_2px_0_rgba(20,7,5,0.8)]">
              Les Mystères de Pékin
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton />
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#341914] border-2 border-amber-500/35 shadow-md">
              <button
                type="button"
                onClick={() => handleModeSelect('solo')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  playMode === 'solo'
                    ? 'bg-[#D93829] text-[#FFF8E6] shadow'
                    : 'text-amber-100/80 hover:text-white'
                }`}
              >
                <Bot className="w-4 h-4" />
                <span>Solo vs IA</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeSelect('pass_and_play')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  playMode === 'pass_and_play'
                    ? 'bg-[#D93829] text-[#FFF8E6] shadow'
                    : 'text-amber-100/80 hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Passe-manette local</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeSelect('online')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-display text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  playMode === 'online'
                    ? 'bg-[#D93829] text-[#FFF8E6] shadow'
                    : 'text-amber-100/80 hover:text-white'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>Salon en ligne</span>
              </button>
            </div>
          </div>
        </header>

        {/* Two-column layout: Left = Mystery Booklet & Generator, Right = Players / Online Room */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: Mystery Booklet + Integrated Decryption Mode */}
          <section className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl font-bold text-[#FFF8E6] flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-amber-400" />
                <span>Livret d’Énigmes ({mysteries.length})</span>
              </h2>
              <span className="text-xs font-semibold text-amber-200/75">
                Choisissez l’affaire et son mode de décryptage
              </span>
            </div>

            {/* Featured Selected Mystery Preview (Warm Parchment BD Card) */}
            <div className="rounded-2xl bd-paper p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-5 items-stretch">
                <div className="md:col-span-2">
                  <MysteryIllustration
                    mystery={selectedMystery}
                    className="h-44 md:h-full min-h-[168px] w-full border-2 border-[#7C3A1D]"
                  />
                </div>
                <div className="md:col-span-3 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#B91C1C]">
                      <span className="font-mono-nums">Énigme N°{selectedMystery.number}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedMystery.difficulty}</span>
                      {selectedMystery.isCustom && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Création IA</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#2D120B]">
                      {selectedMystery.title}
                    </h3>
                    <p className="text-sm font-medium text-[#4B2317] leading-relaxed">
                      {selectedMystery.story}
                    </p>
                  </div>
                  {selectedMystery.storyHint && (
                    <div className="text-xs font-bold text-[#0F766E] pt-2 border-t border-[#8C4A1C]/25">
                      Rumeur de quartier : {selectedMystery.storyHint}
                    </div>
                  )}
                </div>
              </div>

              {/* Integrated Decryption Mode Selection right inside the Mystery Choice Card */}
              <div className="pt-3 border-t-2 border-[#8C4A1C]/20 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#2D120B]">
                    Paramètre de l’énigme : Mode de décryptage des témoins
                  </span>
                  <span className="text-xs font-bold text-[#9A3412]">
                    {decryptionMode === 'classic'
                      ? 'Accessoires de plateau'
                      : 'Casse-têtes Myst / 7th Guest'}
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
                      Mode Moderne (Myst / 7th Guest)
                    </div>
                    <p
                      className={`text-xs mt-0.5 ${
                        decryptionMode === 'tactile' ? 'text-emerald-50' : 'text-[#6B331B]'
                      }`}
                    >
                      Taquin impérial, suites logiques, réseau de lanternes et anneaux d’horlogerie.
                    </p>
                  </button>
                </div>

                {playMode !== 'online' && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={onStartLocalGame}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-[#FFF8E6] font-display text-sm font-bold shadow-[0_3px_0_#7F1D1D] transition-colors cursor-pointer"
                    >
                      <Dice5 className="w-4 h-4" />
                      <span>Jouer cette énigme en 3D</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Booklet Cards List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pekin-scroll pr-1">
              {mysteries.map((m) => {
                const active = m.id === selectedMystery.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMystery(m)}
                    className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-300 bg-[#4A2118] shadow-[0_3px_0_rgba(20,7,5,0.6)]'
                        : 'border-amber-500/25 bg-[#311712] hover:border-amber-400/65'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-amber-300 mb-1">
                      <span className="font-mono-nums">N°{m.number}</span>
                      <span>{m.difficulty}</span>
                    </div>
                    <div className="font-display font-bold text-base text-[#FFF8E6] line-clamp-1">
                      {m.title}
                    </div>
                    <div className="text-xs text-amber-100/75 line-clamp-2 mt-1">
                      {m.story}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* AI Mystery Generator */}
            <form
              onSubmit={handleGenerateMystery}
              className="rounded-2xl border-2 border-amber-400/35 bg-[#311712] p-5 space-y-3 shadow-xl"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-[#FFF8E6] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Générateur d’Énigmes Inédites</span>
                </h3>
                <span className="text-xs font-semibold text-amber-300/85">
                  Validation logique automatique
                </span>
              </div>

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
                      <span>Créer une énigme</span>
                    </>
                  )}
                </button>
              </div>

              {genError && (
                <p className="text-xs font-semibold text-red-300">{genError}</p>
              )}
            </form>
          </section>

          {/* RIGHT: Players / Bots OR Online Room */}
          <section className="lg:col-span-5 space-y-5">
            {playMode !== 'online' ? (
              <div className="rounded-2xl border-2 border-amber-400/40 bg-[#311712] p-5 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#FFF8E6]">
                      Détectives en Pousse-Pousse ({players.length}/6)
                    </h2>
                    <p className="text-xs text-amber-200/75">
                      À défaut de joueur humain, ajoutez des bots IA.
                    </p>
                  </div>
                  {players.length < 6 && (
                    <button
                      type="button"
                      onClick={addPlayerSlot}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-xs font-bold text-amber-200 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {players.map((p, idx) => {
                    const preset =
                      DETECTIVE_PRESETS.find((d) => d.id === p.presetId) ??
                      DETECTIVE_PRESETS[0];
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#22100C] border border-amber-500/25"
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
                              name: p.isAI ? `${nextPreset.name} (IA)` : nextPreset.name,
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
                          onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                          className="flex-1 min-w-0 bg-transparent border-b border-amber-400/30 px-1.5 py-1 text-xs font-semibold text-[#FFF3D6] focus:outline-none focus:border-amber-400"
                        />

                        <button
                          type="button"
                          disabled={playMode === 'solo' && idx === 0}
                          onClick={() =>
                            updatePlayer(idx, {
                              isAI: !p.isAI,
                              name: !p.isAI
                                ? `${preset.name} (IA)`
                                : preset.name,
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                            p.isAI
                              ? 'bg-[#0F766E]/60 text-emerald-100 border border-emerald-400/45'
                              : 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                          } ${playMode === 'solo' && idx === 0 ? 'opacity-65 cursor-not-allowed' : ''}`}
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

                <button
                  type="button"
                  onClick={onStartLocalGame}
                  className="w-full py-3.5 px-6 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-[#FFF8E6] font-display font-bold text-lg shadow-[0_4px_0_#7F1D1D,0_14px_28px_rgba(0,0,0,0.45)] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Dice5 className="w-5 h-5" />
                  <span>Lancer l’Enquête en 3D</span>
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-amber-400/40 bg-[#311712] p-5 space-y-4 shadow-xl">
                <h2 className="font-display text-xl font-bold text-[#FFF8E6]">
                  Salon Multijoueur en Ligne
                </h2>

                {!onlineState.roomCode ? (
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
                        onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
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
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#22100C] border-2 border-amber-400/50">
                      <div>
                        <div className="text-xs text-amber-200/75">Code du salon à partager</div>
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
                                {m.isAI ? 'Bot IA' : m.connected ? 'Connecté' : 'Hors-ligne'}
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
                        onClick={onOnlineStartGame}
                        className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-[#FFF8E6] font-display font-bold text-base shadow-[0_3px_0_#7F1D1D] cursor-pointer"
                      >
                        Démarrer la Partie (complète avec IA si seul)
                      </button>
                    ) : (
                      <p className="text-xs text-center text-amber-200/75">
                        En attente du lancement par l’hôte...
                      </p>
                    )}
                  </div>
                )}

                {onlineState.error && (
                  <p className="text-xs font-semibold text-red-300">{onlineState.error}</p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
