// Apparence de l'écran public. Les couleurs des équipes viennent des équipes, pas du thème.
const POLICES = {
  affiche: { nom: 'Affiche', famille: 'Affiche', echelle: 1 },
  ronde: { nom: 'Ronde', famille: 'Ronde', echelle: 0.86 },
  theatre: { nom: 'Théâtre', famille: 'Theatre', echelle: 0.78 },
  moderne: { nom: 'Moderne', famille: 'Moderne', echelle: 0.8 },
};
const MOTIFS = { uni: 'Uni', rayures: 'Rayures', points: 'Points', projecteur: 'Projecteur' };
const COINS = { droits: 'Droits', arrondis: 'Arrondis' };

const THEMES = [
  { id: 'patinoire', nom: 'Patinoire', fond: '#eef3f4', texte: '#15171a', accent: '#2b2f33', police: 'affiche', motif: 'uni', coins: 'droits', image: '' },
  { id: 'rideau', nom: 'Lever de rideau', fond: '#1d1216', texte: '#f6e9dc', accent: '#e0a83a', police: 'theatre', motif: 'projecteur', coins: 'droits', image: '' },
  { id: 'bande-dessinee', nom: 'Bande dessinée', fond: '#ffd84a', texte: '#1a1a1a', accent: '#7a2fa0', police: 'ronde', motif: 'points', coins: 'arrondis', image: '' },
  { id: 'plein-feu', nom: 'Plein feu', fond: '#16211d', texte: '#f2f6ef', accent: '#f07b3f', police: 'moderne', motif: 'rayures', coins: 'arrondis', image: '' },
];

const COULEUR = /^#[0-9a-f]{6}$/i;

// Complète un thème importé ou ancien et écarte les valeurs inconnues.
function themeValide(t) {
  const base = THEMES[0];
  const couleur = (c) => (COULEUR.test(t[c]) ? t[c] : base[c]);
  const choix = (c, liste) => (Object.hasOwn(liste, t[c]) ? t[c] : base[c]);
  return {
    id: String(t.id || ''),
    nom: String(t.nom || 'Thème').slice(0, 40),
    fond: couleur('fond'), texte: couleur('texte'), accent: couleur('accent'),
    police: choix('police', POLICES), motif: choix('motif', MOTIFS), coins: choix('coins', COINS),
    image: typeof t.image === 'string' && t.image.startsWith('file:') ? t.image : '',
  };
}
