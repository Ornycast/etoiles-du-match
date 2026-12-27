// Aucun texte ne doit sortir de l'écran public ni en recouvrir un autre, même avec des noms très longs.
// node tests/noms-longs.js <exécutable> [dossier du code]
// Playwright confond parfois le chargement de l'aperçu avec celui de la régie, et l'attend sans fin.
process.env.PLAYWRIGHT_SKIP_NAVIGATION_CHECK = '1';
const { _electron } = require('playwright-core');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const args = process.argv.slice(3).map((a) => path.resolve(a));
if (process.platform === 'linux') args.unshift('--no-sandbox');
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'etoiles-noms-'));
const captures = path.resolve('captures', 'noms');
fs.mkdirSync(captures, { recursive: true });

const NOMS = {
  courants: { equipes: ['Scénateurs', 'Arts Ficelles'], joueurs: ['Marie Tremblay', 'Jean-Christophe Vandenberghe', 'Zoé Petit', 'Luc', 'Ana Costa', 'Tom Roy'] },
  longs: { equipes: ['Improvisatrices du Haut-Languedoc réunies', 'Compagnie des Saltimbanques extraordinaire'], joueurs: ['Marie-Antoinette de la Rochefoucauld-Montmorency', 'Maximilien-Alexandre Vandenberghe', 'Anne', 'Wilhelmina Schwarzenegger', 'Jean-Baptiste Emmanuel Zorg', 'Bartholomé Constantinopoulos'] },
  sansEspace: { equipes: ['Anticonstitutionnellementvotreimprovisat', 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW'], joueurs: ['WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', 'Hippopotomonstrosesquippedaliophobie', 'A', 'B', 'C', 'D'] },
};
const FORMATS = [[1920, 1080], [1024, 768], [1920, 1200], [2560, 1080]];

function controler() {
  const problemes = [];
  const [l, h] = [innerWidth, innerHeight];
  const textes = [];
  const parcours = document.createTreeWalker(actuelle, NodeFilter.SHOW_TEXT);
  while (parcours.nextNode()) {
    const noeud = parcours.currentNode;
    if (!noeud.textContent.trim()) continue;
    const plage = document.createRange();
    plage.selectNodeContents(noeud);
    const proprietaire = noeud.parentElement.closest('.ajuste, p, b, dt, .date > span, .titre, .par, .numero, .portrait, h2') || noeud.parentElement;
    for (const r of plage.getClientRects()) textes.push({ proprietaire, r, texte: noeud.textContent.slice(0, 25) });
  }
  const extrait = (t) => `${t.proprietaire.className || t.proprietaire.tagName} « ${t.texte} »`;
  for (const t of textes) {
    const { r } = t;
    // La boîte d'une ligne dépasse les lettres : seule une vraie coupe compte en hauteur.
    const marge = r.height * 0.2;
    if (r.left < -2 || r.top < -marge || r.right > l + 2 || r.bottom > h + marge) problemes.push(`hors écran : ${extrait(t)}`);
    const zone = t.proprietaire.closest('.camp, .carte, .bande, .identite, .contenu, .tete, .texte');
    if (zone) {
      const z = zone.getBoundingClientRect();
      if (r.left < z.left - 2 || r.right > z.right + 2 || r.top < z.top - marge || r.bottom > z.bottom + marge) problemes.push(`hors zone : ${extrait(t)}`);
    }
  }
  // Les interlignes serrés font se toucher les boîtes : seul un vrai recouvrement compte.
  const recouvre = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3
    && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * 0.25;
  const obstacles = [...actuelle.querySelectorAll('.rond, .tete > img, .code, .adresses > svg, .identite img, .equipe img')];
  textes.forEach((a, i) => {
    for (const b of textes.slice(i + 1)) if (a.proprietaire !== b.proprietaire && recouvre(a.r, b.r)) problemes.push(`recouvrement : ${extrait(a)} et ${extrait(b)}`);
    for (const o of obstacles) if (recouvre(a.r, o.getBoundingClientRect())) problemes.push(`caché par ${o.getAttribute('class') || o.tagName} : ${extrait(a)}`);
  });
  const camps = [...actuelle.querySelectorAll('.camp')].map((c) => c.getBoundingClientRect().width);
  if (camps.length === 2 && Math.abs(camps[0] - camps[1]) > 1) problemes.push('séparation décentrée');
  return [...new Set(problemes)];
}

(async () => {
  const app = await _electron.launch({ executablePath: path.resolve(process.argv[2]), args: [...args, `--user-data-dir=${profil}`] });
  const regie = await app.firstWindow();
  await regie.waitForSelector('.une', { state: 'attached' });
  await regie.click('[data-reponse=plus-tard]');
  await regie.waitForTimeout(500);
  const cadre = regie.frames().find((f) => f.url().includes('public.html'));
  await cadre.addStyleTag({ content: '*, .anime, .anime * { animation: none !important; }' });
  const logo = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="4"/></svg>')}`;
  const themes = await regie.evaluate(() => THEMES_FOURNIS);
  const total = new Map();
  let essais = 0;
  for (const [largeur, hauteur] of FORMATS) {
    await regie.evaluate(([w, h]) => {
      Object.assign(document.getElementById('apercu').style, { width: `${w}px`, height: `${h}px` });
    }, [largeur, hauteur]);
    await cadre.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [largeur, hauteur]);
    for (const theme of themes) {
      await cadre.evaluate(async (t) => {
        const f = POLICES[t.police].famille;
        await Promise.all([document.fonts.load(`900 20px ${f}`), document.fonts.load(`700 20px ${f}`)]);
      }, theme);
      for (const [genre, noms] of Object.entries(NOMS)) {
        for (const avecLogo of [false, 1, 1.2, 'max']) {
          const joueurs = (n) => noms.joueurs.map((nom, i) => ({ id: `${n}-${i}`, nom, numero: String(i * 11), photo: i ? '' : logo, visagePhoto: { x: 0.5, y: 0.3, t: 0.2, r: 1 }, detouree: '', garderFond: false }));
          const etoile = (de, joueur) => ({ de, titre: '', joueur, autre: false, nom: '' });
          const match = {
            titre: genre === 'courants' ? "Match d'improvisation" : 'Grande finale du championnat régional des matchs d’improvisation théâtrale 2027',
            texteAvantVote: genre === 'courants' ? 'Vote du public' : 'C’est maintenant à vous, cher public, de remettre la toute dernière étoile de ce grand match !',
            texteSousAvantVote: genre === 'courants' ? '' : 'Préparez vos téléphones, le code à scanner va apparaître à l’écran pendant une minute seulement',
            texteVote: genre === 'courants' ? 'Votez pour votre étoile' : 'Choisissez maintenant la personne qui vous a le plus fait rire, émus ou surpris pendant ce match !',
            texteAdresse: genre === 'courants' ? '' : 'Scannez le code avec l’appareil photo de votre téléphone, ou demandez de l’aide à une personne de l’équipe',
            texteFinVote: genre === 'courants' ? 'Le vote est terminé' : 'Les votes sont clos, merci à toutes et à tous : le dépouillement commence tout de suite en coulisses !',
            fin: 'liens', texteFin: genre === 'courants' ? 'Merci à toutes et à tous !' : 'Merci à toutes et à tous, à très bientôt pour le prochain grand match d’improvisation de la saison !', texteSousFin: 'Retrouvez-nous au bar du théâtre',
            logo: avecLogo === 'max' ? logo : '', tailleLogo: 1.5, vote: 'https://docs.google.com/forms/d/e/1FAIpQLSdVotezPourVotreEtoileDuPublicPreferee/viewform', theme, apparition: 'aucune',
            etoiles: [etoile(0, '1-0'), etoile(1, '0-0'), etoile('public', '1-1')],
            equipes: noms.equipes.map((nom, n) => ({
              id: `${n}`, article: 'les', nom, couleur: n ? '#1450a3' : '#ff9f55', logo: avecLogo ? logo : '', tailleLogo: avecLogo === 'max' ? 1.8 : avecLogo || 1, tailleLogoPersonne: avecLogo === 'max' ? 3 : avecLogo || 1, joueurs: joueurs(n),
              qr: n ? 'reseau' : 'site',
              site: 'https://www.compagnie-des-saltimbanques-extraordinaires.fr/spectacles',
              reseaux: [{ reseau: 'Instagram', compte: '@compagniedessaltimbanquesextra' }, { reseau: 'Facebook', compte: 'facebook.com/compagniedessaltimbanques', qr: true }],
              dates: n ? [] : Array.from({ length: 5 }, () => ({ quand: 'Mercredi 23 septembre 2027 à 20 h 30', lieu: 'Théâtre municipal de Saint-Germain-en-Laye, grande salle' })),
            })),
          };
          const scenes = [{ type: 'attente' }, { type: 'ouverture' }, { type: 'secours' }, { type: 'annonce', etoile: 0 }, { type: 'annonce', etoile: 0, choisi: true },
            { type: 'annonce', etoile: 2 }, { type: 'revelation', etoile: 0 }, { type: 'revelation', etoile: 1 }, { type: 'toutes' }, { type: 'troupe', equipe: 0 }, { type: 'troupe', equipe: 1 },
            { type: 'avant-vote' }, { type: 'vote', duree: 60, fin: Date.now() + 60000 }, { type: 'vote', duree: 60, fin: Date.now() - 1000 }, { type: 'fin' }, { type: 'fin', message: true }];
          // Les grands logos ne changent que l'écran d'attente et la personne en grand.
          for (const scene of [1.2, 'max'].includes(avecLogo) ? scenes.filter((s) => ['attente', 'revelation'].includes(s.type)) : scenes) {
            const problemes = await cadre.evaluate(`(() => { afficher(${JSON.stringify({ match: scene.message ? { ...match, fin: 'message' } : match, scene, calme: true })}); return (${controler})(); })()`);
            essais++;
            const quoi = `${scene.type}${scene.etoile ?? scene.equipe ?? ''}${scene.choisi ? '+' : ''}`;
            for (const p of problemes) {
              const cle = `${quoi} [${genre}] ${p}`;
              if (!total.has(cle)) total.set(cle, []);
              total.get(cle).push(`${largeur}x${hauteur}/${theme.id}${avecLogo ? `/logo ${avecLogo}` : ''}`);
            }
          }
        }
      }
    }
  }
  await app.close();
  for (const [cle, ou] of total) console.log(`${cle} (${ou.length} fois, ex. ${ou[0]})`);
  console.log(`${essais} écrans contrôlés, ${total.size} problèmes différents.`);
  if (total.size) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
