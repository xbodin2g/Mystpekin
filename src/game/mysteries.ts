import imgEmperorPajama from '../assets/images/mystery_emperor_pajama_1796892283080.jpg';
import imgJadeLantern from '../assets/images/mystery_jade_lantern_1796892284104.jpg';
import imgLizardTea from '../assets/images/mystery_lizard_tea_1796892287110.jpg';
import imgMarketHeist from '../assets/images/mystery_market_heist_1796892287352.jpg';
import imgPrincessPearls from '../assets/images/mystery_princess_pearls_1796922053412.jpg';
import imgTempleScroll from '../assets/images/mystery_temple_scroll_1796922054193.jpg';
import imgPinkLaundry from '../assets/images/mystery_pink_laundry_1796922054324.jpg';
import imgLacquerDuck from '../assets/images/mystery_lacquer_duck_1796922055234.jpg';
import imgSilverMirror from '../assets/images/mystery_silver_mirror_1796922055474.jpg';
import imgPortJunk from '../assets/images/mystery_port_junk_1796922056504.jpg';
import imgSilentBell from '../assets/images/mystery_silent_bell_1796977001678.jpg';
import imgGoldenLantern from '../assets/images/mystery_golden_lantern_1796977004162.jpg';
import { buildConsistentClues, validateMysterySolvable } from './solver.ts';
import { Mystery } from './types.ts';

function makeCuratedMystery(params: {
  id: string;
  number: number;
  title: string;
  story: string;
  storyHint?: string;
  difficulty: Mystery['difficulty'];
  culpritId: number;
  hidingDragon: Mystery['hidingDragon'];
  liarIds: Mystery['liarIds'];
  notSeenLocation?: Mystery['liarIds'][number];
  imagePath?: string;
  illustrationSpec: Mystery['illustrationSpec'];
}): Mystery {
  const clues = buildConsistentClues({
    culpritId: params.culpritId,
    hidingDragon: params.hidingDragon,
    liarIds: params.liarIds,
    notSeenLocation: params.notSeenLocation,
  });
  const mystery: Mystery = {
    id: params.id,
    number: params.number,
    title: params.title,
    story: params.story,
    storyHint: params.storyHint,
    difficulty: params.difficulty,
    culpritId: params.culpritId,
    hidingDragon: params.hidingDragon,
    liarIds: params.liarIds,
    clues,
    imagePath: params.imagePath,
    illustrationSpec: params.illustrationSpec,
  };
  const check = validateMysterySolvable(mystery);
  if (!check.valid) {
    throw new Error(`Curated mystery ${params.id} invalid: ${check.reason}`);
  }
  return mystery;
}

export const CURATED_MYSTERIES: Mystery[] = [
  makeCuratedMystery({
    id: 'm1_pyjama',
    number: 1,
    title: "Qui a volé le pyjama de l'Empereur ?",
    story:
      "Scandale à la Cité Interdite ! Au petit matin, le précieux pyjama de soie brodé d'or de Sa Majesté a disparu du séchoir de la Laverie Impériale pendant que M. Lee Pres'Hing préparait son thé au Restaurant.",
    storyHint: "M. Lee Pres'Hing n'était pas à sa Laverie lors du vol.",
    difficulty: 'Initié',
    culpritId: 2, // Dino-Lee
    hidingDragon: 'red',
    liarIds: ['palais_jade'],
    notSeenLocation: 'laverie',
    imagePath: imgEmperorPajama,
    illustrationSpec: {
      palette: 'twilight',
      landmark: 'laverie',
      motif: 'pajama',
      caption: 'Un voleur file sur les toits vernissés avec la soie impériale',
    },
  }),
  makeCuratedMystery({
    id: 'm2_lezard',
    number: 2,
    title: 'Un lézard dans le thé de Lady Shar-Ming',
    story:
      "Quelle insolence ! Alors que Lady Shar-Ming recevait au Palais de Jade sous les lanternes du crépuscule, un petit lézard émeraude a bondi hors de sa tasse de jasmin. Le farceur s'est enfui par le canal sud.",
    storyHint: 'Le coupable a traversé le quartier du Palais de Jade avant de fuir.',
    difficulty: 'Initié',
    culpritId: 5, // Pag-Aïe
    hidingDragon: 'blue',
    liarIds: ['port'],
    imagePath: imgLizardTea,
    illustrationSpec: {
      palette: 'crimson',
      landmark: 'palais_jade',
      motif: 'tea',
      caption: 'Panique au pavillon de thé du Palais de Jade',
    },
  }),
  makeCuratedMystery({
    id: 'm3_dragon_jade',
    number: 3,
    title: 'Le médaillon du Dragon de Jade',
    story:
      "Le talisman sculpté du Temple a été dérobé juste avant la grande procession des lanternes ! Une silhouette rapide a franchi le pont de pierre au-dessus du canal en dissimulant l'objet lumineux sous son manteau.",
    storyHint: "M. Ri-Al'O faisait ses courses au Marché au moment du forfait.",
    difficulty: 'Détective',
    culpritId: 7, // Tang-Pee
    hidingDragon: 'gold',
    liarIds: ['bijouterie', 'salon_beaute'],
    notSeenLocation: 'restaurant',
    imagePath: imgJadeLantern,
    illustrationSpec: {
      palette: 'jade',
      landmark: 'temple',
      motif: 'lantern',
      caption: 'Fuite nocturne sur le pont du canal impérial',
    },
  }),
  makeCuratedMystery({
    id: 'm4_marche_nuit',
    number: 4,
    title: 'Course-poursuite au Marché de Nuit',
    story:
      "Un coffret d'épices rares et un collier de perles ont été subtilisés en plein tumulte du marché crépusculaire ! Un suspect a sauté dans un pousse-pousse lancé à toute allure vers les faubourgs.",
    storyHint: 'Mme Dia-Mang a aperçu le fuyard devant sa vitrine.',
    difficulty: 'Détective',
    culpritId: 1, // Sing-Song
    hidingDragon: 'green',
    liarIds: ['laverie', 'port'],
    imagePath: imgMarketHeist,
    illustrationSpec: {
      palette: 'gold',
      landmark: 'marche',
      motif: 'spice',
      caption: 'Bousculade entre les étals de soie et les paniers d’épices',
    },
  }),
  makeCuratedMystery({
    id: 'm5_perles',
    number: 5,
    title: 'Les perles de la Princesse Li',
    story:
      "Mme Dia-Mang vient de découvrir que le collier de perles roses destiné au bal du Nouvel An a été remplacé par des billes de porcelaine peintes. Seul un familier des ruelles a pu opérer l'échange.",
    difficulty: 'Initié',
    culpritId: 6, // So-Mong
    hidingDragon: 'red',
    liarIds: ['restaurant'],
    imagePath: imgPrincessPearls,
    illustrationSpec: {
      palette: 'crimson',
      landmark: 'bijouterie',
      motif: 'gem',
      caption: 'Écrin ouvert et fausses perles sous la lampe de la Bijouterie',
    },
  }),
  makeCuratedMystery({
    id: 'm6_parchemin',
    number: 6,
    title: 'Le manuscrit envolé du Temple',
    story:
      "Le plus ancien rouleau de poésie de Pékin manque à l'appel ! Le voleur a escaladé le toit indigo du Temple pendant le son du gong du soir, laissant une trace de cire rouge sur les marches.",
    storyHint: "M. Tchang-Pabong déchargeait une jonque au Port et n'a rien remarqué.",
    difficulty: 'Détective',
    culpritId: 3, // Hédi-dong
    hidingDragon: 'gold',
    liarIds: ['salon_beaute'],
    notSeenLocation: 'port',
    imagePath: imgTempleScroll,
    illustrationSpec: {
      palette: 'twilight',
      landmark: 'temple',
      motif: 'scroll',
      caption: 'Toitures indigo du Temple sous le ciel étoilé',
    },
  }),
  makeCuratedMystery({
    id: 'm7_savon',
    number: 7,
    title: 'Mousse rose à la Laverie Impériale',
    story:
      "Toutes les tuniques de la garde d'honneur sont sorties teintes en rose vif de la cuve de M. Lee Pres'Hing ! Un sabotateur a glissé de la poudre de pivoine dans l'eau bouillante avant de disparaître.",
    difficulty: 'Initié',
    culpritId: 12, // Ping-Pong
    hidingDragon: 'green',
    liarIds: ['bijouterie'],
    imagePath: imgPinkLaundry,
    illustrationSpec: {
      palette: 'jade',
      landmark: 'laverie',
      motif: 'pajama',
      caption: 'Nuages de vapeur rose au-dessus de la Laverie',
    },
  }),
  makeCuratedMystery({
    id: 'm8_recette',
    number: 8,
    title: 'Le secret du canard laqué',
    story:
      "M. Ri-Al'O est désespéré : son carnet d'épices secrètes a disparu de la cuisine du Restaurant juste avant le banquet des ministres ! Quelqu'un s'est glissé par la porte de service.",
    storyHint: "Lady Shar-Ming était occupée au Salon de Beauté à l'heure du vol.",
    difficulty: 'Détective',
    culpritId: 10, // Lap-Lee
    hidingDragon: 'blue',
    liarIds: ['laverie', 'bijouterie'],
    notSeenLocation: 'palais_jade',
    imagePath: imgLacquerDuck,
    illustrationSpec: {
      palette: 'crimson',
      landmark: 'restaurant',
      motif: 'spice',
      caption: 'Cuisines fumantes et lanternes rouges du Restaurant',
    },
  }),
  makeCuratedMystery({
    id: 'm9_miroir',
    number: 9,
    title: 'Le miroir d’argent du Salon de Beauté',
    story:
      "Le grand miroir incrusté de nacre de Miss Fong-d'Ting s'est volatilisé ! Des témoins affirment avoir vu un complice guetter l'arrivée d'un pousse-pousse devant l'entrée pourpre.",
    difficulty: 'Maître',
    culpritId: 9, // Pat-Tchouli
    hidingDragon: 'red',
    liarIds: ['port', 'restaurant'],
    imagePath: imgSilverMirror,
    illustrationSpec: {
      palette: 'twilight',
      landmark: 'salon_beaute',
      motif: 'mirror',
      caption: 'Reflets dorés dans les vitrines pourpres du Salon de Beauté',
    },
  }),
  makeCuratedMystery({
    id: 'm10_jonque',
    number: 10,
    title: 'Contrebande sur le Canal du Port',
    story:
      "Une caisse scellée contenant des feux d'artifice impériaux a été déchargée clandestinement sur les quais brumeux du Port. Le capitaine assure que le responsable a payé son passage en pièces d'or.",
    difficulty: 'Maître',
    culpritId: 11, // Mar-Maïe
    hidingDragon: 'blue',
    liarIds: ['palais_jade', 'laverie'],
    imagePath: imgPortJunk,
    illustrationSpec: {
      palette: 'twilight',
      landmark: 'port',
      motif: 'ship',
      caption: 'Jonques silencieuses et lanternes sur le canal du Port',
    },
  }),
  makeCuratedMystery({
    id: 'm11_cloche',
    number: 11,
    title: 'La cloche muette du Festival',
    story:
      "Impossible d'annoncer l'ouverture du festival : quelqu'un a dévissé le battant en bronze de la grande cloche de la Place Centrale ! Des éclats de rire ont résonné vers le sud-est.",
    difficulty: 'Détective',
    culpritId: 8, // Ding-Dong
    hidingDragon: 'gold',
    liarIds: ['bijouterie', 'port'],
    imagePath: imgSilentBell,
    illustrationSpec: {
      palette: 'gold',
      landmark: 'temple',
      motif: 'lantern',
      caption: 'Silence mystérieux autour de la cloche du festival',
    },
  }),
  makeCuratedMystery({
    id: 'm12_lanterne_or',
    number: 12,
    title: "L'énigme de la Lanterne d'Or",
    story:
      "La lanterne d'or qui doit guider le cortège des Dragons a été remplacée par une lanterne de papier ordinaire ! Hâtez-vous : plusieurs citoyens cherchent à brouiller les pistes ce soir.",
    difficulty: 'Maître',
    culpritId: 4, // Haie-Holi
    hidingDragon: 'green',
    liarIds: ['palais_jade', 'salon_beaute'],
    imagePath: imgGoldenLantern,
    illustrationSpec: {
      palette: 'jade',
      landmark: 'palais_jade',
      motif: 'lantern',
      caption: 'Des dizaines de lanternes dansent dans la nuit de Pékin',
    },
  }),
];
