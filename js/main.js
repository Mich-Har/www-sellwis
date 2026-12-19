// Sellwis — JS strony: menu mobilne, przewijanie do grup oferty, pasek godzin, FAQ, opinie i karuzela,
// dopasowanie hero, dolny pasek kontaktu (mobile).
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); // system prosi o ograniczenie ruchu
  const hero = document.querySelector('.hero');

  // Menu mobilne
  const toggle = document.querySelector('.nav__toggle');
  const menu = document.getElementById('menu');
  if (toggle && menu) {
    const setOpen = (open) => {
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
    };
    toggle.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  }

  // Karty kategorii i linki w stopce przewijają do właściwej grupy oferty
  document.querySelectorAll('[data-open]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const group = document.getElementById(link.dataset.open);
      if (!group) return;
      e.preventDefault();
      group.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
      group.focus({ preventScroll: true });
    });
  });

  // Pasek godzin nad menu: widoczny, dopóki widać hero; potem chowa się w górę (.is-compact w CSS).
  const navEl = document.querySelector('.nav');
  if (navEl && hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => navEl.classList.toggle('is-compact', !e.isIntersecting),
      { rootMargin: `-${navEl.offsetHeight}px 0px 0px 0px` }).observe(hero);
  }

  // Pytania (FAQ): płynne rozwijanie i zwijanie zamiast skoku. Bez animacji, gdy system prosi o ograniczenie ruchu.
  document.querySelectorAll('.faq__list details').forEach((item) => {
    const summary = item.querySelector('summary');
    let anim = null;
    const run = (from, to, done) => {
      anim?.cancel();
      item.style.overflow = 'hidden';
      anim = item.animate({ height: [`${from}px`, `${to}px`] }, { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
      anim.onfinish = () => { anim = null; item.style.overflow = ''; done?.(); };
      anim.oncancel = () => { anim = null; };
    };
    summary.addEventListener('click', (e) => {
      if (calm.matches) return;                 // zwykłe, natychmiastowe otwieranie
      e.preventDefault();
      const from = item.offsetHeight;
      const border = item.offsetHeight - item.clientHeight;
      if (!item.open || item.dataset.closing) {
        delete item.dataset.closing;
        item.open = true;
        const body = summary.nextElementSibling;
        body?.animate({ opacity: [0, 1], transform: ['translateY(-4px)', 'none'] }, { duration: 320, easing: 'ease-out' });
        run(from, item.offsetHeight);
      } else {
        item.dataset.closing = '1';
        run(from, summary.offsetHeight + border, () => { item.open = false; delete item.dataset.closing; });
      }
    });
  });

  // Opinie: czytane z data/reviews.json (plik podmieniasz, strona sama pokazuje nowe dane).
  // Gdy pliku brak (albo strona otwarta dwuklikiem jako file://), zostają streszczenia z HTML.
  const REVIEWS_URL = 'data/reviews.json';
  const MIN_RATING = 1; // np. 4 = pokazuj tylko opinie 4★ i 5★
  const plural = (n) => (n === 1 ? 'opinia' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'opinie' : 'opinii');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const monthFmt = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric' });
  // „rok temu”, „2 lata temu” → sam rok (miesiąc byłby zgadywany); „3 miesiące temu” → „wrzesień 2026”
  const when = (r) => {
    const m = /^(\d{4})-(\d{2})/.exec(r.date_approx || '');
    if (!m) return '';
    if (/\b(rok|lat[a]?)\b/i.test(r.date || '')) return m[1];
    return monthFmt.format(new Date(+m[1], +m[2] - 1, 1));
  };

  const renderReviews = (data) => {
    const list = (data.reviews || []).filter((r) => (r.text || '').trim() && r.rating >= MIN_RATING);
    const track = document.querySelector('.reviews .carousel__track');
    if (!track || !list.length) return;
    track.replaceChildren(...list.map((r) => {
      const first = (r.author || 'Klient').trim().split(/\s+/)[0]; // tylko imię, bez nazwiska
      const li = el('li', 'rv');
      const who = el('div', 'rv__who');
      const ava = el('span', 'rv__ava', first.charAt(0).toUpperCase()); ava.setAttribute('aria-hidden', 'true');
      const meta = el('div');
      const line = el('span', 'rv__meta');
      const n = Math.max(0, Math.min(5, Math.round(r.rating)));
      const stars = el('span', 'stars', '★'.repeat(n) + '☆'.repeat(5 - n));
      stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', `Ocena ${n} na 5`);
      line.append(stars);
      const w = when(r);
      if (w) line.append(' · ', el('span', 'rv__date', w));
      meta.append(el('strong', 'rv__name', first), line);
      who.append(ava, meta);
      li.append(who, el('p', 'rv__text', r.text.trim()));
      return li;
    }));
    track.setAttribute('aria-label', 'Opinie klientów z Map Google');

    // „38 z 187 opinii z Google” — jasno, że to wybór, nie wszystkie opinie
    const note = document.querySelector('.reviews__note');
    const score = document.querySelector('.reviews .score');
    if (note && data.reviews_count) {
      note.querySelector('.reviews__shown').textContent = list.length;
      note.querySelector('.reviews__total').textContent = `${data.reviews_count} ${plural(data.reviews_count)}`;
      const all = note.querySelector('.reviews__all');
      const href = typeof data.url === 'string' && data.url.startsWith('https://www.google.') ? data.url : score?.href;
      if (href) all.href = href; else all.remove();
      note.hidden = false;
    }

    if (score && typeof data.rating === 'number' && data.reviews_count) {
      score.querySelector('.score__num').textContent = data.rating.toFixed(1).replace('.', ',');
      score.querySelector('.score__count').textContent = `${data.reviews_count} ${plural(data.reviews_count)} w Google`;
    }
  };

  // Karuzela opinii: przewijanie ręczne (scroll-snap) + przyciski i kropki (przy wielu kartach: licznik „3 / 38”)
  const initCarousel = (root) => {
    const track = root.querySelector('.carousel__track');
    const cards = [...track.children];
    const dots = root.querySelector('.dots');
    const many = cards.length > 8;
    dots.classList.toggle('dots--count', many);
    dots.innerHTML = many ? '' : cards.map(() => '<span></span>').join('');
    const dotEls = [...dots.children];

    const current = () => {
      const mid = track.scrollLeft + track.clientWidth / 2;
      let best = 0, dist = Infinity;
      cards.forEach((c, i) => {
        const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
        if (d < dist) { dist = d; best = i; }
      });
      return best;
    };
    const paint = () => {
      const i = current();
      cards.forEach((c, j) => c.classList.toggle('is-active', j === i));
      dotEls.forEach((d, j) => d.classList.toggle('on', j === i));
      if (many) dots.textContent = `${i + 1} / ${cards.length}`;
    };
    const go = (i) => {
      const c = cards[Math.max(0, Math.min(cards.length - 1, i))];
      track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: 'smooth' });
    };

    root.querySelector('[data-prev]').addEventListener('click', () => go(current() - 1));
    root.querySelector('[data-next]').addEventListener('click', () => go(current() + 1));
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() - 1); }
    });
    let raf;
    track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); }, { passive: true });
    window.addEventListener('resize', paint);
    paint();
  };
  const carousels = () => document.querySelectorAll('[data-carousel]').forEach(initCarousel);
  fetch(REVIEWS_URL, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => data && renderReviews(data))
    .catch(() => {})
    .finally(carousels);

  // Hero: grafitowe tło rośnie razem z tekstem, żeby ukośna krawędź zawsze biegła pod przyciskami.
  // edge(vx) = gdzie (ułamek wysokości) jest dolna krawędź kształtu desktop (viewBox 1440×760) w punkcie vx.
  // Na mobile (≤860px) to samo dla kształtu mobilnego (viewBox 400×800) — telefon-ilustracja nie wydłuża już hero.
  const copy = hero?.querySelector('.hero__copy');
  if (hero && copy) {
    const mobile = matchMedia('(max-width: 860px)');
    const edgeDesk = (vx) => (vx < 132 ? 404 + 248 * vx / 132 : vx < 372 ? 652 + 72 * (vx - 132) / 240 : 724 - 394 * (vx - 372) / 1068) / 760;
    const edgeMob = (vx) => (vx < 80 ? 700 + 68 * vx / 80 : vx < 150 ? 768 + 4 * (vx - 80) / 70 : 772 - 212 * (vx - 150) / 250) / 800;
    const fit = () => {
      const [edge, W] = mobile.matches ? [edgeMob, 400] : [edgeDesk, 1440];
      const h = hero.getBoundingClientRect(), c = copy.getBoundingClientRect();
      const bottom = c.bottom - h.top + 24; // 24px zapasu pod przyciskami
      const frac = Math.min(edge((c.left - h.left) / h.width * W), edge((c.right - h.left) / h.width * W));
      hero.style.setProperty('--hero-fit', Math.ceil(bottom / frac) + 'px');
    };
    new ResizeObserver(fit).observe(copy);
    mobile.addEventListener('change', fit);
    fit();
  }

  // Dolny pasek kontaktu (mobile): po wejściu światło obiega pasek (CSS), potem pasek sam się chowa
  // i pokazuje czerwony ślad palca w górę. Strzałka (klik albo przesunięcie palcem w górę) go wyciąga.
  const dock = document.querySelector('.dock');
  const dockBtn = dock?.querySelector('.dock__toggle');
  if (dock && dockBtn) {
    const setHidden = (hidden) => {
      dock.classList.toggle('is-hidden', hidden);
      dockBtn.setAttribute('aria-expanded', String(!hidden));
      dockBtn.setAttribute('aria-label', hidden ? 'Pokaż pasek kontaktu' : 'Ukryj pasek kontaktu');
      if (!hidden) dock.classList.remove('is-hinting');
    };
    dockBtn.addEventListener('click', () => setHidden(!dock.classList.contains('is-hidden')));

    let y0 = null;
    dockBtn.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    dockBtn.addEventListener('touchend', (e) => {
      if (y0 !== null && y0 - e.changedTouches[0].clientY > 25 && dock.classList.contains('is-hidden')) {
        e.preventDefault(); // bez dodatkowego kliknięcia, które od razu by go schowało
        setHidden(false);
      }
      y0 = null;
    }, { passive: false });

    // Automatyczne schowanie po efekcie światła (0,6 s + 1,6 s). Gdy ktoś wcześniej dotknie paska — zostaje.
    let touched = false;
    dock.addEventListener('pointerdown', () => { touched = true; });
    setTimeout(() => {
      if (touched || getComputedStyle(dock).display === 'none') return;
      setHidden(true);
      dock.classList.add('is-hinting');
      setTimeout(() => dock.classList.remove('is-hinting'), 3600);
    }, 2400);
  }

  // Mapa punktów na żądanie: iframe dostaje src dopiero po pierwszym rozwinięciu; przełącznik zmienia punkt
  const mapBtn = document.querySelector('.mapbox__toggle');
  const mapPanel = document.getElementById('mapa-punktow');
  if (mapBtn && mapPanel) {
    const frame = mapPanel.querySelector('iframe');
    const picks = [...mapPanel.querySelectorAll('[aria-pressed]')];
    const showPoint = (btn) => {
      picks.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      frame.title = btn.dataset.title;
      frame.src = btn.dataset.src;
    };
    mapBtn.hidden = false;
    mapBtn.addEventListener('click', () => {
      const open = mapPanel.hidden;
      mapPanel.hidden = !open;
      mapBtn.setAttribute('aria-expanded', String(open));
      mapBtn.querySelector('.mapbox__txt').textContent = open ? 'Ukryj mapę' : 'Pokaż mapę';
      if (open && !frame.getAttribute('src')) showPoint(picks.find((b) => b.getAttribute('aria-pressed') === 'true') || picks[0]);
    });
    picks.forEach((b) => b.addEventListener('click', () => {
      if (b.getAttribute('aria-pressed') !== 'true') showPoint(b);
    }));
  }

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
})();
