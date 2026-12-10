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
    <div className="min-h-screen w-full bg-[#121624] text-[#F5ECD7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {/* Top Title Strip */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-amber-300">
              Pékin Crépusculaire · Plateau 3D Cel-Shading · 2 à 6 Détectives
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#F5ECD7] text-balance">
              Les Mystères de Pékin
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton />
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#1A2033] border border-white/10">
            <button
              type="button"
              onClick={() => handleModeSelect('solo')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                playMode === 'solo'
                  ? 'bg-[#D93829] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>Solo vs IA</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSelect('pass_and_play')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                playMode === 'pass_and_play'
                  ? 'bg-[#D93829] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Passe-manette local</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSelect('online')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                playMode === 'online'
                  ? 'bg-[#D93829] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Salon en ligne</span>
            </button>
            </div>
          </div>
        </header>

        {/* Two-column layout: Left = Mystery Booklet & Generator, Right = Players & Decryption Mode */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: Mystery Booklet */}
          <section className="lg:col-span-7 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl font-bold text-[#F5ECD7] flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-amber-400" />
                <span>Livret d’Énigmes ({mysteries.length})</span>
              </h2>
              <span className="text-xs text-slate-400">
                Sélectionnez une affaire pour la partie
              </span>
            </div>

            {/* Featured Selected Mystery Preview */}
            <div className="rounded-2xl border border-amber-400/35 bg-[#181E32] p-5 grid grid-cols-1 md:grid-cols-5 gap-5 items-stretch">
              <div className="md:col-span-2">
                <MysteryIllustration
                  mystery={selectedMystery}
                  className="h-44 md:h-full min-h-[168px] w-full"
                />
              </div>
              <div className="md:col-span-3 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-amber-300">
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
                  <h3 className="font-display text-xl font-bold text-[#F5ECD7]">
                    {selectedMystery.title}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {selectedMystery.story}
                  </p>
                </div>
                {selectedMystery.storyHint && (
                  <div className="text-xs text-emerald-300/90 pt-2 border-t border-white/10">
                    Rumeur initiale : {selectedMystery.storyHint}
                  </div>
                )}
                {playMode !== 'online' && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={onStartLocalGame}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold shadow-lg transition-colors cursor-pointer"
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
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-white/10 bg-[#181E32]/75 hover:border-amber-400/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-amber-300/90 mb-1">
                      <span className="font-mono-nums">N°{m.number}</span>
                      <span>{m.difficulty}</span>
                    </div>
                    <div className="font-semibold text-sm text-[#F5ECD7] line-clamp-1">
                      {m.title}
                    </div>
                    <div className="text-xs text-slate-400 line-clamp-2 mt-1">
                      {m.story}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* AI Mystery Generator */}
            <form
              onSubmit={handleGenerateMystery}
              className="rounded-2xl border border-emerald-400/25 bg-[#151D2E] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-[#F5ECD7] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>Générateur d’Énigmes Inédites</span>
                </h3>
                <span className="text-xs text-emerald-300/80">
                  Validation logique automatique
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={themeInput}
                  onChange={(e) => setThemeInput(e.target.value)}
                  placeholder="Ex : Vol d’un cerf-volant impérial pendant la fête des lanternes..."
                  className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0F1422] border border-white/15 text-sm text-[#F5ECD7] placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <select
                  value={genDifficulty}
                  onChange={(e) =>
                    setGenDifficulty(e.target.value as Mystery['difficulty'])
                  }
                  className="px-3 py-2.5 rounded-lg bg-[#0F1422] border border-white/15 text-sm text-[#F5ECD7] focus:outline-none focus:border-amber-400"
                >
                  <option value="Initié">Initié (1 menteur)</option>
                  <option value="Détective">Détective (2 menteurs)</option>
                  <option value="Maître">Maître (2 menteurs)</option>
                </select>
                <button
                  type="submit"
                  disabled={generating}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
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
                <p className="text-xs text-red-300">{genError}</p>
              )}
            </form>
          </section>

          {/* RIGHT: Decryption Mode + Players / Online Room */}
          <section className="lg:col-span-5 space-y-5">
            {/* Decryption Mode Selector */}
            <div className="rounded-2xl border border-white/10 bg-[#181E32] p-5 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#F5ECD7]">
                Mode de Décryptage 3D
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onChangeDecryptionMode('classic')}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    decryptionMode === 'classic'
                      ? 'border-[#D93829] bg-[#D93829]/15'
                      : 'border-white/10 bg-black/20 hover:border-white/25'
                  }`}
                >
                  <div className="font-semibold text-sm text-[#F5ECD7]">
                    Classique MB 3D
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Filtre rouge, miroir du Sage et grille perforée SPY.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDecryptionMode('tactile')}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    decryptionMode === 'tactile'
                      ? 'border-amber-400 bg-amber-400/15'
                      : 'border-white/10 bg-black/20 hover:border-white/25'
                  }`}
                >
                  <div className="font-semibold text-sm text-[#F5ECD7]">
                    Mini-énigmes Tactiles 3D
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Sceaux de jade, estampe à gratter, astrolabe et ombres chinoises.
                  </p>
                </button>
              </div>
            </div>

            {/* Players / Bots Configuration OR Online Lobby */}
            {playMode !== 'online' ? (
              <div className="rounded-2xl border border-white/10 bg-[#181E32] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#F5ECD7]">
                      Détectives en Pousse-Pousse ({players.length}/6)
                    </h2>
                    <p className="text-xs text-slate-400">
                      À défaut de joueur humain, ajoutez des bots IA.
                    </p>
                  </div>
                  {players.length < 6 && (
                    <button
                      type="button"
                      onClick={addPlayerSlot}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-amber-300 cursor-pointer"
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
                        className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#111524] border border-white/10"
                      >
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-white/40"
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
                          className="bg-[#1A2033] text-xs font-semibold text-[#F5ECD7] rounded-lg px-2 py-1.5 border border-white/10"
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
                          className="flex-1 min-w-0 bg-transparent border-b border-white/15 px-1.5 py-1 text-xs text-[#F5ECD7] focus:outline-none focus:border-amber-400"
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
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                            p.isAI
                              ? 'bg-emerald-700/50 text-emerald-200 border border-emerald-500/40'
                              : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                          } ${playMode === 'solo' && idx === 0 ? 'opacity-60 cursor-not-allowed' : ''}`}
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
                            className="p-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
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
                  className="w-full py-3.5 px-6 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white font-semibold text-base shadow-xl flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Dice5 className="w-5 h-5" />
                  <span>Lancer l’Enquête en 3D</span>
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-[#181E32] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#F5ECD7]">
                  Salon Multijoueur en Ligne
                </h2>

                {!onlineState.roomCode ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="text-xs text-slate-300 space-y-1">
                        <span>Votre nom de détective</span>
                        <input
                          type="text"
                          value={onlineName}
                          onChange={(e) => setOnlineName(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-[#111524] border border-white/15 text-sm text-[#F5ECD7]"
                        />
                      </label>
                      <label className="text-xs text-slate-300 space-y-1">
                        <span>Pion Pousse-Pousse</span>
                        <select
                          value={onlinePresetId}
                          onChange={(e) => setOnlinePresetId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-[#111524] border border-white/15 text-sm text-[#F5ECD7]"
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
                      className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white font-semibold text-sm transition-colors cursor-pointer"
                    >
                      Créer un Salon avec cette Énigme
                    </button>

                    <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                      <input
                        type="text"
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                        placeholder="Code salon (ex: A7K9P)"
                        maxLength={6}
                        className="flex-1 px-3 py-2 rounded-lg bg-[#111524] border border-white/15 text-sm font-mono-nums uppercase text-[#F5ECD7]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onJoinOnlineRoom(joinCodeInput, onlineName, onlinePresetId)
                        }
                        className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                      >
                        Rejoindre
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#111524] border border-amber-400/40">
                      <div>
                        <div className="text-xs text-slate-400">Code du salon à partager</div>
                        <div className="font-mono-nums text-2xl font-bold text-amber-300 tracking-widest">
                          {onlineState.roomCode}
                        </div>
                      </div>
                      {onlineState.hostClientId === onlineState.clientId &&
                        onlineState.members.length < 6 && (
                          <button
                            type="button"
                            onClick={onOnlineAddBot}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700/60 hover:bg-emerald-600/70 text-xs font-semibold text-emerald-100 cursor-pointer"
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
                            className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/25 border border-white/10 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: preset.hex }}
                              />
                              <span className="font-semibold text-[#F5ECD7]">
                                {m.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-slate-400">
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
                        className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white font-semibold text-sm cursor-pointer"
                      >
                        Démarrer la Partie (complète avec IA si seul)
                      </button>
                    ) : (
                      <p className="text-xs text-center text-slate-400">
                        En attente du lancement par l’hôte...
                      </p>
                    )}
                  </div>
                )}

                {onlineState.error && (
                  <p className="text-xs text-red-300">{onlineState.error}</p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
