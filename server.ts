import { GoogleGenAI, Type } from '@google/genai';
import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  pickAiAccusationSuspect,
  pickAiDragonMove,
  pickAiLocationArrivalDecision,
  pickAiNextStep,
  pickAiRickshawTarget,
} from './src/game/aiAgent.ts';
import { DETECTIVE_PRESETS, SUSPECTS } from './src/game/constants.ts';
import {
  completeWitnessDecryptionAction,
  createInitialGameState,
  getActivePlayer,
  moveDragonToNodeAction,
  resolveIndicCardAction,
  resolveLocationArrivalChoice,
  rollDiceAction,
  selectDragonToMoveAction,
  startAccusationAtDragonAction,
  stepToNodeAction,
  submitAccusationAction,
  teleportViaRickshawAction,
  toggleSuspectEliminatedAction,
} from './src/game/engine.ts';
import { buildConsistentClues, validateMysterySolvable } from './src/game/solver.ts';
import {
  DecryptionMode,
  DragonColor,
  GameState,
  LocationId,
  Mystery,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CITIZEN_LOCATIONS: LocationId[] = [
  'palais_jade',
  'laverie',
  'salon_beaute',
  'port',
  'restaurant',
  'bijouterie',
];

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface RoomMember {
  clientId: string;
  name: string;
  presetId: string;
  isAI: boolean;
  ws?: WebSocket;
}

interface OnlineRoom {
  code: string;
  hostClientId: string;
  decryptionMode: DecryptionMode;
  mystery: Mystery;
  members: RoomMember[];
  gameState: GameState | null;
  aiTimer?: ReturnType<typeof setTimeout>;
}

const rooms = new Map<string, OnlineRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function broadcastRoom(room: OnlineRoom) {
  const payload = JSON.stringify({
    type: 'room:state',
    room: {
      code: room.code,
      hostClientId: room.hostClientId,
      decryptionMode: room.decryptionMode,
      mystery: room.mystery,
      members: room.members.map((m) => ({
        clientId: m.clientId,
        name: m.name,
        presetId: m.presetId,
        isAI: m.isAI,
        connected: m.isAI ? true : m.ws?.readyState === WebSocket.OPEN,
      })),
      gameState: room.gameState,
    },
  });

  room.members.forEach((m) => {
    if (m.ws && m.ws.readyState === WebSocket.OPEN) {
      m.ws.send(payload);
    }
  });
}

function scheduleOnlineAiTurn(room: OnlineRoom) {
  if (room.aiTimer) {
    clearTimeout(room.aiTimer);
    room.aiTimer = undefined;
  }
  const st = room.gameState;
  if (!st || st.phase === 'GAME_OVER') return;

  const active = getActivePlayer(st);
  if (!active || !active.isAI) return;

  room.aiTimer = setTimeout(() => {
    const curr = room.gameState;
    if (!curr || curr.phase === 'GAME_OVER') return;
    const activePlayer = getActivePlayer(curr);
    if (!activePlayer.isAI) return;

    let next: GameState = curr;
    switch (curr.phase) {
      case 'ROLL_DICE':
        next = rollDiceAction(curr);
        break;
      case 'CHOOSING_PATH': {
        const decision = pickAiNextStep(curr);
        next =
          decision.type === 'accuse_dragon'
            ? startAccusationAtDragonAction(curr, decision.nodeId)
            : stepToNodeAction(curr, decision.nodeId);
        break;
      }
      case 'ARRIVED_LOCATION_CHOICE':
        next = resolveLocationArrivalChoice(
          curr,
          pickAiLocationArrivalDecision(curr),
        );
        break;
      case 'PICK_RICKSHAW_TARGET':
        next = teleportViaRickshawAction(curr, pickAiRickshawTarget(curr));
        break;
      case 'WITNESS_DECRYPT':
        next = completeWitnessDecryptionAction(curr, true);
        break;
      case 'INDIC_CARD_MODAL': {
        const move = pickAiDragonMove(curr);
        next = resolveIndicCardAction(curr, move.dragon);
        break;
      }
      case 'MOVE_DRAGON_TARGET': {
        const move = pickAiDragonMove(curr);
        next = moveDragonToNodeAction(
          selectDragonToMoveAction(curr, move.dragon),
          move.targetNodeId,
        );
        break;
      }
      case 'ACCUSATION_MODAL':
        next = submitAccusationAction(curr, pickAiAccusationSuspect(curr));
        break;
      default:
        break;
    }

    room.gameState = next;
    broadcastRoom(room);
    scheduleOnlineAiTurn(room);
  }, 650);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/mysteries/generate', async (req, res) => {
    if (!aiClient) {
      res.status(500).json({
        error:
          "Clé API Gemini manquante côté serveur. Configurez GEMINI_API_KEY dans les secrets pour générer des énigmes.",
      });
      return;
    }

    const theme = String(req.body?.theme ?? 'Mystère impérial au crépuscule').slice(0, 120);
    const difficultyRaw = String(req.body?.difficulty ?? 'Détective');
    const difficulty = (
      ['Initié', 'Détective', 'Maître'].includes(difficultyRaw)
        ? difficultyRaw
        : 'Détective'
    ) as Mystery['difficulty'];

    try {
      const suspectList = SUSPECTS.map((s) => `${s.id}:${s.name} (${s.title})`).join(', ');
      const prompt = `Invente une nouvelle énigme inédite en français dans le style amusant et mystérieux du jeu de plateau MB "Les Mystères de Pékin".
Thème souhaité : ${theme}.
Difficulté : ${difficulty}.
Les 12 suspects possibles sont : ${suspectList}.
Les 6 citoyens témoins sont : palais_jade (Lady Shar-Ming), laverie (M. Lee Pres'Hing), salon_beaute (Miss Fong-d'Ting), port (M. Tchang-Pabong), restaurant (M. Ri-Al'O), bijouterie (Mme Dia-Mang).
Rédige un titre savoureux (comme "Qui a volé le pyjama de l'Empereur ?") et une courte histoire (2-3 phrases) incluant éventuellement un léger indice contextuel. Choisis un culpritId (1..12), une couleur de dragon cachette (red, green, blue, gold), et ${difficulty === 'Initié' ? '1' : '2'} liarIds parmi les 6 citoyens.`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              story: { type: Type.STRING },
              storyHint: { type: Type.STRING },
              culpritId: { type: Type.INTEGER },
              hidingDragon: { type: Type.STRING },
              liarIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              notSeenLocation: { type: Type.STRING },
              illustrationPalette: { type: Type.STRING },
              illustrationLandmark: { type: Type.STRING },
              illustrationMotif: { type: Type.STRING },
              illustrationCaption: { type: Type.STRING },
            },
            required: ['title', 'story', 'culpritId', 'hidingDragon', 'liarIds'],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{}').trim());
      const culpritId = Math.max(1, Math.min(12, Number(raw.culpritId) || 1));
      const validDragons: DragonColor[] = ['red', 'green', 'blue', 'gold'];
      const hidingDragon: DragonColor = validDragons.includes(raw.hidingDragon)
        ? raw.hidingDragon
        : 'red';

      const liarIds = Array.isArray(raw.liarIds)
        ? (raw.liarIds.filter((id: string) =>
            CITIZEN_LOCATIONS.includes(id as LocationId),
          ) as LocationId[])
        : ['palais_jade' as LocationId];

      const safeLiars: LocationId[] =
        liarIds.length > 0 ? liarIds.slice(0, 2) : ['palais_jade'];

      const notSeen = CITIZEN_LOCATIONS.includes(raw.notSeenLocation)
        ? (raw.notSeenLocation as LocationId)
        : undefined;

      const clues = buildConsistentClues({
        culpritId,
        hidingDragon,
        liarIds: safeLiars,
        notSeenLocation: notSeen,
      });

      const validPalettes = ['twilight', 'crimson', 'jade', 'gold'] as const;
      const validMotifs = [
        'pajama',
        'tea',
        'lantern',
        'scroll',
        'gem',
        'spice',
        'ship',
        'mirror',
      ] as const;

      const mystery: Mystery = {
        id: `custom_${Date.now()}`,
        number: Math.floor(51 + Math.random() * 49),
        title: String(raw.title || 'Le Mystère des Lanternes'),
        story: String(raw.story || 'Un objet précieux a disparu au cœur de Pékin.'),
        storyHint: raw.storyHint ? String(raw.storyHint) : undefined,
        difficulty,
        culpritId,
        hidingDragon,
        liarIds: safeLiars,
        clues,
        isCustom: true,
        illustrationSpec: {
          palette: validPalettes.includes(raw.illustrationPalette)
            ? raw.illustrationPalette
            : 'twilight',
          landmark: CITIZEN_LOCATIONS.includes(raw.illustrationLandmark)
            ? raw.illustrationLandmark
            : 'palais_jade',
          motif: validMotifs.includes(raw.illustrationMotif)
            ? raw.illustrationMotif
            : 'lantern',
          caption: String(raw.illustrationCaption || 'Enquête au crépuscule à Pékin'),
        },
      };

      const check = validateMysterySolvable(mystery);
      if (!check.valid) {
        res.status(422).json({ error: `Énigme générée invalide : ${check.reason}` });
        return;
      }

      res.json({ mystery });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur Gemini inconnue';
      res.status(502).json({ error: msg });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let attachedRoomCode: string | null = null;
    let attachedClientId: string | null = null;

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());

        if (msg.type === 'room:create') {
          const code = generateRoomCode();
          const clientId = String(msg.clientId);
          const room: OnlineRoom = {
            code,
            hostClientId: clientId,
            decryptionMode: msg.decryptionMode === 'tactile' ? 'tactile' : 'classic',
            mystery: msg.mystery,
            members: [
              {
                clientId,
                name: String(msg.playerName || DETECTIVE_PRESETS[0].name),
                presetId: String(msg.presetId || DETECTIVE_PRESETS[0].id),
                isAI: false,
                ws,
              },
            ],
            gameState: null,
          };
          rooms.set(code, room);
          attachedRoomCode = code;
          attachedClientId = clientId;
          broadcastRoom(room);
          return;
        }

        if (msg.type === 'room:join') {
          const code = String(msg.code || '').toUpperCase().trim();
          const room = rooms.get(code);
          if (!room) {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Salon introuvable.' }));
            return;
          }
          const clientId = String(msg.clientId);
          const existing = room.members.find((m) => m.clientId === clientId);
          if (existing) {
            existing.ws = ws;
            existing.isAI = false;
          } else {
            if (room.gameState) {
              ws.send(
                JSON.stringify({
                  type: 'room:error',
                  error: 'La partie a déjà commencé dans ce salon.',
                }),
              );
              return;
            }
            if (room.members.length >= 6) {
              ws.send(JSON.stringify({ type: 'room:error', error: 'Salon complet (6 joueurs max).' }));
              return;
            }
            const usedPresets = new Set(room.members.map((m) => m.presetId));
            const fallbackPreset =
              DETECTIVE_PRESETS.find((p) => !usedPresets.has(p.id)) ??
              DETECTIVE_PRESETS[0];
            room.members.push({
              clientId,
              name: String(msg.playerName || fallbackPreset.name),
              presetId: String(msg.presetId || fallbackPreset.id),
              isAI: false,
              ws,
            });
          }
          attachedRoomCode = code;
          attachedClientId = clientId;
          broadcastRoom(room);
          return;
        }

        if (!attachedRoomCode) return;
        const room = rooms.get(attachedRoomCode);
        if (!room) return;

        if (msg.type === 'room:add_bot' && room.hostClientId === attachedClientId && !room.gameState) {
          if (room.members.length >= 6) return;
          const usedPresets = new Set(room.members.map((m) => m.presetId));
          const preset =
            DETECTIVE_PRESETS.find((p) => !usedPresets.has(p.id)) ??
            DETECTIVE_PRESETS[room.members.length % DETECTIVE_PRESETS.length];
          room.members.push({
            clientId: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: `${preset.name} (IA)`,
            presetId: preset.id,
            isAI: true,
          });
          broadcastRoom(room);
          return;
        }

        if (msg.type === 'room:remove_bot' && room.hostClientId === attachedClientId && !room.gameState) {
          room.members = room.members.filter(
            (m) => !(m.isAI && m.clientId === msg.botId),
          );
          broadcastRoom(room);
          return;
        }

        if (msg.type === 'room:start' && room.hostClientId === attachedClientId) {
          // Ensure at least 2 players by filling with an AI bot if solo
          while (room.members.length < 2) {
            const usedPresets = new Set(room.members.map((m) => m.presetId));
            const preset =
              DETECTIVE_PRESETS.find((p) => !usedPresets.has(p.id)) ??
              DETECTIVE_PRESETS[1];
            room.members.push({
              clientId: `bot_auto_${room.members.length}`,
              name: `${preset.name} (IA)`,
              presetId: preset.id,
              isAI: true,
            });
          }
          room.gameState = createInitialGameState({
            playMode: 'online',
            decryptionMode: room.decryptionMode,
            mystery: room.mystery,
            roomCode: room.code,
            players: room.members.map((m) => ({
              presetId: m.presetId,
              name: m.name,
              isAI: m.isAI,
            })),
          });
          // Map player ids to clientIds for online authorization
          room.gameState.players = room.gameState.players.map((p, idx) => ({
            ...p,
            id: room.members[idx].clientId,
          }));
          broadcastRoom(room);
          scheduleOnlineAiTurn(room);
          return;
        }

        if (msg.type === 'game:action' && room.gameState) {
          const st = room.gameState;
          const active = getActivePlayer(st);

          if (msg.action === 'toggleSuspect') {
            room.gameState = toggleSuspectEliminatedAction(
              st,
              attachedClientId!,
              Number(msg.suspectId),
            );
            broadcastRoom(room);
            return;
          }

          // Only active human player can execute turn actions
          if (active.id !== attachedClientId) return;

          let next = st;
          switch (msg.action) {
            case 'rollDice':
              next = rollDiceAction(st);
              break;
            case 'stepToNode':
              next = stepToNodeAction(st, String(msg.nodeId));
              break;
            case 'resolveLocation':
              next = resolveLocationArrivalChoice(st, Boolean(msg.stopHere));
              break;
            case 'teleportRickshaw':
              next = teleportViaRickshawAction(st, String(msg.nodeId));
              break;
            case 'resolveIndic':
              next = resolveIndicCardAction(st, msg.dragon);
              break;
            case 'selectDragonToMove':
              next = selectDragonToMoveAction(st, msg.dragon);
              break;
            case 'moveDragonToNode':
              next = moveDragonToNodeAction(st, String(msg.nodeId));
              break;
            case 'completeDecrypt':
              next = completeWitnessDecryptionAction(st, Boolean(msg.autoApply));
              break;
            case 'startAccuse':
              next = startAccusationAtDragonAction(st, String(msg.nodeId));
              break;
            case 'submitAccuse':
              next = submitAccusationAction(st, Number(msg.suspectId));
              break;
            default:
              break;
          }
          room.gameState = next;
          broadcastRoom(room);
          scheduleOnlineAiTurn(room);
        }
      } catch {
        // Ignore malformed socket payloads
      }
    });

    ws.on('close', () => {
      if (!attachedRoomCode || !attachedClientId) return;
      const room = rooms.get(attachedRoomCode);
      if (!room) return;
      const member = room.members.find((m) => m.clientId === attachedClientId);
      if (member) {
        member.ws = undefined;
        // If game already running and human disconnected, an AI bot can take over seamlessly!
        if (room.gameState) {
          member.isAI = true;
          room.gameState.players = room.gameState.players.map((p) =>
            p.id === member.clientId ? { ...p, isAI: true, isConnected: false } : p,
          );
          scheduleOnlineAiTurn(room);
        }
        broadcastRoom(room);
      }
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Les Mystères de Pékin server listening on port ${PORT}`);
  });
}

startServer();
