/* The journey behind the page: scattered dots gather into the Earth, the Earth
   breaks into a galaxy, and at the end the galaxy becomes the Earth again.
   Build with: npm run build */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Group, LineSegments, Mesh,
  MeshBasicMaterial, PerspectiveCamera, Points, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
import { COUNT, MASK } from './land.js';

const SPACE = 0x070b14, BLUE = 0x8faed0, WHITE = 0xf8fafc;
const BENGHAZI = { lat: 32.12, lon: 20.07 };
const DISTANCE = 12, FOV = 35;
const HALF = DISTANCE * Math.tan((FOV / 2) * Math.PI / 180); // half the visible height at the scene's centre

/* Where the globe or galaxy is as each part of the page passes the middle of the screen.
   x and y are shares of half the screen, size is a share of half its height, form 0 = Earth, 1 = galaxy. */
const STOPS = {
  wide: [
    ['#top', { x: .36, y: -1.9, size: 1.7, tilt: -.5, turn: -.12, form: 0, light: 1 }],
    ['#about', { x: -.66, y: -.03, size: .7, tilt: .3, turn: .42, form: 0, light: 1 }],
    ['#skills', { x: .5, y: .52, size: 1.5, tilt: .8, turn: .6, form: 1, light: .8 }],
    ['#projects > h2', { x: .3, y: .1, size: 2.3, tilt: .5, turn: 1.2, form: 1, light: .8 }],
    ['.flight', { x: -.1, y: .3, size: 2.7, tilt: .7, turn: 1.6, form: 1, light: .34 }],
    ['.others', { x: -.55, y: -.75, size: 2, tilt: .9, turn: 2.4, form: 1, light: .5 }],
    ['#background', { x: .74, y: .5, size: 1.2, tilt: .7, turn: 3, form: 1, light: .8 }],
    ['#contact', { x: 0, y: -1.5, size: 1.5, tilt: -.42, turn: 0, form: 0, light: 1 }],
  ],
  narrow: [
    ['#top', { x: 0, y: -1.2, size: .8, tilt: -.5, turn: 0, form: 0, light: 1 }],
    ['#about', { x: .5, y: .1, size: .62, tilt: .3, turn: 0, form: 0, light: .3 }],
    ['#skills', { x: .75, y: .88, size: .9, tilt: .9, turn: .6, form: 1, light: .6 }],
    ['#projects > h2', { x: .2, y: .5, size: 1.3, tilt: .7, turn: 1.2, form: 1, light: .5 }],
    ['.flight', { x: 0, y: .3, size: 1.5, tilt: .8, turn: 1.6, form: 1, light: .3 }],
    ['.others', { x: .9, y: -.98, size: 1.1, tilt: 1, turn: 2.4, form: 1, light: .35 }],
    ['#background', { x: .85, y: .9, size: .8, tilt: .8, turn: 3, form: 1, light: .5 }],
    ['#contact', { x: 0, y: -1.02, size: .85, tilt: -.4, turn: 0, form: 0, light: 1 }],
  ],
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const onGlobe = (lat, lon, r = 1) => new Vector3(
  Math.cos(lat) * Math.cos(lon) * r, Math.sin(lat) * r, -Math.cos(lat) * Math.sin(lon) * r);

function landPoints() {
  const bytes = Uint8Array.from(atob(MASK), (c) => c.charCodeAt(0));
  const golden = Math.PI * (3 - Math.sqrt(5));
  const points = [];
  for (let i = 0; i < COUNT; i++) {
    if (bytes[i >> 3] & (1 << (i & 7))) points.push(onGlobe(Math.asin(1 - 2 * (i + .5) / COUNT), i * golden));
  }
  return points;
}

/* Land dots, plus extra stars that only show in the galaxy */
function makeDots(small, uniforms) {
  const land = landPoints();
  const total = land.length + (small ? 6000 : 24000);
  const sphere = new Float32Array(total * 3), galaxy = new Float32Array(total * 3);
  const random = new Float32Array(total * 4), extra = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const point = land[i] ?? onGlobe(Math.asin(Math.random() * 2 - 1), Math.random() * 6.283);
    point.toArray(sphere, i * 3);
    extra[i] = i < land.length ? 0 : 1;
    // one star in four belongs to the round centre, the rest to two spiral arms
    const centre = i % 4 === 0;
    const ball = Math.random() ** 1.7 * .42, height = Math.random() * 2 - 1;
    const r = centre ? ball * Math.sqrt(1 - height * height) : Math.random() ** 1.3 * 1.6 + .12;
    const spread = (Math.random() - .5) * Math.random() * 1.5;
    const angle = centre ? Math.random() * 6.283 : Math.log(r) * 2.5 + (i % 2) * Math.PI + spread;
    galaxy[i * 3] = Math.cos(angle) * r;
    galaxy[i * 3 + 1] = centre ? ball * height * .6 : (Math.random() - .5) * Math.random() * .1;
    galaxy[i * 3 + 2] = Math.sin(angle) * r;
    for (let j = 0; j < 4; j++) random[i * 4 + j] = Math.random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(sphere, 3));
  geometry.setAttribute('galaxy', new BufferAttribute(galaxy, 3));
  geometry.setAttribute('random', new BufferAttribute(random, 4));
  geometry.setAttribute('extra', new BufferAttribute(extra, 1));
  const dots = new Points(geometry, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 galaxy; attribute vec4 random; attribute float extra;
      uniform float form, born, time, size, light;
      varying vec3 tint; varying float alpha;
      mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
      void main() {
        float wait = random.x * .45;
        float m = smoothstep(wait, wait + .55, form);
        float b = smoothstep(wait, wait + .55, born);
        vec3 star = galaxy; star.xz = turn(time * .035) * star.xz;
        vec3 p = mix(position, star, m);
        float burst = sin(3.1416 * m);
        p += (random.yzw - .5) * burst * 1.5;
        p.xz = turn(burst * 1.3) * p.xz;
        p = mix((random.yzw - .5) * vec3(9., 6., 9.), p, 1. - pow(1. - b, 3.));
        vec4 view = modelViewMatrix * vec4(p, 1.);
        float sun = dot(normalize(mat3(modelViewMatrix) * position), normalize(vec3(-.4, .6, .7)));
        float day = mix(.42 + .58 * smoothstep(-.1, .8, sun), 1., m);
        float core = 1. - smoothstep(0., .75, length(galaxy));
        vec3 blue = vec3(.56, .68, .82), white = vec3(.97, .98, .99);
        tint = mix(mix(blue, white, smoothstep(.35, .95, sun) * .8), mix(blue * mix(.55, 1., random.y), white, core), m);
        alpha = light * day * mix(1. - extra, .75, m) * mix(.35, 1., b);
        gl_Position = projectionMatrix * view;
        gl_PointSize = size * mix(1., .45 + random.z * .9, m) * (12. / -view.z);
      }`,
    fragmentShader: `
      varying vec3 tint; varying float alpha;
      void main() {
        float d = length(gl_PointCoord - .5);
        gl_FragColor = vec4(tint, alpha * smoothstep(.5, .28, d));
      }`,
  }));
  dots.frustumCulled = false;
  return dots;
}

/* Stars that become streaks of light when the page moves fast */
function makeStars(small, uniforms) {
  const count = small ? 900 : 2200;
  const place = new Float32Array(count * 6), tail = new Float32Array(count * 2), seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - .5) * 90, y = (Math.random() - .5) * 60, z = Math.random() * 90, s = Math.random();
    place.set([x, y, z, x, y, z], i * 6);
    tail.set([0, 1], i * 2);
    seed.set([s, s], i * 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(place, 3));
  geometry.setAttribute('tail', new BufferAttribute(tail, 1));
  geometry.setAttribute('seed', new BufferAttribute(seed, 1));
  const vertexShader = `
    attribute float tail, seed; uniform float travel, stretch, time, pixel;
    varying float alpha;
    void main() {
      vec3 p = position;
      p.z = mod(p.z + travel, 90.) - 82. - tail * stretch;
      vec4 view = viewMatrix * vec4(p, 1.);
      float far = smoothstep(-94., -50., view.z) * smoothstep(-2., -9., view.z);
      alpha = far * (.35 + .65 * seed) * (.8 + .2 * sin(time * (.5 + seed) + seed * 40.));
      #ifdef STREAK
        alpha *= (1. - tail) * clamp(stretch * .3, 0., .8);
      #endif
      gl_Position = projectionMatrix * view;
      gl_PointSize = pixel * (1. + seed * seed * 1.8) * (1. - tail);
    }`;
  const fragment = (shape) => `varying float alpha; void main() { gl_FragColor = vec4(.86, .91, .97, alpha * ${shape}); }`;
  const options = { uniforms, vertexShader, transparent: true, depthWrite: false };
  const points = new Points(geometry, new ShaderMaterial({ ...options, fragmentShader: fragment('smoothstep(.5, .2, length(gl_PointCoord - .5))') }));
  const streaks = new LineSegments(geometry, new ShaderMaterial({ ...options, defines: { STREAK: 1 }, fragmentShader: fragment('1.') }));
  points.frustumCulled = streaks.frustumCulled = false;
  return [points, streaks];
}

function start() {
  const canvas = document.querySelector('#space');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 800px)').matches;
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch { return; } // without WebGL the CSS background stays

  let ratio = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
  renderer.setClearColor(SPACE);
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, .1, 120);
  camera.position.z = DISTANCE;

  const dot = { form: { value: 0 }, born: { value: still ? 1 : 0 }, time: { value: 0 }, size: { value: 1 }, light: { value: 1 } };
  const sky = { travel: { value: 0 }, stretch: { value: 0 }, time: dot.time, pixel: { value: 1 } };
  scene.add(...makeStars(small, sky));

  /* globe.position and scale follow the stops; spin turns Benghazi to the front */
  const globe = new Group(), spin = new Group();
  globe.add(spin);
  scene.add(globe);
  spin.add(makeDots(small, dot));

  const body = new Mesh(new SphereGeometry(.992, 64, 48), new MeshBasicMaterial({ color: new Color(0x0a1120) }));
  body.renderOrder = -1;
  const air = new Mesh(new SphereGeometry(1.09, 64, 48), new ShaderMaterial({
    uniforms: { show: { value: 1 }, color: { value: new Color(BLUE) } }, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float show; uniform vec3 color; varying vec3 n, v;
      void main() {
        float rim = pow(clamp(dot(n, v) * 2.3, 0., 1.), 2.6);
        float sun = smoothstep(-.7, .9, dot(-n, normalize(vec3(.45, -.75, -.35))));
        gl_FragColor = vec4(color, rim * sun * show * .55);
      }`,
  }));
  globe.add(body, air);

  /* Benghazi */
  const home = onGlobe(BENGHAZI.lat * Math.PI / 180, BENGHAZI.lon * Math.PI / 180, 1.012);
  const facing = -Math.PI / 2 - BENGHAZI.lon * Math.PI / 180;
  const beacon = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(home.toArray()), 3)), new ShaderMaterial({
    uniforms: { time: dot.time, size: { value: 60 }, show: { value: 1 }, color: { value: new Color(WHITE) } }, transparent: true, depthWrite: false,
    vertexShader: 'uniform float size; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size; }',
    fragmentShader: `uniform float time, show; uniform vec3 color;
      void main() {
        float d = length(gl_PointCoord - .5) * 2., t = fract(time * .4);
        float a = smoothstep(.17, .11, d) + smoothstep(.05, .0, abs(d - .2 - t * .7)) * (1. - t);
        gl_FragColor = vec4(color, clamp(a, 0., 1.) * show);
      }`,
  }));
  beacon.frustumCulled = false;
  spin.add(beacon);

  /* Scroll position of every stop */
  let stops = [], width = 0, height = 0, dotSize = 1;
  function measure() {
    width = innerWidth;
    height = innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    dotSize = ratio * Math.max(1.6, height / 900 * 1.9);
    sky.pixel.value = ratio * 1.25;
    beacon.material.uniforms.size.value = ratio * 58;
    const end = Math.max(1, document.documentElement.scrollHeight - height);
    stops = STOPS[width > 800 ? 'wide' : 'narrow'].map(([selector, look]) => {
      const box = document.querySelector(selector).getBoundingClientRect();
      const at = selector === '#top' ? 0 : selector === '#contact' ? end : clamp(box.top + scrollY + Math.min(box.height, height) / 2 - height / 2, 0, end);
      return { at, look };
    });
    dirty = true;
  }

  const now = {};
  function look() {
    let i = 0;
    while (i < stops.length - 2 && scrollY > stops[i + 1].at) i++;
    const a = stops[i], b = stops[i + 1];
    const t = smooth(clamp(((scrollY - a.at) / Math.max(1, b.at - a.at) - .12) / .76));
    for (const key in a.look) now[key] = a.look[key] + (b.look[key] - a.look[key]) * t;
  }

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  if (!still) addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    pointer.x = event.clientX / width * 2 - 1;
    pointer.y = event.clientY / height * 2 - 1;
  }, { passive: true });

  const label = document.querySelector('#home-label');
  const point = new Vector3();
  let dirty = true, last = performance.now(), lastY = scrollY, speed = 0, slow = 0, frames = 0;

  function draw(delta) {
    look();
    const moving = !document.documentElement.classList.contains('is-paused');
    const jump = scrollY - lastY;
    lastY = scrollY;
    if (!still) {
      if (moving) dot.time.value += delta;
      dot.born.value = Math.min(1, dot.born.value + delta / 2.6);
      speed += (jump / Math.max(delta, .008) - speed) * Math.min(1, delta * 7);
      sky.stretch.value = Math.min(16, Math.abs(speed) / 260);
      sky.travel.value += jump * .012 + (moving ? delta * .5 : 0);
      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, delta * 3);
      pointer.sy += (pointer.y - pointer.sy) * Math.min(1, delta * 3);
    }
    const half = HALF * camera.aspect;
    globe.position.set(now.x * half, now.y * HALF, 0);
    globe.scale.setScalar(now.size * HALF);
    globe.rotation.set(now.tilt + pointer.sy * .06, 0, now.form * -.25);
    spin.rotation.y = facing + now.turn + pointer.sx * .12 + Math.sin(dot.time.value * .12) * .07;
    camera.position.x = pointer.sx * .22;
    camera.position.y = -pointer.sy * .16;
    camera.lookAt(0, 0, 0);

    const earth = 1 - smooth(clamp(now.form / .35));
    dot.form.value = now.form;
    dot.light.value = now.light;
    dot.size.value = dotSize * (1 + .45 * earth * clamp(now.size - .7));
    const solid = earth * smooth(clamp((dot.born.value - .55) / .45));
    body.visible = air.visible = solid > .01;
    body.scale.setScalar(Math.max(.001, .6 + solid * .4));
    air.material.uniforms.show.value = solid * now.light;
    beacon.material.uniforms.show.value = solid * now.light;

    /* The name "Benghazi" follows its light while the whole globe is in view */
    spin.updateWorldMatrix(true, false);
    point.copy(home).applyMatrix4(spin.matrixWorld).project(camera);
    const show = width > 1000 && solid > .95 && now.size < 1 && now.light > .8;
    label.style.opacity = show ? 1 : 0;
    if (show) label.style.transform = `translate(${((point.x + 1) / 2 * width).toFixed(1)}px, ${((1 - point.y) / 2 * height).toFixed(1)}px)`;

    renderer.render(scene, camera);
  }

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) { last = performance.now(); return; }
    const time = performance.now(), delta = Math.min(.1, (time - last) / 1000);
    last = time;
    if (still && !dirty && scrollY === lastY) return;
    dirty = false;
    draw(delta);
    /* On a slow device, draw fewer pixels */
    if (still || ratio <= .75) return;
    frames++;
    if (delta > .026) slow++;
    if (frames === 90) {
      if (slow > 45) { ratio = Math.max(.75, ratio * .75); measure(); }
      frames = slow = 0;
    }
  }

  let timer;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(measure, 120); }).observe(document.body);
  addEventListener('resize', () => { if (innerWidth !== width) measure(); });
  canvas.addEventListener('webglcontextlost', () => { canvas.style.visibility = 'hidden'; });
  measure();
  canvas.classList.add('is-on');
  frame();
}

start();
