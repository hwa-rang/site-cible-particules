const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const vegs = [...document.querySelectorAll("[data-speed]")]; // légumes + photos latérales
const cards = [...document.querySelectorAll(".card")];

// Parallaxe des légumes + cartes qui arrivent inclinées puis se posent sur la pile
function frame() {
  const vh = innerHeight;
  const vegY = vegs.map(v => {
    const top = v.parentElement.getBoundingClientRect().top;
    // hero : 0 au chargement ; ailleurs : 0 quand le légume passe au milieu de l'écran (décalage borné)
    const ref = v.parentElement.classList.contains("hero") ? 0 : vh / 2 - v.offsetTop;
    return (ref - top) * v.dataset.speed;
  });
  const p = cards.map(c => {
    const d = c.getBoundingClientRect().top - parseFloat(getComputedStyle(c).top);
    return Math.min(Math.max(d / (vh * .7), 0), 1);
  });
  vegs.forEach((v, i) => v.style.setProperty("--py", vegY[i].toFixed(1) + "px"));
  let depth = 0; // nombre (progressif) de cartes posées par-dessus
  for (let i = cards.length - 1; i >= 0; i--) {
    const c = cards[i];
    c.style.setProperty("--p", p[i].toFixed(3));
    c.style.setProperty("--dim", (1 - (p[i + 1] ?? 1)).toFixed(3));
    c.style.setProperty("--depth", depth.toFixed(3));
    depth += 1 - p[i];
  }
}
if (!reduce) {
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { frame(); ticking = false; });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  frame();
}

// Apparition au scroll
const io = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
}), { threshold: .2 });
document.querySelectorAll(".reveal").forEach(el => io.observe(el));

// Wobbly Wonky n'a pas de lettres accentuées : on affiche la lettre de base et l'accent est posé en CSS (.acc).
// Les lecteurs d'écran lisent le texte d'origine (.sr-only) ; data-text le garde pour la fenêtre recette.
const MARK = { "̀": "grave", "́": "aigu", "̂": "circ", "̈": "trema", "̧": "cedille" };
const ACCENTED = /(.[̧̀́̂̈])/u; // lettre + accent, une fois décomposés (NFD)
function composeAccents(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (ACCENTED.test(walker.currentNode.data.normalize("NFD"))) nodes.push(walker.currentNode);
  if (!nodes.length) return;
  el.dataset.text = el.textContent;
  for (const node of nodes) {
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    node.data.normalize("NFD").split(ACCENTED).forEach((part, i) => {
      if (i % 2 === 0) { if (part) shown.append(part.normalize("NFC")); return; }
      const acc = document.createElement("span");
      acc.className = "acc acc--" + MARK[part.at(-1)];
      acc.textContent = part[0];
      shown.append(acc);
    });
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = node.data;
    node.replaceWith(sr, shown);
  }
}
document.querySelectorAll(".display, .card__label, .card__text h3, .manifesto__end").forEach(composeAccents);

// Fenêtre recette : on recopie le contenu caché de la carte cliquée
const dialog = document.querySelector(".recipe");
// toute la carte (onglet compris) ouvre la recette ; le bouton reste le chemin clavier
cards.forEach(card => card.querySelector(".card__in").addEventListener("click", () => {
  const h3 = card.querySelector("h3");
  const title = dialog.querySelector("h2");
  title.textContent = h3.dataset.text ?? h3.textContent; // titre d'origine, accents compris
  composeAccents(title); // il est en Wobbly Wonky lui aussi
  dialog.querySelector(".recipe__head p").textContent = card.querySelector(".card__text p").textContent;
  dialog.querySelector(".recipe__content").innerHTML = card.querySelector(".recipe-full").innerHTML;
  dialog.showModal();
  dialog.scrollTop = 0;
}));
dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); }); // clic sur le fond
