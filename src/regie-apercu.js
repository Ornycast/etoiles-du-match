// En « Réglages », l'aperçu montre l'écran concerné par le réglage en cours, sans rien changer pour le public.
// Les données absentes (noms, gagnants, adresses) sont remplacées par des exemples, dans une copie du match.
const VUES = { attente: "Écran d'attente", ouverture: 'Annonce de la remise', equipe: 'Joueuses et joueurs', personne: "Mise en valeur de l'étoile",
  annonceVote: 'Annonce du vote', vote: 'QR code', finVote: 'Fin du vote', troupe: 'Page de la troupe', toutes: 'Récapitulatif', fin: 'Écran de fin', secours: 'Écran de secours' };

// La première vue est montrée à l'ouverture de la rubrique, sauf pour le vote : le QR code. « Projection » et « À vérifier » montrent l'écran du public.
const VUES_RUBRIQUE = {
  equipes: ['equipe', 'personne', 'attente', 'troupe'],
  ceremonie: ['attente', 'ouverture', 'toutes', 'fin', 'secours'],
  vote: ['annonceVote', 'vote', 'finVote'],
  apparence: ['equipe', 'personne', 'attente', 'vote', 'toutes'],
};

// Les vues où un réglage se voit. L'aperçu ne change d'écran que si le réglage touché ne se voit pas sur l'écran montré.
const VUES_REGLAGE = [
  ['#equipes .joueurs', ['equipe', 'personne']],
  ['#equipes details', ['troupe']],
  ['#titre', ['attente', 'ouverture']],
  ['#logo, #logo-retirer', ['attente', 'secours']],
  ['#fin-remise, #fin-textes', ['fin']],
  ['.titre-libre', ['toutes']],
  ['#ajouter', ['ouverture', 'toutes']],
  ['.lien, .duree', ['vote']],
  ['[data-texte=texteAvantVote], [data-texte=texteSousAvantVote]', ['annonceVote']],
  ['[data-texte=texteVote], [data-texte=texteAdresse]', ['vote']],
  ['[data-texte=texteFinVote]', ['finVote']],
  ['#tailles-logos', ['attente']],
  ['#tailles-logos-personne', ['personne']],
  ['#apparition, #cadrer', ['equipe']],
];

const vueChoisie = Object.fromEntries(Object.entries(VUES_RUBRIQUE).map(([rubrique, vues]) => [rubrique, rubrique === 'vote' ? 'vote' : vues[0]]));
let personneSuivie = null;
let equipeReglee = null; // l'équipe dont on règle le logo, dans « Apparence »

// Une étape de la liste « Étapes de la cérémonie » peut montrer un écran qui n'a pas de bouton sous l'aperçu.
const etapeApercu = () => (ongletActif.rubrique === 'ceremonie' ? etapeSuivie : null);

// Sans écran de fin, la remise s'arrête sur le récapitulatif.
function vueApercu() {
  if (mode !== 'preparer') return undefined;
  const vue = vueChoisie[ongletActif.rubrique];
  return vue === 'fin' && match.fin === 'aucune' ? 'toutes' : vue;
}

function equipeApercu() {
  if (etapeApercu()?.equipe !== undefined) return etapeSuivie.equipe;
  if (ongletActif.rubrique === 'apparence' && vueApercu() === 'personne' && equipeReglee !== null) return equipeReglee;
  const n = Number(ongletActif.equipes.slice(-1));
  const nommee = (e) => joueursNommes(match.equipes[e]).length > 0;
  return ongletActif.rubrique !== 'equipes' && !nommee(n) && nommee(1 - n) ? 1 - n : n;
}

function etoileApercu(n) {
  const suivie = etapeApercu()?.etoile;
  return match.etoiles[suivie] ? suivie : match.etoiles.findIndex((e) => e.de === 1 - n);
}

// Copie du match où chaque écran a de quoi s'afficher.
function matchExemple(vue, n) {
  let exemple = '';
  const equipes = match.equipes.map((equipe, e) => {
    const e2 = { ...equipe };
    if (!joueursNommes(equipe).length) {
      e2.joueurs = equipe.joueurs.map((j, i) => ({ ...j, nom: `Personne ${i + 1}` }));
      if (!e2.joueurs.length) e2.joueurs = [{ ...joueurVide(), nom: 'Personne 1' }];
      if (vue === 'toutes' || (e === n && (vue === 'equipe' || vue === 'personne'))) exemple = "Noms d'exemple.";
    }
    if (vue === 'troupe' && e === n && pageTroupe(equipe).vide) {
      e2.site = 'www.exemple.fr';
      exemple = "Adresse d'exemple : tant que cette page est vide, elle n'est pas proposée.";
    }
    if (vue === 'fin' && match.fin === 'liens' && !finPossible(match)) {
      e2.site = 'www.exemple.fr';
      exemple = "Adresses d'exemple : tant qu'aucune équipe n'a de site ni de réseau, cet écran n'est pas proposé.";
    }
    return e2;
  });
  const copie = { ...match, equipes };
  copie.etoiles = match.etoiles.map((etoile, i) => {
    const montree = vue === 'toutes' || (vue === 'personne' && i === etoileApercu(n));
    if (!montree || (vue === 'toutes' && gagnant(match, etoile))) return etoile;
    if (vue === 'toutes') exemple ||= "Gagnants d'exemple.";
    const cible = vue === 'personne' ? n : equipesPossibles(etoile)[0];
    const possibles = joueursNommes(equipes[cible]);
    const suivie = vue === 'personne' && possibles.find((j) => j.id === personneSuivie);
    return { ...etoile, autre: false, joueur: (suivie || possibles[vue === 'toutes' ? i % possibles.length : 0]).id };
  });
  if (vue === 'vote' && !adresseVote(match)) {
    copie.vote = 'www.exemple.fr';
    exemple = "Adresse d'exemple : sans adresse valable, l'écran de vote n'est pas proposé.";
  }
  return { copie, exemple };
}

function sceneApercu(vue, n) {
  const etoile = etoileApercu(n);
  const duree = match.dureeVote;
  return {
    equipe: { type: 'annonce', etoile },
    personne: { type: 'revelation', etoile },
    troupe: { type: 'troupe', equipe: n },
    annonceVote: { type: 'avant-vote' },
    // Le compte à rebours reste arrêté sur la durée réglée.
    vote: { type: 'vote', fige: true, ...(duree > 0 && { duree, fin: Date.now() + duree * 1000 }) },
    finVote: { type: 'vote', duree: 1, fin: 1 },
  }[vue] || { type: vue };
}

function ceQueVoitLePublic() {
  const s = scene;
  if (s.type === 'noir') return 'un écran noir';
  if (s.type === 'secours') return "l'écran de secours";
  if (s.type === 'vote') return 'le QR code du vote';
  if (s.type === 'annonce') return titreEtoile(match, match.etoiles[s.etoile]);
  return nomScene(s);
}

const envoyerApercu = (envoi) => $('apercu').contentWindow.postMessage(envoi, '*');

// Seule la régie reçoit cet envoi. « options » : une animation à jouer.
let finEssai = null;
function montrerApercu(options = {}) {
  clearTimeout(finEssai);
  const vue = vueApercu();
  $('corps-public').classList.toggle('previsualisation', Boolean(vue));
  if (!vue) return envoyerApercu({ match, scene, ...options });
  const n = equipeApercu();
  const { copie, exemple } = matchExemple(vue, n);
  $('annotation-texte').textContent = [exemple,
    pont.telephone ? '' : etatEcrans.ouvert ? `Le public voit toujours : ${ceQueVoitLePublic()}.` : 'Le public ne voit pas cette image.'].filter(Boolean).join(' ');
  dessinerVues(vue);
  envoyerApercu({ match: copie, scene: sceneApercu(vue, n), calme: true, ...options });
}

function dessinerVues(vue) {
  const vues = VUES_RUBRIQUE[ongletActif.rubrique];
  if ($('vues').dataset.rubrique !== ongletActif.rubrique) {
    $('vues').dataset.rubrique = ongletActif.rubrique;
    $('vues').replaceChildren(...vues.map((cle) => {
      const bouton = creer('button', { type: 'button', textContent: VUES[cle], onclick: () => { etapeSuivie = null; choisirVue(cle); } });
      bouton.dataset.vue = cle;
      return bouton;
    }));
  }
  for (const bouton of $('vues').children) {
    bouton.setAttribute('aria-pressed', String(bouton.dataset.vue === vue));
    bouton.hidden = bouton.dataset.vue === 'fin' && match.fin === 'aucune';
  }
}

function choisirVue(cle, options) {
  vueChoisie[ongletActif.rubrique] = cle;
  montrerApercu(options);
}

// Joue l'apparition dans l'aperçu sans rien changer sur l'écran du public.
function essayerApparition() { choisirVue('equipe', { calme: false, rejouer: true }); }
function essayerVitesse() {
  const vue = vueApercu();
  const n = equipeApercu();
  envoyerApercu({ match: matchExemple(vue, n).copie, scene: { type: vue === 'attente' ? 'ouverture' : 'attente' }, calme: true });
  clearTimeout(finEssai);
  finEssai = setTimeout(() => montrerApercu({ calme: false, rejouer: true }), 500);
}
function essayerAnnulation() { montrerApercu({ calme: false, ...effetChoisi() }); }

function suivreReglage({ target }) {
  const vue = vueApercu();
  if (!vue) return;
  const personne = target.closest('.joueur')?.dataset.joueur;
  const equipe = target.closest('[data-equipe]')?.dataset.equipe;
  const change = (personne && personne !== personneSuivie) || (equipe && Number(equipe) !== equipeReglee);
  if (personne) personneSuivie = personne;
  equipeReglee = equipe ? Number(equipe) : null;
  const visibles = VUES_REGLAGE.find(([reglage]) => target.closest(reglage))?.[1] || [vue];
  if (!visibles.includes(vue)) choisirVue(visibles[0]);
  else if (change && vue === 'personne') montrerApercu();
}
document.querySelector('.reglages').addEventListener('focusin', suivreReglage);
