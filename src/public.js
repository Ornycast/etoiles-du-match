let actuelle = null;
let cleActuelle = '';
let designation = null;
let dernier = null;
let echellePolice = 1;

function appliquerTheme(theme) {
  const racine = document.documentElement;
  const police = POLICES[theme.police];
  echellePolice = police.echelle;
  racine.dataset.motif = theme.motif;
  racine.dataset.coins = theme.coins;
  racine.dataset.image = theme.image ? 'oui' : 'non';
  const decor = DECORS[theme.image ? 'aucun' : theme.decor] || DECORS.aucun;
  if (decor.css) racine.dataset.decor = 'oui';
  else delete racine.dataset.decor;
  const valeurs = {
    '--page': theme.fond,
    '--encre': theme.texte,
    '--alerte': encre(theme.fond) === '#ffffff' ? '#ff6b5e' : '#c4161c',
    '--police': police.famille,
    '--k': police.echelle,
    '--decor': decor.css || 'none',
    '--voile': decor.voile || 'none',
    '--accent': theme.accent,
    '--image': theme.image ? `url("${theme.image}")` : 'none',
  };
  for (const [nom, valeur] of Object.entries(valeurs)) racine.style.setProperty(nom, valeur);
  if (!document.fonts.check(`900 20px ${police.famille}`)) {
    Promise.all([900, 700].map((g) => document.fonts.load(`${g} 20px ${police.famille}`))).then(ajusterTout);
  }
}

// Écarte ou rapproche les deux états d'un mouvement, sans déplacer son milieu.
function etats(a, b, ampleur) {
  const [x, y] = [a, b].map((t) => String(t).match(NOMBRE).map(Number));
  const ecarter = (texte, de, vers) => {
    let n = 0;
    return String(texte).replace(NOMBRE, () => { const [u, v] = [de[n], vers[n]]; n += 1; return ((u + v) / 2 + ((u - v) / 2) * ampleur).toFixed(3); });
  };
  return [ecarter(a, x, y), ecarter(b, y, x)];
}
const NOMBRE = /-?\d*\.?\d+/g;

// L'horloge du décor avance d'un écran à l'autre ; un changement de vitesse ne la fait pas sauter.
const horlogeDecor = { temps: 0, heure: 0, vitesse: 1 };
function tempsDecor(vitesse) {
  const heure = performance.now();
  horlogeDecor.temps += (heure - horlogeDecor.heure) * horlogeDecor.vitesse;
  Object.assign(horlogeDecor, { heure, vitesse });
  return horlogeDecor.temps;
}

function dessinDecor(match) {
  const { theme } = match;
  const { css, couches = [] } = DECORS[theme.image ? 'aucun' : theme.decor] || DECORS.aucun;
  if (!css) return null;
  const [vitesse, ampleur, lumiere] = Object.keys(REGLAGES_FOND).map((cle) => reglageFond(match, cle));
  const decor = element('div', 'decor');
  decor.classList.toggle('mobile', match.animerFond !== false);
  decor.style.setProperty('--phase', `${-Math.round(tempsDecor(vitesse) / vitesse)}ms`);
  if (couches.length && lumiere !== 1) decor.style.filter = `brightness(${lumiere})`;
  for (const { css: fond, boite = '-15%', pivot = '50% 50%', place, force } of couches) {
    const couche = element('i');
    const [de, a] = etats(place[0], place[1], ampleur);
    const [faible, forte] = etats(force[0], force[1], ampleur);
    const valeurs = { inset: boite, '--couche': fond, '--pivot': pivot, '--de': de, '--a': a, '--balancement': `${place[2] / vitesse}s`, '--faible': faible, '--forte': forte, '--souffle': `${force[2] / vitesse}s` };
    for (const [nom, valeur] of Object.entries(valeurs)) couche.style.setProperty(nom, valeur);
    decor.append(couche);
  }
  return decor;
}

function element(balise, classe, texte) {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function dessinEtoile(couleur) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 97');
  svg.setAttribute('class', 'etoile');
  const trace = document.createElementNS(ns, 'path');
  trace.setAttribute('d', ETOILE);
  svg.append(trace);
  if (couleur) svg.style.setProperty('--remplie', couleur);
  return svg;
}

function codeQr(adresse) {
  const code = qrcode(0, 'M');
  code.addData(adresse);
  code.make();
  const boite = document.createElement('div');
  boite.innerHTML = code.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  return boite.firstElementChild;
}

function adresseCourte(adresse) { return adresse.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''); }

// Le site a un globe dans la liste ; sous le QR code, il reste écrit en toutes lettres.
function marqueSite() {
  const e = element('dt');
  e.innerHTML = '<svg class="logo-reseau trait" viewBox="0 0 24 24" role="img"><title>Site web</title><circle cx="12" cy="12" r="10.5"/><ellipse cx="12" cy="12" rx="4.5" ry="10.5"/><path d="M1.5 12h21"/></svg>';
  return e;
}

// Un réseau connu est annoncé par son logo, les autres par leur nom.
function marqueReseau(balise, nom) {
  const e = element(balise);
  if (!Object.hasOwn(LOGOS_RESEAUX, nom)) {
    e.textContent = nom;
    return e;
  }
  e.innerHTML = `<svg class="logo-reseau" viewBox="0 0 24 24" role="img"><title>${nom}</title><path d="${LOGOS_RESEAUX[nom]}"/></svg>`;
  return e;
}

function image(adresse) {
  const img = element('img');
  img.src = adresse;
  img.alt = '';
  img.onerror = () => img.remove();
  return img;
}

function portraitDe(joueur) {
  const { adresse, detouree } = photoDe(joueur);
  const img = image(adresse);
  if (detouree) img.className = 'detouree';
  return img;
}

// Portrait dans son cadre. Le visage y prend toujours la même place et la même taille (voir .cadre) :
// des photos très différentes donnent des portraits homogènes.
function portraitCadre(joueur, cadrer) {
  const sansPhoto = joueur.numero || joueur.nom.trim()[0];
  const portrait = element('div', 'portrait', joueur.photo ? undefined : sansPhoto);
  if (joueur.fondCarte) Object.assign(portrait.style, { background: joueur.fondCarte, color: encre(joueur.fondCarte) });
  if (!joueur.photo) return portrait;
  const { visage } = photoDe(joueur);
  const img = portraitDe(joueur);
  // Photo illisible : la carte est celle d'une personne sans photo.
  img.onerror = () => {
    portrait.classList.remove('cadre');
    portrait.textContent = sansPhoto;
    portrait.parentElement?.querySelector('.numero')?.remove();
  };
  portrait.append(img);
  if (cadrer && visage) {
    portrait.classList.add('cadre');
    for (const cle of ['x', 'y', 't', 'r']) portrait.style.setProperty(`--v${cle}`, visage[cle]);
  }
  return portrait;
}

function teinter(e, couleur) {
  e.style.setProperty('--fond', couleur);
  e.style.setProperty('--texte', encre(couleur));
}

const uniteEcran = () => Math.min(innerWidth / 100, innerHeight / 56.25);

// Texte aussi grand que possible ; un nom composé passe sur deux lignes si demandé.
// « hauteur » est une part de l'écran, ou null pour tenir dans l'élément parent.
function texteAjuste(texte, maxU, hauteur, deuxLignes) {
  const e = element('div', 'ajuste');
  const coupe = deuxLignes ? texte.indexOf(' ') : -1;
  const lignes = coupe > 0 ? [texte.slice(0, coupe), texte.slice(coupe + 1)] : [texte];
  lignes.forEach((l) => e.append(element('span', '', l)));
  e.reduction = 1;
  e.ajuster = () => {
    const u = uniteEcran();
    const max = maxU * u * echellePolice * e.reduction;
    const place = hauteur === null ? e.parentElement.clientHeight * 0.94 : hauteur * innerHeight * e.reduction;
    const deborde = () => e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > place;
    const reduire = (min) => {
      for (let taille = max; ; taille *= 0.95) {
        e.style.fontSize = `${Math.max(min, taille)}px`;
        if (!deborde()) return true;
        if (taille <= min) return false;
      }
    };
    e.style.overflowWrap = 'normal';
    if (reduire(Math.min(max, 1.6 * u))) return;
    // Un mot trop long pour sa place est coupé plutôt que rendu illisible.
    e.style.overflowWrap = 'anywhere';
    reduire(0.8 * u);
  };
  return e;
}

// Réduit d'un même facteur tout un bloc de textes jusqu'à ce qu'il tienne en hauteur.
function blocAjuste(bloc, place) {
  bloc.classList.add('bloc');
  bloc.ajusterBloc = () => {
    for (let r = 1; r > 0.3; r *= 0.95) {
      bloc.style.setProperty('--r', r);
      bloc.querySelectorAll('.ajuste').forEach((e) => { e.reduction = r; e.ajuster(); });
      if (bloc.offsetHeight <= place()) return;
    }
  };
}

function infos(match, i) {
  const etoile = match.etoiles[i];
  const qui = gagnant(match, etoile);
  const equipe = qui.equipe === null ? null : match.equipes[qui.equipe];
  return {
    ...qui,
    equipe: equipe ? nomAffiche(match, qui.equipe) : '',
    logo: equipe ? equipe.logo : '',
    tailleLogo: equipe?.tailleLogoPersonne ?? 1,
    couleur: equipe ? equipe.couleur : match.theme.accent,
    titre: titreEtoile(match, etoile),
    donneur: couleurDonneur(match, etoile),
  };
}

function carteJoueur(joueur, rang, elue, couleurEtoile, rangs, cadrer) {
  const carte = element('div', elue ? 'carte elue' : 'carte');
  carte.style.setProperty('--rang', rang);
  carte.dataset.joueur = joueur.id;
  const portrait = portraitCadre(joueur, cadrer);
  const nom = element('div', 'nom');
  nom.append(texteAjuste(joueur.nom.trim(), rangs === 1 ? 3.6 : 2.7, null, true));
  carte.append(portrait, nom);
  if (joueur.photo && joueur.numero) carte.append(element('div', 'numero', joueur.numero));
  if (elue) carte.append(dessinEtoile(couleurEtoile));
  if (rangs > 1) carte.classList.add('petite');
  return carte;
}

// Le QR code d'une troupe, puis son site et ses réseaux.
function adressesTroupe(equipe, taille) {
  const { site, reseaux } = pageTroupe(equipe);
  const adresses = element('div', 'adresses');
  const cible = cibleQr(equipe);
  if (cible?.adresse) {
    const code = element('figure');
    code.append(codeQr(cible.adresse), marqueReseau('figcaption', cible.nom));
    adresses.append(code);
  }
  const liste = element('dl');
  const ajouter = (marque, adresse) => {
    const dd = element('dd');
    dd.append(texteAjuste(adresseCourte(adresse), taille, 0.1, false));
    liste.append(marque, dd);
  };
  if (site) ajouter(marqueSite(), site);
  for (const r of reseaux) ajouter(marqueReseau('dt', nomReseau(r)), compteAffiche(r));
  adresses.append(liste);
  return adresses;
}

// Une annonce : l'étoile du match, un grand texte et une ligne plus petite, tous deux facultatifs.
function annonceTexte(match, texte, sousTexte) {
  const s = element('div', 'ouverture message');
  s.append(dessinEtoile(match.theme.accent));
  if (texte.trim()) s.append(texteAjuste(texte.trim(), 17, 0.4, false));
  if (sousTexte.trim()) s.append(element('p', '', sousTexte.trim()));
  return s;
}

const SCENES = {
  noir: () => element('div'),

  secours(match) {
    const s = element('div');
    const sansLogo = () => [dessinEtoile(match.theme.accent), texteAjuste(match.titre.trim() || 'Les étoiles du match', 13, 0.4, false)];
    if (!match.logo) {
      s.append(...sansLogo());
      return s;
    }
    const logo = image(match.logo);
    // Logo illisible : cet écran sert en cas de problème, il ne doit jamais être vide.
    logo.onerror = () => { s.replaceChildren(...sansLogo()); if (s === actuelle) ajusterTout(); };
    s.append(logo);
    return s;
  },


  attente(match) {
    const s = element('div');
    match.equipes.forEach((equipe, n) => {
      const camp = element('div', 'camp');
      teinter(camp, equipe.couleur);
      if (equipe.logo) {
        camp.style.setProperty('--taille', equipe.tailleLogo ?? 1);
        camp.append(image(equipe.logo));
      }
      camp.append(texteAjuste(nomAffiche(match, n), 11, equipe.logo ? 0.22 : 0.5, true));
      s.append(camp);
    });
    s.append(element('div', 'ligne'));
    const rond = element('div', 'rond');
    // Le rond grandit avec le logo du match, et les noms des équipes s'écartent d'autant.
    if (match.logo) s.style.setProperty('--centre', match.tailleLogo ?? 1);
    rond.append(match.logo ? image(match.logo) : dessinEtoile());
    if (match.logo) rond.firstElementChild.onerror = () => rond.replaceChildren(dessinEtoile());
    s.append(rond);
    if (match.titre.trim()) s.append(element('div', match.titre.length > 45 ? 'titre long' : 'titre', match.titre));
    return s;
  },

  ouverture(match) {
    const s = element('div');
    const rangee = element('div', 'rangee');
    for (const etoile of match.etoiles.filter((e) => etapeActive(match, cleEtoile(e)))) rangee.append(dessinEtoile(couleurDonneur(match, etoile) || match.theme.accent));
    s.append(rangee, texteAjuste('Les étoiles du match', 17, 0.4, false));
    if (match.titre.trim()) s.append(element('p', '', match.titre));
    return s;
  },

  // Avant le nom : toutes les personnes qui peuvent recevoir l'étoile.
  annonce(match, { etoile: i, choisi }) {
    const etoile = match.etoiles[i];
    const titre = annonceEtoile(match, etoile);
    const presentees = formation(match, etoile);
    const s = element('div');
    const dessin = dessinEtoile(couleurDonneur(match, etoile) || match.theme.accent);
    if (!presentees.length) {
      s.append(dessin, texteAjuste(titre, 12, 0.3, false));
      return s;
    }
    const elu = choisi && !etoile.autre ? etoile.joueur : null;
    s.classList.add('formation', `entree-${match.apparition}`);
    if (elu) s.classList.add('designation');
    const tete = element('div', 'tete');
    tete.append(dessin, texteAjuste(titre, 6.5, null, false));
    const seule = presentees.length === 1 ? match.equipes[presentees[0]] : null;
    if (seule?.logo) {
      teinter(tete, seule.couleur);
      tete.append(image(seule.logo));
    }
    const camps = element('div', 'camps');
    // Toutes les cartes ont la même taille, celle qui convient à l'équipe la plus nombreuse.
    const nombre = Math.max(...presentees.map((n) => joueursNommes(match.equipes[n]).length));
    const rangs = seule && nombre <= 6 ? 1 : 2;
    const colonnes = Math.max(3, Math.ceil(nombre / rangs));
    camps.style.setProperty('--colonnes', colonnes);
    camps.style.setProperty('--rangees', Math.ceil(nombre / colonnes));
    if (!seule) camps.classList.add('deux');
    let rang = 0;
    for (const n of presentees) {
      const equipe = match.equipes[n];
      const joueurs = joueursNommes(equipe);
      const camp = element('div', 'joueurs');
      teinter(camp, equipe.couleur);
      // Chaque rangée est centrée : une carte occupe deux demi-colonnes, une rangée incomplète commence plus loin.
      const parRangee = Math.ceil(joueurs.length / Math.ceil(joueurs.length / colonnes));
      joueurs.forEach((joueur, i) => {
        const carte = carteJoueur(joueur, rang++, joueur.id === elu, couleurDonneur(match, etoile) || match.theme.accent, rangs, match.cadrer !== false);
        const rangee = Math.floor(i / parRangee);
        const cartes = Math.min(parRangee, joueurs.length - rangee * parRangee);
        carte.style.gridArea = `${rangee + 1} / ${colonnes - cartes + 1 + 2 * (i % parRangee)} / auto / span 2`;
        camp.append(carte);
      });
      camps.append(camp);
    }
    s.append(tete, camps);
    // Les deux équipes complètes arrivent dans le même temps qu'une seule.
    s.style.setProperty('--ecart', `${Math.min(0.2, 1.2 / rang)}s`);
    return s;
  },

  revelation(match, { etoile: i }) {
    const x = infos(match, i);
    const s = element('div');
    teinter(s, x.couleur);
    const marque = element('div', x.photo ? 'marque photo' : 'marque');
    if (x.photo) {
      const photo = portraitDe(x);
      photo.onerror = () => { photo.remove(); marque.classList.remove('photo'); };
      marque.append(photo);
    }
    marque.append(dessinEtoile(x.donneur || match.theme.accent));
    const texte = element('div', 'texte');
    texte.append(element('p', 'rang', x.titre), texteAjuste(x.nom, 15, 0.6, true));
    if (x.equipe || x.numero) {
      const pied = element('div', 'equipe');
      if (x.logo) {
        pied.style.setProperty('--taille', x.tailleLogo);
        pied.append(image(x.logo));
      }
      const detail = element('p', '', x.equipe + (x.equipe && x.numero ? ', ' : ''));
      if (x.numero) detail.append(element('span', 'insecable', `n° ${x.numero}`));
      pied.append(detail);
      texte.append(pied);
    }
    blocAjuste(texte, () => innerHeight * 0.94);
    s.append(marque, texte);
    return s;
  },

  // Annonce du vote : le QR code et le compte à rebours attendent le signal de la régie.
  'avant-vote': (match) => annonceTexte(match, match.texteAvantVote, match.texteSousAvantVote),

  vote(match, scene) {
    const s = element('div');
    if (voteClos(scene)) {
      s.classList.add('clos');
      s.append(dessinEtoile(match.theme.accent));
      if (match.texteFinVote.trim()) s.append(texteAjuste(match.texteFinVote.trim(), 14, 0.4, false));
      return s;
    }
    const adresse = adresseVote(match);
    const cadre = element('div', 'code');
    cadre.append(codeQr(adresse));
    const texte = element('div', 'texte');
    if (match.texteVote.trim()) texte.append(texteAjuste(match.texteVote.trim(), scene.fin ? 8 : 11, 0.45, false));
    texte.append(element('p', 'lien', match.texteAdresse.trim() || adresseCourte(adresse)));
    blocAjuste(texte, () => innerHeight * 0.86);
    s.append(cadre, texte);
    if (scene.fin) {
      const chrono = element('p', 'chrono');
      texte.prepend(chrono);
      const jauge = element('div', 'jauge');
      jauge.style.animationDuration = `${scene.duree}s`;
      jauge.style.animationDelay = `${(scene.fin - Date.now()) / 1000 - scene.duree}s`;
      s.append(jauge);
      if (scene.fige) {
        chrono.textContent = tempsRestant(scene).texte;
        jauge.style.animation = 'none';
        return s;
      }
      s.battre = () => {
        const { secondes, texte: reste } = tempsRestant(scene);
        chrono.textContent = reste;
        s.classList.toggle('urgence', secondes <= 10);
      };
      s.battre();
    }
    return s;
  },

  troupe(match, { equipe: n }) {
    const equipe = match.equipes[n];
    const page = pageTroupe(equipe);
    const s = element('div');
    teinter(s, equipe.couleur);
    const identite = element('div', 'identite');
    if (equipe.logo) identite.append(image(equipe.logo));
    identite.append(texteAjuste(nomAffiche(match, n), equipe.logo ? 7 : 10, equipe.logo ? 0.3 : 0.6, true));
    const contenu = element('div', page.dates.length ? 'contenu' : 'contenu sans-dates');
    const pile = element('div', 'pile');
    blocAjuste(pile, () => innerHeight * 0.9);
    contenu.append(pile);
    if (page.dates.length) {
      const bloc = element('div');
      bloc.append(element('h2', '', page.dates.length > 1 ? 'Prochaines dates' : 'Prochaine date'));
      for (const d of page.dates.slice(0, DATES_MAX)) {
        const ligne = element('div', 'date');
        ligne.append(element('b', '', d.quand.replace(/(\d) ?h(?: (?=\d)|(?!\p{L}))/gu, (m, c) => `${c}\u00a0h${m.endsWith(' ') ? '\u00a0' : ''}`)), element('span', '', d.lieu));
        bloc.append(ligne);
      }
      pile.append(bloc);
    }
    if (aDesLiens(equipe)) pile.append(adressesTroupe(equipe, page.dates.length ? 2.7 : 3.8));
    s.append(identite, contenu);
    return s;
  },

  toutes(match) {
    const s = element('div');
    const remises = match.etoiles.map((_, i) => i).filter((i) => gagnant(match, match.etoiles[i]) && etapeActive(match, cleEtoile(match.etoiles[i])));
    const avecPhotos = remises.some((i) => gagnant(match, match.etoiles[i]).photo);
    for (const i of remises) {
      const x = infos(match, i);
      const bande = element('div', avecPhotos ? 'bande avec-visage' : 'bande');
      teinter(bande, x.couleur);
      const par = element('div', 'par');
      par.append(texteAjuste(x.titre, 2.8, null, false));
      const nom = element('div', 'nom');
      nom.append(texteAjuste(x.nom, 13, null, false));
      bande.append(dessinEtoile(x.donneur || match.theme.accent), ...(avecPhotos ? [portraitCadre(x, true)] : []), nom, par);
      s.append(bande);
    }
    return s;
  },

  fin(match) {
    if (match.fin === 'message') return annonceTexte(match, match.texteFin, match.texteSousFin);
    const s = element('div');
    if (match.fin !== 'liens') {
      s.classList.add(match.fin); // vide : le fond du thème seul ; noir : rien du tout, même pas le décor
      return s;
    }
    // Les deux équipes côte à côte, sans leurs dates.
    s.classList.add('liens');
    match.equipes.forEach((equipe, n) => {
      const cote = element('div', 'cote');
      const identite = element('div', 'identite');
      teinter(identite, equipe.couleur);
      if (equipe.logo) identite.append(image(equipe.logo));
      identite.append(texteAjuste(nomAffiche(match, n), 5.5, null, false));
      const contenu = element('div', 'contenu');
      if (aDesLiens(equipe)) {
        const adresses = adressesTroupe(equipe, 3.4);
        blocAjuste(adresses, () => contenu.clientHeight * 0.92);
        contenu.append(adresses);
      }
      cote.append(identite, contenu);
      s.append(cote);
    });
    return s;
  },
};

function ajusterTout() {
  if (!actuelle) return;
  const nomsDeFin = actuelle.querySelectorAll('.liens .identite > .ajuste');
  nomsDeFin.forEach((e) => { e.style.width = ''; });
  actuelle.querySelectorAll('.ajuste').forEach((e) => { if (!e.closest('.bloc')) e.ajuster(); });
  actuelle.querySelectorAll('.bloc').forEach((b) => b.ajusterBloc());
  // Les deux équipes face à face ont la même taille de lettres.
  for (const choix of ['.camp > .ajuste', '.liens .identite > .ajuste']) {
    const noms = [...actuelle.querySelectorAll(choix)];
    const commune = Math.min(...noms.map((e) => parseFloat(e.style.fontSize)));
    noms.forEach((e) => { e.style.fontSize = `${commune}px`; });
  }
  // Un nom passé à la ligne garderait toute la largeur : on la resserre pour qu'il reste à côté de son logo.
  nomsDeFin.forEach((e) => {
    const texte = document.createRange();
    texte.selectNodeContents(e.firstElementChild.firstChild || e);
    const echelle = e.getBoundingClientRect().width / e.offsetWidth || 1;
    e.style.width = `${Math.ceil(Math.max(0, ...[...texte.getClientRects()].map((r) => r.width)) / echelle) + 1}px`;
  });
}

let effetEnCours = null;

function terminerEffet() {
  if (!effetEnCours) return;
  const { arreter, couche, ancienne } = effetEnCours;
  effetEnCours = null;
  arreter();
  couche.remove();
  if (ancienne !== actuelle) ancienne.remove();
  if (actuelle) {
    actuelle.classList.remove('defile', 'defile-fin', 'brouille');
    actuelle.style.clipPath = '';
  }
}

function construire({ match, scene }) {
  appliquerTheme(match.theme);
  const nouvelle = SCENES[scene.type](match, scene);
  nouvelle.classList.add('scene', scene.type);
  const decor = nouvelle.classList.contains('noir') ? null : dessinDecor(match);
  if (decor) nouvelle.append(decor);
  return nouvelle;
}

function afficher(envoi) {
  const { match, scene, rejouer, calme, effet } = envoi;
  terminerEffet();
  if (effet && actuelle && EFFETS[effet.type] && !matchMedia('(prefers-reduced-motion: reduce)').matches) return jouerEffet(envoi);
  const cle = `${scene.type}${scene.etoile ?? scene.equipe ?? ''}${voteClos(scene) ? 'clos' : ''}`;
  dernier = { match, scene };
  const nouvelle = construire(envoi);
  const ancienne = actuelle;
  const change = !calme && (rejouer || cle !== cleActuelle);
  const agrandir = change && !rejouer && scene.type === 'revelation' && cleActuelle === `annonce${scene.etoile}`
    && ancienne?.querySelector('.carte.elue') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (change && !agrandir) nouvelle.classList.add('anime');
  const designe = scene.choisi ? match.etoiles[scene.etoile].joueur : null;
  if (!change && designe && designe !== designation) nouvelle.classList.add('designe');
  designation = designe;
  document.body.append(nouvelle);
  actuelle = nouvelle;
  cleActuelle = cle;
  ajusterTout();
  // Une correction pendant l'affichage remplace la scène sans rejouer l'animation.
  if (agrandir) agrandirCarte(ancienne, nouvelle);
  const vitesse = vitesseDe(match);
  regler(nouvelle, vitesse);
  if (agrandir) regler(ancienne, vitesse);
  if (ancienne) setTimeout(() => ancienne.remove(), (agrandir ? DUREE_TRANSITION : change ? 900 : 0) / vitesse);
}

// Accélère ou ralentit les animations de passage, sans toucher au décor ni au compte à rebours.
function regler(element, vitesse) {
  if (vitesse === 1) return;
  for (const a of element.getAnimations({ subtree: true })) {
    if (a.animationName !== 'vide' && a.effect.getTiming().iterations !== Infinity) a.updatePlaybackRate(vitesse);
  }
}

function jouerEffet({ match, scene, effet }) {
  const ancienne = actuelle;
  // Une animation d'entrée encore active masquerait celle de l'annulation.
  ancienne.classList.remove('anime', 'designe');
  const couche = element('div', 'effet');
  // « dessous » garde l'ancienne scène au-dessus, pour l'effacer peu à peu.
  const poser = ({ dessous } = {}) => {
    afficherSans({ match, scene });
    // Ni la couche ni l'ancienne scène ne sont déplacées : leurs animations repartiraient du début.
    if (dessous) ancienne.before(actuelle);
    else ancienne.remove();
  };
  document.body.append(couche);
  const { fin, arreter } = EFFETS[effet.type](couche, ancienne, poser, effet);
  const moi = { arreter, couche, ancienne };
  effetEnCours = moi;
  fin.then(() => { if (effetEnCours === moi) terminerEffet(); });
}

// Installe une scène immobile, sans retirer la précédente.
function afficherSans(envoi) {
  dernier = envoi;
  actuelle = construire(envoi);
  cleActuelle = `${envoi.scene.type}${envoi.scene.etoile ?? envoi.scene.equipe ?? ''}${voteClos(envoi.scene) ? 'clos' : ''}`;
  designation = envoi.scene.choisi ? envoi.match.etoiles[envoi.scene.etoile].joueur : null;
  document.body.append(actuelle);
  ajusterTout();
}

// Compte à rebours du vote ; à zéro, le QR code et l'adresse disparaissent.
setInterval(() => {
  if (!actuelle?.battre) return;
  if (voteClos(dernier.scene)) afficher(dernier);
  else actuelle.battre();
}, 200);

addEventListener('resize', ajusterTout);
document.fonts.ready.then(ajusterTout);

if (window.pont) window.pont.surAffichage(afficher);
else {
  addEventListener('message', (evt) => { if (evt.source === parent) afficher(evt.data); });
  // Dans l'aperçu de la régie, un clic sur une personne la désigne. Le clavier reste à la régie.
  document.documentElement.classList.add('apercu');
  addEventListener('mousedown', (evt) => evt.preventDefault());
  addEventListener('click', (evt) => {
    const carte = evt.target.closest('.carte');
    if (carte && actuelle.contains(carte)) parent.postMessage({ designer: carte.dataset.joueur }, '*');
  });
  parent.postMessage('apercu-pret', '*');
}
