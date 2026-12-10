import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Dice5,
  Eye,
  HelpCircle,
  Home,
  Navigation,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine.ts';
import { AccusationModal } from './components/AccusationModal.tsx';
import { BoxIntroOverlay } from './components/BoxIntroOverlay.tsx';
import { DeductionDrawer } from './components/DeductionDrawer.tsx';
import { LobbySetup, OnlineLobbyState } from './components/LobbySetup.tsx';
import { MysteryIllustration } from './components/MysteryIllustration.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SuspectPortrait } from './components/SuspectPortrait.tsx';
import { WitnessDecryptModal } from './components/WitnessDecryptModal.tsx';
import {
  pickAiAccusationSuspect,
  pickAiDragonMove,
  pickAiLocationArrivalDecision,
  pickAiNextStep,
  pickAiRickshawTarget,
} from './game/aiAgent.ts';
import { BOARD_NODES, getStepOptions } from './game/boardGraph.ts';
import { DETECTIVE_PRESETS, DRAGON_INFO, SUSPECTS, WITNESSES } from './game/constants.ts';
import {
  completeWitnessDecryptionAction,
  confirmPassDevice,
  createInitialGameState,
  getActivePlayer,
  moveDragonToNodeAction,
  PlayerSetupConfig,
  resolveIndicCardAction,
  resolveLocationArrivalChoice,
  rollDiceAction,
  selectDragonToMoveAction,
  startAccusationAtDragonAction,
  stepToNodeAction,
  submitAccusationAction,
  teleportViaRickshawAction,
  toggleSuspectEliminatedAction,
} from './game/engine.ts';
import { CURATED_MYSTERIES } from './game/mysteries.ts';
import {
  DecryptionMode,
  DragonColor,
  GameState,
  Mystery,
  PlayMode,
} from './game/types.ts';
import { CameraPreset, PekingBoardCanvas } from './three/PekingBoardCanvas.tsx';

const CUSTOM_MYSTERIES_STORAGE_KEY = 'pekin_custom_mysteries_v1';

function getDirectionLabel(fromId: string, toId: string): string {
  const from = BOARD_NODES[fromId];
  const to = BOARD_NODES[toId];
  if (to.label) return to.label;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dirs: string[] = [];
  if (dz < -0.8) dirs.push('Nord');
  else if (dz > 0.8) dirs.push('Sud');
  if (dx < -0.8) dirs.push('Ouest');
  else if (dx > 0.8) dirs.push('Est');
  return dirs.length > 0 ? dirs.join('-') : 'Avancer';
}

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [customMysteries, setCustomMysteries] = useState<Mystery[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_MYSTERIES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const allMysteries = useMemo(
    () => [...customMysteries, ...CURATED_MYSTERIES],
    [customMysteries],
  );

  const [selectedMystery, setSelectedMystery] = useState<Mystery>(
    CURATED_MYSTERIES[0],
  );
  const [playMode, setPlayMode] = useState<PlayMode>('solo');
  const [decryptionMode, setDecryptionMode] = useState<DecryptionMode>('tactile');
  const [setupPlayers, setSetupPlayers] = useState<PlayerSetupConfig[]>([
    { presetId: DETECTIVE_PRESETS[0].id, name: DETECTIVE_PRESETS[0].name, isAI: false },
    { presetId: DETECTIVE_PRESETS[1].id, name: `${DETECTIVE_PRESETS[1].name} (IA)`, isAI: true },
    { presetId: DETECTIVE_PRESETS[2].id, name: `${DETECTIVE_PRESETS[2].name} (IA)`, isAI: true },
  ]);

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [confirmDragonAccuseNode, setConfirmDragonAccuseNode] = useState<string | null>(null);

  // Online WebSocket state
  const clientIdRef = useRef<string>(
    `cli_${Math.random().toString(36).slice(2, 9)}`,
  );
  const wsRef = useRef<WebSocket | null>(null);
  const [onlineState, setOnlineState] = useState<OnlineLobbyState>({
    connected: false,
    roomCode: null,
    hostClientId: null,
    clientId: clientIdRef.current,
    members: [],
    error: null,
  });

  const connectWebSocket = useCallback((): Promise<WebSocket> => {
    return new Promise((resolve, reject) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        resolve(wsRef.current);
        return;
      }
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      ws.onopen = () => {
        wsRef.current = ws;
        setOnlineState((prev) => ({ ...prev, connected: true, error: null }));
        resolve(ws);
      };
      ws.onerror = () => {
        setOnlineState((prev) => ({
          ...prev,
          error:
            'Salon en ligne indisponible (serveur WebSocket requis ; jouez en Solo vs IA ou Passe-manette local hors-ligne / sur GitHub Pages).',
        }));
        reject(new Error('WS error'));
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'room:error') {
            setOnlineState((prev) => ({ ...prev, error: msg.error }));
          } else if (msg.type === 'room:state') {
            setOnlineState((prev) => ({
              ...prev,
              roomCode: msg.room.code,
              hostClientId: msg.room.hostClientId,
              members: msg.room.members,
              error: null,
            }));
            if (msg.room.gameState) {
              setGameState(msg.room.gameState);
            }
          }
        } catch {
          // ignore
        }
      };
      ws.onclose = () => {
        setOnlineState((prev) => ({ ...prev, connected: false }));
      };
    });
  }, []);

  const handleMysteryGenerated = (m: Mystery) => {
    const updated = [m, ...customMysteries];
    setCustomMysteries(updated);
    setSelectedMystery(m);
    try {
      localStorage.setItem(CUSTOM_MYSTERIES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleStartLocalGame = () => {
    soundEngine.playCardFlip();
    const initial = createInitialGameState({
      playMode,
      decryptionMode,
      mystery: selectedMystery,
      players: setupPlayers,
    });
    setGameState(initial);
    setCameraPreset('overview');
    setCameraTrigger((t) => t + 1);
  };

  const handleCreateOnlineRoom = async (playerName: string, presetId: string) => {
    try {
      const ws = await connectWebSocket();
      ws.send(
        JSON.stringify({
          type: 'room:create',
          clientId: clientIdRef.current,
          playerName,
          presetId,
          decryptionMode,
          mystery: selectedMystery,
        }),
      );
    } catch {
      // error already stored in onlineState
    }
  };

  const handleJoinOnlineRoom = async (
    code: string,
    playerName: string,
    presetId: string,
  ) => {
    try {
      const ws = await connectWebSocket();
      ws.send(
        JSON.stringify({
          type: 'room:join',
          code,
          clientId: clientIdRef.current,
          playerName,
          presetId,
        }),
      );
    } catch {
      // error already stored in onlineState
    }
  };

  const sendOnlineAction = (action: string, payload: Record<string, unknown> = {}) => {
    wsRef.current?.send(
      JSON.stringify({ type: 'game:action', action, ...payload }),
    );
  };

  // Determine whether the local user controls the current active player
  const activePlayer = gameState ? getActivePlayer(gameState) : null;
  const canLocalInteract = Boolean(
    gameState &&
      activePlayer &&
      !activePlayer.isAI &&
      (gameState.playMode !== 'online' || activePlayer.id === clientIdRef.current),
  );

  // Offline / Local AI Bot Runner
  useEffect(() => {
    if (!gameState || gameState.playMode === 'online') return;
    if (gameState.phase === 'GAME_OVER') return;
    const active = getActivePlayer(gameState);
    if (!active.isAI) return;

    const timer = window.setTimeout(() => {
      setGameState((curr) => {
        if (!curr || curr.phase === 'GAME_OVER') return curr;
        const currActive = getActivePlayer(curr);
        if (!currActive.isAI) return curr;

        switch (curr.phase) {
          case 'ROLL_DICE':
            soundEngine.playDiceRoll();
            return rollDiceAction(curr);
          case 'CHOOSING_PATH': {
            const decision = pickAiNextStep(curr);
            if (decision.type === 'accuse_dragon') {
              return startAccusationAtDragonAction(curr, decision.nodeId);
            }
            soundEngine.playRickshawBell();
            return stepToNodeAction(curr, decision.nodeId);
          }
          case 'ARRIVED_LOCATION_CHOICE':
            return resolveLocationArrivalChoice(
              curr,
              pickAiLocationArrivalDecision(curr),
            );
          case 'PICK_RICKSHAW_TARGET':
            soundEngine.playRickshawBell();
            return teleportViaRickshawAction(curr, pickAiRickshawTarget(curr));
          case 'WITNESS_DECRYPT':
            return completeWitnessDecryptionAction(curr, true);
          case 'INDIC_CARD_MODAL': {
            const move = pickAiDragonMove(curr);
            return resolveIndicCardAction(curr, move.dragon);
          }
          case 'MOVE_DRAGON_TARGET': {
            const move = pickAiDragonMove(curr);
            return moveDragonToNodeAction(
              selectDragonToMoveAction(curr, move.dragon),
              move.targetNodeId,
            );
          }
          case 'ACCUSATION_MODAL': {
            const suspectId = pickAiAccusationSuspect(curr);
            const res = submitAccusationAction(curr, suspectId);
            soundEngine.playGong(res.phase === 'GAME_OVER' && res.winnerId !== null);
            return res;
          }
          default:
            return curr;
        }
      });
    }, 680);

    return () => clearTimeout(timer);
  }, [gameState]);

  // Dispatch helpers (handle both Local and Online cleanly!)
  const dispatchRollDice = () => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playDiceRoll();
    if (gameState.playMode === 'online') {
      sendOnlineAction('rollDice');
    } else {
      setGameState((s) => (s ? rollDiceAction(s) : s));
    }
  };

  const dispatchStepToNode = (nodeId: string) => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playRickshawBell();
    if (gameState.playMode === 'online') {
      sendOnlineAction('stepToNode', { nodeId });
    } else {
      setGameState((s) => (s ? stepToNodeAction(s, nodeId) : s));
    }
  };

  const dispatchResolveLocation = (stopHere: boolean) => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playCardFlip();
    if (gameState.playMode === 'online') {
      sendOnlineAction('resolveLocation', { stopHere });
    } else {
      setGameState((s) => (s ? resolveLocationArrivalChoice(s, stopHere) : s));
    }
  };

  const dispatchRickshawTeleport = (nodeId: string) => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playRickshawBell();
    if (gameState.playMode === 'online') {
      sendOnlineAction('teleportRickshaw', { nodeId });
    } else {
      setGameState((s) => (s ? teleportViaRickshawAction(s, nodeId) : s));
    }
  };

  const dispatchResolveIndic = () => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playCardFlip();
    if (gameState.playMode === 'online') {
      sendOnlineAction('resolveIndic');
    } else {
      setGameState((s) => (s ? resolveIndicCardAction(s) : s));
    }
  };

  const dispatchSelectDragonToMove = (dragon: DragonColor) => {
    if (!gameState || !canLocalInteract) return;
    if (gameState.playMode === 'online') {
      sendOnlineAction('selectDragonToMove', { dragon });
    } else {
      setGameState((s) => (s ? selectDragonToMoveAction(s, dragon) : s));
    }
  };

  const dispatchMoveDragonToNode = (nodeId: string) => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playStepTick();
    if (gameState.playMode === 'online') {
      sendOnlineAction('moveDragonToNode', { nodeId });
    } else {
      setGameState((s) => (s ? moveDragonToNodeAction(s, nodeId) : s));
    }
  };

  const dispatchCompleteDecrypt = (autoApply: boolean) => {
    if (!gameState || !canLocalInteract) return;
    if (gameState.playMode === 'online') {
      sendOnlineAction('completeDecrypt', { autoApply });
    } else {
      setGameState((s) => (s ? completeWitnessDecryptionAction(s, autoApply) : s));
    }
  };

  const dispatchConfirmDragonAccuse = (dragonNodeId: string) => {
    setConfirmDragonAccuseNode(null);
    if (!gameState || !canLocalInteract) return;
    if (gameState.playMode === 'online') {
      sendOnlineAction('startAccuse', { nodeId: dragonNodeId });
    } else {
      setGameState((s) => (s ? startAccusationAtDragonAction(s, dragonNodeId) : s));
    }
  };

  const dispatchSubmitAccusation = (suspectId: number) => {
    if (!gameState || !canLocalInteract) return;
    if (gameState.playMode === 'online') {
      sendOnlineAction('submitAccuse', { suspectId });
    } else {
      setGameState((s) => {
        if (!s) return s;
        const next = submitAccusationAction(s, suspectId);
        soundEngine.playGong(next.winnerId !== null);
        return next;
      });
    }
  };

  const localNotebookPlayer = useMemo(() => {
    if (!gameState) return null;
    if (gameState.playMode === 'online') {
      return (
        gameState.players.find((p) => p.id === clientIdRef.current) ??
        gameState.players[0]
      );
    }
    if (gameState.playMode === 'solo') {
      return gameState.players.find((p) => !p.isAI) ?? gameState.players[0];
    }
    return getActivePlayer(gameState);
  }, [gameState]);

  const stepOptions = useMemo(() => {
    if (!gameState || gameState.phase !== 'CHOOSING_PATH' || !activePlayer) {
      return { openNeighbors: [], dragonNeighbors: [] };
    }
    return getStepOptions(
      activePlayer.nodeId,
      activePlayer.previousNodeId,
      gameState.dragons,
    );
  }, [gameState, activePlayer]);

  if (showIntro) {
    return (
      <>
        <BoxIntroOverlay onFinish={() => setShowIntro(false)} />
        <OfflineIndicator />
      </>
    );
  }

  if (!gameState) {
    return (
      <>
        <LobbySetup
          mysteries={allMysteries}
          selectedMystery={selectedMystery}
          onSelectMystery={setSelectedMystery}
          onMysteryGenerated={handleMysteryGenerated}
          playMode={playMode}
          onChangePlayMode={setPlayMode}
          decryptionMode={decryptionMode}
          onChangeDecryptionMode={setDecryptionMode}
          players={setupPlayers}
          onChangePlayers={setSetupPlayers}
          onStartLocalGame={handleStartLocalGame}
          onlineState={onlineState}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onOnlineAddBot={() =>
            wsRef.current?.send(JSON.stringify({ type: 'room:add_bot' }))
          }
          onOnlineRemoveBot={(botId) =>
            wsRef.current?.send(JSON.stringify({ type: 'room:remove_bot', botId }))
          }
          onOnlineStartGame={() =>
            wsRef.current?.send(JSON.stringify({ type: 'room:start' }))
          }
        />
        <OfflineIndicator />
      </>
    );
  }

  const toggleMute = () => {
    soundEngine.muted = !muted;
    setMuted(!muted);
  };

  const remainingForLocal =
    localNotebookPlayer
      ? SUSPECTS.length - localNotebookPlayer.eliminatedSuspectIds.length
      : 12;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#22110E] select-none">
      {/* FULLSCREEN 3D CEL-SHADED BOARD CANVAS */}
      <PekingBoardCanvas
        gameState={gameState}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        canLocalInteract={canLocalInteract}
        onSelectNextNode={dispatchStepToNode}
        onSelectAccuseDragon={(dNodeId) => setConfirmDragonAccuseNode(dNodeId)}
        onSelectRickshawTarget={dispatchRickshawTeleport}
        onSelectDragonTarget={dispatchMoveDragonToNode}
        onSelectDragonToMove={dispatchSelectDragonToMove}
      />

      {/* TOP COMPACT BAR (Solid/semi-opaque, zero backdrop-blur over WebGL!) */}
      <header className="fixed top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#2D1611]/95 border-2 border-amber-400/45 shadow-xl">
          <button
            type="button"
            onClick={() => {
              setGameState(null);
              setDrawerOpen(false);
            }}
            className="p-1.5 rounded-lg text-amber-200/85 hover:text-white hover:bg-amber-500/20 transition-colors cursor-pointer"
            title="Retour au menu"
          >
            <Home className="w-4 h-4" />
          </button>
          <div className="h-5 w-px bg-amber-300/25" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
              <span>Énigme N°{gameState.mystery.number}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">Tour {gameState.turnNumber}</span>
              {gameState.roomCode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-nums">Salon {gameState.roomCode}</span>
                </>
              )}
            </div>
            <div className="font-display text-sm font-bold text-[#FFF3D6] truncate max-w-[260px] sm:max-w-sm">
              {gameState.mystery.title}
            </div>
          </div>
        </div>

        {/* Turn Players Strip & Utility Icons */}
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl bg-[#2D1611]/95 border-2 border-amber-400/35 shadow-xl">
          <div className="hidden md:flex items-center gap-2 pr-2 border-r border-amber-300/20">
            {gameState.players.map((p, idx) => {
              const isTurn = idx === gameState.currentPlayerIndex;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors ${
                    p.status === 'eliminated'
                      ? 'opacity-40 line-through'
                      : isTurn
                        ? 'bg-amber-500/25 border border-amber-300/70 text-[#FFF3D6] font-bold'
                        : 'text-amber-100/80'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.colorHex }}
                  />
                  <span className="truncate max-w-[95px]">{p.name}</span>
                </div>
              );
            })}
          </div>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="p-1.5 rounded-lg text-amber-200/85 hover:text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
            title="Règles rapides"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="p-1.5 rounded-lg text-amber-200/85 hover:text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
            title={muted ? 'Activer le son' : 'Couper le son'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>
      <OfflineIndicator />

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(920px,95vw)] flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#2D1611]/95 border-2 border-b-0 border-amber-400/45 text-[11px] font-bold text-amber-200 hover:text-white cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Afficher les commandes</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Masquer les commandes</span>
            </>
          )}
        </button>

        {!dockCollapsed && activePlayer && (
          <div className="pointer-events-auto w-full rounded-2xl bd-panel bg-[#2D1611]/96 border-amber-400/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            {/* Left: Active Turn Info + Directional/Dice Controls */}
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              <div className="flex items-center gap-2.5 pr-3 border-r border-amber-300/20">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/50 shrink-0"
                  style={{ backgroundColor: activePlayer.colorHex }}
                />
                <div>
                  <div className="text-xs font-bold text-[#FFF3D6]">
                    {activePlayer.name}
                  </div>
                  <div className="text-[11px] text-amber-300">
                    {activePlayer.isAI
                      ? 'Détective IA en action...'
                      : !canLocalInteract
                        ? 'Tour d’un autre joueur...'
                        : gameState.phase === 'ROLL_DICE'
                          ? 'Lancez le dé pour circuler'
                          : gameState.phase === 'CHOOSING_PATH'
                            ? `Choisissez une direction (${gameState.remainingSteps} pas restant${gameState.remainingSteps > 1 ? 's' : ''})`
                            : gameState.phase === 'PICK_RICKSHAW_TARGET'
                              ? 'Cliquez sur n’importe quelle case verte sur le plateau'
                              : gameState.phase === 'MOVE_DRAGON_TARGET'
                                ? 'Sélectionnez un Dragon puis un Carreau orange'
                                : 'Enquête en cours'}
                  </div>
                </div>
              </div>

              {/* Roll Dice Button */}
              {canLocalInteract && gameState.phase === 'ROLL_DICE' && (
                <button
                  type="button"
                  onClick={dispatchRollDice}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/40 text-white text-sm font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Dice5 className="w-4 h-4" />
                  <span>Lancer le Dé</span>
                </button>
              )}

              {/* Directional Step Buttons at Crossroads (doubles 3D arrow clicks!) */}
              {canLocalInteract && gameState.phase === 'CHOOSING_PATH' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-nums text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 mr-1">
                    Dé: {gameState.diceValue} · Reste: {gameState.remainingSteps}
                  </span>
                  {stepOptions.openNeighbors.map((nId) => (
                    <button
                      key={nId}
                      type="button"
                      onClick={() => dispatchStepToNode(nId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#291410] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{getDirectionLabel(activePlayer.nodeId, nId)}</span>
                    </button>
                  ))}
                  {stepOptions.dragonNeighbors.map((dn) => (
                    <button
                      key={dn.nodeId}
                      type="button"
                      onClick={() => setConfirmDragonAccuseNode(dn.nodeId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Accuser ({DRAGON_INFO[dn.dragon].name})</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Dragon Selector Buttons when Moving a Dragon */}
              {canLocalInteract && gameState.phase === 'MOVE_DRAGON_TARGET' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['red', 'green', 'blue', 'gold'] as DragonColor[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => dispatchSelectDragonToMove(c)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        gameState.pendingDragonToMove === c
                          ? 'border-amber-300 bg-amber-500/30 text-[#FFF3D6]'
                          : 'border-amber-500/25 bg-[#1B0C09]/60 text-amber-100/80'
                      }`}
                    >
                      {DRAGON_INFO[c].name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Camera Presets + Deduction Notebook Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:flex items-center gap-1 p-1 rounded-lg bg-[#1A0B08]/75 border border-amber-400/25">
                <button
                  type="button"
                  onClick={() => {
                    setCameraPreset('overview');
                    setCameraTrigger((t) => t + 1);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    cameraPreset === 'overview'
                      ? 'bg-amber-500/30 text-[#FFF3D6]'
                      : 'text-amber-200/70 hover:text-white'
                  }`}
                >
                  Vue Pékin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCameraPreset('follow');
                    setCameraTrigger((t) => t + 1);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    cameraPreset === 'follow'
                      ? 'bg-amber-500/30 text-[#FFF3D6]'
                      : 'text-amber-200/70 hover:text-white'
                  }`}
                >
                  Suivre Pion
                </button>
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border-2 border-amber-400/50 text-xs font-bold text-[#FFF3D6] transition-colors cursor-pointer whitespace-nowrap shadow"
              >
                <BookOpen className="w-4 h-4 text-amber-300" />
                <span>Carnet ({remainingForLocal}/12)</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* PASS-THE-DEVICE PRIVACY SCREEN (Passe-manette local) */}
      {gameState.phase === 'PASS_DEVICE' && activePlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0B08]/95 p-6">
          <div className="max-w-md w-full rounded-2xl bd-panel border-amber-400/55 bg-[#291410] p-7 text-center space-y-4">
            <div
              className="w-12 h-12 rounded-full mx-auto flex items-center justify-center border-2 border-amber-200/70 shadow-lg"
              style={{ backgroundColor: activePlayer.colorHex }}
            >
              <Eye className="w-6 h-6 text-white" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#FFF3D6]">
              « Motus et bouche cousue ! »
            </h2>
            <p className="text-sm text-amber-100/85">
              Passez l’écran à{' '}
              <strong className="text-amber-300">{activePlayer.name}</strong> pour
              préserver le secret de ses indices.
            </p>
            <button
              type="button"
              onClick={() =>
                setGameState((s) => (s ? confirmPassDevice(s) : s))
              }
              className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/40 text-white font-bold text-sm cursor-pointer shadow-lg"
            >
              Je suis {activePlayer.name}, commencer mon tour
            </button>
          </div>
        </div>
      )}

      {/* LOCATION ARRIVAL CHOICE (Stop to interrogate OR Traverse) */}
      {canLocalInteract &&
        gameState.phase === 'ARRIVED_LOCATION_CHOICE' &&
        gameState.activeWitnessId && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A0B08]/75 p-4">
            <div className="max-w-md w-full rounded-2xl bd-panel border-amber-400/55 bg-[#291410] p-6 space-y-4">
              <div className="text-xs font-bold text-amber-300">
                Étape à {WITNESSES[gameState.activeWitnessId].locationName} ·{' '}
                <span className="font-mono-nums">
                  {gameState.remainingSteps} pas restant{gameState.remainingSteps > 1 ? 's' : ''}
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#FFF3D6]">
                Interroger {WITNESSES[gameState.activeWitnessId].witnessName} ?
              </h2>
              <p className="text-sm text-amber-100/85">
                Conformément à la règle, vous pouvez vous arrêter dès maintenant pour
                interroger ce témoin, ou traverser le lieu et poursuivre votre route.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => dispatchResolveLocation(true)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/40 text-white text-sm font-bold cursor-pointer"
                >
                  S’arrêter & Interroger
                </button>
                <button
                  type="button"
                  onClick={() => dispatchResolveLocation(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/35 text-[#FFF3D6] text-sm font-bold cursor-pointer"
                >
                  Traverser ({gameState.remainingSteps} pas)
                </button>
              </div>
            </div>
          </div>
        )}

      {/* INDIC CARD MODAL */}
      {canLocalInteract &&
        gameState.phase === 'INDIC_CARD_MODAL' &&
        gameState.activeIndicCard && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A0B08]/80 p-4">
            <div className="max-w-md w-full rounded-2xl bd-panel border-red-400/80 bg-[#3B1312] p-4 shadow-2xl text-center space-y-4">
              <div className="bd-paper rounded-xl p-6 space-y-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#D93829] text-white text-xs font-bold tracking-wide">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>CARTE INDIC · CARREAU ROUGE</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#4A180E]">
                  {gameState.activeIndicCard.title}
                </h2>
                <p className="text-sm font-semibold text-[#5C2A1A] leading-relaxed">
                  {gameState.activeIndicCard.description}
                </p>
              </div>
              <button
                type="button"
                onClick={dispatchResolveIndic}
                className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/45 text-white font-bold text-sm cursor-pointer shadow-lg"
              >
                Appliquer la carte Indic
              </button>
            </div>
          </div>
        )}

      {/* CONFIRM DRAGON ACCUSATION DIALOG */}
      {confirmDragonAccuseNode && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A0B08]/80 p-4">
          <div className="max-w-sm w-full rounded-2xl bd-panel border-red-400/60 bg-[#291410] p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#FFF3D6]">
              Tenter l’accusation finale ?
            </h3>
            <p className="text-sm text-amber-100/85">
              Vous entrez sur un Dragon chinois pour dénoncer le coupable. Si vous vous
              trompez de suspect ou de Dragon, vous serez éliminé de la partie !
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => dispatchConfirmDragonAccuse(confirmDragonAccuseNode)}
                className="flex-1 py-2.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white text-sm font-bold cursor-pointer"
              >
                Accuser ici
              </button>
              <button
                type="button"
                onClick={() => setConfirmDragonAccuseNode(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/30 text-[#FFF3D6] text-sm font-bold cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WITNESS DECRYPTION WORKSHOP (2 MODES) */}
      {canLocalInteract &&
        gameState.phase === 'WITNESS_DECRYPT' &&
        gameState.activeWitnessId && (
          <WitnessDecryptModal
            witnessId={gameState.activeWitnessId}
            clue={gameState.mystery.clues[gameState.activeWitnessId]}
            initialMode={gameState.decryptionMode}
            onSwitchMode={(mode) =>
              setGameState((s) => (s ? { ...s, decryptionMode: mode } : s))
            }
            onComplete={dispatchCompleteDecrypt}
          />
        )}

      {/* ACCUSATION MODAL */}
      {canLocalInteract &&
        gameState.phase === 'ACCUSATION_MODAL' &&
        gameState.pendingAccusationDragon && (
          <AccusationModal
            dragon={gameState.pendingAccusationDragon}
            mysteryTitle={gameState.mystery.title}
            eliminatedIds={activePlayer?.eliminatedSuspectIds ?? []}
            culpritId={gameState.mystery.culpritId}
            onConfirmAccusation={dispatchSubmitAccusation}
          />
        )}

      {/* SECRET NOTEBOOK & SUSPECTS DRAWER */}
      {localNotebookPlayer && (
        <DeductionDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          player={localNotebookPlayer}
          mystery={gameState.mystery}
          logs={gameState.logs}
          canEditGrid={
            !localNotebookPlayer.isAI &&
            (gameState.playMode !== 'online' ||
              localNotebookPlayer.id === clientIdRef.current)
          }
          onToggleSuspect={(suspectId) => {
            if (gameState.playMode === 'online') {
              sendOnlineAction('toggleSuspect', { suspectId });
            } else {
              setGameState((s) =>
                s
                  ? toggleSuspectEliminatedAction(
                      s,
                      localNotebookPlayer.id,
                      suspectId,
                    )
                  : s,
              );
            }
          }}
        />
      )}

      {/* QUICK RULES MODAL */}
      {rulesOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0B08]/85 p-4">
          <div className="max-w-xl w-full rounded-2xl bd-panel border-amber-400/50 bg-[#291410] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#FFF3D6] flex items-center gap-2">
                <Compass className="w-5 h-5 text-amber-400" />
                <span>Règles de Pékin</span>
              </h2>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="p-1.5 rounded-lg text-amber-200/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="space-y-2 text-sm text-amber-100/90 list-disc pl-5">
              <li>
                <strong>Déplacement en pousse-pousse</strong> : Lancez le dé et choisissez
                votre direction à chaque carrefour (sans demi-tour dans le même tour).
              </li>
              <li>
                <strong>8 Témoins</strong> : 6 Citoyens donnent un indice physique (mais
                certains mentent !). <strong>Le Sage (Temple)</strong> dit toujours la
                vérité et dénonce les menteurs. <strong>L’Espion (Marché)</strong> révèle
                sous quel Dragon se cache le coupable.
              </li>
              <li>
                <strong>Carreaux Rouges & Pousse-Pousse</strong> : S’arrêter sur un
                carreau tire une carte <em>Indic</em> ; s’arrêter sur un Pousse-Pousse
                téléporte sur n’importe quelle case libre.
              </li>
              <li>
                <strong>Dragons chinois</strong> : Ils bloquent le passage. Pour gagner,
                rejoignez le Dragon où se cache le coupable (sans jet exact requis) et
                accusez le bon suspect !
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* GAME OVER SUMMARY MODAL */}
      {gameState.phase === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A0B08]/92 p-4">
          <div className="max-w-lg w-full rounded-2xl bd-panel border-amber-400/60 bg-[#291410] p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/20 border-2 border-amber-400/60 flex items-center justify-center">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <div className="text-xs font-bold text-amber-300">Fin de l’Enquête</div>
                <h2 className="font-display text-2xl font-bold text-[#FFF3D6]">
                  {gameState.winnerId
                    ? `${
                        gameState.players.find((p) => p.id === gameState.winnerId)
                          ?.name
                      } triomphe !`
                    : 'Tous les détectives ont été éliminés'}
                </h2>
              </div>
            </div>

            <MysteryIllustration mystery={gameState.mystery} className="h-40 w-full" />

            {(() => {
              const culprit = SUSPECTS.find(
                (s) => s.id === gameState.mystery.culpritId,
              )!;
              const dragon = DRAGON_INFO[gameState.mystery.hidingDragon];
              return (
                <div className="flex items-center gap-4 p-4 rounded-xl bd-paper">
                  <SuspectPortrait suspect={culprit} size="md" />
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-[#B91C1C]">
                      Le véritable coupable était :
                    </div>
                    <div className="font-display text-lg font-bold text-[#3A1810]">
                      N°{culprit.id} · {culprit.name}
                    </div>
                    <div className="text-xs font-semibold text-[#6D3219]">
                      Caché sous le <strong>{dragon.name}</strong> · Menteurs :{' '}
                      {gameState.mystery.liarIds
                        .map((id) => WITNESSES[id].witnessName)
                        .join(', ')}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap gap-3">
              {gameState.playMode !== 'online' && (
                <button
                  type="button"
                  onClick={handleStartLocalGame}
                  className="flex-1 py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/45 text-white font-bold text-sm cursor-pointer"
                >
                  Rejouer cette énigme
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setGameState(null);
                  setDrawerOpen(false);
                }}
                className="flex-1 py-3 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/35 text-[#FFF3D6] font-bold text-sm cursor-pointer"
              >
                Choisir une autre énigme
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
