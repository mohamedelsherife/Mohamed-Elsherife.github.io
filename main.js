const header = document.querySelector('#header');
const nav = document.querySelector('#nav');
const toggle = document.querySelector('.header__toggle');

let lenis; // smooth scrolling, set up at the end when motion is allowed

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
  if (open) lenis?.stop();
  else lenis?.start();
}
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.addEventListener('click', (event) => event.target.closest('a') && setMenu(false));
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !nav.classList.contains('is-open')) return;
  setMenu(false);
  toggle.focus();
});
matchMedia('(min-width: 801px)').addEventListener('change', () => setMenu(false));

/* Mark the section on screen in the navigation; at the end of the page that is always the last one */
const links = [...nav.querySelectorAll('a')];
const sections = [...document.querySelectorAll('main > section, footer')];
function markSection() {
  const atEnd = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? sections.at(-1) : sections.findLast((section) => section.getBoundingClientRect().top <= innerHeight * .4);
  for (const link of links) {
    if (link.hash === `#${current?.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}
addEventListener('scroll', markSection, { passive: true });
addEventListener('resize', markSection);
markSection();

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

/* Motion. Without GSAP or Lenis the page still works and uses the CSS animations. */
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

  const scrubbed = window.gsap && window.ScrollTrigger ? scrollMotion() : [];

  /* Reveal text and images once, as they come on screen */
  const reveal = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting && boundingClientRect.top > 0) continue;
      target.classList.add('is-in');
      reveal.unobserve(target);
    }
  }, { rootMargin: '0px 0px -10% 0px' });

  const items = document.querySelectorAll(`h2, .about__text > p, .skills__groups > div, .shot,
    .feature__text > div, .pair article > :not(.shot),
    .others h3, .others li, .background li, .contact h2 + p, .contact__mail`);
  const order = new Map();
  for (const item of items) {
    if (scrubbed.includes(item)) continue;
    const i = order.get(item.parentElement) ?? 0;
    order.set(item.parentElement, i + 1);
    item.style.setProperty('--i', Math.min(i, 4));
    item.classList.add('reveal');
    reveal.observe(item);
  }
}

/* Movement tied to the scroll position. Returns the elements that the reveal above should leave alone. */
function scrollMotion() {
  gsap.registerPlugin(ScrollTrigger);

  if (window.Lenis) {
    lenis = new Lenis();
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    /* Links within the page glide to their section, then keyboard focus continues from there */
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href^="#"]:not(.skip)');
      const target = link && document.querySelector(link.hash);
      if (!target || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      history.pushState(null, '', link.hash);
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      lenis.scrollTo(target.getBoundingClientRect().top + scrollY - header.offsetHeight);
    });
  }

  /* Scroll position where the element's top reaches a share of the screen height, never past the end of the page */
  const at = (element, share, before = 0) => () =>
    Math.min(element.getBoundingClientRect().top + scrollY - innerHeight * share, ScrollTrigger.maxScroll(window) - before);

  /* Headings rise and the opening sentence of About darkens, word by word */
  const headings = gsap.utils.toArray('h2');
  for (const heading of headings) {
    gsap.fromTo(heading.querySelectorAll('.word'),
      { yPercent: 100, clipPath: 'inset(-10% -5% 100% -5%)' },
      {
        yPercent: 0, clipPath: 'inset(-10% -5% -30% -5%)', stagger: .25, ease: 'power2.out',
        scrollTrigger: { trigger: heading, start: at(heading, .96, 120), end: at(heading, .68), scrub: .4 },
      });
  }
  const lead = document.querySelector('.lead');
  gsap.fromTo(lead.querySelectorAll('.word'), { opacity: .18 }, {
    opacity: 1, stagger: .1, ease: 'none',
    scrollTrigger: { trigger: lead, start: at(lead, .85, 120), end: at(lead, .42), scrub: .4 },
  });

  /* Past the middle of the screen, each screenshot scrolls down a little inside its frame */
  for (const image of document.querySelectorAll('.shot img')) {
    gsap.fromTo(image, { objectPosition: '50% 0%' }, {
      objectPosition: '50% 100%', ease: 'none',
      scrollTrigger: { trigger: image.parentElement, start: 'center center', end: 'bottom top', scrub: true },
    });
  }

  /* Beside the text, the portrait leaves a little more slowly than the page */
  gsap.matchMedia().add('(min-width: 801px)', () => {
    gsap.to('.hero__photo', { y: 70, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top+=76', end: 'bottom top', scrub: true } });
  });

  return [...headings, lead];
}
