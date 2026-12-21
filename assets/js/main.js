(() => {
  'use strict';

  // Injecte les partials (templates/header.html, footer.html) dans [data-include].
  // Requiert un serveur http(s) — le protocole file:// bloque fetch().
  async function loadIncludes() {
    const nodes = Array.from(document.querySelectorAll('[data-include]'));
    await Promise.all(nodes.map(async (n) => {
      try {
        const res = await fetch(n.getAttribute('data-include'));
        if (res.ok) n.outerHTML = await res.text();
      } catch (e) { /* ignore : header/footer restent vides si le fetch échoue */ }
    }));
  }

  // Marque l'onglet de nav correspondant à la page courante.
  function markActiveNav() {
    const file = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('header nav a[href]').forEach((a) => {
      if (a.getAttribute('href') === file) a.classList.add('active');
    });
  }

  function initUI() {

    (() => {
      const item = document.querySelector('.nav-item');
      if (!item) return;
      const trigger = item.querySelector('a');
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        item.classList.toggle('open');
      });
      document.addEventListener('click', (e) => {
        if (!item.contains(e.target)) item.classList.remove('open');
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') item.classList.remove('open');
      });

      const scrollArrow = document.querySelector('.scroll-arrow');
      const firstSection = document.querySelector('.site-wrap > section');
      if (scrollArrow && firstSection) {
        scrollArrow.addEventListener('click', () => {
          firstSection.scrollIntoView({ behavior: 'smooth' });
        });
      }

      // Carrousel de logos : duplique la piste pour une boucle continue
      const logosTrack = document.querySelector('.logos-track');
      if (logosTrack) {
        logosTrack.innerHTML += logosTrack.innerHTML;
      }

      // Curseur personnalisé (rond + flèche) au survol des vignettes projets
      const projCursor = document.querySelector('.proj-cursor');
      if (projCursor) {
        document.addEventListener('mousemove', (e) => {
          projCursor.style.left = e.clientX + 'px';
          projCursor.style.top = e.clientY + 'px';
        }, { passive: true });
        document.querySelectorAll('.proj-card').forEach((card) => {
          card.addEventListener('mouseenter', () => projCursor.classList.add('active'));
          card.addEventListener('mouseleave', () => projCursor.classList.remove('active'));
        });
      }

      // Parallaxe des vignettes projets
      const projSection = document.getElementById('projects');
      if (projSection) {
        const cards = projSection.querySelectorAll('.proj-card');
        let ticking = false;
        const applyParallax = () => {
          if (window.innerWidth <= 768) {
            cards.forEach((card) => { card.style.transform = ''; });
            ticking = false;
            return;
          }
          const rect = projSection.getBoundingClientRect();
          const center = rect.top + rect.height / 2;
          const delta = (window.innerHeight / 2 - center) / window.innerHeight; // ~ -1..1
          cards.forEach((card) => {
            const speed = parseFloat(card.dataset.speed) || 0;
            card.style.transform = `translate3d(0, ${(delta * speed).toFixed(1)}px, 0)`;
          });
          ticking = false;
        };
        const onScroll = () => {
          if (!ticking) { ticking = true; requestAnimationFrame(applyParallax); }
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        applyParallax();
      }
    })();
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadIncludes().then(() => { markActiveNav(); initUI(); });
  });
})();
