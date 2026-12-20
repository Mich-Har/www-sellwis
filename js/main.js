// Sellwis — JS strony: menu mobilne, przewijanie do grup oferty, pasek godzin, FAQ, opinie i karuzela,
// dopasowanie hero, wybór punktu i mapa, zegar i status otwarcia na ekranach telefonów.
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
  document.querySelectorAll('.group').forEach((g) => g.addEventListener('animationend', () => g.classList.remove('is-flash')));
  document.querySelectorAll('[data-open]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const group = document.getElementById(link.dataset.open);
      if (!group) return;
      e.preventDefault();
      group.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
      group.focus({ preventScroll: true });
      // Po dojechaniu na miejsce: chwilowe podświetlenie grupy (scrollend; zapas czasowy, gdy przewijania nie było)
      let done = false;
      const flash = () => {
        if (done) return;
        done = true;
        group.classList.remove('is-flash');
        void group.offsetWidth;   // restart animacji przy kolejnym kliknięciu
        group.classList.add('is-flash');
      };
      window.addEventListener('scrollend', flash, { once: true });
      setTimeout(flash, 1200);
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
    track.replaceChildren(...list.map((r, i) => {
      const first = (r.author || 'Klient').trim().split(/\s+/)[0]; // tylko imię, bez nazwiska
      const li = el('li', 'rv');
      li.dataset.tone = String(i % 3); // kolor kółka: zielony / grafit / czerwony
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

    // Pod karuzelą: logo Google + „Zobacz wszystkie” (link do wizytówki)
    const note = document.querySelector('.reviews__note');
    const score = document.querySelector('.reviews .score');
    if (note) {
      const href = typeof data.url === 'string' && data.url.startsWith('https://www.google.') ? data.url : score?.href;
      if (href) { note.querySelector('.reviews__all').href = href; note.hidden = false; }
    }

    if (score && typeof data.rating === 'number' && data.reviews_count) {
      score.querySelector('.score__num').textContent = data.rating.toFixed(1).replace('.', ',');
      score.querySelector('.score__count').textContent = `${data.reviews_count} ${plural(data.reviews_count)} w Google`;
    }
  };

  // Karuzela opinii: pętla bez końca — przed i za listą stoją kopie kart; gdy przewijanie zatrzyma się na kopii,
  // karuzela po cichu przeskakuje na ten sam oryginał. Do tego automatyczne przewijanie co AUTOPLAY_MS:
  // stoi, gdy kursor jest nad opiniami, fokus z klawiatury jest w karuzeli, karta jest w tle albo poza ekranem,
  // a przy „ogranicz ruch” w systemie w ogóle się nie włącza. Przyciski, klawiatura i licznik „3 / 38” jak wcześniej.
  const AUTOPLAY_MS = 4000;
  const initCarousel = (root) => {
    const track = root.querySelector('.carousel__track');
    const real = [...track.children];
    const n = real.length;
    if (!n) return;
    const dots = root.querySelector('.dots');
    const many = n > 8;
    dots.classList.toggle('dots--count', many);
    dots.innerHTML = many ? '' : real.map(() => '<span></span>').join('');
    const dotEls = [...dots.children];
    const loop = n > 1;
    const copy = (c) => { const k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.inert = true; return k; };
    if (loop) { track.prepend(...real.map(copy)); track.append(...real.map(copy)); }
    const cards = [...track.children];
    const base = loop ? n : 0; // indeks pierwszej prawdziwej karty

    const leftOf = (c) => c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2;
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
      const r = (((i - base) % n) + n) % n; // numer opinii 0…n-1, także na kopiach
      cards.forEach((c, j) => c.classList.toggle('is-active', j === i));
      dotEls.forEach((d, j) => d.classList.toggle('on', j === r));
      if (many) dots.textContent = `${r + 1} / ${n}`;
    };
    const go = (i) => {
      const c = cards[Math.max(0, Math.min(cards.length - 1, i))];
      track.scrollTo({ left: leftOf(c), behavior: calm.matches ? 'auto' : 'smooth' });
    };
    const jump = (i) => {
      track.classList.add('is-jumping');
      track.scrollTo({ left: leftOf(cards[i]), behavior: 'instant' });
      paint();
      requestAnimationFrame(() => requestAnimationFrame(() => track.classList.remove('is-jumping')));
    };

    // Pętla: po zatrzymaniu na kopii — skok o n kart do oryginału
    let touching = false;
    const settle = () => {
      if (!loop || touching) return;
      const i = current();
      if (i < n) jump(i + n);
      else if (i >= 2 * n) jump(i - n);
    };
    if ('onscrollend' in window) track.addEventListener('scrollend', settle);
    else {
      let t;
      track.addEventListener('touchstart', () => { touching = true; }, { passive: true });
      track.addEventListener('touchend', () => { touching = false; clearTimeout(t); t = setTimeout(settle, 200); }, { passive: true });
      track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(settle, 200); }, { passive: true });
    }

    root.querySelector('[data-prev]').addEventListener('click', () => go(current() - 1));
    root.querySelector('[data-next]').addEventListener('click', () => go(current() + 1));
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() - 1); }
    });
    let raf;
    track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); }, { passive: true });
    window.addEventListener('resize', paint);
    jump(base);

    // Automatyczne przewijanie: licznik rośnie tylko, gdy nic go nie wstrzymuje; każdy ruch użytkownika liczy od nowa
    if (loop && !calm.matches) {
      let hover = false, seen = false, idle = 0;
      root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
      root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hover = false; });
      ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach((type) => root.addEventListener(type, () => { idle = 0; }, { passive: true }));
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.4 }).observe(track);
      setInterval(() => {
        if (hover || !seen || document.hidden || root.querySelector(':focus-visible')) { idle = 0; return; }
        idle += 250;
        if (idle >= AUTOPLAY_MS) { idle = 0; go(current() + 1); }
      }, 250);
    }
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

  // Wybór punktu („Który punkt masz bliżej?”): zawsze jeden punkt wybrany (domyślnie pierwszy).
  // Zmiana punktu płynnie podmienia panel (280 ms). Mapa: wspólny stan — otwarta zostaje otwarta po zmianie punktu;
  // iframe dostaje src dopiero przy pierwszym pokazaniu. Wybór zostaje przy powrocie z menu (nic go nie resetuje).
  const pick = document.querySelector('.pick');
  const spots = document.getElementById('punkty');
  if (pick && spots) {
    const ease = 'cubic-bezier(.2,.8,.2,1)';
    const btns = [...pick.querySelectorAll('.pick__btn')];
    const cards = [...spots.querySelectorAll('.spot')];
    const anim = (el, frames, ms) => (calm.matches ? null : el.animate(frames, { duration: ms, easing: ease }));
    let mapOpen = false;

    const setMap = (card, open) => {
      const t = card.querySelector('.spot__maptgl');
      const box = card.querySelector('.spot__map');
      const frame = box.querySelector('iframe');
      if (open && !frame.getAttribute('src')) frame.src = frame.dataset.src;
      box.hidden = !open;
      t.setAttribute('aria-expanded', String(open));
      t.querySelector('span').textContent = open ? 'Ukryj mapę' : 'Pokaż mapę';
    };

    // Płynna zmiana wysokości panelu. Najpierw odczyt obecnej wysokości (także w trakcie poprzedniej animacji),
    // potem zatrzymanie tej animacji — inaczej pomiar docelowej wysokości przy szybkim klikaniu byłby zły i panel by przeskakiwał.
    const resize = (change, ms) => {
      const from = spots.offsetHeight;
      spots.getAnimations().forEach((a) => a.cancel());
      change();
      anim(spots, [{ height: from + 'px' }, { height: spots.offsetHeight + 'px' }], ms);
    };

    const select = (id, animate = true) => {
      const next = document.getElementById(id);
      if (!next) return;
      const show = () => {
        cards.forEach((c) => { c.hidden = c !== next; });
        setMap(next, mapOpen);
        btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.spot === id)));
      };
      if (!animate) return show();
      resize(show, 280);
      anim(next, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 280);
    };

    pick.hidden = false;
    spots.classList.add('is-js');
    select(btns[0].dataset.spot, false);
    btns.forEach((b) => b.addEventListener('click', () => {
      if (b.getAttribute('aria-pressed') !== 'true') select(b.dataset.spot);
    }));

    cards.forEach((card) => {
      const t = card.querySelector('.spot__maptgl');
      t.hidden = false;
      t.addEventListener('click', () => resize(() => { mapOpen = !mapOpen; setMap(card, mapOpen); }, 300));
    });
  }

  // Ekrany obu telefonów (hero i „Kontakt”): godzina i data (Europe/Warsaw) oraz status otwarcia.
  // Elementy: [data-clock], [data-clock-date], [data-status-head], [data-status-sub].
  // Źródło godzin: openingHoursSpecification w JSON-LD w <head> (te same dane widzi Google).
  // Gdy danych brak albo są nieczytelne — neutralny komunikat „Zapraszamy do kontaktu”.
  if (document.querySelector('[data-clock]')) {
    const set = (sel, v) => document.querySelectorAll(sel).forEach((e) => { e.textContent = v; });
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const ON_DAY = ['w niedzielę', 'w poniedziałek', 'we wtorek', 'w środę', 'w czwartek', 'w piątek', 'w sobotę'];
    const toMin = (hm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };

    let week = null;   // week[0..6] = { open, close } w minutach albo null
    try {
      const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
      const spec = ld.flatMap((o) => o.openingHoursSpecification || []);
      if (spec.length) {
        week = Array(7).fill(null);
        spec.forEach((r) => [].concat(r.dayOfWeek).forEach((d) => {
          const i = DAYS.indexOf(String(d).replace('https://schema.org/', '').replace('http://schema.org/', ''));
          const open = toMin(r.opens), close = toMin(r.closes);
          if (i < 0 || open === null || close === null) throw new Error('godziny');
          week[i] = { open, close };
        }));
      }
    } catch (err) { week = null; }

    const partsFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const dateFmt = new Intl.DateTimeFormat('pl-PL', { timeZone: 'Europe/Warsaw', weekday: 'long', day: 'numeric', month: 'long' });
    const parts = (d) => Object.fromEntries(partsFmt.formatToParts(d).map((p) => [p.type, p.value]));
    const hm = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;

    const status = (day, now) => {
      if (!week) return ['Zapraszamy do kontaktu', ''];
      const today = week[day];
      if (today && now >= today.open && now < today.close) return ['Zapraszamy!', `Dziś otwarte do\u00a0${hm(today.close)}`];
      if (today && now < today.open) return ['Do zobaczenia!', `Otwieramy dziś o\u00a0${hm(today.open)}`];
      for (let k = 1; k <= 7; k++) {
        const next = week[(day + k) % 7];
        if (next) return ['Do zobaczenia!', `Otwieramy ${k === 1 ? 'jutro' : ON_DAY[(day + k) % 7]} o\u00a0${hm(next.open)}`];
      }
      return ['Zapraszamy do kontaktu', ''];
    };

    const tick = () => {
      const d = new Date();
      const p = parts(d);
      set('[data-clock]', `${p.hour}:${p.minute}`);
      set('[data-clock-date]', dateFmt.format(d));
      const [head, sub] = status(DAYS.indexOf(p.weekday), +p.hour * 60 + +p.minute);
      set('[data-status-head]', head);
      set('[data-status-sub]', sub);
      setTimeout(tick, 60000 - (Date.now() % 60000) + 50);   // odśwież na początku następnej minuty
    };
    tick();
  }

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
})();
