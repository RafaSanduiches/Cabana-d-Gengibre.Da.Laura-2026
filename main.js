var THREE = window.THREE;
const CALENDARIO = window.CALENDARIO;
const FOTOS_PERMANENTES = window.FOTOS_PERMANENTES;
const RETRATO_PERMANENTE = window.RETRATO_PERMANENTE;
const STORAGE_KEY = window.STORAGE_KEY;
const ANSWER_STORAGE_KEY = `${STORAGE_KEY}-respostas-v1`;
const PHOTO_ASSETS = window.PHOTO_ASSETS || {};
const SHARED_STATE_ENDPOINT = '/api/state';
const SHARED_STATE_ENABLED = window.SHARED_API_ENABLED === true;

for (const item of CALENDARIO) {
  for (const photo of item.photos || []) photo.src = PHOTO_ASSETS[photo.src] || photo.src;
}
for (const photo of [...FOTOS_PERMANENTES, RETRATO_PERMANENTE]) {
  photo.src = PHOTO_ASSETS[photo.src] || photo.src;
}
const OrbitControls = class {
  constructor(camera, element) {
    this.object = camera;
    this.baseFov = camera.fov;
    this.maxZoomOutFov = 64;
    this.domElement = element;
    this.target = new THREE.Vector3();
    this.enabled = true;
    this.enableDamping = true;
    this.dampingFactor = 0.055;
    this.enablePan = false;
    this.minPolarAngle = 0;
    this.maxPolarAngle = Math.PI;
    this.minDistance = 0;
    this.maxDistance = Infinity;
    this.deltaTheta = 0;
    this.deltaPhi = 0;
    this.radiusScale = 1;
    this.pointerId = null;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.spherical = new THREE.Spherical();
    this.offset = new THREE.Vector3();
    this.domElement.style.touchAction = 'none';
    this.domElement.addEventListener('pointerdown', (event) => this.onPointerDown(event));
    this.domElement.addEventListener('wheel', (event) => this.onWheel(event), { passive: false });
    window.addEventListener('pointermove', (event) => this.onPointerMove(event));
    window.addEventListener('pointerup', (event) => this.onPointerUp(event));
    window.addEventListener('pointercancel', (event) => this.onPointerUp(event));
  }

  onPointerDown(event) {
    if (!this.enabled || event.button !== 0) return;
    this.dragging = true;
    this.pointerId = event.pointerId;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    try { this.domElement.setPointerCapture(event.pointerId); } catch { /* Captura opcional. */ }
  }

  onPointerMove(event) {
    if (!this.enabled || !this.dragging || event.pointerId !== this.pointerId) return;
    const height = Math.max(1, this.domElement.clientHeight);
    this.deltaTheta -= (event.clientX - this.lastX) * (2 * Math.PI / height);
    this.deltaPhi -= (event.clientY - this.lastY) * (2 * Math.PI / height);
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  }

  onPointerUp(event) {
    if (event.pointerId !== this.pointerId) return;
    this.dragging = false;
    this.pointerId = null;
  }

  onWheel(event) {
    if (!this.enabled) return;
    event.preventDefault();
    const zoomingOut = event.deltaY > 0;
    const distance = this.object.position.distanceTo(this.target);
    let updateFov = false;
    if (zoomingOut && distance >= this.maxDistance - 0.03) {
      this.object.fov = Math.min(this.maxZoomOutFov, this.object.fov + 2.5);
      updateFov = true;
    } else if (!zoomingOut && this.object.fov > this.baseFov) {
      this.object.fov = Math.max(this.baseFov, this.object.fov - 2.5);
      updateFov = true;
    } else if (zoomingOut) {
      this.radiusScale *= 1 / 0.88;
    } else if (distance > this.minDistance + 0.03) {
      this.radiusScale *= 0.88;
    }
    if (updateFov) this.object.updateProjectionMatrix();
  }

  update() {
    this.offset.copy(this.object.position).sub(this.target);
    this.spherical.setFromVector3(this.offset);
    const damping = this.enableDamping ? this.dampingFactor : 1;
    this.spherical.theta += this.deltaTheta * damping;
    this.spherical.phi += this.deltaPhi * damping;
    this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi, this.minPolarAngle, this.maxPolarAngle);
    this.spherical.makeSafe();
    this.spherical.radius = THREE.MathUtils.clamp(this.spherical.radius * this.radiusScale, this.minDistance, this.maxDistance);
    this.radiusScale = 1;
    this.offset.setFromSpherical(this.spherical);
    this.object.position.copy(this.target).add(this.offset);
    this.object.lookAt(this.target);
    if (this.enableDamping) {
      this.deltaTheta *= 1 - this.dampingFactor;
      this.deltaPhi *= 1 - this.dampingFactor;
    } else {
      this.deltaTheta = 0;
      this.deltaPhi = 0;
    }
  }
};

const MODO_TESTE_DESBLOQUEAR_TUDO = false;
const DEBUG = MODO_TESTE_DESBLOQUEAR_TUDO;
const LOVE_HEART_UNLOCK_DATE = new Date(2026, 11, 25);
const isLoveHeartUnlocked = () => DEBUG || new Date() >= LOVE_HEART_UNLOCK_DATE;
const $ = (selector) => document.querySelector(selector);
const canvas = $('#scene');
const experience = $('#experience');
const music = $('#music');
const opened = SHARED_STATE_ENABLED ? new Set() : loadOpenedGifts();
const answers = SHARED_STATE_ENABLED ? {} : loadAnswers();
let isDecember = new Date().getMonth() === 11;
let calendarDay = isDecember ? new Date().getDate() : 0;
let unlockedThrough = DEBUG ? 25 : Math.min(25, calendarDay);

let renderer;
if (THREE) {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    startExperience();
  } catch (error) {
    $('#webgl-message').hidden = false;
    console.error('A aplicação não conseguiu iniciar a cena 3D.', error);
    startFallbackExperience();
  }
} else {
  console.warn('Three.js não carregou. A abrir o modo de compatibilidade da cabana.');
  startFallbackExperience();
}

function startFallbackExperience() {
  let fallbackCanvas = canvas;
  let context = fallbackCanvas.getContext('2d');
  if (!context) {
    fallbackCanvas = canvas.cloneNode(false);
    canvas.replaceWith(fallbackCanvas);
    context = fallbackCanvas.getContext('2d');
  }
  if (!context) {
    $('#webgl-message').hidden = false;
    return;
  }
  $('#webgl-message').hidden = true;
  experience.classList.add('is-fallback');
  const music = $('#music');
  let room = 'outside';
  let width = 0;
  let height = 0;
  let dpr = 1;
  let started = false;
  let lastTime = 0;
  const flakes = Array.from({ length: 95 }, () => ({ x: Math.random(), y: Math.random(), speed: 0.025 + Math.random() * 0.09, size: 0.7 + Math.random() * 1.8 }));

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    width = window.innerWidth;
    height = window.innerHeight;
    fallbackCanvas.width = width * dpr;
    fallbackCanvas.height = height * dpr;
    fallbackCanvas.style.width = `${width}px`;
    fallbackCanvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setRoom(nextRoom) {
    room = nextRoom;
    const inside = room === 'inside';
    experience.classList.toggle('is-inside', inside);
    $('#welcome-panel').classList.toggle('is-hidden', inside);
    $('#leave-button').hidden = !inside;
    $('#interior-hint').classList.toggle('is-visible', inside);
    $('#day-status').textContent = inside ? '25 pequenas surpresas' : 'A cabana está à tua espera';
  }

  function startAudio() {
    if (started) return;
    started = true;
    music.volume = Number($('#music-volume').value);
    music.play().then(updateTrack).catch(() => {
      $('#track-state').textContent = 'carrega para ouvir';
    });
  }

  function updateTrack() {
    const playing = !music.paused;
    $('#music-toggle').classList.toggle('is-playing', playing);
    $('#music-toggle').setAttribute('aria-label', playing ? 'Pausar música' : 'Reproduzir música');
    $('#track-state').textContent = playing ? 'a tocar para nós' : 'em pausa';
  }

  function enter() { setRoom('inside'); startAudio(); }
  function exit() { setRoom('outside'); }

  $('#enter-button').addEventListener('click', enter);
  $('#leave-button').addEventListener('click', exit);
  $('#music-volume').addEventListener('input', (event) => { music.volume = Number(event.currentTarget.value); });
  $('#music-toggle').addEventListener('click', () => {
    if (!started) { startAudio(); return; }
    if (music.paused) music.play().then(updateTrack).catch(() => {});
    else music.pause();
    updateTrack();
  });
  window.addEventListener('pointerdown', (event) => {
    if (!event.target.closest?.('#music-toggle')) startAudio();
  }, { once: true });
  fallbackCanvas.addEventListener('pointermove', (event) => {
    const door = getDoorBounds();
    const overDoor = room === 'outside' && event.clientX >= door.x && event.clientX <= door.x + door.w && event.clientY >= door.y && event.clientY <= door.y + door.h;
    canvas.style.cursor = overDoor ? 'pointer' : 'default';
  });
  fallbackCanvas.addEventListener('click', (event) => {
    if (room !== 'outside') return;
    const door = getDoorBounds();
    if (event.clientX >= door.x && event.clientX <= door.x + door.w && event.clientY >= door.y && event.clientY <= door.y + door.h) enter();
  });
  window.addEventListener('resize', resize);
  resize();
  setRoom('outside');
  draw(0);

  function getDoorBounds() {
    const cabinWidth = Math.min(470, width * 0.54);
    const wallHeight = Math.min(235, height * 0.36);
    const baseY = height * 0.76;
    const centerX = width * 0.68;
    return { x: centerX - cabinWidth * 0.12, y: baseY - wallHeight * 0.57, w: cabinWidth * 0.22, h: wallHeight * 0.57 };
  }

  function draw(time) {
    const delta = Math.min(0.06, Math.max(0, (time - lastTime) / 1000));
    lastTime = time;
    context.clearRect(0, 0, width, height);
    if (room === 'outside') drawOutside(time, delta);
    else drawInside(time);
    requestAnimationFrame(draw);
  }

  function drawOutside(time, delta) {
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#101f34');
    sky.addColorStop(0.62, '#536d82');
    sky.addColorStop(1, '#dbe6ea');
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(255,244,218,.82)';
    context.beginPath(); context.arc(width * 0.78, height * 0.2, 34, 0, Math.PI * 2); context.fill();
    context.fillStyle = 'rgba(255,244,218,.15)';
    context.beginPath(); context.arc(width * 0.78, height * 0.2, 54, 0, Math.PI * 2); context.fill();
    drawStars();
    context.fillStyle = '#d7e2e8';
    context.beginPath(); context.moveTo(0, height * 0.69); context.quadraticCurveTo(width * 0.22, height * 0.48, width * 0.43, height * 0.69); context.quadraticCurveTo(width * 0.7, height * 0.47, width, height * 0.69); context.lineTo(width, height); context.lineTo(0, height); context.fill();
    drawPine(width * 0.12, height * 0.66, 0.62);
    drawPine(width * 0.28, height * 0.7, 0.46);
    drawPine(width * 0.9, height * 0.66, 0.64);
    drawPine(width * 0.98, height * 0.72, 0.42);
    drawCabin(time);
    for (const flake of flakes) {
      flake.y += flake.speed * delta;
      flake.x += Math.sin(time * 0.0005 + flake.y * 8) * delta * 0.025;
      if (flake.y > 1.03) { flake.y = -0.02; flake.x = Math.random(); }
      context.globalAlpha = 0.35 + flake.size * 0.2;
      context.fillStyle = '#fff';
      context.beginPath(); context.arc(flake.x * width, flake.y * height, flake.size, 0, Math.PI * 2); context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawCabin(time) {
    const cabinWidth = Math.min(470, width * 0.54);
    const wallHeight = Math.min(235, height * 0.36);
    const roofHeight = Math.min(160, height * 0.25);
    const baseY = height * 0.76;
    const centerX = width * 0.68;
    const left = centerX - cabinWidth / 2;
    const right = centerX + cabinWidth / 2;
    const top = baseY - wallHeight;
    context.fillStyle = '#684a37';
    context.fillRect(left, top, cabinWidth, wallHeight);
    context.strokeStyle = 'rgba(238,204,157,.19)'; context.lineWidth = 2;
    for (let y = top + 22; y < baseY; y += 30) { context.beginPath(); context.moveTo(left, y); context.lineTo(right, y); context.stroke(); }
    context.fillStyle = '#332d31';
    context.beginPath(); context.moveTo(left - 40, top + 7); context.lineTo(centerX, top - roofHeight); context.lineTo(right + 40, top + 7); context.closePath(); context.fill();
    context.strokeStyle = '#f6f1e7'; context.lineWidth = 11; context.lineCap = 'round';
    context.beginPath(); context.moveTo(left - 34, top + 2); context.lineTo(centerX, top - roofHeight + 4); context.lineTo(right + 34, top + 2); context.stroke();
    context.fillStyle = '#ffb754';
    for (const x of [left + cabinWidth * 0.22, right - cabinWidth * 0.22]) {
      context.shadowColor = '#ffb754'; context.shadowBlur = 28;
      context.fillRect(x - 26, top + wallHeight * 0.35, 52, 61);
      context.shadowBlur = 0;
      context.strokeStyle = '#f3d9aa'; context.lineWidth = 3; context.strokeRect(x - 26, top + wallHeight * 0.35, 52, 61);
      context.beginPath(); context.moveTo(x, top + wallHeight * 0.35); context.lineTo(x, top + wallHeight * 0.35 + 61); context.stroke();
    }
    const door = getDoorBounds();
    context.fillStyle = 'rgba(255,194,105,.24)';
    context.beginPath(); context.ellipse(door.x + door.w / 2, baseY - 5, door.w * 1.5, 28, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#3a302f'; context.fillRect(door.x, door.y, door.w, door.h);
    context.fillStyle = '#c28d5a'; context.fillRect(door.x + 5, door.y + 5, door.w - 10, door.h - 5);
    context.fillStyle = '#f4d28c'; context.beginPath(); context.arc(door.x + door.w * 0.78, door.y + door.h * 0.53, 4, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#7b5641'; context.fillRect(right - cabinWidth * 0.17, top - roofHeight * 0.58, 38, 73);
    context.fillStyle = '#f6f1e7'; context.fillRect(right - cabinWidth * 0.18, top - roofHeight * 0.58 - 8, 42, 12);
    context.fillStyle = 'rgba(245,248,250,.55)';
    for (let i = 0; i < 7; i++) {
      const puff = (time * 0.018 + i * 19) % 70;
      context.beginPath(); context.arc(right - cabinWidth * 0.16 + Math.sin(time * 0.0005 + i) * 9, top - roofHeight * 0.58 - puff, 5 + i * 0.4, 0, Math.PI * 2); context.fill();
    }
    context.fillStyle = '#f7f2e7'; context.fillRect(left - 12, baseY - 9, cabinWidth + 24, 14);
  }

  function drawPine(x, base, scale) {
    context.fillStyle = '#3f372f'; context.fillRect(x - 5 * scale, base - 34 * scale, 10 * scale, 34 * scale);
    for (let layer = 0; layer < 3; layer++) {
      const y = base - (34 + layer * 34) * scale;
      context.fillStyle = layer % 2 ? '#294940' : '#35584d';
      context.beginPath(); context.moveTo(x, y - 70 * scale); context.lineTo(x - 34 * scale, y + 8 * scale); context.lineTo(x + 34 * scale, y + 8 * scale); context.closePath(); context.fill();
      context.strokeStyle = 'rgba(248,250,247,.7)'; context.lineWidth = 4 * scale;
      context.beginPath(); context.moveTo(x - 27 * scale, y + 2 * scale); context.lineTo(x, y - 58 * scale); context.lineTo(x + 27 * scale, y + 2 * scale); context.stroke();
    }
  }

  function drawStars() {
    context.fillStyle = 'rgba(255,245,219,.75)';
    for (let i = 0; i < 38; i++) {
      const x = ((i * 197 + 31) % 997) / 997 * width;
      const y = ((i * 89 + 12) % 480) / 480 * height * 0.58;
      context.globalAlpha = 0.35 + (i % 5) * 0.12;
      context.fillRect(x, y, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
    }
    context.globalAlpha = 1;
  }

  function drawInside(time) {
    const wall = context.createLinearGradient(0, 0, width, height);
    wall.addColorStop(0, '#392c28'); wall.addColorStop(1, '#72503a');
    context.fillStyle = wall; context.fillRect(0, 0, width, height);
    context.strokeStyle = 'rgba(245,206,151,.17)'; context.lineWidth = 2;
    for (let y = 40; y < height * 0.76; y += 52) { context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke(); }
    context.fillStyle = '#59402f'; context.fillRect(0, height * 0.76, width, height * 0.24);
    context.fillStyle = '#352b29'; context.fillRect(width * 0.12, height * 0.4, width * 0.17, height * 0.3);
    context.fillStyle = '#b94f32'; context.fillRect(width * 0.1, height * 0.38, width * 0.21, 20);
    const flicker = 0.8 + Math.sin(time * 0.006) * 0.12;
    context.shadowColor = '#ff7b37'; context.shadowBlur = 42;
    context.fillStyle = '#ff933c'; context.beginPath(); context.ellipse(width * 0.205, height * 0.63, width * 0.045, height * 0.09 * flicker, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#ffe29a'; context.beginPath(); context.ellipse(width * 0.205, height * 0.64, width * 0.018, height * 0.055 * flicker, 0, 0, Math.PI * 2); context.fill(); context.shadowBlur = 0;
    const cx = width * 0.53; const base = height * 0.78; const treeHeight = Math.min(height * 0.56, 410);
    context.fillStyle = '#815635'; context.fillRect(cx - 16, base - 25, 32, 38);
    for (let layer = 0; layer < 4; layer++) {
      const y = base - treeHeight * (0.18 + layer * 0.19);
      const half = treeHeight * (0.19 - layer * 0.025);
      context.fillStyle = layer % 2 ? '#17634d' : '#1f7557';
      context.beginPath(); context.moveTo(cx, y - treeHeight * 0.34); context.lineTo(cx - half, y + treeHeight * 0.22); context.lineTo(cx + half, y + treeHeight * 0.22); context.closePath(); context.fill();
    }
    context.fillStyle = '#ffdc80'; context.shadowColor = '#ffd36e'; context.shadowBlur = 20;
    context.beginPath(); context.moveTo(cx, base - treeHeight - 22); context.lineTo(cx + 13, base - treeHeight + 1); context.lineTo(cx, base - treeHeight + 24); context.lineTo(cx - 13, base - treeHeight + 1); context.closePath(); context.fill(); context.shadowBlur = 0;
    for (let i = 0; i < 25; i++) {
      const angle = i / 25 * Math.PI * 2; const r = Math.min(width * 0.26, 220);
      const x = cx + Math.cos(angle) * r; const y = base - 22 + Math.sin(angle) * 17;
      context.fillStyle = ['#b74646', '#337767', '#d2a955', '#6e5a84'][i % 4]; context.fillRect(x - 15, y - 20, 30, 25);
      context.fillStyle = '#f6dc9c'; context.fillRect(x - 2, y - 20, 4, 25); context.fillRect(x - 15, y - 8, 30, 4);
      context.fillStyle = 'rgba(255,247,233,.8)'; context.font = '12px Georgia'; context.textAlign = 'center'; context.fillText(String(i + 1), x, y - 26);
    }
  }
}

function startExperience() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#15263b');
  scene.fog = new THREE.Fog('#24384a', 24, 78);
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 150);
  camera.position.set(12.7, 7.6, 15.5);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minPolarAngle = 0.56;
  controls.maxPolarAngle = Math.PI / 2.04;
  controls.minDistance = 2.3;
  controls.maxDistance = 3.9;
  controls.target.set(2.7, 2.8, 0);
  camera.lookAt(controls.target);

  const outside = new THREE.Group();
  const inside = new THREE.Group();
  inside.position.x = 2.7;
  scene.add(outside, inside);
  inside.visible = false;

  scene.add(new THREE.HemisphereLight('#d8efff', '#293342', 1.45));
  const moon = new THREE.DirectionalLight('#c7ddff', 1.6);
  moon.position.set(-11, 18, 8);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -18;
  moon.shadow.camera.right = 18;
  moon.shadow.camera.top = 18;
  moon.shadow.camera.bottom = -18;
  scene.add(moon);

  const textureLoader = new THREE.TextureLoader();
  textureLoader.crossOrigin = undefined;
  const interactive = [];
  const snow = buildOutside(outside);
  const chimneySmoke = buildChimneySmoke(outside);
  const door = buildCabinExterior(outside, interactive);
  const indoorFx = buildInterior(inside, textureLoader, interactive, unlockedThrough, isLoveHeartUnlocked());
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(10, 10);
  const clock = new THREE.Clock();

  let roomState = 'outside';
  let transitioning = false;
  let hoverRoot = null;
  let transitionData = null;
  let doorAngle = 0;
  let doorTargetAngle = -0.35;
  let fireNoise = null;
  let chimneyNoise = null;
  let audioContext = null;
  let audioStarted = false;
  let toastTimer;
  let giftOpeningTimer = null;
  let activeGiftOpening = null;
  let sharedSyncBusy = false;
  let sharedWritesPending = 0;
  let sharedSyncErrorShown = false;

  updateDayStatus();
  updateChimneyState();
  window.setInterval(refreshCalendarClock, 60_000);

  $('#enter-button').addEventListener('click', () => enterCabin());
  $('#leave-button').addEventListener('click', () => leaveCabin());
  $('#music-toggle').addEventListener('click', toggleMusic);
  $('#music-volume').addEventListener('input', (event) => {
    music.volume = Number(event.currentTarget.value);
  });
  $('#modal-close').addEventListener('click', closeModal);
  $('#modal-backdrop').addEventListener('click', (event) => {
    if (event.target === $('#modal-backdrop')) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeModal();
  });

  window.addEventListener('pointerdown', (event) => {
    if (!event.target.closest?.('#music-toggle')) startAudioOnce();
  }, { once: true });
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerleave', clearHover);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('resize', onResize);

  animate();
  if (SHARED_STATE_ENABLED) {
    syncSharedState();
    window.setInterval(syncSharedState, 3500);
  }

  async function syncSharedState() {
    if (sharedSyncBusy || sharedWritesPending) return;
    sharedSyncBusy = true;
    try {
      const response = await fetch(SHARED_STATE_ENDPOINT, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Leitura partilhada falhou (${response.status}).`);
      const state = await response.json() || {};
      const giftDays = new Set(CALENDARIO.map((gift) => String(gift.day)));
      const questionDays = new Set(CALENDARIO.filter((gift) => gift.type === 'Pergunta').map((gift) => String(gift.day)));
      const nextOpened = new Set(Object.entries(state.opened || {})
        .filter(([day, value]) => giftDays.has(day) && value === true)
        .map(([day]) => Number(day)));
      const nextAnswers = Object.fromEntries(Object.entries(state.answers || {})
        .filter(([day, answer]) => questionDays.has(day) && typeof answer === 'string')
        .map(([day, answer]) => [day, answer.slice(0, 500)]));

      const openedChanged = opened.size !== nextOpened.size || [...opened].some((day) => !nextOpened.has(day));
      const answerDays = new Set([...Object.keys(answers), ...Object.keys(nextAnswers)]);
      const changedAnswers = [...answerDays].filter((day) => answers[day] !== nextAnswers[day]);
      opened.clear();
      nextOpened.forEach((day) => opened.add(day));
      for (const day of answerDays) {
        if (nextAnswers[day] === undefined) delete answers[day];
        else answers[day] = nextAnswers[day];
      }

      if (openedChanged) {
        refreshOpenedGifts();
        updateChimneyState();
      }
      for (const day of changedAnswers) {
        const answer = answers[day] || '';
        const paper = interactive.find((root) => root.userData.kind === 'answer-paper' && String(root.userData.day) === day);
        if (answer) paper?.userData.setAnswer(answer);
        else if (paper) paper.visible = false;
        refreshVisibleAnswer(day, answer);
      }
      sharedSyncErrorShown = false;
    } catch (error) {
      console.warn('Não foi possível sincronizar o estado partilhado.', error);
      if (!sharedSyncErrorShown) {
        showToast('Sem ligação à memória partilhada. As alterações não serão guardadas até a ligação voltar.');
        sharedSyncErrorShown = true;
      }
    } finally {
      sharedSyncBusy = false;
    }
  }

  async function writeSharedValue(path, value) {
    sharedWritesPending += 1;
    try {
      const response = await fetch(SHARED_STATE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, value })
      });
      if (!response.ok) throw new Error(`Escrita partilhada falhou (${response.status}).`);
      await response.json();
    } finally {
      sharedWritesPending -= 1;
    }
  }

  async function persistOpenedGift(day) {
    if (!SHARED_STATE_ENABLED) {
      opened.add(day);
      saveOpenedGifts();
      return true;
    }
    try {
      await writeSharedValue(`opened/${day}`, true);
      opened.add(day);
      return true;
    } catch (error) {
      console.warn('Não foi possível guardar a abertura partilhada.', error);
      return false;
    }
  }

  async function persistAnswer(day, answer) {
    if (!SHARED_STATE_ENABLED) return saveAnswers();
    try {
      await writeSharedValue(`answers/${day}`, answer);
      return true;
    } catch (error) {
      console.warn('Não foi possível guardar a resposta partilhada.', error);
      return false;
    }
  }

  function refreshVisibleAnswer(day, answer) {
    const form = $('#modal-copy').querySelector(`.answer-form[data-day="${day}"]`);
    if (!form) return;
    const textarea = form.querySelector('textarea[name="answer"]');
    if (document.activeElement !== textarea) textarea.value = answer;
    let saved = $('#modal-copy').querySelector('.answer-on-wall');
    if (answer && !saved) {
      saved = document.createElement('section');
      saved.className = 'answer-on-wall';
      saved.setAttribute('aria-label', 'Resposta guardada na parede');
      saved.innerHTML = '<span>no papel da parede</span><p></p>';
      form.before(saved);
    }
    if (saved) {
      if (answer) saved.querySelector('p').textContent = answer;
      else saved.remove();
    }
    const feedback = form.querySelector('.answer-feedback');
    if (feedback && answer) feedback.textContent = 'Resposta partilhada atualizada. Quem abrir a ligação verá este texto na parede.';
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  function onPointerMove(event) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    if (!transitioning) updateHover();
  }

  function onPointerDown(event) {
    if (transitioning || $('#modal-backdrop').classList.contains('is-open')) return;
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(interactiveForCurrentRoom(), true)[0];
    if (!hit) return;
    const root = findInteractiveRoot(hit.object);
    if (!root) return;
    if (root.userData.kind === 'gift') openGift(root.userData.day);
    if (root.userData.kind === 'poem-paper') openGift(root.userData.day);
    if (root.userData.kind === 'love-heart') showLoveMessage();
    if (root.userData.kind === 'photo') showPhoto(root.userData.photo, root.userData.day);
    if (root.userData.kind === 'answer-paper') {
      const question = CALENDARIO.find((item) => item.day === root.userData.day);
      if (question) {
        showQuestion(question);
      }
    }
    if (root.userData.kind === 'locked-frame') showToast(`Esta fotografia aparece quando abrires a prenda do dia ${root.userData.day}.`);
    if (root.userData.kind === 'door') enterCabin();
  }

  function updateHover() {
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(interactiveForCurrentRoom(), true)[0];
    const next = hit ? findInteractiveRoot(hit.object) : null;
    if (hoverRoot !== next) {
      setHoverState(hoverRoot, false);
      hoverRoot = next;
      setHoverState(hoverRoot, true);
    }
    renderer.domElement.style.cursor = next ? 'pointer' : 'grab';
  }

  function interactiveForCurrentRoom() {
    return interactive.filter((root) => roomState === 'outside'
      ? root.userData.kind === 'door'
      : root.userData.kind !== 'door'
        && root.userData.kind !== 'locked-love-heart'
        && (root.userData.kind !== 'answer-paper' || Boolean(root.userData.answer)));
  }

  function clearHover() {
    setHoverState(hoverRoot, false);
    hoverRoot = null;
    renderer.domElement.style.cursor = 'default';
  }

  function enterCabin() {
    if (roomState !== 'outside' || transitioning) return;
    startAudioOnce();
    doorTargetAngle = -0.82;
    const from = camera.position.clone();
    const fromTarget = controls.target.clone();
    const to = new THREE.Vector3(2.7, 2.05, 3.15);
    const toTarget = new THREE.Vector3(2.7, 1.58, 0);
    beginTransition(from, fromTarget, to, toTarget, 'inside');
  }

  function leaveCabin() {
    if (roomState !== 'inside' || transitioning) return;
    const from = camera.position.clone();
    const fromTarget = controls.target.clone();
    const to = new THREE.Vector3(12.7, 7.6, 15.5);
    const toTarget = new THREE.Vector3(2.7, 2.8, 0);
    beginTransition(from, fromTarget, to, toTarget, 'outside');
  }

  function beginTransition(from, fromTarget, to, toTarget, destination) {
    transitioning = true;
    controls.enabled = false;
    transitionData = {
      start: performance.now(),
      duration: 1900,
      from,
      fromTarget,
      to,
      toTarget,
      fromFov: camera.fov,
      toFov: destination === 'outside' ? controls.baseFov : camera.fov,
      destination,
      swapped: false
    };
  }

  function advanceTransition(now) {
    if (!transitionData) return;
    const data = transitionData;
    const progress = THREE.MathUtils.clamp((now - data.start) / data.duration, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    camera.position.lerpVectors(data.from, data.to, eased);
    const nextFov = data.fromFov + (data.toFov - data.fromFov) * eased;
    if (Math.abs(camera.fov - nextFov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    const target = new THREE.Vector3().lerpVectors(data.fromTarget, data.toTarget, eased);
    camera.lookAt(target);
    controls.target.copy(target);
    if (!data.swapped && progress >= 0.48) {
      const goingInside = data.destination === 'inside';
      outside.visible = !goingInside;
      inside.visible = goingInside;
      roomState = data.destination;
      data.swapped = true;
      experience.classList.toggle('is-inside', goingInside);
      $('#welcome-panel').classList.toggle('is-hidden', goingInside);
      $('#leave-button').hidden = !goingInside;
      $('#interior-hint').classList.toggle('is-visible', goingInside);
      updateChimneyState();
      syncFireplaceSound();
    }
    if (progress === 1) {
      transitionData = null;
      transitioning = false;
      outside.visible = roomState === 'outside';
      inside.visible = roomState === 'inside';
      controls.enabled = roomState === 'inside';
      controls.target.set(2.7, roomState === 'inside' ? 1.58 : 2.8, 0);
      if (roomState === 'inside') controls.update();
      else camera.lookAt(controls.target);
      if (roomState === 'outside') doorTargetAngle = -0.35;
      clearHover();
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.04);
    const elapsed = clock.elapsedTime;
    if (transitionData) advanceTransition(performance.now());
    if (!transitioning && roomState === 'inside') controls.update();
    doorAngle = THREE.MathUtils.damp(doorAngle, doorTargetAngle, 2.5, delta);
    door.rotation.y = doorAngle;
    for (const root of interactive) {
      if (root.userData.kind === 'gift') {
        root.userData.lid.rotation.x = THREE.MathUtils.damp(root.userData.lid.rotation.x, root.userData.lidTargetRotation, 5.5, delta);
      }
    }
    updateSnow(snow, delta);
    updateSmoke(chimneySmoke, delta, roomState === 'outside' && hasUnopenedUnlockedGifts());
    indoorFx.update(elapsed, roomState === 'inside');
    renderer.render(scene, camera);
  }

  function openGift(day) {
    const item = CALENDARIO.find((gift) => gift.day === day);
    if (!item) return;
    if (day > unlockedThrough) {
      showToast(`Calma, curiosa! Esta prenda só abre no dia ${day} de dezembro.`);
      return;
    }
    if (opened.has(day)) {
      showGift(item);
      return;
    }
    activeGiftOpening = { day, stage: 'question', progress: 0 };
    showGiftOpening(item);
  }

  function showGiftOpening(item, confirmed = false) {
    const modalCopy = $('#modal-copy');
    const dayLabel = String(item.day).padStart(2, '0');
    const isConfirmed = confirmed || activeGiftOpening?.stage === 'opening';
    const requiredTaps = item.day === 25 ? 2003 : 3;
    const openingCopy = item.day === 25
      ? 'A fita está bem apertada. Clica 2003 vezes para abrir a prenda.'
      : 'A fita está apertada. Clica três vezes para abrir a caixa.';
    $('#gift-modal').classList.add('is-gift-opening');
    modalCopy.innerHTML = `
      <section class="gift-opening${isConfirmed ? ' is-confirmed' : ''}" data-day="${item.day}">
        <p class="modal-eyebrow">uma pequena surpresa para ti</p>
        <div class="modal-day-mark">${dayLabel}</div>
        <div class="big-present" aria-hidden="true">
          <div class="big-present-box"><span class="big-present-ribbon"></span></div>
          <div class="big-present-lid"><span class="big-present-lid-ribbon"></span></div>
          <span class="big-present-bow big-present-bow-left"></span>
          <span class="big-present-bow big-present-bow-right"></span>
          <span class="big-present-bow-knot"></span>
        </div>
        <p class="modal-category category-${escapeHtml(item.type.toLowerCase())}">${escapeHtml(item.type)}</p>
        <h2 class="gift-opening-title" id="modal-title">${isConfirmed ? 'Vamos abrir juntos?' : `Queres abrir a prenda do dia ${item.day}?`}</h2>
        <p class="gift-opening-copy">${isConfirmed ? openingCopy : 'A prenda está mesmo à tua frente. Abre-a agora?'}</p>
        ${isConfirmed ? `<div class="gift-opening-progress" aria-label="Progresso da abertura"><span></span><span></span><span></span></div><p class="gift-opening-count" aria-live="polite">0 de ${requiredTaps} cliques</p>` : ''}
        <button class="answer-save gift-opening-button" type="button" data-gift-opening-action="${isConfirmed ? 'tap' : 'start'}">${isConfirmed ? `Puxar a fita · 1/${requiredTaps}` : 'Sim, quero abrir'} <span aria-hidden="true">↗</span></button>
      </section>`;
    openModal();
  }

  function advanceGiftOpening(item) {
    const opening = $('#modal-copy .gift-opening');
    if (!opening) return;
    const step = activeGiftOpening.progress;
    const requiredTaps = item.day === 25 ? 2003 : 3;
    opening.classList.remove('tap-one', 'tap-two');
    void opening.offsetWidth;
    opening.classList.add(step % 2 ? 'tap-one' : 'tap-two');
    const copy = opening.querySelector('.gift-opening-copy');
    const count = opening.querySelector('.gift-opening-count');
    const button = opening.querySelector('.gift-opening-button');
    const lights = opening.querySelectorAll('.gift-opening-progress span');
    const progress = step / requiredTaps;
    lights.forEach((light, index) => light.classList.toggle('is-lit', progress >= (index + 1) / lights.length));
    count.textContent = `${step} de ${requiredTaps} cliques`;

    if (step < requiredTaps) {
      if (item.day === 25) {
        const remaining = requiredTaps - step;
        copy.textContent = remaining === 1
          ? 'Só falta 1 clique para soltar a fita.'
          : `Ainda faltam ${remaining} cliques para soltar a fita.`;
        button.innerHTML = `Continuar · ${step + 1}/${requiredTaps} <span aria-hidden="true">↗</span>`;
      } else {
        copy.textContent = step === 1
          ? 'A fita começou a soltar… mais dois cliques.'
          : 'Quase! Só falta mais um clique para abrir.';
        button.innerHTML = step === 1 ? 'Continuar · 2/3 <span aria-hidden="true">↗</span>' : 'Último clique · 3/3 <span aria-hidden="true">↗</span>';
      }
      return;
    }

    activeGiftOpening.stage = 'revealing';
    opening.classList.add('is-opening');
    opening.querySelector('.gift-opening-title').textContent = 'A surpresa está a abrir…';
    copy.textContent = 'Mais um instante, só para ti.';
    button.disabled = true;
    button.textContent = 'A abrir…';
    giftOpeningTimer = window.setTimeout(async () => {
      giftOpeningTimer = null;
      if (!activeGiftOpening || activeGiftOpening.day !== item.day) return;
      const saved = await persistOpenedGift(item.day);
      if (!activeGiftOpening || activeGiftOpening.day !== item.day) return;
      if (!saved) {
        opening.querySelector('.gift-opening-title').textContent = 'A ligação falhou';
        copy.textContent = 'Tenta guardar a abertura outra vez quando a ligação voltar.';
        button.disabled = false;
        button.dataset.giftOpeningAction = 'retry-save';
        button.textContent = 'Tentar novamente';
        return;
      }
      activeGiftOpening = null;
      refreshOpenedGifts();
      updateChimneyState();
      showGift(item);
    }, 850);
  }

  function refreshOpenedGifts() {
    for (const root of interactive) {
      if (root.userData.kind === 'gift') {
        const isOpen = opened.has(root.userData.day);
        root.userData.setOpened(isOpen);
      }
      if (root.userData.kind === 'locked-frame') {
        const isOpen = opened.has(root.userData.day) && root.userData.day <= unlockedThrough;
        if (isOpen) revealFrame(root);
      }
    }
    const counter = $('#day-status');
    const availableGifts = CALENDARIO.filter((gift) => gift.day <= unlockedThrough);
    const available = availableGifts.length;
    const openedAvailable = availableGifts.filter((gift) => opened.has(gift.day)).length;
    counter.textContent = available
      ? `${isDecember ? `Dia ${Math.min(calendarDay, 25)} de dezembro` : 'Pré-visualização'} · ${openedAvailable} de ${available} abertas`
      : 'O calendário abre em dezembro';
  }

  function updateDayStatus() {
    refreshOpenedGifts();
  }

  function refreshCalendarClock() {
    const now = new Date();
    const nextIsDecember = now.getMonth() === 11;
    const nextDay = nextIsDecember ? now.getDate() : 0;
    const nextUnlocked = DEBUG ? 25 : Math.min(25, nextDay);
    indoorFx.updateLoveHeartUnlock(isLoveHeartUnlocked());
    if (nextUnlocked === unlockedThrough && nextIsDecember === isDecember) return;
    isDecember = nextIsDecember;
    calendarDay = nextDay;
    unlockedThrough = nextUnlocked;
    updateDayStatus();
    updateChimneyState();
  }

  function showGift(item) {
    $('#gift-modal').classList.remove('is-gift-opening');
    if (item.type === 'Pergunta') {
      showQuestion(item);
      return;
    }
    const modalCopy = $('#modal-copy');
    const category = item.type.toLowerCase();
    const dayLabel = String(item.day).padStart(2, '0');
    const content = item.type === 'Memória'
      ? `<p class="modal-text">${escapeHtml(item.content)}</p>`
      : `<p class="modal-message">${escapeHtml(item.content)}</p>`;
    const heading = item.title || `Dia ${item.day}`;
    const photos = item.photos?.length
      ? `<div class="memory-gallery">${item.photos.map((photo) => `<figure class="memory-photo"><img src="${photo.src}" alt="${escapeHtml(photo.title)}" /><figcaption>${escapeHtml(photo.title)}</figcaption></figure>`).join('')}</div>`
      : '';
    modalCopy.innerHTML = `
      <p class="modal-eyebrow">uma pequena surpresa para ti</p>
      <div class="modal-day-mark">${dayLabel}</div>
      <p class="modal-category category-${category}">${escapeHtml(item.type)}${item.date ? ` <span>· ${escapeHtml(item.date)}</span>` : ''}</p>
      <h2 id="modal-title">${escapeHtml(heading)}</h2>
      ${content}${photos}
      <p class="modal-signoff">com carinho <span aria-hidden="true">✦</span></p>`;
    openModal();
  }

  function showQuestion(item, justSaved = false) {
    $('#gift-modal').classList.remove('is-gift-opening');
    const answer = answers[item.day] || '';
    const modalCopy = $('#modal-copy');
    modalCopy.innerHTML = `
      <p class="modal-eyebrow">uma pequena pergunta para guardar</p>
      <div class="modal-day-mark">${String(item.day).padStart(2, '0')}</div>
      <p class="modal-category category-pergunta">Pergunta</p>
      <h2 id="modal-title">Dia ${item.day}</h2>
      <p class="modal-message">${escapeHtml(item.content)}</p>
      ${answer ? `<section class="answer-on-wall" aria-label="Resposta guardada na parede"><span>no papel da parede</span><p>${escapeHtml(answer)}</p></section>` : ''}
      <form class="answer-form" data-day="${item.day}">
        <label for="question-answer">${answer ? 'Podes alterar a tua resposta' : 'Escreve aqui a tua resposta'}</label>
        <textarea id="question-answer" name="answer" maxlength="500" required placeholder="Escreve com as tuas palavras…">${escapeHtml(answer)}</textarea>
        <button class="answer-save" type="submit">${answer ? 'Atualizar papel na parede' : 'Guardar resposta na parede'} <span aria-hidden="true">↗</span></button>
      <p class="answer-feedback" role="status">${justSaved ? 'Resposta guardada. O papel já está na parede.' : SHARED_STATE_ENABLED ? 'A resposta fica partilhada com quem abrir esta ligação e aparece no papel da cabana.' : 'A resposta fica guardada neste navegador e aparece no papel da cabana.'}</p>
      </form>
      <p class="modal-signoff">com carinho <span aria-hidden="true">✦</span></p>`;
    openModal();
  }

  $('#modal-copy').addEventListener('submit', async (event) => {
    const form = event.target.closest('.answer-form');
    if (!form) return;
    event.preventDefault();
    const day = Number(form.dataset.day);
    const answer = new FormData(form).get('answer').trim();
    if (!answer) return;
    const previousAnswer = answers[day];
    answers[day] = answer;
    if (!(await persistAnswer(day, answer))) {
      if (previousAnswer === undefined) delete answers[day];
      else answers[day] = previousAnswer;
      form.querySelector('.answer-feedback').textContent = SHARED_STATE_ENABLED
        ? 'Não foi possível guardar a resposta partilhada. Verifica a ligação e tenta novamente.'
        : 'Não foi possível guardar a resposta neste navegador.';
      return;
    }
    const answerPaper = interactive.find((root) => root.userData.kind === 'answer-paper' && root.userData.day === day);
    answerPaper?.userData.setAnswer(answer);
    const question = CALENDARIO.find((item) => item.day === day);
    if (question) showQuestion(question, true);
  });

  $('#modal-copy').addEventListener('click', (event) => {
    const button = event.target.closest('[data-gift-opening-action]');
    if (!button || !activeGiftOpening) return;
    const item = CALENDARIO.find((gift) => gift.day === activeGiftOpening.day);
    if (!item) return;
    if (button.dataset.giftOpeningAction === 'start') {
      activeGiftOpening.stage = 'opening';
      activeGiftOpening.progress = 0;
      showGiftOpening(item, true);
      return;
    }
    if (button.dataset.giftOpeningAction === 'retry-save' && activeGiftOpening.stage === 'revealing') {
      advanceGiftOpening(item);
      return;
    }
    if (button.dataset.giftOpeningAction !== 'tap' || activeGiftOpening.stage !== 'opening') return;

    activeGiftOpening.progress += 1;
    advanceGiftOpening(item);
  });

  function showPhoto(photo, day) {
    $('#gift-modal').classList.remove('is-gift-opening');
    const modalCopy = $('#modal-copy');
    const source = photo.src;
    modalCopy.innerHTML = `
      <p class="modal-eyebrow">guardado na parede</p>
      <h2 class="photo-modal-title" id="modal-title">${escapeHtml(photo.title)}</h2>
      <figure class="single-photo"><img src="${source}" alt="${escapeHtml(photo.title)}" /><figcaption>${escapeHtml(photo.description)}</figcaption></figure>
      ${day ? `<p class="photo-day-note">Recordação do dia ${day}</p>` : ''}
      <p class="modal-signoff">com carinho <span aria-hidden="true">✦</span></p>`;
    openModal();
  }

  function showLoveMessage() {
    $('#gift-modal').classList.remove('is-gift-opening');
    const message = 'Eu amo-te muito, e nós passaremos por todos os problemas, juntos, como um casal e lutaremos eternamente pelo nosso futuro.';
    $('#modal-copy').innerHTML = `
      <p class="modal-eyebrow">uma mensagem permanente</p>
      <p class="modal-category category-poema">com amor</p>
      <h2 id="modal-title">Para o nosso futuro</h2>
      <p class="modal-message">${escapeHtml(message)}</p>
      <p class="modal-signoff">Feito com amor por Rafael Teixeira <span aria-hidden="true">✦</span></p>`;
    openModal();
  }

  function openModal() {
    $('#modal-backdrop').classList.add('is-open');
    $('#modal-backdrop').setAttribute('aria-hidden', 'false');
    $('#modal-close').focus({ preventScroll: true });
  }

  function closeModal() {
    if (giftOpeningTimer) {
      window.clearTimeout(giftOpeningTimer);
      giftOpeningTimer = null;
    }
    activeGiftOpening = null;
    $('#gift-modal').classList.remove('is-gift-opening');
    $('#modal-backdrop').classList.remove('is-open');
    $('#modal-backdrop').setAttribute('aria-hidden', 'true');
  }

  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3300);
  }

  function updateChimneyState() {
    const hasPending = hasUnopenedUnlockedGifts();
    chimneySmoke.material.opacity = hasPending ? 0.55 : 0;
    setNoiseLevel(chimneyNoise, hasPending && roomState === 'outside' ? 0.025 : 0);
  }

  function hasUnopenedUnlockedGifts() {
    return CALENDARIO.some((gift) => gift.day <= unlockedThrough && !opened.has(gift.day));
  }

  function syncFireplaceSound() {
    setNoiseLevel(fireNoise, roomState === 'inside' ? 0.075 : 0);
    setNoiseLevel(chimneyNoise, roomState === 'outside' && hasUnopenedUnlockedGifts() ? 0.025 : 0);
  }

  function startAudioOnce() {
    if (audioStarted) return;
    audioStarted = true;
    music.volume = Number($('#music-volume').value);
    music.play().then(setPlayingState).catch(() => {
      $('#track-state').textContent = 'carrega para ouvir';
    });
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      audioContext = new AudioContext();
      if (audioContext.state === 'suspended') audioContext.resume();
      fireNoise = createCrackleLoop(audioContext, 480, 1.05);
      chimneyNoise = createCrackleLoop(audioContext, 220, 0.7);
      syncFireplaceSound();
    } catch (error) {
      console.warn('Os sons de ambiente não estão disponíveis neste navegador.', error);
    }
  }

  function toggleMusic() {
    const alreadyStarted = audioStarted;
    startAudioOnce();
    if (!alreadyStarted) return;
    if (music.paused) {
      music.play().then(setPlayingState).catch(() => showToast('Não foi possível iniciar a música.'));
    } else {
      music.pause();
      setPlayingState();
    }
  }

  function setPlayingState() {
    const playing = !music.paused;
    $('#music-toggle').classList.toggle('is-playing', playing);
    $('#music-toggle').setAttribute('aria-label', playing ? 'Pausar música' : 'Reproduzir música');
    $('#track-state').textContent = playing ? 'a tocar para nós' : 'em pausa';
  }

  function setNoiseLevel(layer, target) {
    if (!layer || !audioContext) return;
    layer.gain.gain.setTargetAtTime(target, audioContext.currentTime, 0.32);
  }

}

function buildOutside(group) {
  const snowMaterial = new THREE.PointsMaterial({ color: '#edf6ff', size: 0.075, transparent: true, opacity: 0.92, depthWrite: false });
  const snowGeometry = new THREE.BufferGeometry();
  const count = window.innerWidth < 700 ? 450 : 850;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = randomBetween(-26, 26);
    positions[i * 3 + 1] = Math.random() * 22;
    positions[i * 3 + 2] = randomBetween(-28, 18);
    speeds[i] = randomBetween(0.65, 1.65);
  }
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const snow = new THREE.Points(snowGeometry, snowMaterial);
  group.add(snow);

  addMesh(group, new THREE.PlaneGeometry(150, 150), material('#e1eaf0', { roughness: 1 }), [0, -0.24, -20], [-Math.PI / 2, 0, 0]);
  addMesh(group, new THREE.SphereGeometry(24, 24, 12), material('#526577', { roughness: 1 }), [-24, -8, -48], [0, 0, 0], [1.3, 0.38, 1]);
  addMesh(group, new THREE.SphereGeometry(26, 24, 12), material('#40566b', { roughness: 1 }), [27, -10, -53], [0, 0, 0], [1.5, 0.45, 1.15]);

  const starsGeometry = new THREE.BufferGeometry();
  const starPositions = new Float32Array(180 * 3);
  for (let i = 0; i < 180; i++) {
    starPositions[i * 3] = randomBetween(-42, 42);
    starPositions[i * 3 + 1] = randomBetween(8, 35);
    starPositions[i * 3 + 2] = randomBetween(-55, -22);
  }
  starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  group.add(new THREE.Points(starsGeometry, new THREE.PointsMaterial({ color: '#fff3d4', size: 0.11, transparent: true, opacity: 0.85 })));

  for (let i = 0; i < 19; i++) {
    const angle = (i / 19) * Math.PI * 2;
    const radius = randomBetween(12, 24);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 4;
    if (Math.abs(x) < 5.2 && z > -5 && z < 7) continue;
    buildPine(group, x, 0, z, randomBetween(0.85, 1.45), '#335348');
  }

  buildFarCabin(group, [-13, 0, -7], 0.72);
  buildFarCabin(group, [14, 0, -4], 0.9);
  buildFarCabin(group, [-18, 0, 4], 0.62);

  return { points: snow, speeds };
}

function updateSnow(snow, delta) {
  const position = snow.points.geometry.attributes.position;
  const array = position.array;
  for (let i = 0; i < array.length / 3; i++) {
    array[i * 3 + 1] -= snow.speeds[i] * delta;
    array[i * 3] += Math.sin((array[i * 3 + 1] + i) * 0.5) * delta * 0.22;
    if (array[i * 3 + 1] < -0.15) {
      array[i * 3 + 1] = 22;
      array[i * 3] = randomBetween(-26, 26);
      array[i * 3 + 2] = randomBetween(-28, 18);
    }
  }
  position.needsUpdate = true;
}

function buildCabinExterior(group, interactive) {
  const cabinRoot = new THREE.Group();
  cabinRoot.position.x = 2.7;
  group.add(cabinRoot);
  group = cabinRoot;
  const wood = material('#684634', { roughness: 0.92 });
  const darkWood = material('#382b2b', { roughness: 0.85 });
  const snowMat = material('#f4f3e8', { roughness: 1 });
  const trimMat = material('#f6dfbd', { roughness: 0.72 });
  const base = addMesh(group, new THREE.BoxGeometry(8.7, 0.34, 8.1), material('#76513a'), [0, 0.04, 0]);
  base.castShadow = true;
  addMesh(group, new THREE.BoxGeometry(8, 4, 7.35), wood, [0, 2.04, 0]);
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-4, 0);
  gableShape.lineTo(0, 2.45);
  gableShape.lineTo(4, 0);
  gableShape.closePath();
  const gable = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), wood);
  gable.position.set(0, 4.03, 3.68);
  gable.castShadow = true;
  group.add(gable);
  const rearGable = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), wood);
  rearGable.position.set(0, 4.03, -3.68);
  rearGable.rotation.y = Math.PI;
  group.add(rearGable);

  const roofAngle = Math.atan2(2.6, 4.35);
  const roofLeft = addMesh(group, new THREE.BoxGeometry(4.95, 0.3, 8.2), material('#3e352e', { roughness: 0.9 }), [-2.12, 5.27, 0], [0, 0, roofAngle]);
  const roofRight = addMesh(group, new THREE.BoxGeometry(4.95, 0.3, 8.2), material('#3e352e', { roughness: 0.9 }), [2.12, 5.27, 0], [0, 0, -roofAngle]);
  roofLeft.castShadow = roofRight.castShadow = true;
  addMesh(group, new THREE.BoxGeometry(5.1, 0.16, 8.27), snowMat, [-2.12, 5.47, 0], [0, 0, roofAngle]);
  addMesh(group, new THREE.BoxGeometry(5.1, 0.16, 8.27), snowMat, [2.12, 5.47, 0], [0, 0, -roofAngle]);
  addMesh(group, new THREE.BoxGeometry(0.19, 3.5, 0.22), trimMat, [-3.76, 2, 3.77]);
  addMesh(group, new THREE.BoxGeometry(0.19, 3.5, 0.22), trimMat, [3.76, 2, 3.77]);
  addMesh(group, new THREE.BoxGeometry(7.7, 0.2, 0.22), trimMat, [0, 0.34, 3.77]);

  for (const x of [-2.55, 2.55]) {
    addMesh(group, new THREE.BoxGeometry(1.22, 1.3, 0.12), darkWood, [x, 2.28, 3.77]);
    addMesh(group, new THREE.BoxGeometry(0.93, 1.04, 0.04), material('#e8a653', { emissive: '#e28635', emissiveIntensity: 1.8, roughness: 0.25 }), [x, 2.3, 3.86]);
    addMesh(group, new THREE.BoxGeometry(0.08, 1.04, 0.04), trimMat, [x, 2.3, 3.9]);
    addMesh(group, new THREE.BoxGeometry(0.93, 0.08, 0.04), trimMat, [x, 2.3, 3.9]);
    const glow = new THREE.PointLight('#ffbb65', 1.1, 5, 2);
    glow.position.set(x, 2.4, 4.5);
    group.add(glow);
  }

  addMesh(group, new THREE.BoxGeometry(0.75, 2.1, 0.8), material('#8a5942'), [2.35, 6.05, -1.65]);
  addMesh(group, new THREE.BoxGeometry(1.04, 0.2, 1.04), snowMat, [2.35, 7.13, -1.65]);
  addMesh(group, new THREE.BoxGeometry(0.57, 0.05, 0.62), darkWood, [2.35, 7.25, -1.65]);

 
  const colors = ['#ffd77f', '#fff0c1', '#e97962'];
  for (let i = 0; i < 19; i++) {
    const x = -3.4 + (i / 18) * 6.8;
    const y = 4.05 + (1 - Math.abs(x) / 4) * 2.32;
    const bulb = addMesh(group, new THREE.SphereGeometry(0.075, 8, 8), material(colors[i % colors.length], { emissive: colors[i % colors.length], emissiveIntensity: 1.7 }), [x, y + 0.02, 3.92]);
    bulb.scale.setScalar(i % 3 === 0 ? 1.15 : 0.82);
  }

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.74, 0.4, 3.86);
  group.add(doorPivot);
  const doorTouchTarget = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 3.2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, side: THREE.DoubleSide, depthWrite: false })
  );
  doorTouchTarget.position.set(0.74, 1.25, 0.12);
  doorPivot.add(doorTouchTarget);
  const doorPanel = addMesh(doorPivot, new THREE.BoxGeometry(1.44, 2.4, 0.17), material('#4f372e', { emissive: '#8f5729', emissiveIntensity: 0.14 }), [0.72, 1.2, 0]);
  doorPanel.castShadow = true;
  addMesh(doorPivot, new THREE.BoxGeometry(1.19, 2.12, 0.035), material('#bd8551', { roughness: 0.82 }), [0.72, 1.21, 0.1]);
  addMesh(doorPivot, new THREE.SphereGeometry(0.065, 12, 12), material('#f5d490', { metalness: 0.65, roughness: 0.28 }), [1.18, 1.18, 0.16]);
  const glowPlane = addMesh(group, new THREE.PlaneGeometry(1.55, 2.75), new THREE.MeshBasicMaterial({ color: '#ffcb76', transparent: true, opacity: 0.3, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 1.78, 3.7]);
  glowPlane.material.side = THREE.DoubleSide;
  const doorGlow = new THREE.PointLight('#ffb15e', 2.1, 8, 1.5);
  doorGlow.position.set(0, 1.7, 4.55);
  group.add(doorGlow);
  doorPivot.userData.kind = 'door';
  doorPivot.userData.setHover = (active) => {
    doorPanel.material.emissiveIntensity = active ? 0.9 : 0.14;
    glowPlane.material.opacity = active ? 0.5 : 0.3;
  };
  interactive.push(doorPivot);
  return doorPivot;
}

function buildFarCabin(group, position, scale) {
  const cabin = new THREE.Group();
  cabin.position.set(...position);
  cabin.scale.setScalar(scale);
  group.add(cabin);
  addMesh(cabin, new THREE.BoxGeometry(3.2, 2, 2.8), material('#524044'), [0, 1, 0]);
  addMesh(cabin, new THREE.ConeGeometry(2.5, 2.1, 4), material('#36404a'), [0, 3, 0], [0, Math.PI / 4, 0]);
  for (const x of [-0.75, 0.75]) {
    addMesh(cabin, new THREE.PlaneGeometry(0.46, 0.62), material('#e8a35a', { emissive: '#d8873d', emissiveIntensity: 1.6 }), [x, 1.25, 1.42]);
  }
  addMesh(cabin, new THREE.IcosahedronGeometry(1.05, 1), material('#f1f3eb'), [-0.1, 0.24, 0.2], [0, 0, 0], [1.9, 0.32, 1.65]);
}

function buildPine(group, x, y, z, scale, color) {
  const pine = new THREE.Group();
  pine.position.set(x, y, z);
  pine.scale.setScalar(scale);
  group.add(pine);
  addMesh(pine, new THREE.CylinderGeometry(0.17, 0.23, 1.05, 7), material('#49392e'), [0, 0.52, 0]);
  for (let layer = 0; layer < 3; layer++) {
    const radius = 0.94 - layer * 0.14;
    addMesh(pine, new THREE.ConeGeometry(radius, 1.55, 7), material(color, { roughness: 1 }), [0, 1.25 + layer * 0.68, 0]);
    addMesh(pine, new THREE.ConeGeometry(radius * 1.02, 0.12, 7), material('#eaf0ee'), [0, 0.55 + layer * 0.68, 0]);
  }
  addMesh(pine, new THREE.SphereGeometry(0.035, 6, 6), material('#fff0bc', { emissive: '#ffd36e', emissiveIntensity: 2 }), [0.18, 2.1, 0.38]);
}

function buildChimneySmoke(group) {
  const count = 70;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = 2.35 + randomBetween(-0.18, 0.18);
    positions[i * 3 + 1] = randomBetween(7.2, 10);
    positions[i * 3 + 2] = -1.65 + randomBetween(-0.15, 0.15);
    speeds[i] = randomBetween(0.22, 0.55);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const materialSmoke = new THREE.PointsMaterial({ color: '#eaf2f8', size: 0.32, transparent: true, opacity: 0, depthWrite: false });
  const points = new THREE.Points(geometry, materialSmoke);
  points.userData.speeds = speeds;
  group.add(points);
  return points;
}

function updateSmoke(smoke, delta, active) {
  const array = smoke.geometry.attributes.position.array;
  const speeds = smoke.userData.speeds;
  for (let i = 0; i < speeds.length; i++) {
    if (active) {
      array[i * 3 + 1] += speeds[i] * delta;
      array[i * 3] += Math.sin(array[i * 3 + 1] * 0.75 + i) * delta * 0.14;
      if (array[i * 3 + 1] > 11.5) {
        array[i * 3 + 1] = 7.2;
        array[i * 3] = 2.35 + randomBetween(-0.18, 0.18);
      }
    }
  }
  smoke.geometry.attributes.position.needsUpdate = true;
}

function buildInterior(group, loader, interactive, unlockedThrough, loveHeartUnlocked) {
  const timber = material('#684a37', { roughness: 0.95 });
  const paleTimber = material('#9a704e', { roughness: 0.9 });
  const floor = addMesh(group, new THREE.BoxGeometry(8.15, 0.24, 8.1), material('#75533d', { roughness: 0.92 }), [0, -0.12, 0]);
  floor.receiveShadow = true;
  for (let i = -4; i <= 4; i++) {
    addMesh(group, new THREE.BoxGeometry(0.035, 0.015, 7.9), material('#4d392f', { roughness: 1 }), [i * 0.85, 0.013, 0]);
  }
  addMesh(group, new THREE.BoxGeometry(8.3, 4.9, 0.24), timber, [0, 2.44, -4.06]);
  addMesh(group, new THREE.BoxGeometry(8.3, 4.9, 0.24), timber, [0, 2.44, 4.06]);
  addMesh(group, new THREE.BoxGeometry(0.24, 4.9, 8.1), timber, [-4.06, 2.44, 0]);
  addMesh(group, new THREE.BoxGeometry(0.24, 4.9, 8.1), timber, [4.06, 2.44, 0]);
  addMesh(group, new THREE.BoxGeometry(8.3, 0.2, 8.3), material('#392d2a', { roughness: 1 }), [0, 4.9, 0]);
  for (let x = -3; x <= 3; x += 2) {
    addMesh(group, new THREE.BoxGeometry(0.18, 0.26, 8.05), paleTimber, [x, 4.68, 0]);
  }
  for (const [x, z] of [[-3.3, 3.3], [3.3, 3.3], [-3.3, -3.3], [3.3, -3.3]]) {
    addMesh(group, new THREE.BoxGeometry(0.3, 4.7, 0.3), material('#392c28'), [x, 2.4, z]);
  }

  group.add(new THREE.AmbientLight('#ffd29a', 0.65));
  const roomGlow = new THREE.PointLight('#ffc982', 2.2, 15, 1.2);
  roomGlow.position.set(0, 4.15, 0.6);
  group.add(roomGlow);
  const hearth = buildFireplace(group);
  buildTree(group);

  const gifts = new THREE.Group();
  group.add(gifts);
  for (let day = 1; day <= 25; day++) {
    const item = makeGift(gifts, day);
    interactive.push(item.root);
  }

  buildWallFrames(group, loader, interactive, unlockedThrough);
  buildQuestionPapers(group, interactive);
  const poemHeartState = buildPoemPapers(group, interactive, loveHeartUnlocked);

  
  for (let i = 0; i <= 20; i++) {
    const x = -3.2 + i * 0.32;
    const y = 3.35 + Math.sin((i / 20) * Math.PI) * 0.28;
    if (i % 2 === 0) {
      addMesh(group, new THREE.SphereGeometry(0.045, 7, 7), material(i % 4 ? '#e5c785' : '#c86554', { emissive: i % 4 ? '#d9ac51' : '#bf4636', emissiveIntensity: 1.25 }), [x, y - 0.08, 3.9]);
    }
  }
  return {
    update(time, visible) {
      hearth.update(time, visible);
    },
    updateLoveHeartUnlock(unlocked) {
      poemHeartState.setLoveHeartUnlocked(unlocked);
    }
  };
}

function buildFireplace(group) {
  const brick = material('#875547', { roughness: 0.9 });
  const mortar = material('#493635', { roughness: 0.95 });
  addMesh(group, new THREE.BoxGeometry(2.42, 2.3, 0.36), brick, [0, 1.25, -3.82]);
  addMesh(group, new THREE.BoxGeometry(1.58, 1.54, 0.12), material('#171719', { roughness: 1 }), [0, 1.08, -3.58]);
  addMesh(group, new THREE.BoxGeometry(2.76, 0.18, 0.58), material('#b3865e', { roughness: 0.84 }), [0, 2.49, -3.58]);
  addMesh(group, new THREE.BoxGeometry(1.7, 0.18, 0.25), mortar, [0, 0.37, -3.45]);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      if (row === 0 || row === 3 || col === 0 || col === 3) {
        const brickPiece = addMesh(group, new THREE.BoxGeometry(0.47, 0.36, 0.09), brick, [-0.72 + col * 0.48 + (row % 2) * 0.08, 0.52 + row * 0.47, -3.58]);
        brickPiece.rotation.z = (Math.random() - 0.5) * 0.05;
      }
    }
  }

  const flameShape = new THREE.Shape();
  flameShape.moveTo(-0.42, 0);
  flameShape.bezierCurveTo(-0.48, 0.65, 0.1, 0.63, -0.02, 1.37);
  flameShape.bezierCurveTo(0.66, 0.72, 0.72, 0.26, 0.42, 0);
  flameShape.closePath();
  const flameGeometry = new THREE.ShapeGeometry(flameShape);
  const flameMaterials = ['#ff6c38', '#ffb64f', '#ffe8a0'].map((color, i) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 - i * 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  const flames = [];
  for (let i = 0; i < 5; i++) {
    const flame = new THREE.Mesh(flameGeometry, flameMaterials[i % flameMaterials.length]);
    flame.position.set(-0.5 + i * 0.24, 0.42, -3.42 + i * 0.012);
    flame.scale.set(0.5 + (i % 2) * 0.14, 0.72 + (i % 3) * 0.1, 1);
    group.add(flame);
    flames.push(flame);
  }
  addMesh(group, new THREE.CylinderGeometry(0.09, 0.11, 1.22, 8), material('#543c30'), [0, 0.46, -3.3], [0, 0, Math.PI / 2]);
  const fireLight = new THREE.PointLight('#ff8c43', 2.5, 8, 1.45);
  fireLight.position.set(0, 1.15, -2.65);
  group.add(fireLight);
  return {
    update(time, visible) {
      for (let i = 0; i < flames.length; i++) {
        flames[i].scale.y = (0.72 + (i % 3) * 0.1) * (1 + Math.sin(time * 8 + i * 1.6) * 0.13);
        flames[i].rotation.z = Math.sin(time * 4.5 + i) * 0.045;
        flames[i].material.opacity = 0.74 + (Math.sin(time * 11 + i) + 1) * 0.1;
      }
      fireLight.intensity = visible ? 2.1 + (Math.sin(time * 9) + Math.sin(time * 13.7) * 0.45) * 0.34 : 0;
    }
  };
}

function buildTree(group) {
  const trunk = addMesh(group, new THREE.CylinderGeometry(0.2, 0.27, 0.78, 8), material('#5a392b'), [0, 0.39, 0]);
  trunk.castShadow = true;
  addMesh(group, new THREE.CylinderGeometry(1.03, 1.1, 0.22, 32), material('#98704b'), [0, 0.11, 0]);
  addMesh(group, new THREE.CylinderGeometry(0.82, 0.9, 0.16, 32), material('#d4b273', { metalness: 0.26, roughness: 0.55 }), [0, 0.29, 0]);
  const greens = ['#146b55', '#0d594b', '#26795b'];
  for (let layer = 0; layer < 4; layer++) {
    const radius = 1.18 - layer * 0.17;
    const height = 1.55;
    const y = 0.72 + layer * 0.76;
    const tree = addMesh(group, new THREE.ConeGeometry(radius, height, 12, 1), material(greens[layer % greens.length], { roughness: 0.75, emissive: '#052e24', emissiveIntensity: 0.1 }), [0, y, 0]);
    tree.castShadow = true;
  }

  const lightCount = 1200;
  const pointPositions = new Float32Array(lightCount * 3);
  const bulbMatrix = new THREE.Object3D();
  const bulbGeometry = new THREE.SphereGeometry(0.047, 7, 7);
  const bulbs = new THREE.InstancedMesh(bulbGeometry, material('#ffd779', { emissive: '#ffbb42', emissiveIntensity: 1.7, roughness: 0.25 }), 54);
  let placed = 0;
  for (let i = 0; i < 54; i++) {
    const y = 0.4 + (i / 54) * 2.9;
    const radius = Math.max(0.16, 1.16 * (1 - (y - 0.62) / 3.42));
    const angle = i * 2.399963;
    bulbMatrix.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    bulbMatrix.scale.setScalar(i % 6 === 0 ? 1.35 : 1);
    bulbMatrix.updateMatrix();
    bulbs.setMatrixAt(i, bulbMatrix.matrix);
    placed++;
  }
  bulbs.count = placed;
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(bulbs);
  for (let i = 0; i < lightCount; i++) {
    const y = randomBetween(0.46, 3.5);
    const radius = Math.max(0.1, 1.12 * (1 - (y - 0.62) / 3.42)) * randomBetween(0.84, 0.99);
    const angle = Math.random() * Math.PI * 2;
    pointPositions[i * 3] = Math.cos(angle) * radius;
    pointPositions[i * 3 + 1] = y;
    pointPositions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  const lightsGeometry = new THREE.BufferGeometry();
  lightsGeometry.setAttribute('position', new THREE.BufferAttribute(pointPositions, 3));
  group.add(new THREE.Points(lightsGeometry, new THREE.PointsMaterial({ color: '#ffe6ad', size: 0.032, transparent: true, opacity: 0.9, depthWrite: false })));

  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), material('#ffe9a7', { emissive: '#ffbf54', emissiveIntensity: 2.7, metalness: 0.22, roughness: 0.2 }));
  star.position.set(0, 4.05, 0);
  star.castShadow = true;
  group.add(star);
  const starLight = new THREE.PointLight('#ffcf70', 1.4, 4, 2);
  starLight.position.set(0, 4, 0);
  group.add(starLight);
}

function makeGift(parent, day) {
  const group = new THREE.Group();
  const angle = ((day - 1) / 25) * Math.PI * 2;
  const radius = 2.18 + (day % 3) * 0.25;
  const size = 0.42 + (day % 4) * 0.055;
  const giftHeight = size * (day === 25 ? 1.3 : 1);
  group.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
  group.rotation.y = -angle + Math.PI / 2;
  parent.add(group);
  group.userData.kind = 'gift';
  group.userData.day = day;

  const palette = ['#b74646', '#337767', '#d2a955', '#6e5a84', '#df784d'];
  const wrap = material(palette[(day - 1) % palette.length], { roughness: 0.58, metalness: 0.04 });
  const ribbon = material(day % 2 ? '#f5d88d' : '#ffe7bc', { roughness: 0.4, metalness: 0.18 });
  const body = addMesh(group, new THREE.BoxGeometry(size, giftHeight * 0.76, size), wrap, [0, giftHeight * 0.4, 0]);
  body.castShadow = true;
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, giftHeight * 0.77, -size * 0.46);
  group.add(lidGroup);
  addMesh(lidGroup, new THREE.BoxGeometry(size * 1.1, giftHeight * 0.2, size * 1.1), wrap, [0, giftHeight * 0.07, size * 0.46]);
  addMesh(lidGroup, new THREE.BoxGeometry(size * 0.12, giftHeight * 0.79, size * 1.13), ribbon, [0, giftHeight * 0.4, size * 0.46]);
  addMesh(group, new THREE.BoxGeometry(size * 0.12, giftHeight * 0.8, size * 1.02), ribbon, [0, giftHeight * 0.4, 0]);
  addMesh(group, new THREE.BoxGeometry(size * 1.02, giftHeight * 0.8, size * 0.12), ribbon, [0, giftHeight * 0.4, 0]);
  const bowLeft = addMesh(lidGroup, new THREE.TorusGeometry(size * 0.15, size * 0.035, 5, 12), ribbon, [-size * 0.12, giftHeight * 0.28, size * 0.44], [Math.PI / 2, 0, Math.PI / 3]);
  const bowRight = addMesh(lidGroup, new THREE.TorusGeometry(size * 0.15, size * 0.035, 5, 12), ribbon, [size * 0.12, giftHeight * 0.28, size * 0.44], [Math.PI / 2, 0, -Math.PI / 3]);
  bowLeft.castShadow = bowRight.castShadow = true;

  const label = makeNumberSprite(day);
  label.position.set(0, giftHeight * 1.58, 0);
  label.scale.set(0.58, 0.68, 1);
  group.add(label);
  group.userData.body = body;
  group.userData.lid = lidGroup;
  group.userData.label = label;
  group.userData.setOpened = (isOpen) => {
    group.userData.opened = isOpen;
    group.userData.lidTargetRotation = isOpen ? -0.85 : 0;
    if (isOpen) body.material.emissive.set('#6b3924');
    else body.material.emissive.set('#000000');
  };
  group.userData.setHover = (active) => {
    label.material.opacity = active ? 1 : 0.45;
    label.material.color.set(active ? '#ffd700' : '#ffffff');
    label.scale.set(active ? 0.7 : 0.58, active ? 0.8 : 0.68, 1);
  };
  group.userData.setOpened(false);
  return { root: group };
}

function makeNumberSprite(number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 126px Georgia, serif';
  ctx.shadowColor = '#f9c84e';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff9ed';
  ctx.fillText(String(number), 128, 132);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 0.45, depthWrite: false, color: '#ffffff' }));
  return sprite;
}

function buildWallFrames(group, loader, interactive, unlockedThrough) {
  const slots = [
    { day: 2, photo: 0, side: 'left', z: 1.35, aspect: 1.76 },
    { day: 2, photo: 1, side: 'left', z: 0, aspect: 0.75 },
    { day: 22, photo: 0, side: 'left', z: -1.35, aspect: 1.76 },
    { day: 7, photo: 0, side: 'right', z: -2.7, aspect: 1.76 },
    { day: 7, photo: 1, side: 'right', z: -1.35, aspect: 1.76 },
    { day: 7, photo: 2, side: 'right', z: 0, aspect: 1.76 },
    { day: 11, photo: 0, side: 'right', z: 1.35, aspect: 0.91 },
    { day: 16, photo: 0, side: 'right', z: 2.7, aspect: 652 / 1151 }
  ];
  const wood = material('#b28558', { roughness: 0.7, metalness: 0.08 });
  for (const slot of slots) {
    const item = CALENDARIO.find((gift) => gift.day === slot.day);
    const photo = item.photos[slot.photo];
    const isLeft = slot.side === 'left';
    const x = isLeft ? -3.9 : 3.9;
    const rotationY = isLeft ? Math.PI / 2 : -Math.PI / 2;
    const height = Math.min(1.16, 1.02 / slot.aspect);
    const width = height * slot.aspect;
    const frame = new THREE.Group();
    frame.position.set(x, 2.74, slot.z);
    frame.rotation.y = rotationY;
    group.add(frame);
    const board = addMesh(frame, new THREE.BoxGeometry(width + 0.13, height + 0.13, 0.11), wood, [0, 0, 0]);
    board.castShadow = true;
    const placeholderTexture = makeLockedTexture();
    const placeholder = addMesh(frame, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: placeholderTexture, transparent: false }), [0, 0, 0.065]);
    const root = new THREE.Group();
    root.position.copy(frame.position);
    root.rotation.copy(frame.rotation);
    root.userData.kind = 'locked-frame';
    root.userData.day = slot.day;
    root.userData.frame = frame;
    root.userData.photo = photo;
    root.userData.setHover = (active) => {
      board.material.emissive.set(active ? '#f3bd71' : '#000000');
      board.material.emissiveIntensity = active ? 0.4 : 0;
    };
    addMesh(root, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), [0, 0, 0.09]);
    root.userData.reveal = () => {
      if (root.userData.kind === 'photo') return;
      root.userData.kind = 'photo';
      root.userData.title = photo.title;
      root.userData.description = photo.description;
      root.userData.setHover = (active) => {
        board.material.emissive.set(active ? '#f3bd71' : '#000000');
        board.material.emissiveIntensity = active ? 0.42 : 0;
      };
      loader.load(photo.src, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        placeholder.material.map = texture;
        placeholder.material.needsUpdate = true;
      });
    };
    if (opened.has(slot.day) && slot.day <= unlockedThrough) root.userData.reveal();
    group.add(root);
    interactive.push(root);
  }

  const mantelTop = 2.58;
  const mantelZ = -3.58;
  const displayScale = 0.42;
  const mantelFrames = [
    { photo: RETRATO_PERMANENTE, aspect: 487 / 734, height: 1.5, x: -0.98 },
    { photo: FOTOS_PERMANENTES[0], aspect: 871 / 491, height: 0.68, x: -0.32 },
    { photo: FOTOS_PERMANENTES[1], aspect: 499 / 511, height: 1.12, x: 0.32 },
    { photo: FOTOS_PERMANENTES[2], aspect: 160 / 90, height: 0.68, x: 0.98 }
  ];
  for (const slot of mantelFrames) {
    const frameHeight = (slot.height + 0.19) * displayScale;
    const frameDepth = 0.12 * displayScale;
    const tilt = -0.15;
    const centerY = mantelTop + frameHeight * Math.cos(tilt) / 2 + frameDepth * Math.abs(Math.sin(tilt)) / 2;
    const width = slot.height * slot.aspect;
    addMantelStand(group, wood, slot.x, centerY, mantelZ, (width + 0.19) * displayScale, frameHeight);
    addPhotoFrame(group, loader, interactive, slot.photo, {
      position: [slot.x, centerY, mantelZ],
      rotationY: 0,
      rotationX: tilt,
      aspect: slot.aspect,
      height: slot.height,
      scale: displayScale,
      permanent: true
    });
  }
}

function addMantelStand(group, wood, x, centerY, z, frameWidth, frameHeight) {
  const baseZ = z - 0.1;
  const base = addMesh(group, new THREE.BoxGeometry(frameWidth * 0.72, 0.04, 0.34), wood, [x, 2.60, baseZ]);
  base.castShadow = true;

  const upper = new THREE.Vector3(x, centerY + frameHeight * 0.12, z - 0.075);
  const foot = new THREE.Vector3(x, 2.62, baseZ - 0.1);
  const direction = upper.clone().sub(foot);
  const leg = addMesh(
    group,
    new THREE.BoxGeometry(frameWidth * 0.075, direction.length(), 0.045),
    wood,
    [x, (upper.y + foot.y) / 2, (upper.z + foot.z) / 2],
    [Math.atan2(direction.z, direction.y), 0, 0]
  );
  leg.castShadow = true;
}

function addPhotoFrame(group, loader, interactive, photo, options) {
  const frame = new THREE.Group();
  frame.position.set(...options.position);
  frame.rotation.set(options.rotationX || 0, options.rotationY, 0);
  frame.scale.setScalar(options.scale || 1);
  group.add(frame);
  const width = options.height * options.aspect;
  const height = options.height;
  const border = addMesh(frame, new THREE.BoxGeometry(width + 0.19, height + 0.19, 0.12), material('#ba925d', { roughness: 0.62, metalness: 0.12 }), [0, 0, 0]);
  border.castShadow = true;
  addMesh(frame, new THREE.BoxGeometry(width + 0.055, height + 0.055, 0.045), material('#f0e2c6', { roughness: 0.8 }), [0, 0, 0.07]);
  const plane = addMesh(frame, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color: '#201c20' }), [0, 0, 0.096]);
  loader.load(photo.src, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    plane.material.map = texture;
    plane.material.color.set('#ffffff');
    plane.material.needsUpdate = true;
  });
  const root = new THREE.Group();
  root.position.copy(frame.position);
  root.rotation.copy(frame.rotation);
  root.scale.copy(frame.scale);
  root.userData.kind = 'photo';
  root.userData.photo = photo;
  root.userData.setHover = (active) => {
    border.material.emissive.set(active ? '#f0be70' : '#000000');
    border.material.emissiveIntensity = active ? 0.35 : 0;
  };
  addMesh(root, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), [0, 0, 0.13]);
  group.add(root);
  interactive.push(root);
}

function buildQuestionPapers(group, interactive) {
  const questions = CALENDARIO.filter((item) => item.type === 'Pergunta');
  const positions = [-1.5, -0.75, 0, 0.75, 1.5];
  const angles = [-0.045, 0.035, -0.025, 0.05, -0.04];
  const width = 0.68;
  const height = 0.82;

  questions.forEach((question, index) => {
    const root = new THREE.Group();
    root.position.set(positions[index], 2.74, 3.92);
    root.rotation.y = Math.PI;
    const sheet = new THREE.Group();
    sheet.rotation.z = angles[index];
    root.add(sheet);
    group.add(root);

    const paperCanvas = document.createElement('canvas');
    paperCanvas.width = 512;
    paperCanvas.height = 610;
    drawAnswerPaper(paperCanvas, question, answers[question.day] || '');
    const paperTexture = new THREE.CanvasTexture(paperCanvas);
    paperTexture.colorSpace = THREE.SRGBColorSpace;
    const paperMaterial = new THREE.MeshBasicMaterial({ map: paperTexture, side: THREE.DoubleSide });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(width, height), paperMaterial);
    paper.position.z = 0.019;
    sheet.add(paper);

    const foldShape = new THREE.Shape();
    foldShape.moveTo(width / 2 - 0.12, -height / 2 + 0.02);
    foldShape.lineTo(width / 2 - 0.01, -height / 2 + 0.15);
    foldShape.lineTo(width / 2 - 0.01, -height / 2 + 0.02);
    foldShape.closePath();
    const fold = new THREE.Mesh(new THREE.ShapeGeometry(foldShape), new THREE.MeshBasicMaterial({ color: '#e8dbb8', side: THREE.DoubleSide }));
    fold.position.z = 0.022;
    sheet.add(fold);
    const crease = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(width / 2 - 0.12, -height / 2 + 0.02, 0.024),
      new THREE.Vector3(width / 2 - 0.01, -height / 2 + 0.15, 0.024)
    ]);
    sheet.add(new THREE.Line(crease, new THREE.LineBasicMaterial({ color: '#cabb96', transparent: true, opacity: 0.8 })));

    const tackStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.014, 0.09, 8), material('#9e7a3c', { metalness: 0.35, roughness: 0.42 }));
    tackStem.rotation.x = Math.PI / 2;
    tackStem.position.set(0, height / 2 - 0.045, 0.047);
    sheet.add(tackStem);
    const tackHead = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 10), material('#d4ad55', { metalness: 0.28, roughness: 0.3 }));
    tackHead.scale.set(1, 0.9, 0.72);
    tackHead.position.set(0, height / 2 - 0.035, 0.085);
    sheet.add(tackHead);

    root.visible = Boolean(answers[question.day]);
    root.userData.kind = 'answer-paper';
    root.userData.day = question.day;
    root.userData.answer = answers[question.day] || '';
    root.userData.setAnswer = (answer) => {
      root.userData.answer = answer;
      drawAnswerPaper(paperCanvas, question, answer);
      paperTexture.needsUpdate = true;
      root.visible = true;
    };
    root.userData.setHover = (active) => {
      paper.material.color.set(active ? '#fff7de' : '#ffffff');
    };
    addMesh(sheet, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), [0, 0, 0.04]);
    interactive.push(root);
  });
}

function buildPoemPapers(group, interactive, loveHeartUnlocked) {
  const poems = CALENDARIO.filter((item) => item.type === 'Poema');
  const positions = poems.length === 1
    ? [[0, 2.05, 0.65]]
    : [[-0.4, 1.75, 0.65], [0.38, 2.55, 0.49]];
  const cardWidth = 0.62;
  const cardHeight = 0.24;

  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.37);
  heartShape.bezierCurveTo(-0.13, -0.2, -0.43, 0.02, -0.38, 0.27);
  heartShape.bezierCurveTo(-0.33, 0.52, -0.08, 0.54, 0, 0.33);
  heartShape.bezierCurveTo(0.08, 0.54, 0.33, 0.52, 0.38, 0.27);
  heartShape.bezierCurveTo(0.43, 0.02, 0.13, -0.2, 0, -0.37);
  const heartGeometry = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018
  });
  heartGeometry.translate(0, 0, -0.0375);

  poems.forEach((poem, index) => {
    const root = new THREE.Group();
    root.position.set(...positions[index]);
    root.scale.setScalar(0.14);
    root.rotation.z = index % 2 === 0 ? -0.055 : 0.045;
    group.add(root);

    const heart = new THREE.Mesh(
      heartGeometry,
      material('#d3ad67', { metalness: 0.34, roughness: 0.42 })
    );
    heart.castShadow = true;
    root.add(heart);

    const gold = material('#e0c17a', { metalness: 0.48, roughness: 0.34 });
    const hanger = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.43, 0.01),
      new THREE.Vector3(0, 0.62, 0.01)
    ]);
    root.add(new THREE.Line(hanger, new THREE.LineBasicMaterial({ color: '#e0c17a' })));
    addMesh(root, new THREE.TorusGeometry(0.045, 0.012, 8, 16), gold, [0, 0.43, 0.015]);

    const paper = addMesh(
      root,
      new THREE.BoxGeometry(cardWidth, cardHeight, 0.025),
      material('#983a3c', { roughness: 0.92 }),
      [0, -0.005, 0.055]
    );
    paper.castShadow = true;

    const stapleMaterial = material('#eee1c1', { metalness: 0.55, roughness: 0.28 });
    addMesh(root, new THREE.BoxGeometry(0.105, 0.012, 0.008), stapleMaterial, [0, cardHeight / 2 - 0.025, 0.086]);
    for (const x of [-0.047, 0.047]) {
      addMesh(root, new THREE.BoxGeometry(0.012, 0.025, 0.008), stapleMaterial, [x, cardHeight / 2 - 0.038, 0.086]);
    }

    addMesh(
      root,
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
      [0, 0, 0.12]
    );

    root.userData.kind = 'poem-paper';
    root.userData.day = poem.day;
    root.userData.setHover = (active) => {
      heart.material.emissive.set(active ? '#6d4a19' : '#000000');
      heart.material.emissiveIntensity = active ? 0.42 : 0;
      paper.material.emissive.set(active ? '#572021' : '#000000');
      paper.material.emissiveIntensity = active ? 0.5 : 0;
    };
    interactive.push(root);
  });

  const loveRoot = new THREE.Group();
  loveRoot.position.set(0.22, 2.95, -0.36);
  loveRoot.scale.setScalar(0.3);
  loveRoot.rotation.y = Math.PI;
  loveRoot.rotation.z = -0.035;
  group.add(loveRoot);

  const loveHeart = new THREE.Mesh(
    heartGeometry,
    material('#e91e4e', { roughness: 0.58, metalness: 0.02, emissive: '#390713', emissiveIntensity: 0.08 })
  );
  loveHeart.castShadow = true;
  loveRoot.add(loveHeart);

  const restraints = new THREE.Group();
  loveRoot.add(restraints);
  const chainMetal = material('#b9c1c0', { metalness: 0.72, roughness: 0.34 });
  for (let index = 0; index < 8; index++) {
    const progress = index / 7;
    const x = -0.38 + progress * 0.76;
    const crossingY = -0.27 + progress * 0.54;
    const nearHorizontalY = 0.035 - progress * 0.12;
    addMesh(restraints, new THREE.TorusGeometry(0.052, 0.012, 5, 9), chainMetal, [x, nearHorizontalY, 0.075], [0, 0, -0.12]);
    addMesh(restraints, new THREE.TorusGeometry(0.052, 0.012, 5, 9), chainMetal, [x, crossingY, 0.078], [0, 0, 0.72]);
  }
  const lockMetal = material('#d7ba70', { metalness: 0.68, roughness: 0.3 });
  const heartLock = new THREE.Group();
  heartLock.position.set(0.23, -0.13, 0.13);
  heartLock.scale.set(0.32, 0.32, 0.55);
  restraints.add(heartLock);
  heartLock.add(new THREE.Mesh(heartGeometry, lockMetal));
  const lockFace = new THREE.Mesh(new THREE.ShapeGeometry(heartShape), material('#80501e', { roughness: 0.52, metalness: 0.06 }));
  lockFace.scale.set(0.78, 0.78, 1);
  lockFace.position.z = 0.035;
  heartLock.add(lockFace);
  addMesh(heartLock, new THREE.TorusGeometry(0.15, 0.025, 7, 14), lockMetal, [0, 0.34, 0.04]);
  addMesh(heartLock, new THREE.SphereGeometry(0.055, 8, 8), material('#3d2918'), [0, -0.04, 0.055]);

  addMesh(
    loveRoot,
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    [0, 0, 0.12]
  );
  loveRoot.userData.setLoveHeartUnlocked = (unlocked) => {
    loveRoot.userData.kind = unlocked ? 'love-heart' : 'locked-love-heart';
    restraints.visible = !unlocked;
  };
  loveRoot.userData.setHover = (active) => {
    loveHeart.material.emissive.set(active ? '#8a1e2b' : '#3d0911');
    loveHeart.material.emissiveIntensity = active ? 0.48 : 0.12;
  };
  loveRoot.userData.setLoveHeartUnlocked(loveHeartUnlocked);
  interactive.push(loveRoot);
  return {
    setLoveHeartUnlocked(unlocked) {
      loveRoot.userData.setLoveHeartUnlocked(unlocked);
    }
  };
}

function drawAnswerPaper(canvas, question, answer) {
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  const paper = context.createLinearGradient(0, 0, width, height);
  paper.addColorStop(0, '#fff8d9');
  paper.addColorStop(0.55, '#f5edc7');
  paper.addColorStop(1, '#eee3b6');
  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);
  context.fillStyle = 'rgba(255,255,255,.2)';
  context.fillRect(12, 0, 7, height);
  context.fillStyle = '#766f60';
  context.textAlign = 'left';
  context.textBaseline = 'top';
  context.font = '600 18px Arial, sans-serif';
  context.fillText(`DIA ${String(question.day).padStart(2, '0')}`, 37, 32);
  context.strokeStyle = 'rgba(112,130,133,.18)';
  context.lineWidth = 1;
  for (let y = 105; y < height - 20; y += 39) {
    context.beginPath();
    context.moveTo(32, y);
    context.lineTo(width - 22, y);
    context.stroke();
  }
  context.fillStyle = '#35352f';
  context.font = '26px Georgia, serif';
  const questionLines = wrapCanvasText(context, question.content, width - 72);
  let y = drawCanvasLines(context, questionLines, 38, 91, 33, 5);
  y += 18;
  context.fillStyle = '#6e6653';
  context.font = '600 15px Arial, sans-serif';
  context.fillText('A MINHA RESPOSTA', 38, y);
  y += 28;
  context.fillStyle = '#3e443f';
  context.font = 'italic 23px "Segoe Print", "Comic Sans MS", cursive';
  const answerLines = wrapCanvasText(context, answer || 'Escreve a tua resposta na pergunta.', width - 72);
  const availableHeight = height - 30 - y;
  const lineHeight = Math.min(34, Math.max(23, availableHeight / Math.max(1, answerLines.length)));
  drawCanvasLines(context, answerLines, 32, y, lineHeight, Math.floor(availableHeight / lineHeight));
}

function wrapCanvasText(context, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && context.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function drawCanvasLines(context, lines, x, y, lineHeight, maxLines) {
  const visibleLines = lines.slice(0, maxLines);
  if (lines.length > maxLines && maxLines > 0) {
    let last = visibleLines[maxLines - 1].replace(/[.…]*$/, '');
    while (last && context.measureText(`${last}…`).width > context.canvas.width - x * 2) last = last.slice(0, -1);
    visibleLines[maxLines - 1] = `${last}…`;
  }
  visibleLines.forEach((line, index) => context.fillText(line, x, y + index * lineHeight, context.canvas.width - x * 2));
  return y + visibleLines.length * lineHeight;
}

function makeLockedTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 320;
  const context = canvas.getContext('2d');
  context.fillStyle = '#33423e';
  context.fillRect(0, 0, 320, 320);
  context.strokeStyle = 'rgba(230, 206, 154, .22)';
  context.lineWidth = 2;
  for (let x = -320; x < 640; x += 34) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x + 320, 320);
    context.stroke();
  }
  context.fillStyle = '#e5d6b3';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '48px Georgia, serif';
  context.fillText('✦', 160, 137);
  context.font = '16px Georgia, serif';
  context.fillText('MEMÓRIA', 160, 190);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function revealFrame(root) {
  root.userData.reveal?.();
}

function findInteractiveRoot(object) {
  let current = object;
  while (current) {
    if (current.userData?.root) return current.userData.root;
    if (current.userData?.kind) return current;
    current = current.parent;
  }
  return null;
}

function setHoverState(root, active) {
  if (!root) return;
  root.userData.setHover?.(active);
  if (root.userData.kind === 'gift') root.userData.label.material.needsUpdate = true;
}

function createCrackleLoop(audioContext, cutoff, gainValue) {
  const sampleRate = audioContext.sampleRate;
  const length = sampleRate * 5;
  const buffer = audioContext.createBuffer(1, length, sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) channel[i] = (Math.random() * 2 - 1) * 0.025;
  for (let burst = 0; burst < 65; burst++) {
    const start = Math.floor(Math.random() * (length - sampleRate * 0.025));
    const burstLength = Math.floor(sampleRate * randomBetween(0.004, 0.024));
    for (let i = 0; i < burstLength; i++) {
      const envelope = Math.exp(-i / (burstLength * 0.22));
      channel[start + i] += (Math.random() * 2 - 1) * envelope * randomBetween(0.18, 0.7);
    }
  }
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = audioContext.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = audioContext.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(audioContext.destination);
  source.start();
  return { gain, initial: gainValue };
}

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, ...options });
}

function addMesh(parent, geometry, meshMaterial, position, rotation = [0, 0, 0], scale) {
  const mesh = new THREE.Mesh(geometry, meshMaterial);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  if (scale) mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function loadOpenedGifts() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return new Set(Array.isArray(stored) ? stored.map(Number).filter((day) => day >= 1 && day <= 25) : []);
  } catch {
    return new Set();
  }
}

function saveOpenedGifts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...opened].sort((a, b) => a - b)));
  } catch (error) {
    console.warn('Não foi possível guardar as prendas abertas neste navegador.', error);
  }
}

function loadAnswers() {
  try {
    const stored = JSON.parse(localStorage.getItem(ANSWER_STORAGE_KEY) || '{}');
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
    const validDays = new Set(CALENDARIO.filter((item) => item.type === 'Pergunta').map((item) => String(item.day)));
    return Object.fromEntries(Object.entries(stored)
      .filter(([day, answer]) => validDays.has(day) && typeof answer === 'string')
      .map(([day, answer]) => [day, answer.slice(0, 500)]));
  } catch {
    return {};
  }
}

function saveAnswers() {
  try {
    localStorage.setItem(ANSWER_STORAGE_KEY, JSON.stringify(answers));
    return true;
  } catch (error) {
    console.warn('Não foi possível guardar a resposta neste navegador.', error);
    return false;
  }
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}
