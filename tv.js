(() => {
  const library = document.querySelector('main');
  const cards = Array.from(library.querySelectorAll('.card'));
  const nav = document.querySelector('nav');
  const hero = document.getElementById('hero');
  const play = document.getElementById('play');
  let selected;

  function select(card) {
    if (selected === card) return;
    if (selected) selected.removeAttribute('aria-current');
    selected = card;
    card.setAttribute('aria-current', 'true');
    for (const color of ['--pop', '--deep']) {
      hero.style.setProperty(color, card.style.getPropertyValue(color));
    }
    const name = card.textContent.trim();
    hero.querySelector('img').src = card.querySelector('img').src;
    hero.querySelector('#kind').textContent = card.dataset.kind;
    hero.querySelector('h1').textContent = name;
    hero.querySelector('p').textContent = card.dataset.description;
    play.href = card.href;
    play.setAttribute('aria-label', 'Jugar a ' + name);
  }

  function show(filter) {
    for (const button of nav.children) {
      button.setAttribute('aria-current', String(button.textContent === filter));
    }
    for (const card of cards) card.hidden = filter !== 'Todos' && card.dataset.kind !== filter;
    select(cards.find(card => !card.hidden));
  }

  for (const name of ['Todos', 'Carreras', 'Aventura', 'Ingenio', 'Aprender', 'Crear']) {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = () => show(name);
    nav.append(button);
  }
  for (const card of cards) {
    card.onfocus = () => { if (card.matches(':focus-visible')) select(card); };
    card.onclick = event => {
      if (card === selected || !event.detail || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      select(card);
      window.scrollTo(0, 0);
    };
  }
  library.onkeydown = event => {
    const cols = getComputedStyle(library).gridTemplateColumns.split(' ').length;
    const step = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols}[event.key];
    if (!step) return;
    event.preventDefault();
    const visible = cards.filter(card => !card.hidden);
    const next = visible.indexOf(event.target) + step;
    if (next < 0) play.focus();
    else visible[next]?.focus();
  };
  function home() {
    show('Todos');
    nav.scrollLeft = 0;
    window.scrollTo(0, 0);
  }
  show('Todos');
  hero.hidden = nav.hidden = false;
  window.FamilyV2?.register({home});
})();
