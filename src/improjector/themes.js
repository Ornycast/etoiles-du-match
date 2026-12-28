// Ambiances adaptées d'Improjector, de Cyril Gauthier et Thomas Melchiorri (www.improjector.fr).
// Ce dossier est sous licence CC BY-NC-SA 4.0, voir LICENCE.md.

// Tout est mesuré sur les vidéos d'origine, à la luminosité qu'Improjector leur donne : couleurs, places et vitesses.
// Une lueur ovale aux bords fondus : centre et rayons en % de l'écran. Elle n'occupe que sa place, pour ménager la carte graphique.
const lueur = (x, y, rx, ry, rgb, force) => ({
  css: `radial-gradient(closest-side, rgb(${rgb} / ${force}), rgb(${rgb} / ${force * .62}) 35%, rgb(${rgb} / ${force * .2}) 70%, rgb(${rgb} / 0))`,
  boite: `${y - ry}% ${100 - x - rx}% ${100 - y - ry}% ${x - rx}%` });
// Une lame verticale aux bords nets, éclairée de l'intérieur.
const lame = (x, largeur, css) => ({ css, boite: `0 ${100 - x - largeur}% 0 ${x}%` });
// Bandes douces et irrégulières, toujours les mêmes : [début, fin, force], étirées de « de » à « a » dans l'unité voulue.
const bandes = (debut, rgb, liste, force, de = 0, a = 100, unite = '%') => {
  const place = (v) => `${(de + (v / 100) * (a - de)).toFixed(2)}${unite}`;
  return { css: `${debut}, ${liste.flatMap(([d, f, k]) => [`rgb(${rgb} / 0) ${place(d)}`, `rgb(${rgb} / ${(k * force).toFixed(3)}) ${place((d + f) / 2)}`, `rgb(${rgb} / 0) ${place(f)}`]).join(', ')})` };
};
const PLIS = [[0, 6, .5], [8, 13, .9], [15, 21, .5], [22, 27, 1], [30, 35, .5], [37, 41, .8], [43, 50, .5], [52, 56, .9], [59, 67, .6], [69, 73, 1], [76, 82, .5], [84, 88, .8], [91, 98, .6]];
const RAIES = [[0, 7, .5], [7, 12, 1], [14, 25, .6], [25, 32, .9], [35, 40, .5], [42, 55, .7], [55, 62, 1], [66, 70, .6], [73, 84, .8], [84, 90, .5], [92, 99, .9]];
const FILS = [[1, 4, .6], [6, 8, 1], [11, 17, .5], [20, 22, .9], [25, 30, .6], [33, 35, 1], [38, 45, .6], [48, 50, .8], [54, 58, 1], [62, 64, .6], [67, 74, .8], [78, 80, 1], [84, 90, .6], [94, 96, .9]];

// Décors dessinés en CSS, sans image : tous les écrans se posent dessus. « couches » : ce qui bouge par-dessus le fond.
// « place » et « force » donnent chacune deux états et le temps, en secondes, pour passer de l'un à l'autre. Rien que transform
// et opacity, que la carte graphique anime sans redessiner. Des durées sans multiple commun cachent la répétition.
const DECORS_IMPROJECTOR = {
  // Les plis ne bougent presque pas : c'est la lumière qui passe d'un pli à l'autre.
  voiles: { nom: 'Voiles bleu-vert', css: 'linear-gradient(#000a, #0000 75%), linear-gradient(90deg, #05503a, #064038 11%, #083438 24%, #072c3c 38%, #04223a 52%, #032034 66%, #021e28 82%, #022628)',
    couches: [
      { ...lueur(0, 70, 30, 120, '16 112 72', .9), place: ['translateX(-6%)', 'translateX(10%)', 4.4], force: [.5, 1, 2.1] },
      { ...lueur(16, 96, 22, 80, '26 112 88', .85), place: ['translate(-22%, 6%)', 'translate(24%, -8%)', 4.4], force: [.15, 1, 2.4] },
      { ...lueur(38, 66, 19, 66, '13 84 108', .85), place: ['translateX(-24%)', 'translateX(20%)', 5.0], force: [.1, 1, 2.3] },
      { ...lueur(52, 78, 20, 72, '8 58 106', .85), place: ['translateX(22%)', 'translateX(-22%)', 4.5], force: [1, .15, 2.7] },
      { ...lueur(100, 52, 13, 62, '2 82 84', .75), place: ['translateY(-24%)', 'translateY(24%)', 7.2], force: [.1, 1, 3.9] },
      { ...bandes('linear-gradient(90deg', '0 10 16', RAIES, .5), place: ['translateX(-.8%)', 'translateX(.8%)', 8.1], force: [.75, 1, 4.4] },
      { ...bandes('linear-gradient(90deg', '30 130 140', PLIS, .16), place: ['translateX(1.2%)', 'translateX(-1.2%)', 6.7], force: [.2, 1, 3.0] },
    ] },
  // Des lames aux bords nets se balancent, chacune à sa manière, et la lumière monte et descend à l'intérieur.
  lames: { nom: 'Lames bleues', css: 'linear-gradient(#0009, #0000 85%), linear-gradient(90deg, #011222, #021728 14%, #021a2c 34%, #021a30 45%, #042a42 56%, #042840 75%, #04203a)',
    couches: [
      { ...lame(14, 22, 'linear-gradient(90deg, #0000 69%, #00142a55 69%), linear-gradient(#03203a00 8%, #042c4a 45%, #064a68 78%, #05405f)'), place: ['translateX(-14%)', 'translateX(16%)', 3.6], force: [.7, 1, 1.4] },
      { ...lueur(24, 80, 11, 34, '6 98 92', .85), place: ['translate(-20%, 16%)', 'translate(12%, -16%)', 3.6], force: [.1, 1, 1.0] },
      { ...lame(10.5, 2, 'linear-gradient(#0a4a6800 10%, #0a5a78aa 85%)'), place: ['translateX(0%)', 'translateX(620%)', 3.5], force: [.5, 1, 1.7] },
      { ...lame(55, 12, 'linear-gradient(#0b4f7000 15%, #0a4a6a80 80%)'), place: ['translateX(12%)', 'translateX(-22%)', 3.2], force: [.45, 1, 1.6] },
      { ...lueur(62, 84, 15, 38, '10 88 102', .55), place: ['translateX(-22%)', 'translateX(18%)', 4.5], force: [.15, 1, 1.3] },
      { ...lueur(87, 78, 14, 44, '10 82 92', .6), place: ['translateY(12%)', 'translateY(-20%)', 3.9], force: [.05, 1, 1.9] },
      { ...lame(77, .8, '#010f2088'), place: ['translateX(-500%)', 'translateX(700%)', 2.7], force: [.8, 1, 3.7] },
      { ...lame(92, 4, '#010f2066'), place: ['translateX(-30%)', 'translateX(50%)', 4.4], force: [.7, 1, 3.7] },
    ] },
  // Des rayons partent d'un point au-dessus de l'écran, à gauche ; ils s'allument et s'éteignent plus qu'ils ne tournent.
  abysses: { nom: 'Abysses', css: 'radial-gradient(70% 90% at 0 100%, #01060a, #01060a00), linear-gradient(90deg, #04141f, #081e2c 20%, #0f2836 40%, #1c3a48 62%, #243f4a 80%, #1a3444)',
    voile: 'radial-gradient(38% 42% at 104% 108%, #03143acc, #03143a00), radial-gradient(45% 75% at 0 100%, #000c, #0000)',
    couches: [
      { ...lueur(70, 58, 34, 60, '62 98 92', .6), place: ['translate(-10%, 5%)', 'translate(10%, -7%)', 5.0], force: [.3, 1, 2.7] },
      { ...lueur(46, 78, 22, 55, '14 58 104', .7), place: ['translateX(-18%)', 'translateX(18%)', 5.8], force: [1, .1, 3.2] },
      { ...lueur(14, 45, 14, 55, '10 56 62', .65), place: ['translateX(-20%)', 'translateX(24%)', 6.1], force: [.05, 1, 3.6] },
      { ...bandes('conic-gradient(from 116deg at 27% -31%', '2 12 34', RAIES, .5, 0, 74, 'deg'), pivot: '27% -31%', place: ['rotate(-1.2deg)', 'rotate(1.6deg)', 6.7], force: [.35, 1, 2.7] },
      { ...bandes('conic-gradient(from 104deg at 27% -31%', '96 138 136', RAIES, .24, 0, 72, 'deg'), pivot: '27% -31%', place: ['rotate(1.6deg)', 'rotate(-1.6deg)', 6.1], force: [.2, 1, 2.3] },
      { ...bandes('conic-gradient(from 118deg at 27% -31%', '2 14 40', PLIS, .34, 0, 58, 'deg'), pivot: '27% -31%', place: ['rotate(-1.8deg)', 'rotate(1.4deg)', 7.6], force: [1, .1, 3.2] },
    ] },
  // Un foyer presque immobile, de grandes courbes qui glissent doucement, et des reflets qui les traversent.
  braises: { nom: 'Braises', css: 'linear-gradient(180deg, #06030c, #0a0408e8 16%, #0a0408a0 38%, #0a040800 66%), linear-gradient(90deg, #760f03, #641204 30%, #571408 55%, #470e09 80%, #350b0a)',
    voile: 'linear-gradient(90deg, #14020000 55%, #140200b8 82%) 0 100% / 100% 16% no-repeat',
    couches: [
      { ...lueur(4, 95, 60, 26, '150 76 12', 1), place: ['translateX(-3%)', 'translateX(4%)', 5.4], force: [.8, 1, 2.7] },
      { ...lueur(43, 80, 46, 23, '158 82 24', 1), place: ['translateX(-3%) rotate(-7deg)', 'translateX(4%) rotate(-8deg)', 6.1], force: [.75, 1, 2.3] },
      { ...bandes('radial-gradient(circle at 149% -445%', '8 4 2', RAIES, .6, 338, 408, 'vw'), place: ['translate(-.8%, -1.2%)', 'translate(.8%, 1.2%)', 5.8], force: [.6, 1, 2.4] },
      { ...bandes('radial-gradient(circle at 149% -445%', '150 50 34', FILS, .2, 344, 424, 'vw'), place: ['translate(.8%, 1.4%)', 'translate(-.8%, -1.4%)', 6.6], force: [.3, 1, 2.7] },
      { ...lueur(39, 81, 32, 20, '142 128 102', 1), place: ['translateX(-4%) rotate(-7deg)', 'translateX(6%) rotate(-9deg)', 4.5], force: [.85, 1, 1.7] },
      { ...lueur(50, 34, 5, 46, '8 3 3', .8), place: ['translateX(-160%) rotate(28deg)', 'translateX(170%) rotate(28deg)', 3.9], force: [.2, 1, 2.0] },
      { ...lueur(57, 36, 4, 46, '130 44 34', .55), place: ['translateX(-220%) rotate(28deg)', 'translateX(150%) rotate(28deg)', 3.9], force: [.15, 1, 1.7] },
      { ...lueur(66, 32, 5, 42, '8 3 3', .75), place: ['translateX(120%) rotate(28deg)', 'translateX(-180%) rotate(28deg)', 5.3], force: [1, .2, 2.3] },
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
