// Ambiances adaptées d'Improjector, de Cyril Gauthier et Thomas Melchiorri (www.improjector.fr).
// Ce dossier est sous licence CC BY-NC-SA 4.0, voir LICENCE.md.

// Décors dessinés en CSS, sans image : tous les écrans se posent dessus. « anime » : le fond bouge lentement.
const DECORS_IMPROJECTOR = {
  voiles: { nom: 'Voiles bleu-vert', anime: true, css: `linear-gradient(#0000 55%, #000a), repeating-linear-gradient(90deg, #0000 0 5%, #0005 9%, #0000 13%, #0003 17%, #0000 21%), linear-gradient(90deg, #04664a, #078a63 14%, #06504f 32%, #0b4a86 52%, #062a55 74%, #05403f)` },
  lames: { nom: 'Lames bleues', anime: true, css: `radial-gradient(35% 50% at 27% 85%, #0a86c4, #0000), radial-gradient(45% 45% at 68% 92%, #0b5fa8, #0000), repeating-linear-gradient(90deg, #0000 0 7%, #0004 7% 12%, #0001 12% 19%, #0006 19% 21%), linear-gradient(#04203f, #063a70)` },
  abysses: { nom: 'Abysses', anime: true, css: `radial-gradient(90% 120% at 0 100%, #020a14, #0000 70%), repeating-conic-gradient(from 150deg at 45% -40%, #0000 0 2deg, #6cc4f01c 4deg, #0000 7deg), radial-gradient(90% 90% at 75% 10%, #1b6796, #0b3560 55%, #04142b)` },
  braises: { nom: 'Braises', anime: true, css: `radial-gradient(60% 34% at 45% 88%, #d9822b, #a83510 45%, #0000), repeating-linear-gradient(-28deg, #0000 0 4%, #0004 7%, #0000 11%), linear-gradient(200deg, #0d0614, #2b0b0c 40%, #7a1a08 85%)` },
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
