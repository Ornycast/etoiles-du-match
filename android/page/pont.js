// Sur Windows, preload.js relie la page à l'ordinateur. Ici, le même pont la relie au téléphone (voir Regie.java).
(() => {
  const IMAGES = `${location.origin}/images/`;
  const PREFIXE = 'image:';
  const VERSION = 1; // du fichier de configuration, comme dans configuration.js
  const SORTES = {
    configuration: { format: 'etoiles-du-match', extension: 'etoiles', valide: (c) => Array.isArray(c?.equipes) && c.equipes.length === 2 && Array.isArray(c.etoiles) },
    theme: { format: 'etoiles-theme', extension: 'etoiles-theme', valide: (c) => typeof c?.nom === 'string' && typeof c.fond === 'string' },
  };

  const demandes = new Map();
  let numero = 0;
  const demander = (nom, ...valeurs) => new Promise((resoudre, rejeter) => {
    numero += 1;
    demandes.set(numero, { resoudre, rejeter });
    Android[nom](numero, ...valeurs);
  });

  function parcourir(valeur, changer) {
    if (typeof valeur === 'string') return changer(valeur);
    if (Array.isArray(valeur)) return valeur.map((v) => parcourir(v, changer));
    if (valeur && typeof valeur === 'object') return Object.fromEntries(Object.entries(valeur).map(([c, v]) => [c, parcourir(v, changer)]));
    return valeur;
  }

  function exporter(sorte, valeur, nom, envoyer) {
    const { format, extension } = SORTES[sorte];
    const images = new Set();
    const contenu = parcourir(valeur, (texte) => {
      if (!texte.startsWith(IMAGES)) return texte;
      images.add(texte.slice(IMAGES.length));
      return PREFIXE + texte.slice(IMAGES.length);
    });
    const fichier = `${nom.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Match'}.${extension}`;
    return demander('exporter', JSON.stringify({ format, version: VERSION }), JSON.stringify(contenu), JSON.stringify([...images]), fichier, envoyer);
  }

  // Un fichier reçu d'une autre application est lu une fois, puis attend ici que la page le prenne.
  let recu = null;
  async function importer(sorte) {
    const lu = recu || await demander('importer');
    recu = null;
    if (!lu) return null;
    const { format, valide } = SORTES[sorte];
    const contenu = lu.contenu === undefined ? null : JSON.parse(lu.contenu);
    if (lu.format !== format || lu.version > VERSION || !valide(contenu)) throw new Error('Configuration non reconnue');
    const presentes = new Set(lu.images);
    return parcourir(contenu, (texte) => {
      if (texte.startsWith('file:') || texte.startsWith(IMAGES)) return '';
      if (!texte.startsWith(PREFIXE)) return texte;
      const nom = texte.slice(PREFIXE.length);
      return presentes.has(nom) ? IMAGES + nom : '';
    });
  }

  // Détourage et visages : une photo à la fois, et le travailleur est fermé quand il ne sert plus, car il occupe beaucoup de mémoire.
  let atelier = null;
  let sommeil = null;
  let file = Promise.resolve();
  function ouvrirAtelier() {
    const travailleur = new Worker('android/atelier.js');
    const nouveau = { travailleur };
    nouveau.pret = new Promise((resoudre, rejeter) => {
      travailleur.onerror = (evt) => rejeter(new Error(evt.message || 'Détourage indisponible'));
      travailleur.onmessage = ({ data }) => (data.pret ? resoudre() : rejeter(new Error(data.panne)));
    });
    return nouveau;
  }
  function fermerAtelier() {
    atelier?.travailleur.terminate();
    atelier = null;
  }
  async function traiter(travail, adresse) {
    clearTimeout(sommeil);
    const octets = new Uint8Array(await (await fetch(adresse)).arrayBuffer());
    let limite;
    try {
      atelier ??= ouvrirAtelier();
      await atelier.pret;
      return await new Promise((resoudre, rejeter) => {
        const arreter = (raison) => { fermerAtelier(); rejeter(new Error(raison)); };
        limite = setTimeout(() => arreter('Détourage trop long'), 180000);
        atelier.travailleur.onerror = (evt) => arreter(evt.message || 'Détourage interrompu');
        atelier.travailleur.onmessage = ({ data }) => (data.erreur ? rejeter(new Error(data.erreur)) : resoudre(data.resultat));
        atelier.travailleur.postMessage({ id: 1, travail, octets });
      });
    } catch (erreur) {
      fermerAtelier();
      throw erreur;
    } finally {
      clearTimeout(limite);
      sommeil = setTimeout(fermerAtelier, 8000);
    }
  }
  function confier(travail, adresse) {
    const tache = file.then(() => traiter(travail, adresse));
    file = tache.catch(() => {});
    return tache;
  }
  const enBase64 = (octets) => new Promise((resoudre, rejeter) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resoudre(lecteur.result.slice(lecteur.result.indexOf(',') + 1));
    lecteur.onerror = () => rejeter(lecteur.error);
    lecteur.readAsDataURL(new Blob([octets]));
  });

  let surProgression = () => {};
  const surEcrans = [];

  window.pont = {
    telephone: true,
    lire: async () => {
      const texte = Android.lire();
      if (!texte) return null;
      try {
        const match = JSON.parse(texte);
        Android.nettoyerImages();
        return match;
      } catch { return null; }
    },
    enregistrer: (match) => Android.enregistrer(JSON.stringify(match)),
    choisirImage: () => demander('choisirImage'),
    lireImage: async (adresse) => adresse,
    detourer: async (adresse) => demander('rangerImage', await enBase64(await confier('detourer', adresse)), 'png'),
    chercherVisage: (adresse) => confier('visage', adresse),
    exporter: (sorte, valeur, nom) => exporter(sorte, valeur, nom, false),
    envoyer: (valeur, nom) => exporter('configuration', valeur, nom, true),
    importer,
    // Pas de projection depuis le téléphone : seul l'aperçu existe, au format d'un projecteur.
    demanderEcrans: () => surEcrans.forEach((rappel) => rappel({ ecrans: [{ id: 1, numero: 1, nom: 'Aperçu', largeur: 1280, hauteur: 720, regie: true }], cible: null, ouvert: false })),
    surEcrans: (rappel) => surEcrans.push(rappel),
    surTouche: () => {},
    afficher: () => {},
    version: async () => Android.version(),
    chercherMaj: () => demander('chercherMaj'),
    telechargerMaj: () => demander('telechargerMaj'),
    installerMaj: () => demander('installerMaj'),
    surProgressionMaj: (rappel) => { surProgression = rappel; },

    // Appelés par Regie.java.
    reponse(n, valeur, erreur) {
      const demande = demandes.get(n);
      demandes.delete(n);
      if (erreur !== null) demande?.rejeter(new Error(erreur));
      else demande?.resoudre(valeur);
    },
    progression: (pourcent) => surProgression(pourcent),
    async fichierRecu() {
      if (!Android.fichierEnAttente()) return;
      try { recu = await demander('importer'); } catch { recu = { format: 'illisible' }; }
      if (recu.format === SORTES.theme.format) importerTheme();
      else $('importer').click();
    },
    mettreDeCote: () => { if (minuterie) enregistrer(); },
    retour() {
      const ouvert = document.querySelector('[popover]:popover-open');
      ouvert?.hidePopover();
      return Boolean(ouvert);
    },
  };
})();
