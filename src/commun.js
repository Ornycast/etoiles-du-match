// Règles partagées par la régie et l'écran public.
const GLACE = '#eef3f4';

// Le nom d'une équipe avec son article, contracté après « à » : aux Rouges, au Cercle, à l'Équipe.
const ARTICLES = ['les', 'la', 'le', "l'", ''];

function nomSeul(match, n) { return match.equipes[n].nom.trim() || `Équipe ${n + 1}`; }

function articleDe(match, n) { return match.equipes[n].nom.trim() ? match.equipes[n].article : "l'"; }

function avecArticle(match, n) {
  const article = articleDe(match, n);
  return `${article}${article && article !== "l'" ? ' ' : ''}${nomSeul(match, n)}`;
}

function nomAffiche(match, n) {
  const nom = avecArticle(match, n);
  return nom[0].toUpperCase() + nom.slice(1);
}

function aLEquipe(match, n) {
  const article = articleDe(match, n);
  if (article === 'les') return `aux ${nomSeul(match, n)}`;
  if (article === 'le') return `au ${nomSeul(match, n)}`;
  return `à ${avecArticle(match, n)}`;
}

function deLEquipe(match, n) {
  const article = articleDe(match, n);
  if (article === 'les') return `des ${nomSeul(match, n)}`;
  if (article === 'le') return `du ${nomSeul(match, n)}`;
  const nom = avecArticle(match, n);
  return !article && /^[aeiouyhàâéèêëîïôöùûüœ]/i.test(nom) ? `d'${nom}` : `de ${nom}`;
}

// « Les Rouges » tapé en entier dans le nom : l'article passe dans sa propre case.
function separerArticle(saisie) {
  const trouve = saisie.trim().match(/^(les|la|le)\s+(.+)$/i) || saisie.trim().match(/^(l)['’]\s*(.+)$/i);
  if (!trouve) return null;
  const article = trouve[1].toLowerCase();
  return { article: article === 'l' ? "l'" : article, nom: trouve[2] };
}

// « de » dit qui donne l'étoile : 0 ou 1 (une équipe), 'public', ou 'autre' (titre libre).
function titreEtoile(match, etoile) {
  if (etoile.de === 'public') return 'Étoile du public';
  if (etoile.de === 'autre') return etoile.titre.trim() || 'Étoile du match';
  return `Étoile remise par ${avecArticle(match, etoile.de)}`;
}

function annonceEtoile(match, etoile) {
  if (typeof etoile.de !== 'number') return titreEtoile(match, etoile);
  return `L'étoile remise ${aLEquipe(match, 1 - etoile.de)} par ${avecArticle(match, etoile.de)}`;
}

// Les étapes désactivées sont nommées par ce qu'elles montrent : ouverture, etoile-0, grand-public, troupe-1…
function cleEtoile(etoile) { return `etoile-${etoile.de}`; }
function etapeActive(match, cle) { return !match.etapesMasquees?.includes(cle); }

// Vitesse des transitions : 1 normale, 2 deux fois plus rapide.
const VITESSE = { min: 0.25, max: 2 };
function vitesseDe(match) { return Math.min(VITESSE.max, Math.max(VITESSE.min, Number(match.vitesse) || 1)); }

// Fond animé : 1 reprend ce que montre Improjector.
const REGLAGES_FOND = {
  vitesseFond: { nom: 'Vitesse du fond', moins: 'Lente', plus: 'Rapide', min: 0.25, max: 3 },
  ampleurFond: { nom: 'Ampleur du mouvement', moins: 'Discrète', plus: 'Forte', min: 0.25, max: 2 },
  lumiereFond: { nom: 'Luminosité du fond', moins: 'Sombre', plus: 'Claire', min: 0.4, max: 2 },
};
function reglageFond(match, cle) {
  const { min, max } = REGLAGES_FOND[cle];
  return Math.min(max, Math.max(min, Number(match[cle]) || 1));
}

function joueursNommes(equipe) { return equipe.joueurs.filter((j) => j.nom.trim()); }

// Une équipe donne son étoile à l'équipe adverse ; les autres étoiles vont à n'importe qui.
function equipesPossibles(etoile) {
  return etoile.de === 0 || etoile.de === 1 ? [1 - etoile.de] : [0, 1];
}

// Les équipes présentées à l'annonce de l'étoile : l'équipe qui la reçoit, ou les deux
// quand elle peut aller à n'importe qui. Liste vide si aucune composition n'est remplie.
function formation(match, etoile) {
  return equipesPossibles(etoile).filter((n) => joueursNommes(match.equipes[n]).length);
}

const RESEAUX = ['Instagram', 'Facebook', 'TikTok', 'YouTube', 'Threads', 'Bluesky', 'LinkedIn', 'Autre'];

const PROFILS = {
  Instagram: (nom) => `https://www.instagram.com/${nom}`,
  Facebook: (nom) => `https://www.facebook.com/${nom}`,
  TikTok: (nom) => `https://www.tiktok.com/@${nom}`,
  YouTube: (nom) => `https://www.youtube.com/@${nom}`,
  Threads: (nom) => `https://www.threads.com/@${nom}`,
  Bluesky: (nom) => `https://bsky.app/profile/${nom.includes('.') ? nom : `${nom}.bsky.social`}`,
  LinkedIn: (nom) => `https://www.linkedin.com/company/${nom}`,
};

// Un compte seul (« @compte ») donne l'adresse de son profil ; une adresse est gardée telle quelle.
function adresseReseau({ reseau, compte }) {
  const saisie = compte.trim();
  if (!PROFILS[reseau] || /^www\.|\//i.test(saisie)) return adresseComplete(saisie);
  const nom = saisie.replace(/^@/, '');
  return /^[\p{L}\p{N}._-]+$/u.test(nom) ? new URL(PROFILS[reseau](nom)).href : '';
}

function nomReseau(r) { return r.reseau === 'Autre' ? 'Lien' : r.reseau; }

// Le compte tel qu'il est montré au public. Sur Instagram, un compte s'écrit toujours avec son @,
// même s'il a été saisi sans, ou sous la forme de l'adresse du profil.
function compteAffiche({ reseau, compte }) {
  const saisie = compte.trim();
  if (reseau !== 'Instagram') return saisie;
  const nom = saisie.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([\w.]+)\/?(?:\?.*)?$/i)?.[1] || saisie.replace(/^@/, '');
  return /^[\w.]+$/.test(nom) ? `@${nom}` : saisie;
}

// Ce que le QR code de la page d'une troupe ouvre : son site, sauf autre choix. Un seul réseau porte « qr ».
function cibleQr(equipe) {
  if (equipe.qr === 'aucun') return null;
  const reseau = equipe.qr === 'reseau' && equipe.reseaux.find((r) => r.qr);
  if (reseau) return { nom: nomReseau(reseau), saisie: reseau.compte.trim(), adresse: adresseReseau(reseau) };
  return { nom: 'Site web', saisie: equipe.site.trim(), adresse: adresseComplete(equipe.site) };
}

// Seulement ce qui est rempli : tous les champs de la page d'une troupe sont facultatifs.
function pageTroupe(equipe) {
  const reseaux = equipe.reseaux.filter((r) => r.compte.trim());
  const dates = equipe.dates.filter((d) => d.quand.trim() || d.lieu.trim());
  const site = equipe.site.trim();
  return { site, reseaux, dates, vide: !site && !reseaux.length && !dates.length };
}

// Ce qui suit le récapitulatif, au choix de la régie, dans l'ordre voulu par la troupe.
const FINS = {
  liens: 'Liens et réseaux des deux équipes',
  message: 'Message personnalisé',
  vide: 'Écran vide, avec le fond du thème',
  noir: 'Écran noir',
  aucune: "Pas d'écran de fin",
};

function aDesLiens(equipe) {
  const { site, reseaux } = pageTroupe(equipe);
  return Boolean(site || reseaux.length);
}

const finPossible = (match) => (match.fin === 'liens' ? match.equipes.some(aDesLiens) : match.fin !== 'aucune');

// Prochaines dates d'une troupe : la page n'a pas la place d'en montrer davantage.
const DATES_MAX = 5;

const APPARITIONS = {
  montee: 'Montée, une personne à la fois',
  glissade: 'Glissade depuis le côté',
  cartes: 'Cartes retournées',
  zoom: 'Zoom',
  rebond: 'Chute avec rebond',
  aucune: 'Sans animation',
};

const ANNULATIONS = {
  carton: 'Carton avec un message',
  rembobinage: 'Rembobinage de cassette',
  tele: 'Bug télé',
  gomme: 'Grosse gomme',
  ctrlz: 'Ctrl+Z géant',
  discrete: 'Discrète, sans animation',
};

function couleurDonneur(match, etoile) {
  return typeof etoile.de === 'number' ? match.equipes[etoile.de].couleur : null;
}

function voteClos(scene) { return Boolean(scene.fin) && Date.now() >= scene.fin; }

function tempsRestant(scene) {
  const s = Math.max(0, Math.ceil((scene.fin - Date.now()) / 1000));
  return { secondes: s, texte: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
}

// Adresse complète pour le QR code ; chaîne vide si elle n'est pas utilisable.
function adresseVote(match) { return adresseComplete(match.vote); }

// Un QR code ne peut pas contenir davantage de caractères (niveau de correction M).
const QR_MAX = 2331;
const TROP_LONGUE = `Cette adresse est trop longue pour un QR code (${QR_MAX} caractères au maximum). Vérifiez ce qui a été collé.`;
const adresseTropLongue = (texte) => adresseLue(texte).length > QR_MAX;

function adresseComplete(texte) { return adresseTropLongue(texte) ? '' : adresseLue(texte); }

function adresseLue(texte) {
  const saisie = texte.trim();
  if (!saisie) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(saisie) ? saisie : `https://${saisie}`);
    return url.hostname.includes('.') || url.hostname === 'localhost' ? url.href : '';
  } catch { return ''; }
}

// Qui reçoit l'étoile, ou null si personne n'est encore choisi.
function gagnant(match, etoile) {
  if (etoile.autre) return etoile.nom.trim() ? { nom: etoile.nom.trim(), numero: '', photo: '', equipe: null } : null;
  for (const [n, equipe] of match.equipes.entries()) {
    const joueur = equipe.joueurs.find((j) => j.id === etoile.joueur);
    if (joueur) return joueur.nom.trim() ? { ...joueur, nom: joueur.nom.trim(), equipe: n } : null;
  }
  return null;
}

// Le visage est repéré à part sur la photo d'origine et sur la photo détourée, qui n'ont pas les mêmes bords.
// Sa place : centre x et y, hauteur t, en parts de l'image, et r, largeur de l'image sur sa hauteur.
// Absent : pas encore cherché. null : aucun visage trouvé.
const champVisage = (joueur) => (joueur.detouree && !joueur.garderFond ? 'visageDetouree' : 'visagePhoto');

// La photo à montrer : détourée si possible, sinon l'originale.
function photoDe(joueur) {
  const detouree = Boolean(joueur.detouree) && !joueur.garderFond;
  return { adresse: detouree ? joueur.detouree : joueur.photo, detouree, visage: joueur[champVisage(joueur)] };
}

// Une image illisible (fichier abîmé, ou qui n'est pas une image) ne se charge pas.
function imageLisible(adresse) {
  return new Promise((resoudre) => {
    const img = new Image();
    img.onload = () => resoudre(true);
    img.onerror = () => resoudre(false);
    img.src = adresse;
  });
}

function encre(couleur) {
  const [r, v, b] = [1, 3, 5].map((p) => {
    const c = parseInt(couleur.slice(p, p + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b > 0.3 ? '#15171a' : '#ffffff';
}

// Le fond d'une carte : la couleur choisie pour la personne, sinon celle de l'équipe, à peine nuancée (comme .portrait).
function fondCarte(joueur, equipe) {
  if (joueur.fondCarte) return joueur.fondCarte;
  const [fond, texte] = [equipe.couleur, encre(equipe.couleur)].map((c) => [1, 3, 5].map((p) => parseInt(c.slice(p, p + 2), 16)));
  return `#${fond.map((x, k) => Math.round(x * 0.86 + texte[k] * 0.14).toString(16).padStart(2, '0')).join('')}`;
}

const ETOILE = 'M50 4 63.2 35.2 97 38.1 71.4 60.3 79.1 93.3 50 75.8 20.9 93.3 28.6 60.3 3 38.1 36.8 35.2Z';
