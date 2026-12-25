// Animations jouées sur l'écran public quand la régie annule une sélection.
// Chacune reçoit l'ancienne scène, encore visible, et « poser », qui installe la scène rétablie.
const EFFETS = {
  carton(couche, ancienne, poser, { texte }) {
    couche.classList.add('effet-carton');
    const carton = element('div', 'carton');
    const message = texteAjuste(texte, 10, 0.5, false);
    carton.append(message);
    couche.append(element('div', 'rideau'), carton);
    message.ajuster();
    return etapes([[500, poser], [2900, () => couche.classList.add('sortie')], [3400, null]]);
  },

  rembobinage(couche, ancienne, poser) {
    couche.classList.add('effet-rembobinage');
    const mention = element('div', 'mention');
    mention.innerHTML = '<svg viewBox="0 0 40 20" aria-hidden="true"><path d="M20 0v20L2 10zM38 0v20L20 10z"/></svg>';
    mention.append(element('span', '', 'Retour'));
    couche.append(element('div', 'bandes'), element('div', 'lignes'), mention);
    ancienne.classList.add('defile');
    return etapes([
      [1300, () => { poser(); actuelle.classList.add('defile-fin'); }],
      [2200, null],
    ]);
  },

  tele(couche, ancienne, poser) {
    couche.classList.add('effet-tele');
    const neige = document.createElement('canvas');
    neige.width = 240;
    neige.height = 135;
    couche.append(neige, element('div', 'lignes'));
    const ctx = neige.getContext('2d');
    const grain = ctx.createImageData(240, 135);
    ancienne.classList.add('brouille');
    let pose = false;
    return animer(1900, (t) => {
      const force = t < 0.55 ? Math.min(1, 0.25 + t * 1.6) : Math.max(0, 1 - (t - 0.55) * 2.4);
      for (let i = 0; i < grain.data.length; i += 4) {
        const v = 60 + Math.random() * 150;
        grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = v;
        grain.data[i + 3] = 255;
      }
      ctx.putImageData(grain, 0, 0);
      neige.style.opacity = force;
      if (t >= 0.5 && !pose) { pose = true; poser(); }
    });
  },

  gomme(couche, ancienne, poser) {
    couche.classList.add('effet-gomme');
    const gomme = element('div', 'gomme');
    gomme.append(element('i'), element('b'));
    couche.append(gomme);
    poser({ dessous: true });
    const rangs = 4;
    return animer(2600, (t) => {
      const total = Math.min(1, t / 0.92) * rangs;
      const rang = Math.min(rangs - 1, Math.floor(total));
      const p = total - rang;
      const versDroite = rang % 2 === 0;
      const x = (versDroite ? p : 1 - p) * 100;
      const [haut, bas] = [(rang / rangs) * 100, ((rang + 1) / rangs) * 100];
      ancienne.style.clipPath = versDroite
        ? `polygon(${x}% ${haut}%, 100% ${haut}%, 100% 100%, 0 100%, 0 ${bas}%, ${x}% ${bas}%)`
        : `polygon(0 ${haut}%, ${x}% ${haut}%, ${x}% ${bas}%, 100% ${bas}%, 100% 100%, 0 100%)`;
      if (t >= 0.92) ancienne.style.visibility = 'hidden';
      gomme.style.left = `${x}%`;
      gomme.style.top = `${(haut + bas) / 2 + Math.sin(t * 90) * 1.5 + Math.max(0, t - 0.92) * 900}%`;
    });
  },

  ctrlz(couche, ancienne, poser) {
    couche.classList.add('effet-ctrlz');
    const touches = element('div', 'touches');
    touches.append(element('kbd', '', 'Ctrl'), element('kbd', '', 'Z'));
    couche.append(touches);
    poser({ dessous: true });
    const demi = (touches.offsetWidth / innerWidth) * 50;
    return animer(2400, (t) => {
      // Ralentit au milieu de l'écran, le temps que la salle lise.
      const x = 100 + demi - (100 + 2 * demi) * (t + Math.sin(2 * Math.PI * t) * 0.11);
      touches.style.left = `${x}%`;
      ancienne.style.clipPath = `inset(0 ${Math.min(100, Math.max(0, 100 - x))}% 0 0)`;
    });
  },
};

// Suite d'actions datées ; renvoie une promesse et de quoi l'interrompre.
function etapes(liste) {
  const minuteries = [];
  const fin = new Promise((resoudre) => {
    liste.forEach(([delai, action], i) => minuteries.push(setTimeout(() => {
      if (action) action();
      if (i === liste.length - 1) resoudre();
    }, delai)));
  });
  return { fin, arreter: () => minuteries.forEach(clearTimeout) };
}

// Appelle « dessiner » à chaque image avec l'avancement de 0 à 1.
function animer(duree, dessiner) {
  let demande;
  const fin = new Promise((resoudre) => {
    let debut = null;
    const pas = (heure) => {
      debut ??= heure;
      const t = Math.min(1, (heure - debut) / duree);
      dessiner(t);
      if (t < 1) demande = requestAnimationFrame(pas);
      else resoudre();
    };
    demande = requestAnimationFrame(pas);
  });
  return { fin, arreter: () => cancelAnimationFrame(demande) };
}
