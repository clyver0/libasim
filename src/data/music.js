/**
 * Catálogo de músicas externas em domínio público (`public/audio/music`).
 * Para adicionar uma nova música ou novo boss, basta registrar uma entrada aqui;
 * o `MusicDirector` gerencia pré-carregamento, volume configurável, fades e transições.
 */
const base = (import.meta.env?.BASE_URL ?? './').replace(/\/?$/, '/');

export const MUSIC_TRACKS = Object.freeze({
  menu: Object.freeze({
    key: 'music_menu',
    src: [`${base}audio/music/menu_carefree.mp3`],
    loop: true,
    volumeScale: 0.68,
    title: 'Carefree — Kevin MacLeod',
    composer: 'Kevin MacLeod',
    performer: 'Kevin MacLeod',
    license: 'Creative Commons Attribution 3.0',
    requiresAttribution: true,
    commercialUse: true,
    allowsModification: true,
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Carefree_(ISRC_USUAN1400037).mp3',
  }),
  stage_normal: Object.freeze({
    key: 'music_stage_normal',
    src: [`${base}audio/music/8 - NERV.mp3`],
    loop: true,
    volumeScale: 0.82,
    title: 'NERV',
  }),
  stage_vagabaile: Object.freeze({
    key: 'music_stage_vagabaile',
    src: [`${base}audio/music/7 - DJ GBR - RAVE PUMP IT - TOMA TOMA (LANÇAMENTO 2020).mp3`],
    loop: true,
    volumeScale: 0.85,
    title: 'DJ GBR - RAVE PUMP IT - TOMA TOMA',
  }),
  stage_vergueiro: Object.freeze({
    key: 'music_stage_vergueiro',
    src: [`${base}audio/music/1 - Utena Lyrics in Plain English Zettai Unmei Mokushiroku.mp3`],
    loop: true,
    volumeScale: 0.85,
    title: 'Zettai Unmei Mokushiroku',
  }),
  stage_madame: Object.freeze({
    key: 'music_stage_madame',
    src: [`${base}audio/music/6 - Molchat Doma - Sudno (dir. by @blood.doves).mp3`],
    loop: true,
    volumeScale: 0.85,
    title: 'Molchat Doma - Sudno',
  }),
  shop_chiquinho: Object.freeze({
    key: 'music_shop_chiquinho',
    src: [`${base}audio/music/5 - CHIQUINHO GAVIÃO ESTÁ COM FOME.mp3`],
    loop: true,
    volumeScale: 0.9,
    title: 'CHIQUINHO GAVIÃO ESTÁ COM FOME',
  }),
  piri_special: Object.freeze({
    key: 'music_piri_special',
    src: [`${base}audio/music/4 - WhatsApp-Audio-2026-11-26-at-20.55.46.mp3`],
    loop: false,
    volumeScale: 1.0,
    title: 'Piri Especial',
  }),
  boss_mini: Object.freeze({
    key: 'music_boss_mini',
    src: [`${base}audio/music/3 - Nui Harime\'s theme (Kill la Kill) - Kiる厭KiLL.mp3`],
    loop: true,
    volumeScale: 0.95,
    title: "Nui Harime's theme (Kill la Kill)",
  }),
  boss_final: Object.freeze({
    key: 'music_boss_final',
    src: [`${base}audio/music/2 - Kill la Kill OST - Blumenkranz.mp3`],
    loop: true,
    volumeScale: 0.98,
    title: 'Kill la Kill OST - Blumenkranz',
  }),
});

export const STAGE_MUSIC_BY_PHASE_ID = Object.freeze({
  1: 'stage_normal',
  2: 'stage_vagabaile',
  3: 'stage_vergueiro',
  4: 'stage_madame',
});

/**
 * Mapeamento configurável de boss (e fase opcional) para faixa musical.
 * Suporta tanto string direta quanto objeto `{ 1: 'track_p1', 2: 'track_p2' }` por fase.
 */
export const BOSS_MUSIC_BY_BOSS_ID = Object.freeze({
  mini_boss_50: 'boss_mini',
  boss_final: 'boss_final',
  final_boss: 'boss_final',
});
