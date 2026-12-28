// Ambiances adaptées d'Improjector, de Cyril Gauthier et Thomas Melchiorri (www.improjector.fr).
// Ce dossier est sous licence CC BY-NC-SA 4.0, voir LICENCE.md.

// Bandes de lumière ou d'ombre irrégulières, toujours les mêmes : [début, fin, force] en % ; « net » donne des bords francs.
function bandes(debut, rgb, liste, net) {
  const arrets = liste.flatMap(([de, a, force]) => (net
    ? [`rgb(${rgb} / 0) ${de}%`, `rgb(${rgb} / ${force}) ${de}%`, `rgb(${rgb} / ${force * 0.55}) ${a}%`, `rgb(${rgb} / 0) ${a}%`]
    : [`rgb(${rgb} / 0) ${de}%`, `rgb(${rgb} / ${force}) ${(de + a) / 2}%`, `rgb(${rgb} / 0) ${a}%`]));
  return `${debut}, ${arrets.join(', ')})`;
}
const PLIS = [[0, 7, .5], [6, 11, .8], [13, 24, .6], [22, 27, .9], [31, 37, .5], [36, 48, .8], [50, 54, .9], [57, 69, .6], [67, 73, .9], [76, 81, .6], [83, 94, .8], [94, 99, .6]];
const REFLETS = [[2, 5, .5], [9, 17, .8], [20, 23, .5], [28, 34, 1], [40, 43, .6], [45, 56, .7], [60, 63, 1], [70, 78, .6], [80, 83, .9], [88, 97, .7]];
const LAMES = [[3, 11, .6], [11, 13, 1], [21, 32, .5], [40, 41, 1], [44, 57, .6], [64, 67, .9], [67, 76, .5], [84, 86, 1], [90, 98, .6]];
const RAYONS = (rgb, force, decalage) => bandes('conic-gradient(from 112deg at 84% -6%', rgb,
  REFLETS.map(([de, a, f]) => [(de + decalage) * .38, (a + decalage) * .38, f * force]));

// Décors dessinés en CSS, sans image : tous les écrans se posent dessus. « couches » : ce qui bouge par-dessus le fond,
// chacune entre deux états, en tant de secondes. Rien que transform et opacity, que la carte graphique anime sans redessiner.
// Des durées sans multiple commun évitent que le mouvement paraisse se répéter. « voile » : ombre fixe posée sur les couches.
const DECORS_IMPROJECTOR = {
  voiles: { nom: 'Voiles bleu-vert', css: 'linear-gradient(90deg, #04664a, #078a63 14%, #06504f 32%, #0b4a86 52%, #062a55 74%, #05403f)',
    voile: 'linear-gradient(#0004, #0000 40% 60%, #0007)',
    couches: [
      { css: 'radial-gradient(24% 75% at 22% 75%, #1fe08fb0, #1fe08f00)', de: ['translateX(-9%)', .45], a: ['translateX(11%)', 1], duree: 7 },
      { css: 'radial-gradient(26% 70% at 52% 70%, #2a8fe6b0, #2a8fe600)', de: ['translateX(11%)', 1], a: ['translateX(-9%)', .5], duree: 9 },
      { css: 'radial-gradient(18% 80% at 88% 40%, #0fa58a90, #0fa58a00)', de: ['translateX(6%)', .1], a: ['translateX(-8%)', 1], duree: 11 },
      { css: bandes('linear-gradient(90deg', '90 235 215', REFLETS.map(([d, a, f]) => [d, a, f * .3])), de: ['translateX(-10%)', .5], a: ['translateX(10%)', 1], duree: 13 },
      { css: bandes('linear-gradient(90deg', '0 12 26', PLIS.map(([d, a, f]) => [d, a, f * .62])), de: ['translateX(8%)', 1], a: ['translateX(-8%)', .8], duree: 10 },
    ] },
  lames: { nom: 'Lames bleues', css: 'linear-gradient(#04203f, #063a70)',
    voile: 'linear-gradient(#0003, #0000 50%)',
    couches: [
      { css: 'radial-gradient(22% 48% at 28% 84%, #12b4f5d0, #12b4f500)', de: ['translate(-7%, 5%)', .5], a: ['translate(8%, -5%)', 1], duree: 5 },
      { css: 'radial-gradient(26% 42% at 70% 86%, #1787dcd0, #1787dc00)', de: ['translate(8%, -4%)', 1], a: ['translate(-8%, 6%)', .45], duree: 7 },
      { css: bandes('linear-gradient(90deg', '60 170 240', LAMES.map(([d, a, f]) => [d, a, f * .3]), true), de: ['translateX(-10%)', .6], a: ['translateX(10%)', 1], duree: 13 },
      { css: bandes('linear-gradient(90deg', '0 12 34', PLIS.map(([d, a, f]) => [d, a, f * .5]), true), de: ['translateX(9%)', 1], a: ['translateX(-9%)', .75], duree: 17 },
    ] },
  abysses: { nom: 'Abysses', css: 'radial-gradient(90% 90% at 75% 10%, #1b6796, #0b3560 55%, #04142b)',
    voile: 'radial-gradient(90% 120% at 0 100%, #020a14, #0000 70%)',
    couches: [
      { css: 'radial-gradient(34% 44% at 66% 62%, #2f9fe0a0, #2f9fe000)', de: ['translate(-8%, 6%)', .4], a: ['translate(8%, -6%)', 1], duree: 8 },
      { css: RAYONS('120 210 250', .42, 0), pivot: '84% -6%', de: ['rotate(-5deg)', .55], a: ['rotate(6deg)', 1], duree: 11 },
      { css: RAYONS('150 230 255', .3, 5), pivot: '84% -6%', de: ['rotate(7deg)', 1], a: ['rotate(-6deg)', .4], duree: 7 },
      { css: RAYONS('2 16 40', .7, 2), pivot: '84% -6%', de: ['rotate(-4deg)', 1], a: ['rotate(5deg)', .7], duree: 13 },
    ] },
  braises: { nom: 'Braises', css: 'linear-gradient(200deg, #0d0614, #2b0b0c 40%, #7a1a08 85%)',
    couches: [
      { css: 'radial-gradient(48% 34% at 30% 82%, #d8340ec0, #d8340e00)', de: ['translateX(-7%)', .5], a: ['translateX(8%)', 1], duree: 7 },
      { css: 'radial-gradient(32% 20% at 46% 82%, #ffb347d0, #f0701a80 45%, #f0701a00)', de: ['translateX(-9%) rotate(-3deg) scale(.95, .8)', .7], a: ['translateX(7%) rotate(-7deg) scale(1.15, 1.2)', 1], duree: 5 },
      { css: bandes('linear-gradient(-152deg', '255 120 50', REFLETS.map(([d, a, f]) => [d, a, f * .24])), de: ['translate(-4%, -8%)', .4], a: ['translate(4%, 8%)', 1], duree: 11 },
      { css: bandes('linear-gradient(-158deg', '14 3 8', PLIS.map(([d, a, f]) => [d, a, f * .55])), de: ['translate(3%, 9%)', 1], a: ['translate(-3%, -9%)', .75], duree: 13 },
    ] },
  rideau: { nom: 'Rideau de scène', css: `radial-gradient(70% 90% at 55% 45%, #0000, #000b), linear-gradient(#000a, #0000 30% 78%, #000c 86%), repeating-linear-gradient(90deg, #2a0004 0, #8d0713 1.1%, #b01220 1.7%, #5a040c 2.6%, #1d0003 3.4%, #7a0611 4.6%, #3a0207 5.9%)` },
  halos: { nom: 'Halos gris', css: `radial-gradient(32% 60% at 15% 0, #8d9393, #0000), radial-gradient(32% 60% at 85% 0, #8d9393, #0000), radial-gradient(35% 35% at 50% 105%, #7d8383, #0000), linear-gradient(#363a3a, #2b2f2f)` },
  tapis: { nom: 'Halo bleu-vert', css: `radial-gradient(60% 70% at 48% 42%, #08656a, #043b3e 55%, #010d0e)` },
  foret: { nom: 'Forêt', css: 'linear-gradient(#33552f, #1c301b)' },
  sang: { nom: 'Nuit rouge', css: 'linear-gradient(#000, #4f0606)' },
};

const improjector = (id, nom, fond, texte, police, decor, coins = 'arrondis') => (
  { id: `improjector-${id}`, nom, fond, texte, accent: texte, police, motif: 'uni', coins, decor, image: '' });
const THEMES_IMPROJECTOR = [
  improjector('standard', 'Standard', '#06283a', '#ffa500', 'technique', 'voiles'),
  improjector('theatre', 'Théâtre', '#2a0408', '#ffd079', 'theatre', 'rideau'),
  improjector('abysses', 'Abysses', '#04182c', '#4fe0c9', 'grotesque', 'abysses', 'droits'),
  improjector('metallique', 'Métallique', '#232626', '#ffaeae', 'etroite', 'halos'),
  improjector('camping', 'Camping', '#1c301b', '#e0e000', 'panneau', 'foret'),
  improjector('inferno', 'Inferno', '#240a08', '#ffb060', 'elegante', 'braises', 'droits'),
  improjector('sport', 'Sport', '#04203f', '#eedd11', 'technique', 'lames', 'droits'),
  improjector('zombie', 'Toxic zombie', '#160202', '#62c653', 'etroite', 'sang'),
  improjector('casino', 'Casino', '#032729', '#e6cc1a', 'rondeSerif', 'tapis', 'droits'),
];
