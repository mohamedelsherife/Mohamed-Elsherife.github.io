const header = document.querySelector('#header');
const nav = document.querySelector('#nav');
const toggle = document.querySelector('.header__toggle');

/* A thin line appears under the header once the page moves */
const markScroll = () => header.classList.toggle('is-scrolled', scrollY > 8);
addEventListener('scroll', markScroll, { passive: true });
markScroll();

/* Phone menu */
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'Close' : 'Menu';
  document.body.style.overflow = open ? 'hidden' : '';
}
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.addEventListener('click', (event) => event.target.closest('a') && setMenu(false));
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !nav.classList.contains('is-open')) return;
  setMenu(false);
  toggle.focus();
});
matchMedia('(min-width: 801px)').addEventListener('change', () => setMenu(false));

/* Mark the section on screen in the navigation */
const links = [...nav.querySelectorAll('a')];
const observer = new IntersectionObserver((entries) => {
  const seen = entries.find((entry) => entry.isIntersecting);
  if (!seen) return;
  for (const link of links) {
    if (link.hash === `#${seen.target.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}, { rootMargin: '-40% 0px -60% 0px' });
document.querySelectorAll('main > section, footer').forEach((section) => observer.observe(section));

/* Copy the email address */
const copy = document.querySelector('#copy');
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('mohammedelsherife@gmail.com');
    copy.textContent = 'Email copied';
  } catch {
    copy.textContent = 'Copy failed';
  }
  setTimeout(() => { copy.textContent = 'Copy email'; }, 2000);
});

/* Reveal text and images once, as they come on screen */
if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  for (const text of document.querySelectorAll('h2, .lead')) {
    const words = text.textContent.trim().split(/\s+/).map((word, i) => {
      const span = document.createElement('span');
      span.className = 'word';
      span.style.setProperty('--w', i);
      span.textContent = word;
      return span;
    });
    text.replaceChildren(...words.flatMap((span, i) => (i ? [' ', span] : [span])));
    text.classList.add('words');
  }

  const reveal = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting && boundingClientRect.top > 0) continue;
      target.classList.add('is-in');
      reveal.unobserve(target);
    }
  }, { rootMargin: '0px 0px -10% 0px' });

  const items = document.querySelectorAll(`h2, .about__text > p, .skills__groups > div, .shot,
    .feature__text > div, .pair article > :not(.shot), .census__text > *, .census__images > img,
    .others h3, .others li, .background li, .contact h2 + p, .contact__mail`);
  const order = new Map();
  for (const item of items) {
    const i = order.get(item.parentElement) ?? 0;
    order.set(item.parentElement, i + 1);
    item.style.setProperty('--i', Math.min(i, 4));
    item.classList.add('reveal');
    reveal.observe(item);
  }
}
