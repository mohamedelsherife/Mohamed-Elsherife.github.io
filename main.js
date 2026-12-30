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

/* Stop everything that moves by itself; what follows the scroll keeps working */
const pause = document.querySelector('#pause');
pause.addEventListener('click', () => {
  const paused = document.documentElement.classList.toggle('is-paused');
  pause.setAttribute('aria-pressed', String(paused));
});

/* Skills as constellations: a line joins the stars of each list */
const lists = [...document.querySelectorAll('.skills ul')];
function drawConstellations() {
  for (const list of lists) {
    const points = [...list.children].map((item) => `${item.offsetLeft + 4} ${list.offsetTop + item.offsetTop + item.offsetHeight / 2}`);
    let svg = list.parentElement.querySelector('svg');
    if (!svg) {
      list.insertAdjacentHTML('afterend', '<svg aria-hidden="true"><path pathLength="1"/></svg>');
      svg = list.nextElementSibling;
    }
    svg.firstChild.setAttribute('d', `M${points.join('L')}`);
  }
}
drawConstellations();
document.fonts.ready.then(drawConstellations);
addEventListener('resize', drawConstellations);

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

  const items = document.querySelectorAll(`h2, .about__text > p, .skills__groups > div, .pair article > *, .others h3, .others li, .background li, .contact h2 + p, .contact__mail`);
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
  document.documentElement.classList.add('is-flying');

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

  const media = gsap.matchMedia();

  /* Projects arrive from deep space, stop in front of the reader, then fly past */
  media.add('(min-width: 1001px) and (min-height: 600px)', () => {
    document.querySelectorAll('.flight').forEach((flight, i) => {
      const side = i % 2 ? -1 : 1;
      const [screen, image, text] = ['.shot', '.shot img', '.flight__text'].map((name) => flight.querySelector(name));
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
        trigger: flight, start: 'top 70%', end: 'bottom bottom', scrub: .5,
        onUpdate: ({ progress }) => flight.classList.toggle('is-here', progress > .2 && progress < .84),
      } })
        .fromTo(screen, { z: -3200, xPercent: 45 * side, yPercent: -30, rotationY: -50 * side, rotationX: 24, rotationZ: 7 * side },
          { z: 0, xPercent: 0, yPercent: 0, rotationY: 9 * side, rotationX: 0, rotationZ: 0, duration: 34, ease: 'power2.out' }, 0)
        .fromTo(screen, { autoAlpha: 0 }, { autoAlpha: 1, duration: 10 }, 0)
        .fromTo(text.children, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 9, stagger: 2, ease: 'power2.out' }, 20)
        .fromTo(image, { objectPosition: '50% 0%' }, { objectPosition: '50% 100%', duration: 42 }, 34)
        .to(screen, { rotationY: -5 * side, duration: 42 }, 34)
        .to(text.children, { opacity: 0, y: -40, duration: 7, stagger: 1 }, 76)
        .to(screen, { z: 900, xPercent: -38 * side, rotationY: -28 * side, duration: 22, ease: 'power2.in' }, 76)
        .to(screen, { autoAlpha: 0, duration: 9 }, 88);
    });
  });
  /* A project reached with the Tab key comes to the front */
  document.querySelector('.projects').addEventListener('focusin', ({ target }) => {
    const flight = target.closest('.flight');
    if (!flight || !target.matches(':focus-visible') || getComputedStyle(flight.firstElementChild).position !== 'sticky') return;
    const top = flight.getBoundingClientRect().top + scrollY + innerHeight * .6;
    if (lenis) lenis.scrollTo(top);
    else scrollTo(0, top);
  });

  media.add('(max-width: 1000px), (max-height: 599px)', () => {
    for (const screen of document.querySelectorAll('.shot')) {
      gsap.fromTo(screen, { z: -700, rotationX: 38, autoAlpha: 0 }, {
        z: 0, rotationX: 0, autoAlpha: 1, ease: 'power1.out',
        scrollTrigger: { trigger: screen.parentElement, start: 'top 95%', end: 'top 45%', scrub: .4 },
      });
    }
  });

  /* The portrait turns towards the pointer, and drifts off as the journey starts */
  const portrait = document.querySelector('.hero__window');
  media.add('(min-width: 801px)', () => {
    gsap.to(portrait, { y: -90, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top+=76', end: 'bottom top', scrub: true } });
    gsap.to('.hero__text', { y: -170, autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top+=60', end: 'bottom 35%', scrub: true } });
    const turnX = gsap.quickTo(portrait, 'rotationY', { duration: .8 }), turnY = gsap.quickTo(portrait, 'rotationX', { duration: .8 });
    const follow = (event) => {
      if (event.pointerType !== 'mouse') return;
      turnX((event.clientX / innerWidth - .5) * 16);
      turnY((.5 - event.clientY / innerHeight) * 12);
    };
    addEventListener('pointermove', follow, { passive: true });
    return () => removeEventListener('pointermove', follow);
  });

  return [...headings, lead];
}
