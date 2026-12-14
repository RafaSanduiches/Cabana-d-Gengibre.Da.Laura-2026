var THREE = window.THREE;
const CALENDARIO = window.CALENDARIO;
const FOTOS_PERMANENTES = window.FOTOS_PERMANENTES;
const RETRATO_PERMANENTE = window.RETRATO_PERMANENTE;
const STORAGE_KEY = window.STORAGE_KEY;
const ANSWER_STORAGE_KEY = `${STORAGE_KEY}-respostas-v1`;
const PHOTO_ASSETS = window.PHOTO_ASSETS || {};
const SHARED_STATE_ENDPOINT = '/api/state';
const SHARED_STATE_ENABLED = window.SHARED_API_ENABLED === true;
const CHIMNEY_WORLD_X = 2.7 + 2.35;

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
    this.outsideLookOnly = false;
    this.outsideThetaMin = -Infinity;
    this.outsideThetaMax = Infinity;
    this.outsidePhiMin = 0;
    this.outsidePhiMax = Math.PI;
    this.outsideRadiusMin = 0;
    this.outsideRadiusMax = Infinity;
    this.thetaMin = null;
    this.thetaMax = null;
    this.minDistance = 0;
    this.maxDistance = Infinity;
    this.deltaTheta = 0;
    this.deltaPhi = 0;
    this.radiusScale = 1;
    this.pointerId = null;
    this.dragging = false;
    this.touchPointers = new Map();
    this.pinchDistance = 0;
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
    if (event.pointerType === 'touch') {
      this.touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.touchPointers.size >= 2) {
        const points = Array.from(this.touchPointers.values());
        this.pinchDistance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        this.dragging = false;
        this.pointerId = null;
      } else {
        this.dragging = true;
        this.pointerId = event.pointerId;
        this.lastX = event.clientX;
        this.lastY = event.clientY;
      }
    } else {
      this.dragging = true;
      this.pointerId = event.pointerId;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
    }
    try { this.domElement.setPointerCapture(event.pointerId); } catch { /* Captura opcional. */ }
  }

  onPointerMove(event) {
    if (event.pointerType === 'touch' && this.touchPointers.has(event.pointerId)) {
      this.touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.touchPointers.size >= 2) {
        const points = Array.from(this.touchPointers.values());
        const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        if (this.pinchDistance > 0 && distance > 0) this.zoomBy(this.pinchDistance / distance);
        this.pinchDistance = distance;
        return;
      }
    }
    if (!this.enabled || !this.dragging || event.pointerId !== this.pointerId) return;
    const height = Math.max(1, this.domElement.clientHeight);
    const rotationSpeed = (this.outsideLookOnly ? Math.PI : 2 * Math.PI) / height;
    this.deltaTheta -= (event.clientX - this.lastX) * rotationSpeed;
    this.deltaPhi -= (event.clientY - this.lastY) * rotationSpeed;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  }

  onPointerUp(event) {
    if (event.pointerType === 'touch') {
      this.touchPointers.delete(event.pointerId);
      if (this.touchPointers.size < 2) this.pinchDistance = 0;
    }
    if (event.pointerId !== this.pointerId) return;
    this.dragging = false;
    this.pointerId = null;
  }

  onWheel(event) {
    if (!this.enabled) return;
    event.preventDefault();
    this.zoom(event.deltaY > 0);
  }

  zoom(zoomingOut) {
    this.zoomBy(zoomingOut ? 1 / 0.88 : 0.88);
  }

  zoomBy(scale) {
    if (!this.enabled || scale === 1) return;
    scale = THREE.MathUtils.clamp(scale, 0.75, 1.33);
    if (this.outsideLookOnly) {
      this.radiusScale *= scale;
      return;
    }
    const zoomingOut = scale > 1;
    const distance = this.object.position.distanceTo(this.target);
    let updateFov = false;
    if (zoomingOut && distance >= this.maxDistance - 0.03) {
      this.object.fov = Math.min(this.maxZoomOutFov, this.object.fov + (scale - 1) * 20);
      updateFov = true;
    } else if (!zoomingOut && this.object.fov > this.baseFov) {
      this.object.fov = Math.max(this.baseFov, this.object.fov - (1 - scale) * 20);
      updateFov = true;
    } else {
      this.radiusScale *= scale;
    }
    if (updateFov) this.object.updateProjectionMatrix();
  }

  update() {
    this.offset.copy(this.object.position).sub(this.target);
    this.spherical.setFromVector3(this.offset);
    const damping = this.enableDamping ? this.dampingFactor : 1;
    this.spherical.theta += this.deltaTheta * damping;
    if (this.outsideLookOnly) {
      this.spherical.theta = THREE.MathUtils.clamp(this.spherical.theta, this.outsideThetaMin, this.outsideThetaMax);
      this.spherical.phi = THREE.MathUtils.clamp(
        this.spherical.phi + this.deltaPhi * damping,
        this.outsidePhiMin,
        this.outsidePhiMax
      );
    } else {
      this.spherical.phi += this.deltaPhi * damping;
      if (this.thetaMin !== null && this.thetaMax !== null) {
        this.spherical.theta = THREE.MathUtils.clamp(this.spherical.theta, this.thetaMin, this.thetaMax);
      }
    }
    this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi, this.minPolarAngle, this.maxPolarAngle);
    this.spherical.makeSafe();
    this.spherical.radius = this.outsideLookOnly
      ? THREE.MathUtils.clamp(this.spherical.radius * this.radiusScale, this.outsideRadiusMin, this.outsideRadiusMax)
      : THREE.MathUtils.clamp(this.spherical.radius * this.radiusScale, this.minDistance, this.maxDistance);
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

//?debug=true
const MODO_TESTE_DESBLOQUEAR_TUDO = false;
const DEBUG = MODO_TESTE_DESBLOQUEAR_TUDO || new URLSearchParams(window.location.search).get('debug') === 'true'; 
const LOVE_HEART_UNLOCK_DATE = new Date(2026, 11, 25);
const isLoveHeartUnlocked = () => DEBUG || new Date() >= LOVE_HEART_UNLOCK_DATE;
const $ = (selector) => document.querySelector(selector);
const canvas = $('#scene');
const experience = $('#experience');
const music = $('#music');
const musicTrackLabel = $('.track-label');
const MUSIC_TRACKS = [
  { id: 'rita-lee-minha-vida', title: 'Rita Lee · Minha vida', src: './assets/audio/nosso-som.mp3' },
  { id: 'vitor-kley-o-sol', title: 'Vitor Kley · O Sol', src: './assets/audio/vitor-kley-o-sol.mp3' },
  { id: 'tempo-perdido', title: 'Tempo Perdido', src: './assets/audio/tempo-perdido.mp3' },
  { id: 'tim-bernardes-a-balada', title: 'Tim Bernardes · A Balada de Tim Bernardes', src: './assets/audio/tim-bernardes-a-balada.mp3' },
  { id: 'raul-seixas-maluco-beleza', title: 'Raul Seixas · Maluco Beleza', src: './assets/audio/raul-seixas-maluco-beleza.mp3' }
];
const MUSIC_LAST_TRACK_KEY = 'laura-music-last-start-v1';
const MUSIC_LAST_ORDER_KEY = 'laura-music-last-order-v1';
let musicQueue = [];
let currentMusicTrack = null;
let musicOrderAtStart = [];
let pendingMusicOrder = null;

function readMusicHistory(key) {
  try { return window.localStorage.getItem(key) || ''; } catch { return ''; }
}

function musicOrderSignature(order) {
  return order.join('>');
}

function shuffledMusicOrder(avoidTrackId, avoidSignature) {
  const previousTrackId = avoidTrackId ?? readMusicHistory(MUSIC_LAST_TRACK_KEY);
  const previousSignature = avoidSignature ?? readMusicHistory(MUSIC_LAST_ORDER_KEY);
  let order = [...MUSIC_TRACKS];
  for (let attempt = 0; attempt < 120; attempt++) {
    order = [...MUSIC_TRACKS];
    for (let index = order.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [order[index], order[swapIndex]] = [order[swapIndex], order[index]];
    }
    const signature = musicOrderSignature(order.map((track) => track.id));
    if (order[0]?.id !== previousTrackId && signature !== previousSignature) return order;
  }
  return order;
}

function updateMusicControls() {
  const playing = !music.paused;
  $('#music-toggle').classList.toggle('is-playing', playing);
  $('#music-toggle').setAttribute('aria-label', playing ? 'Pausar música' : 'Reproduzir música');
  $('#track-state').textContent = playing ? 'a tocar para nós' : 'em pausa';
}

function setCurrentMusicTrack(track) {
  currentMusicTrack = track;
  music.src = track.src;
  music.load();
  musicTrackLabel.textContent = track.title;
  musicTrackLabel.title = track.title;
}

function initializeMusicQueue() {
  const order = shuffledMusicOrder();
  currentMusicTrack = order[0];
  musicQueue = order.slice(1);
  musicOrderAtStart = order.map((track) => track.id);
  pendingMusicOrder = [...musicOrderAtStart];
  setCurrentMusicTrack(currentMusicTrack);
}

function advanceMusicTrack(playImmediately = true) {
  if (!musicQueue.length) {
    const nextOrder = shuffledMusicOrder(
      currentMusicTrack?.id,
      musicOrderSignature(musicOrderAtStart)
    );
    musicQueue = nextOrder;
    musicOrderAtStart = nextOrder.map((track) => track.id);
    pendingMusicOrder = [...musicOrderAtStart];
  }
  currentMusicTrack = musicQueue.shift();
  if (pendingMusicOrder) pendingMusicOrder = [currentMusicTrack.id, ...musicQueue.map((track) => track.id)];
  setCurrentMusicTrack(currentMusicTrack);
  if (!playImmediately) return;
  music.volume = Number($('#music-volume').value);
  music.play().then(updateMusicControls).catch(() => {
    $('#track-state').textContent = 'carrega para ouvir';
  });
}

function rememberMusicSequenceStart() {
  if (!pendingMusicOrder || !currentMusicTrack) return;
  try {
    window.localStorage.setItem(MUSIC_LAST_TRACK_KEY, currentMusicTrack.id);
    window.localStorage.setItem(MUSIC_LAST_ORDER_KEY, musicOrderSignature(pendingMusicOrder));
  } catch { /* A fila continua sem memória entre visitas se o armazenamento estiver bloqueado. */ }
  pendingMusicOrder = null;
}

initializeMusicQueue();
music.addEventListener('play', rememberMusicSequenceStart);
music.addEventListener('ended', () => advanceMusicTrack(true));
$('#music-next').addEventListener('click', () => advanceMusicTrack(!music.paused));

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
    console.error('A aplicação não conseguiu iniciar a cena 3D.', error);
    startFallbackExperience();
    showStartupFailure(error, Boolean(renderer));
  }
} else {
  console.warn('Three.js não carregou. A abrir o modo de compatibilidade da cabana.');
  startFallbackExperience();
  showStartupFailure(new Error('A biblioteca Three.js não foi carregada.'), false);
}

function showStartupFailure(error, rendererCreated) {
  const message = $('#webgl-message');
  if (!message) return;
  const heading = message.querySelector('p');
  const detail = message.querySelector('span');
  if (heading) heading.textContent = rendererCreated ? 'A cena 3D falhou durante o arranque.' : 'Este navegador não conseguiu abrir a cena 3D.';
  if (detail) detail.textContent = `Erro de arranque: ${error?.message || 'causa desconhecida'}`;
  message.hidden = false;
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
  function setOutsideCameraLimits(position, target) {
    const spherical = new THREE.Spherical().setFromVector3(position.clone().sub(target));
    controls.outsideThetaMin = spherical.theta - 0.58;
    controls.outsideThetaMax = spherical.theta + 0.58;
    controls.outsidePhiMin = Math.max(controls.minPolarAngle, spherical.phi - 0.25);
    controls.outsidePhiMax = Math.min(controls.maxPolarAngle, spherical.phi + 0.2);
    controls.outsideRadiusMin = spherical.radius * 0.75;
    controls.outsideRadiusMax = spherical.radius * 1.2;
  }
  controls.outsideLookOnly = true;
  setOutsideCameraLimits(camera.position, controls.target);
  controls.enabled = true;

  const observatoryCenter = Observatory3D.roomCenter;
  const grandmaGarageCenter = new THREE.Vector3(31, 0, 5);
  const outsideMapViews = {
    gingerbread: {
      position: new THREE.Vector3(12.7, 7.6, 15.5),
      target: new THREE.Vector3(2.7, 2.8, 0)
    },
    abandoned: {
      position: new THREE.Vector3(-7, 5.6, 2.5),
      target: new THREE.Vector3(-13, 2, -7)
    },
    observatory: {
      position: new THREE.Vector3(observatoryCenter.x + 7, 9, observatoryCenter.z + 10.5),
      target: new THREE.Vector3(observatoryCenter.x, 4, observatoryCenter.z)
    },
    'grandma-garage': {
      position: new THREE.Vector3(grandmaGarageCenter.x + 5.3, 6.8, grandmaGarageCenter.z + 20),
      target: new THREE.Vector3(grandmaGarageCenter.x, 3, grandmaGarageCenter.z)
    },
    fazenda: {
      position: new THREE.Vector3(0, 1.62, 27),
      target: new THREE.Vector3(0, 1.62, -8)
    }
  };

  const outside = new THREE.Group();
  const gingerbreadSite = new THREE.Group();
  const abandonedSite = new THREE.Group();
  const observatorySite = new THREE.Group();
  const grandmaGarageSite = new THREE.Group();
  const farmSite = new THREE.Group();
  grandmaGarageSite.position.copy(grandmaGarageCenter);
  outside.add(gingerbreadSite, abandonedSite, observatorySite, grandmaGarageSite);
  const inside = new THREE.Group();
  const mysteryInside = new THREE.Group();
  const nestInside = new THREE.Group();
  const observatoryInside = new THREE.Group();
  inside.position.x = 2.7;
  mysteryInside.position.set(-13, 0, -7);
  scene.add(outside, farmSite, inside, mysteryInside, nestInside, observatoryInside);
  farmSite.visible = false;
  inside.visible = false;
  mysteryInside.visible = false;
  nestInside.visible = false;
  observatoryInside.visible = false;
  let activeOutsideLocation = 'gingerbread';
  let farmStage = 'farm';
  let farmPerformanceMode = null;
  let farmFrameAccumulator = 0;
  let farmLastFrameTime = 0;

  function syncFarmPerformanceMode(enabled) {
    if (farmPerformanceMode === enabled) return;
    farmPerformanceMode = enabled;
    farmFrameAccumulator = 0;
    farmLastFrameTime = performance.now();
    renderer.shadowMap.enabled = !enabled;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, enabled ? 0.9 : 1.7));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (!enabled) renderer.shadowMap.needsUpdate = true;
  }

  function syncFarmStageUI() {
    const forestArrival = activeOutsideLocation === 'fazenda' && farmStage === 'forest';
    experience.classList.toggle('is-farm-arrival', forestArrival);
    const entryPanel = $('#farm-entry-panel');
    if (entryPanel) entryPanel.hidden = !forestArrival;
    const farmTitle = $('#farm-title');
    if (farmTitle) farmTitle.textContent = forestArrival ? 'Caminho da floresta' : 'Fazenda do Vovô';
    const interiorHint = $('#interior-hint');
    if (interiorHint) interiorHint.classList.toggle('is-visible', activeOutsideLocation === 'fazenda' && farmStage === 'farm');
  }

  function setOutsideLocation(location) {
    activeOutsideLocation = location;
    syncFarmPerformanceMode(location === 'fazenda');
    gingerbreadSite.visible = location === 'gingerbread';
    abandonedSite.visible = location === 'abandoned';
    observatorySite.visible = location === 'observatory';
    grandmaGarageSite.visible = location === 'grandma-garage';
    farmSite.visible = location === 'fazenda';
    outside.visible = location !== 'fazenda';
    experience.classList.toggle('is-away-location', location !== 'gingerbread');
    experience.classList.toggle('is-farm', location === 'fazenda');
    $('#welcome-panel').classList.toggle('is-hidden', location !== 'gingerbread');
    syncFarmStageUI();
    const interiorHint = $('#interior-hint');
    if (interiorHint) {
      interiorHint.classList.toggle('is-visible', location === 'fazenda' && farmStage === 'farm');
      if (location === 'fazenda' && interiorHint.lastChild) interiorHint.lastChild.textContent = ' Arrasta para olhar · WASD andar · Shift correr · ganha o jogo do galo para colher mandioca';
    }
    const destinationLabel = location === 'fazenda' ? 'Viajar para Portugal' : 'Viajar para o Brasil';
    const flightLabel = $('#map-flight-label'), flightButton = $('#map-flight-button');
    if (flightLabel) flightLabel.textContent = destinationLabel;
    flightButton?.setAttribute('aria-label', destinationLabel);
    const mapEyebrow = $('#map-eyebrow'), mapBoard = $('.map-board');
    if (mapEyebrow) mapEyebrow.textContent = location === 'fazenda' ? 'Fazenda do Vovô · Brasil' : 'Portugal · Dezembro para ti';
    mapBoard?.setAttribute('aria-label', location === 'fazenda' ? 'Local atual: Fazenda do Vovô, Brasil' : 'Mapa com quatro lugares para explorar');
    if (location === 'fazenda') {
      scene.background.set('#83c2ec');
      scene.fog = new THREE.FogExp2(farmStage === 'forest' ? '#a9bd9f' : '#c8d8c3', farmStage === 'forest' ? 0.014 : 0.0038);
      ambientLight.color.set('#fff0d4'); ambientLight.groundColor.set('#777344'); ambientLight.intensity = 1.65;
      sunLight.color.set('#fff3d6'); sunLight.intensity = 2.25; sunLight.position.set(-18, 24, 5);
    } else {
      scene.background.set('#15263b'); scene.fog = new THREE.Fog('#24384a', 24, 78);
      ambientLight.color.set('#d8efff'); ambientLight.groundColor.set('#293342'); ambientLight.intensity = 1.45;
      sunLight.color.set('#c7ddff'); sunLight.intensity = 1.6; sunLight.position.set(-11, 18, 8);
    }
  }

  const ambientLight = new THREE.HemisphereLight('#d8efff', '#293342', 1.45);
  scene.add(ambientLight);
  const sunLight = new THREE.DirectionalLight('#c7ddff', 1.6);
  sunLight.position.set(-11, 18, 8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -48;
  sunLight.shadow.camera.right = 48;
  sunLight.shadow.camera.top = 48;
  sunLight.shadow.camera.bottom = -48;
  scene.add(sunLight);

  const textureLoader = new THREE.TextureLoader();
  textureLoader.crossOrigin = undefined;
  const interactive = [];
  const snow = buildOutside(outside, interactive, grandmaGarageCenter);
  const chimneySmoke = buildChimneySmoke(outside);
  const door = buildCabinExterior(gingerbreadSite, interactive);

  const birdhouseFx = buildWinterBirdhouse(gingerbreadSite, nestInside, interactive);
  buildFarCabin(abandonedSite, [-13, 0, -7], 0.72, interactive);
  const abandonedPath = material('#dbe5e6', { roughness: 1 });
  for (let step = 0; step < 7; step++) {
    const z = -1.15 - step * 0.68;
    const x = -13 + Math.sin(step * 0.72) * 0.22;
    addMesh(abandonedSite, new THREE.DodecahedronGeometry(0.43 + (step % 3) * 0.05, 0), abandonedPath,
      [x, -0.13, z], [0, step * 0.28, 0], [1.25, 0.16, 0.82]);
  }
  const observatoryExteriorFx = Observatory3D.buildExterior(observatorySite, interactive);
  const observatoryFx = Observatory3D.buildRoom(observatoryInside, interactive);
  buildGrandmaGarage(grandmaGarageSite);
  let farmFx = { update() {} };
  try {
    farmFx = window.Fazenda3D?.build(farmSite, interactive) || farmFx;
  } catch (error) {
    console.error('A Fazenda do Vovô não carregou; as restantes cenas 3D continuam disponíveis.', error);
    const entryCopy = $('#farm-entry-panel .welcome-copy');
    if (entryCopy) {
      const details = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      entryCopy.textContent = `Erro ao carregar a fazenda: ${details}`;
    }
    farmSite.clear();
  }
  const indoorFx = buildInterior(inside, textureLoader, interactive, unlockedThrough, isLoveHeartUnlocked());
  const mysteryFx = buildMysteryInterior(mysteryInside, interactive);
  const mysteryLetter = mysteryFx.letter;
  setOutsideLocation(activeOutsideLocation);
  const telescopeView = ObservatoryView.create();
  let observatoryReturn = null;
  let cabinReturn = null;
  let telescopeViewOpen = false;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(10, 10);
  const clock = new THREE.Clock();
  let pendingTouchTap = null;
  const activeSceneTouches = new Set();

  let roomState = 'outside';
  let locationMapOpen = false;
  let transitioning = false;
  let letterSequence = null;
  let mysteryLetterOpen = false;
  let mysteryLetterCameraState = null;
  let mysteryReturn = null;
  let hoverRoot = null;
  let transitionData = null;
  let birdhouseReturn = null;
  let observatoryHatchOpen = false;
  let hatchCinematic = null;
  let doorAngle = 0;
  let doorTargetAngle = -0.35;
  let fireNoise = null;
  let chimneyNoise = null;
  let farmWind = null;
  let audioContext = null;
  let audioStarted = false;
  let toastTimer;
  let giftOpeningTimer = null;
  let activeGiftOpening = null;
  let sharedSyncBusy = false;
  let sharedWritesPending = 0;
  let sharedSyncErrorShown = false;
  const observatoryControls = ObservatoryControls.create({
    lauraNpc: observatoryFx.lauraNpc,
    player: observatoryFx.player,
    sol: observatoryFx.sol,
    navigation: observatoryFx.navigation,
    floorState: observatoryFx.floorState,
    stairTargets: {
      ground: observatoryFx.stairsHit.userData.target,
      upper: observatoryFx.stairsDownHit.userData.target
    },
    interior: observatoryInside,
    camera,
    canvas: renderer.domElement,
    actionButton: $('#observatory-action'),
    crouchButton: $('#observatory-crouch'),
    speechBubble: $('#character-dialogue'),
    speech3d: observatoryFx.speech3d,
    joystick: $('#observatory-joystick'),
    joystickKnob: $('#observatory-joystick-knob'),
    movementButtons: [...document.querySelectorAll('[data-move-direction]')],
    scopeButtons: [...document.querySelectorAll('[data-scope-direction]')],
    moonButton: $('#telescope-moon'),
    telescopes: [observatoryFx.telescope, observatoryExteriorFx.telescope],
    experience,
    telescopeTarget: observatoryFx.telescopeHit.userData.target,
    onAction: interactObservatory,
    onMoon: openMoonView,
    onScopeAim: (x, y, direction) => telescopeView.setAim(x, y, direction),
    canUseTelescope: () => observatoryHatchOpen,
    onPrompt: (prompt) => {
      if (roomState !== 'observatory-inside') return;
      const upperFloor = observatoryFx.floorState.current === 'upper';
      const floorHint = upperFloor ? 'anel telescópio' : 'clica nas escadas para subir';
      $('#interior-hint').lastChild.textContent = prompt
        ? ` ${prompt} · WASD mover · Shift para agachar · controlos táteis · ${floorHint} `
        : ` Arrasta para olhar · WASD mover · Shift para agachar · controlos táteis · ${floorHint} `;
    }
  });
  telescopeView.setOnClose(() => {
    telescopeViewOpen = false;
    observatoryControls.setScopeViewActive(false);
    observatoryControls.setActive(true);
  });

  updateDayStatus();
  updateChimneyState();
  window.setInterval(refreshCalendarClock, 60_000);

  $('#enter-button').addEventListener('click', () => enterCabin());
  $('#enter-farm-button').addEventListener('click', enterFarmFromForest);
  $('#leave-button').addEventListener('click', () => farmHouseInteriorActive ? exitFarmhouse() : activeOutsideLocation === 'fazenda' ? returnFromFarm() : leaveCabin());
  $('#map-open').addEventListener('click', openLocationMap);
  $('#map-flight-button')?.addEventListener('click', () => {
    if (activeOutsideLocation === 'fazenda') returnFromFarm();
    else travelToFarm();
  });
  $('#map-close').addEventListener('click', () => closeLocationMap());
  $('#map-overlay').addEventListener('click', (event) => {
    if (event.target === $('#map-overlay')) closeLocationMap();
  });
  document.querySelectorAll('[data-map-location]').forEach((button) => {
    button.addEventListener('click', () => visitMapLocation(button.dataset.mapLocation));
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (farmRace.active) {
      if (event.code === 'Space') {
        event.preventDefault();
        if (farmRace.phase === 'running') boostFarmRace();
      } else if (event.key === 'Escape' && farmRace.phase === 'selection') {
        event.preventDefault();
        closeFarmRace(true);
      }
      return;
    }
    if (farmGrainGame.active) {
      if (event.code === 'Space' && !event.repeat) {
        event.preventDefault();
        takeFarmGrain();
      }
      return;
    }
    if (farmSplash.active) {
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat && ['ground-ready', 'small-ready', 'big-ready'].includes(farmSplash.phase)) tryFarmJump();
        return;
      }
      if (event.key === 'Escape' && farmSplash.phase === 'result') {
        event.preventDefault();
        closeFarmSplashChallenge();
        return;
      }
    }
    if (farmTicTacToe.active) return;
    if (farmCutscene.active) {
      if (farmCutscene.phase !== 'musician-question' && (key === 'enter' || key === ' ')) {
        event.preventDefault();
        advanceFarmCutscene();
      }
      return;
    }
    if (event.code === 'Space' && activeOutsideLocation === 'fazenda' && farmStage === 'farm' && !farmHouseInteriorActive && !locationMapOpen && !farmMusicQuiz.active && !farmTicTacToe.active && !farmGrainGame.active && farmFx.isNearLakeRock(farmPlayer.x, farmPlayer.z)) {
      event.preventDefault();
      if (!event.repeat) tryFarmJump();
      return;
    }
    if (farmMusicQuiz.active) return;
    if (key === 'm' && roomState === 'outside' && !transitioning) {
      if (locationMapOpen) closeLocationMap();
      else openLocationMap();
      event.preventDefault();
      return;
    }
    if (activeOutsideLocation === 'fazenda' && ['w', 'a', 's', 'd'].includes(key)) { event.preventDefault(); return; }
    if (locationMapOpen || roomState !== 'outside' || transitioning || $('#modal-backdrop').classList.contains('is-open')) return;
    const horizontal = key === 'arrowleft' || key === 'a' ? -1 : key === 'arrowright' || key === 'd' ? 1 : 0;
    const vertical = key === 'arrowup' || key === 'w' ? -1 : key === 'arrowdown' || key === 's' ? 1 : 0;
    if (!horizontal && !vertical) return;
    event.preventDefault();
    controls.deltaTheta += horizontal * 0.08;
    controls.deltaPhi += vertical * 0.06;
  });
  $('#leave-button').textContent = '← Voltar ao exterior';
  $('#zoom-in').addEventListener('click', () => controls.zoom(false));
  $('#zoom-out').addEventListener('click', () => controls.zoom(true));
  $('#music-toggle').addEventListener('click', toggleMusic);
  $('#music-volume').addEventListener('input', (event) => {
    music.volume = Number(event.currentTarget.value);
  });
  $('#modal-close').addEventListener('click', closeModal);
  $('#modal-backdrop').addEventListener('click', (event) => {
    if (event.target === $('#modal-backdrop')) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (locationMapOpen && event.key === 'Escape') {
      closeLocationMap();
      event.preventDefault();
      return;
    }
    if (telescopeViewOpen && (event.key === 'Escape' || event.key.toLowerCase() === 'e')) {
      closeTelescopeView();
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape') closeModal();
  });

  window.addEventListener('pointerdown', (event) => {
    if (!event.target.closest?.('#music-toggle')) startAudioOnce();
  }, { once: true });
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerleave', clearHover);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', trackTouchTap);
  window.addEventListener('pointerup', finishTouchTap);
  window.addEventListener('pointercancel', cancelTouchTap);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  window.visualViewport?.addEventListener('resize', onResize);

  // Deixa o arranque síncrono terminar antes do primeiro frame: animate usa
  // estados locais declarados mais abaixo, incluindo farmPlayer.
  requestAnimationFrame(animate);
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, farmPerformanceMode ? 0.9 : 1.7));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  function requestLandscapeLock() {
    // O layout suporta retrato; deixa a orientação ao utilizador.
  }

  function onPointerMove(event) {
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    if (!transitioning && !letterSequence && !mysteryLetterOpen) updateHover();
  }

  function onPointerDown(event) {
    if (event.pointerType === 'touch') {
      activeSceneTouches.add(event.pointerId);
      pendingTouchTap = activeSceneTouches.size === 1
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : null;
      return;
    }
    activateInteractiveAtPointer(event);
  }
  function trackTouchTap(event) {
    if (event.pointerType !== 'touch' || !pendingTouchTap || event.pointerId !== pendingTouchTap.id) return;
    if (Math.hypot(event.clientX - pendingTouchTap.x, event.clientY - pendingTouchTap.y) > 10) {
      pendingTouchTap = null;
    }
  }

  function finishTouchTap(event) {
    if (event.pointerType !== 'touch') return;
    const tap = pendingTouchTap?.id === event.pointerId ? pendingTouchTap : null;
    const wasMultiTouch = activeSceneTouches.size > 1;
    activeSceneTouches.delete(event.pointerId);
    pendingTouchTap = null;
    if (tap && !wasMultiTouch && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 10) {
      activateInteractiveAtPointer(event);
    }
  }

  function cancelTouchTap(event) {
    if (event.pointerType !== 'touch') return;
    activeSceneTouches.delete(event.pointerId);
    if (pendingTouchTap?.id === event.pointerId) pendingTouchTap = null;
  }

  function activateInteractiveAtPointer(event) {
    if (transitioning || hatchCinematic || letterSequence || mysteryLetterOpen || $('#modal-backdrop').classList.contains('is-open')) return;
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(interactiveForCurrentRoom(), true)[0];
    if (!hit) return;
    const root = findInteractiveRoot(hit.object);
    if (!root) return;
    if (root.userData.kind === 'farm-house-photo') {
      showFarmhousePhoto(root.userData.src);
      return;
    }
    if (['farm-rosinha', 'farm-lost-piglet', 'farm-window-house', 'farm-house-exit', 'farm-beethoven-egg', 'farm-dog'].includes(root.userData.kind)) {
      activateFarmObject(root);
      return;
    }
    if (root.userData.kind === 'farm-cassava' || root.userData.kind === 'farm-maju' || root.userData.kind === 'farm-musician' || root.userData.kind === 'farm-chicken-gate' || root.userData.kind === 'farm-cousin' || root.userData.kind === 'farm-grain-shed') {
      activateFarmObject(root);
      return;
    }
    if (root.userData.kind === 'gift') openGift(root.userData.day);
    if (root.userData.kind === 'poem-paper') openGift(root.userData.day);
    if (root.userData.kind === 'love-heart') showLoveMessage();
    if (root.userData.kind === 'photo') showPhoto(root.userData.photo, root.userData.day);
    if (root.userData.kind === 'answer-paper') {
      const question = CALENDARIO.find((item) => item.day === root.userData.day);
      if (question) showQuestion(question);
    }
    if (root.userData.kind === 'locked-frame') showToast(`Esta fotografia aparece quando abrires a prenda do dia ${root.userData.day}.`);
    if (root.userData.kind === 'door') enterCabin();
    if (root.userData.kind === 'birdhouse') enterBirdhouse();
    if (root.userData.kind === 'observatory-door') enterObservatory();
    if (root.userData.kind === 'observatory-telescope') useObservatoryTelescope(true);
    if (root.userData.kind === 'observatory-hatch') openObservatoryHatch();
    if (root.userData.kind === 'observatory-poem') showObservatoryPoem();
    if (root.userData.kind === 'observatory-star-note') showLauraStarNote();
    if (root.userData.kind === 'observatory-sol' && !observatoryControls.petSol()) showToast('Aproxima-te do Sol para lhe fazer festinhas.');
    if (root.userData.kind === 'laura-npc') observatoryControls.talkToLaura();
    if (root.userData.kind === 'observatory-exit') leaveCabin();
    if (root.userData.kind === 'observatory-stairs-up') changeObservatoryFloor('upper');
    if (root.userData.kind === 'observatory-stairs-down') changeObservatoryFloor('ground');
    if (root.userData.kind === 'bird') birdhouseFx.react();
    if (root.userData.kind === 'mystery-window') {
      root.userData.toggle();
      enterMysteryCabin();
    }
    if (root.userData.kind === 'mystery-paper') openMysteryLetter();
    if (root.userData.kind === 'mystery-dog') showShimiBone();
  }
  function activateFarmObject(root) {
    if (!farmPlayer.active || farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active || farmSplash.active || transitioning || locationMapOpen) return;
    if (root.userData.kind === 'farm-cousin') {
      interactWithFarmChickenCousin(root);
      return;
    }
    if (root.userData.kind === 'farm-grain-shed') {
      interactWithFarmGrainShed();
      return;
    }
    if (root.userData.kind === 'farm-musician') {
      if (!farmMajuHelped) {
        showToast('Primeiro ajuda a Maju; depois podes fazer o desafio musical.');
        return;
      }
      if (!farmChickenQuest.delivered || !farmPigletQuest.completed || !farmBeethovenUnlocked || !farmSplash.completed) {
        const missing = [];
        if (!farmChickenQuest.delivered) missing.push('levar os grãos aos primos');
        if (!farmPigletQuest.completed) missing.push('devolver os dois filhotes à Rosinha');
        if (!farmBeethovenUnlocked) missing.push('ajudar o Beethoven a sair do ovo');
        if (!farmSplash.completed) missing.push('completar o desafio da Valentina no lago');
        showToast(`Antes de falares com Helena e Arlindo, falta ${missing.join(', ')}.`);
        return;
      }
      if (!farmMusicQuiz.completed) {
        beginFarmMusicQuizCutscene(root);
        return;
      }
      const result = farmFx.playMusician(root.userData.musicianId, farmPlayer.x, farmPlayer.z);
      if (result.status === 'too-far') showToast(`Aproxima-te de ${result.name} para ouvir ${root.userData.instrument}.`);
      else if (result.status === 'playing') {
        startAudioOnce();
        playFarmInstrumentPhrase(root.userData.musicianId);
        showToast(`${result.name} toca ${result.instrument}.`);
      }
      return;
    }
    if (root.userData.kind === 'farm-chicken-gate') {
      const hasKey = hasFarmInventoryItem('key');
      const result = farmFx.unlockChickenGate(farmPlayer.x, farmPlayer.z, hasKey && farmSelectedItem === 'key');
      if (result === 'too-far') showToast('Aproxima-te do portão do galinheiro para o destrancar.');
      else if (result === 'needs-key') showToast(hasKey ? 'Seleciona a chave no inventario (tecla 1) e clica no portao.' : 'Ajuda a Maju primeiro para receber a chave do galinheiro.');
      else if (result === 'opened') {
        removeFarmInventoryItem('key');
        showToast('O portão abriu! Clica num dos primos para falar com eles.');
      } else showToast('O portão do galinheiro já está aberto.');
      return;
    }
    if (root.userData.kind === 'farm-cassava') {
      const result = farmFx.harvestCassava(farmPlayer.x, farmPlayer.z);
      if (result === 'harvested') beginFarmRewardPickup('cassava', () => {
        addFarmInventoryItem('cassava', 'Mandioca');
        showToast('Mandioca guardada. Usa a tecla 1 ou toca no item; depois clica na Maju.');
      });
      else if (result === 'too-far') showToast('Aproxima-te da plantacao de mandioca para colher.');
      else if (result === 'needs-game') startFarmCassavaGame();
      else showToast(hasFarmInventoryItem('cassava') ? 'Ja tens mandioca no inventario. Leva-a a Maju.' : 'A mandioca ja foi colhida.');
      return;
    }

    if (root.userData.kind === 'farm-rosinha') { interactWithRosinha(); return; }
    if (root.userData.kind === 'farm-lost-piglet') { pickUpFarmPiglet(root); return; }
    if (root.userData.kind === 'farm-window-house') { enterFarmhouse(root); return; }
    if (root.userData.kind === 'farm-house-exit') { exitFarmhouse(); return; }
    if (root.userData.kind === 'farm-beethoven-egg') { hatchFarmhouseBeethoven(); return; }
    if (root.userData.kind === 'farm-dog') {
      const name = farmFx.interactFarmDog(root, farmPlayer.x, farmPlayer.z);
      if (name === 'too-far') showToast(`Aproxima-te de ${root.userData.dogName}.`);
      else if (root.userData.dogName === 'Valentina') openFarmSplashChallenge();
      else showToast(`${root.userData.dogName} abana a cauda ao ver-te!`);
      return;
    }
    const hasSelectedCassava = hasFarmInventoryItem('cassava') && farmSelectedItem === 'cassava';
    const result = farmFx.interactMaju(farmPlayer.x, farmPlayer.z, hasSelectedCassava);
    if (result.status === 'too-far') showToast('Aproxima-te da Maju para interagir.');
    else if (result.status === 'needs-cassava') showToast(hasFarmInventoryItem('cassava') ? 'Seleciona a mandioca no inventario e clica na Maju.' : 'Colhe mandioca na plantacao e traz uma raiz para a Maju.');
    else if (result.status === 'fed') {
      removeFarmInventoryItem('cassava');
      showToast('A Maju adorou a mandioca! Segue-a ate a poça.');
    }
    else if (result.status === 'busy') showToast('A Maju está a dançar.');
    else if (result.status === 'petted') showToast(`A Maju adora as festinhas! Mais ${result.remaining} festinhas e ela tem uma prenda para ti!`);
    else if (result.status === 'subtitle') beginFarmMajuKeyCutscene(result.text);
    else if (result.status === 'already-spoken') showToast('A Maju está feliz, de barriga para cima na lama.');
  }
  const farmInstrumentAudio = {
    helena: new Audio('./assets/audio/helena-trumpet-fanfare.mp3'),
    arlindo: new Audio('./assets/audio/arlindo-acoustic-guitar.mp3')
  };
  Object.values(farmInstrumentAudio).forEach((audio) => { audio.preload = 'auto'; audio.volume = 0.85; });
  function playFarmInstrumentPhrase(musicianId) {
    const selected = farmInstrumentAudio[musicianId];
    if (!selected) return;
    for (const audio of Object.values(farmInstrumentAudio)) {
      if (audio === selected) continue;
      audio.pause();
      audio.currentTime = 0;
    }
    selected.pause();
    selected.currentTime = 0;
    selected.play().catch(() => showToast('Não foi possível reproduzir o som do instrumento.'));
  }
  function showFarmSubtitle(text) {
    farmDialogue.textContent = text;
    farmDialogue.hidden = false;
    farmDialogue.classList.add('is-visible', 'is-subtitle');
    window.clearTimeout(farmDialogueTimer);
    farmDialogueTimer = window.setTimeout(hideFarmSubtitle, 5200);
  }
  function hideFarmSubtitle() {
    window.clearTimeout(farmDialogueTimer);
    farmDialogueTimer = null;
    farmDialogue.classList.remove('is-visible', 'is-subtitle');
    farmDialogue.hidden = true;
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
    if (hatchCinematic) return [];
    if (roomState === 'outside') {
      if (activeOutsideLocation === 'fazenda' && (farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active)) return [];
      if (activeOutsideLocation === 'fazenda' && farmSplash.active) return [];
      if (activeOutsideLocation === 'fazenda' && farmHouseInteriorActive) return interactive.filter((root) => ['farm-beethoven-egg', 'farm-house-exit', 'farm-house-photo'].includes(root.userData.kind));
      const locationKinds = activeOutsideLocation === 'gingerbread'
        ? ['door', 'birdhouse']
        : activeOutsideLocation === 'abandoned'
          ? ['mystery-window']
          : activeOutsideLocation === 'observatory'
            ? ['observatory-door']
            : activeOutsideLocation === 'fazenda' && farmPlayer.active
              ? ['farm-cassava', 'farm-maju', 'farm-musician', 'farm-chicken-gate', 'farm-cousin', 'farm-grain-shed', 'farm-rosinha', 'farm-lost-piglet', 'farm-window-house', 'farm-dog']
            : [];
      return interactive.filter((root) => locationKinds.includes(root.userData.kind));
    }
    if (roomState === 'birdhouse-inside') {
      return interactive.filter((root) => root.userData.kind === 'bird');
    }
    if (roomState === 'observatory-inside') {
      const currentFloor = observatoryFx.floorState.current;
      const allowed = currentFloor === 'upper'
        ? ['observatory-telescope', 'observatory-hatch', 'observatory-stairs-down']
        : ['observatory-stairs-up', 'observatory-exit', 'laura-npc', 'observatory-poem', 'observatory-star-note', 'observatory-sol'];
      return interactive.filter((root) => allowed.includes(root.userData.kind));
    }
    return interactive.filter((root) => roomState === 'mystery-inside'
      ? root.userData.kind === 'mystery-paper' || root.userData.kind === 'mystery-dog'
      : root.userData.kind !== 'door'
        && root.userData.kind !== 'mystery-window'
        && root.userData.kind !== 'mystery-paper'
        && root.userData.kind !== 'birdhouse'
        && root.userData.kind !== 'bird'
        && root.userData.kind !== 'locked-love-heart'
        && (root.userData.kind !== 'answer-paper' || Boolean(root.userData.answer)));
  }

  function openLocationMap() {
    if (roomState !== 'outside' || transitioning || locationMapOpen || farmCutscene.active || farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active || farmSplash.active || farmHouseInteriorActive) return;
    locationMapOpen = true;
    $('#map-overlay').hidden = false;
    $('#map-open').setAttribute('aria-expanded', 'true');
    $('#map-close').focus();
  }

  function closeLocationMap(restoreFocus = true) {
    if (!locationMapOpen) return;
    locationMapOpen = false;
    $('#map-overlay').hidden = true;
    $('#map-open').setAttribute('aria-expanded', 'false');
    if (restoreFocus) $('#map-open').focus();
  }

  function visitMapLocation(location) {
    if (location === 'fazenda') { travelToFarm(); return; }
    const view = outsideMapViews[location];
    if (!view || roomState !== 'outside' || transitioning) return;
    closeLocationMap();
    $('#welcome-panel').classList.toggle('is-hidden', location !== 'gingerbread');
    beginTransition(
      camera.position.clone(),
      controls.target.clone(),
      view.position.clone(),
      view.target.clone(),
      'outside',
      null,
      () => {
        setOutsideLocation(location);
        setOutsideCameraLimits(view.position, view.target);
      }
    );
  }

  let farmReturn = null;
  const farmMove = { x: 0, y: 0, pointer: null };
  const farmKeys = new Set();
  const farmDialogue = $('#farm-dialogue');
  let farmDialogueTimer = null;
  const farmPlayer = { x: 0, z: 15, yaw: 0, pitch: 0, height: 0, lookPointer: null, lastX: 0, lastY: 0, active: false };
  const farmCutscene = { active: false, phase: 'idle', ready: false, lineIndex: 0, cameraTween: null, revealTimer: 0 };
  let farmIntroductionCompleted = false;
  let farmCassavaGuardiansIntroduced = false;
  const farmChickenQuest = { accepted: false, grains: 0, delivered: false };
  const farmPigletQuest = { accepted: false, found: 0, returned: 0, carrying: null, completed: false };
  let farmBrazilFlagOwned = false;
  let farmBeethovenUnlocked = false;
  let farmHouseInteriorActive = false;
  let farmHouseReturn = null;
  const farmJump = { active: false, elapsed: 0, duration: 0.72, fromX: 0, fromZ: 0, toX: 0, toZ: 0 };
  const farmCutscenePanel = $('#farm-cutscene');
  const farmCutsceneSpeaker = $('#farm-cutscene-speaker');
  const farmCutsceneLine = $('#farm-cutscene-line');
  const farmCutsceneForm = $('#farm-cutscene-form');
  const farmCutsceneQuestion = $('#farm-cutscene-question');
  const farmCutsceneInput = $('#farm-cutscene-input');
  const farmCutsceneFeedback = $('#farm-cutscene-feedback');
  const farmCutsceneNext = $('#farm-cutscene-next');
  const farmInventoryPanel = $('#farm-inventory');
  const farmInventorySlots = [...document.querySelectorAll('[data-farm-inventory-slot]')];
  const farmVuvuzelaUseButton = $('#farm-vuvuzela-use');
  const farmJumpButton = $('#farm-jump-button');
  const farmSplashOverlay = $('#farm-splash');
  const farmSplashStatus = $('#farm-splash-status');
  const farmSplashCancelButton = $('#farm-splash-cancel');
  const farmSplashClimbButton = $('#farm-splash-climb');
  const farmSplashCloseButton = $('#farm-splash-close');
  const farmPickupFocus = $('#farm-pickup-focus');
  const farmPickupName = $('#farm-pickup-name');
  const farmMusicQuizOverlay = $('#farm-music-quiz');
  const farmMusicQuizProgress = $('#farm-music-quiz-progress');
  const farmMusicQuizTitle = $('#farm-music-quiz-title');
  const farmMusicQuizSpeaker = $('#farm-music-quiz-speaker');
  const farmMusicQuizPrompt = $('#farm-music-quiz-prompt');
  const farmMusicQuizVisual = $('#farm-quiz-visual');
  const farmMusicQuizChoices = $('#farm-quiz-choices');
  const farmMusicQuizFeedback = $('#farm-music-quiz-feedback');
  const farmMusicQuizNext = $('#farm-music-quiz-next');
  const farmGrainGameOverlay = $('#farm-grain-game');
  const farmGrainGameStatus = $('#farm-grain-game-status');
  const farmGrainGameCount = $('#farm-grain-game-count');
  const farmGrainGameSafeZone = $('#farm-grain-safe-zone');
  const farmGrainGameNeedle = $('#farm-grain-needle');
  const farmGrainGameSnake = $('#farm-grain-snake');
  const farmGrainGameTakeButton = $('#farm-grain-take');
  const farmGrainGameExitButton = $('#farm-grain-exit');
  const farmGrainGameGrainSlots = [...document.querySelectorAll('[data-farm-grain]')];
  const farmRaceOverlay = $('#farm-race');
  const farmRaceSelection = $('#farm-race-selection');
  const farmRaceChoiceButtons = [...document.querySelectorAll('[data-farm-race-choice]')];
  const farmRaceStartButton = $('#farm-race-start');
  const farmRaceCancelButton = $('#farm-race-cancel');
  const farmRaceCountdown = $('#farm-race-countdown');
  const farmRaceCountdownNumber = $('#farm-race-countdown-number');
  const farmRaceLanes = $('#farm-race-lanes');
  const farmRaceStatus = $('#farm-race-status');
  const farmRaceShout = $('#farm-race-shout');
  const farmRaceSpectators = $('#farm-race-spectators');
  const farmRaceRunButton = $('#farm-race-run');
  const farmRaceResult = $('#farm-race-result');
  const farmRaceResultTitle = $('#farm-race-result-title');
  const farmRaceResultLine = $('#farm-race-result-line');
  const farmRaceCloseButton = $('#farm-race-close');
  const farmCassavaOverlay = $('#farm-cassava-game');
  const farmCassavaStatus = $('#farm-cassava-status');
  const farmCassavaBoard = $('#farm-cassava-board');
  const farmCassavaRetry = $('#farm-cassava-retry');
  const farmCassavaClose = $('#farm-cassava-close');
  const farmCassavaCells = [...farmCassavaBoard.querySelectorAll('[data-farm-cell]')];
  const farmTicTacToe = { active: false, phase: 'idle', board: Array(9).fill(null), opponentTurn: 0, winningCells: [], cameraTween: null, returnView: null, returnWon: false, returnCassava: false };
  const farmMusicQuiz = { active: false, completed: false, index: 0, answered: false };
  const farmGrainGame = { active: false, phase: 'idle', grains: 0, elapsed: 0, marker: 0.02, direction: 1, safeStart: 0.4, wakeTimer: 0, returnPosition: null };
  const farmRace = {
    active: false, completed: false, trophyClaimed: false, phase: 'idle', selectedAnimal: null, runners: [],
    elapsed: 0, countdown: 0, pace: 0, lastBoostAt: -Infinity, nextShoutAt: 0, shoutIndex: 0, returnPosition: null
  };
  const farmSplash = { active: false, completed: false, phase: 'idle', elapsed: 0, valentinaScore: 0, lauraScore: 0, jumpingFromRock: false, jumpingStage: null };
  const farmInventory = [];
  let farmSelectedItem = null;
  let farmMajuHelped = false;
  let farmVuvuzelaOwned = false;
  let farmVuvuzelaEquipped = false;
  let farmRaceTrophyOwned = false;
  let farmFarewellComplete = false;
  const farmJoystick = $('#farm-joystick'), farmJoystickKnob = $('#farm-joystick-knob');
  const farmCousinDialogue = [
    { id: 'samuel', speaker: 'Samuel', line: 'Aloalo? Woah, estás mais crescida desde que te vi.' },
    { id: 'betina', speaker: 'Betina', line: 'Como sabemos que ela é a mesma Laura que conhecemos?' },
    { id: 'timoteo', speaker: 'Timóteo', line: 'Acho que vamos ter de fazer um pequeno interrogatório...' }
  ];
  const farmChickenQuestDialogue = [
    { id: 'samuel', speaker: 'Samuel', line: 'Os pintinhos tão cheios de fome, tadinhos.' },
    { id: 'betina', speaker: 'Betina', line: 'Deve haver grãos lá na casinha.' },
    { id: 'timoteo', speaker: 'Timóteo', line: 'Eu que não vou, minha galinha tá dormindo quietinha aqui.' },
    { id: 'betina', speaker: 'Betina', line: 'Opa, prima! Vi você aí não!' },
    { id: 'samuel', speaker: 'Samuel', line: 'Laura, cê poderia ir buscar grãos pras galinhas?' }
  ];
  const farmChickenThanksDialogue = [
    { id: 'chicken-cousins', speaker: 'Samuel, Betina e Timóteo', line: 'Salvou, priminha, obrigado!!!' }
  ];
  const farmPigletIntroLine = 'Os meus dois filhotes saíram a explorar a fazenda. Ajudas-me a encontrar os dois e trazê-los de volta?';
  const farmPigletThanksLine = 'Obrigada por reunires a minha família! Fica com a chave da casa das janelas.';
  const farmRaceAnimals = [
    { id: 'sol', name: 'Sol', icon: '🐕', pace: 1.02 },
    { id: 'piglet', name: 'Filhote de porco', icon: '🐖', pace: 1.03 },
    { id: 'rosinha', name: 'Rosinha', icon: '🐷', pace: 0.96 },
    { id: 'maju', name: 'Maju', icon: '🐽', pace: 0.99 },
    { id: 'hulk', name: 'Hulk', icon: '🐴', pace: 1.08 },
    { id: 'chicken', name: 'Galinha', icon: '🐔', pace: 1.05 }
  ];
  const farmRaceDrivers = [
    { name: 'Samuel', id: 'samuel' }, { name: 'Betina', id: 'betina' },
    { name: 'Timóteo', id: 'timoteo' }, { name: 'Helena', id: 'helena' },
  ];
  function hasFarmInventoryItem(id) {
    return farmInventory.some((item) => item.id === id);
  }
  function renderFarmInventory() {
    farmInventoryPanel.hidden = farmInventory.length === 0;
    experience.classList.toggle('has-farm-inventory', farmInventory.length > 0);
    farmInventorySlots.forEach((slot, index) => {
      const item = farmInventory[index];
      const icon = slot.querySelector('.farm-inventory-icon');
      const name = slot.querySelector('.farm-inventory-name');
      const equipped = Boolean(item?.id === 'vuvuzela' && farmVuvuzelaEquipped);
      const selected = Boolean(item && (farmSelectedItem === item.id || equipped));
      slot.disabled = !item;
      slot.classList.toggle('is-selected', selected);
      slot.setAttribute('aria-pressed', String(selected));
      slot.setAttribute('aria-label', item ? `Espaco ${index + 1}: ${item.name}${equipped ? ', equipada' : farmSelectedItem === item.id ? ', selecionado' : ''}` : `Espaco ${index + 1} vazio`);
      icon.innerHTML = !item ? '' : ['key', 'house-key'].includes(item.id)
        ? '<svg viewBox="0 0 64 42"><circle cx="15" cy="21" r="9" fill="none" stroke="#f4cb55" stroke-width="6"/><path d="M23 21h34v7H46v7h-8v-7H23z" fill="#f4cb55"/></svg>'
        : item.id === 'cassava'
          ? '<svg viewBox="0 0 64 42"><path d="M30 7c-5 6-7 12-6 18 1 4 4 6 8 7 4 1 8-2 8-7 0-7-4-13-10-18z" fill="#ead8ad" stroke="#9b7550" stroke-width="2"/><path d="M20 14c-3 5-4 9-2 13 1 3 4 4 7 2m17-12c4 4 5 8 3 12-1 3-4 4-7 2" fill="#ead8ad" stroke="#9b7550" stroke-width="2" stroke-linecap="round"/></svg>'
          : item.id === 'brazil-flag'
            ? '<svg viewBox="0 0 64 42"><path d="M6 6h52v30H6z" fill="#138344"/><path d="m32 9 20 12-20 12L12 21z" fill="#f4d447"/><circle cx="32" cy="21" r="7" fill="#2354a2"/><path d="M26 20q6-5 12 0" fill="none" stroke="#fff" stroke-width="1.3"/></svg>'
            : item.id === 'race-trophy'
              ? '<svg viewBox="0 0 64 42"><path d="M21 5h22v8c0 10-5 15-11 15s-11-5-11-15z" fill="#f0c64c" stroke="#9b6b22" stroke-width="2"/><path d="M21 9H9v5c0 7 5 10 13 10m21-15h12v5c0 7-5 10-13 10" fill="none" stroke="#e9bb43" stroke-width="4"/><path d="M29 27h6v7h-6zM23 34h18v5H23z" fill="#c68c32"/></svg>'
              : '<svg viewBox="0 0 64 42"><path d="M5 18h25l24-14v34L30 24H5z" fill="#f2c51d" stroke="#8c6714" stroke-width="2.5" stroke-linejoin="round"/><path d="M31 18h14v8H31z" fill="#128342"/><path d="M7 17v9" stroke="#8c6714" stroke-width="4" stroke-linecap="round"/></svg>';
      name.textContent = item?.name || '';
    });
    farmVuvuzelaUseButton.hidden = !farmVuvuzelaEquipped;
  }
  function addFarmInventoryItem(id, name) {
    if (hasFarmInventoryItem(id)) return true;
    if (farmInventory.length >= 3) {
      showToast('O inventario esta cheio. Tem espaco para tres objetos.');
      return false;
    }
    farmInventory.push({ id, name });
    renderFarmInventory();
    return true;
  }
  function removeFarmInventoryItem(id) {
    const index = farmInventory.findIndex((item) => item.id === id);
    if (index < 0) return;
    farmInventory.splice(index, 1);
    if (farmSelectedItem === id) farmSelectedItem = null;
    if (id === 'vuvuzela') {
      farmVuvuzelaOwned = false;
      farmVuvuzelaEquipped = false;
      farmFx.setVuvuzelaEquipped(camera, false);
    }
    renderFarmInventory();
  }
  function useFarmInventorySlot(index) {
    const item = farmInventory[index];
    if (!item || activeOutsideLocation !== 'fazenda' || farmStage !== 'farm') return;
    if (item.id === 'key' || item.id === 'house-key' || item.id === 'cassava') {
      if (farmVuvuzelaEquipped) {
        farmVuvuzelaEquipped = false;
        farmFx.setVuvuzelaEquipped(camera, false);
      }
      farmSelectedItem = farmSelectedItem === item.id ? null : item.id;
      renderFarmInventory();
      if (farmSelectedItem === 'key') showToast('Chave selecionada. Clica no portao do galinheiro para o abrir.');
      else if (farmSelectedItem === 'house-key') showToast('Chave selecionada. Clica na porta da casa com janelas.');
      else if (farmSelectedItem === 'cassava') showToast('Mandioca selecionada. Clica na Maju para lha dar.');
      return;
    }
    if (item.id === 'vuvuzela') {
      farmSelectedItem = null;
      farmVuvuzelaEquipped = !farmVuvuzelaEquipped;
      farmFx.setVuvuzelaEquipped(camera, farmVuvuzelaEquipped);
      renderFarmInventory();
      showToast(farmVuvuzelaEquipped ? 'Vuvuzela na mao. Usa F ou o botao Tocar.' : 'Guardaste a vuvuzela.');
    }
  }
  farmInventorySlots.forEach((slot) => {
    slot.addEventListener('click', () => useFarmInventorySlot(Number(slot.dataset.farmInventorySlot) - 1));
  });
  const farmSuccessDialogue = [
    { id: 'samuel', speaker: 'Samuel', line: 'Opaopa, desculpa termos duvidado!' },
    { id: 'betina', speaker: 'Betina', line: 'Parvos, reconhecia-te a quilómetros, priminha! Vem brincar na quinta connosco, há tanto a fazer!!' }
  ];
  const farmMusicQuizIntroDialogue = [
    { id: 'arlindo', speaker: 'Arlindo', line: 'E como tá, Laurinha?' },
    { id: 'helena', speaker: 'Helena', line: 'Tá diferente, pelos vistos. Curto do novo corte.' },
    { id: 'arlindo', speaker: 'Arlindo', line: 'Ainda se lembra do que te ensinei?' },
    { id: 'helena', speaker: 'Helena', line: 'Acho que tá na hora de testar.' },
    { id: 'arlindo', speaker: 'Arlindo', line: 'E que tal testar o que ela sabe sobre trompete também? Que que cê acha, Nena?' },
    { id: 'helena', speaker: 'Helena', line: 'Obaa, assim eu gosto!' }
  ];
  const farmCassavaGuardiansDialogue = [
    { id: 'beatriz', speaker: 'Beatriz', line: 'Opa Laurinha, quem disse que cê podia levar a mandioca assim sem mais nem menos?' },
    { id: 'fabricio', speaker: 'Fabrício', line: 'Não olha pra mim não, tem que escutar sua mãe...' },
    { id: 'jair', speaker: 'Jair', line: 'Plantamos isto quando cê ainda era pequenina. Que tal um jogo antes de colher?' },
    { id: 'beatriz', speaker: 'Beatriz', line: 'Solta o desafio!!!' }
  ];
  function showFarmCutsceneLine(dialogue) {
    farmCutsceneSpeaker.textContent = dialogue.speaker;
    farmCutsceneLine.textContent = dialogue.line;
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = false;
    farmCutsceneNext.disabled = !farmCutscene.ready;
    farmCutsceneNext.innerHTML = 'Continuar <span aria-hidden="true">↵</span>';
    if (dialogue.id) {
      const focus = dialogue.id === 'chicken-cousins'
        ? farmFx.getCutsceneFocus('chicken-cousins')
        : farmFx.getCharacterFocus(dialogue.id);
      tweenFarmCamera(farmShotPosition(focus, 5.2, 0.35), focus, 0.72, () => {
        farmCutscene.ready = true;
        farmCutsceneNext.disabled = false;
        farmCutsceneNext.focus();
      });
    }
  }
  function tweenFarmCamera(position, target, duration = 1.1, onComplete = null) {
    const fromDirection = camera.getWorldDirection(new THREE.Vector3());
    const fromTarget = camera.position.clone().add(fromDirection.multiplyScalar(10));
    farmCutscene.ready = false;
    farmCutsceneNext.disabled = true;
    farmCutscene.cameraTween = {
      fromPosition: camera.position.clone(), fromTarget,
      toPosition: position.clone(), toTarget: target.clone(),
      duration, elapsed: 0, onComplete
    };
  }
  function farmShotPosition(focus, distance = 7.5, height = 1.45) {
    return new THREE.Vector3(focus.x, focus.y + height, focus.z + distance);
  }
  function startFarmIntroduction() {
    if (farmIntroductionCompleted) {
      farmPlayer.active = true;
      updateFarmMovement(0);
      showToast('A quinta é tua! Os primos estão no galinheiro com as galinhas.');
      return;
    }
    hideFarmSubtitle();
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'cousins-dialogue';
    farmCutscene.lineIndex = 0;
    farmCutscene.revealTimer = 0;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    farmFx.setMusicianNameTagsVisible(false);
    showFarmCutsceneLine(farmCousinDialogue[0]);
  }
  function askFarmMusicianNames() {
    farmCutscene.phase = 'musician-question-dialogue';
    farmCutscene.ready = false;
    farmCutsceneSpeaker.textContent = 'Betina';
    farmCutsceneLine.textContent = 'Se és mesmo a Laura, quais são os nomes deles?';
    farmCutsceneNext.hidden = false;
    farmCutsceneNext.innerHTML = 'Continuar <span aria-hidden="true">↵</span>';
    farmCutsceneForm.hidden = true;
    farmCutsceneInput.value = '';
    farmCutsceneQuestion.textContent = 'Se és mesmo a Laura, quais são os nomes deles?';
    farmCutsceneFeedback.textContent = '';
    farmFx.faceMusiciansTowardCamera(true);
    const askerFocus = farmFx.getCharacterFocus('betina');
    tweenFarmCamera(farmShotPosition(askerFocus, 5.2, 0.35), askerFocus, 0.7, () => {
      farmCutscene.ready = true;
      farmCutsceneNext.disabled = false;
      farmCutsceneNext.focus();
    });
  }
  function showFarmMusicianAnswer() {
    farmCutscene.phase = 'musician-question';
    farmCutscene.ready = false;
    farmCutsceneNext.hidden = true;
    farmCutsceneForm.hidden = true;
    farmCutsceneSpeaker.textContent = '';
    farmCutsceneLine.textContent = '';
    farmFx.faceMusiciansTowardCamera(true);
    const musicFocus = farmFx.getCutsceneFocus('musicians');
    tweenFarmCamera(farmShotPosition(musicFocus, 8.2, 0.5), musicFocus, 0.9, () => {
      farmCutscene.ready = true;
      farmCutsceneForm.hidden = false;
      farmCutsceneInput.focus();
    });
  }
  function showFarmSuccessDialogue() {
    farmCutscene.phase = 'success-dialogue';
    farmCutscene.lineIndex = 0;
    farmCutscene.ready = true;
    farmFx.faceMusiciansTowardCamera(false);
    showFarmCutsceneLine(farmSuccessDialogue[0]);
    farmCutsceneNext.focus();
  }
  function finishFarmIntroduction() {
    farmIntroductionCompleted = true;
    farmCutscene.active = false;
    farmCutscene.phase = 'idle';
    farmCutscene.ready = false;
    farmCutscene.cameraTween = null;
    farmCutscenePanel.hidden = true;
    experience.classList.remove('is-farm-cutscene');
    farmFx.setMusicianNameTagsVisible(true);
    const position = new THREE.Vector3(0, 1.62, -19);
    const target = new THREE.Vector3(9, 1.62, -43);
    const direction = target.clone().sub(position).normalize();
    farmPlayer.x = position.x;
    farmPlayer.z = position.z;
    farmPlayer.yaw = Math.atan2(direction.x, -direction.z);
    farmPlayer.pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
    farmPlayer.active = true;
    updateFarmMovement(0);
    showToast('A quinta é tua! Os primos foram brincar com as galinhas no galinheiro.');
  }
  function beginChickenCoopReveal() {
    farmFx.placeCousinsAtChickenCoop();
    farmCutscene.phase = 'chicken-reveal';
    farmCutscene.ready = false;
    farmCutsceneSpeaker.textContent = 'Na quinta';
    farmCutsceneLine.textContent = 'Os primos já foram para o galinheiro brincar com as galinhas.';
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = true;
    const focus = farmFx.getCutsceneFocus('chickens');
    tweenFarmCamera(farmShotPosition(focus, 9.2, 2.0), focus, 1.0, () => { farmCutscene.revealTimer = 1.8; });
  }
  function showFarmMajuLine(line) {
    farmCutsceneSpeaker.textContent = 'Maju';
    farmCutsceneLine.textContent = line;
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = false;
    farmCutsceneNext.disabled = true;
    farmCutsceneNext.innerHTML = 'Continuar <span aria-hidden="true">&#8629;</span>';
    const focus = farmFx.getMajuFocus();
    tweenFarmCamera(farmShotPosition(focus, 4.8, 0.3), focus, 0.72, () => {
      farmCutscene.ready = true;
      farmCutsceneNext.disabled = false;
      farmCutsceneNext.focus();
    });
  }
  function beginFarmMajuKeyCutscene(text) {
    hideFarmSubtitle();
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'maju-key';
    farmCutscene.lineIndex = 0;
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    farmFx.setMusicianNameTagsVisible(false);
    showFarmMajuLine(text.replace(/^Maju:\s*/i, ''));
  }
  function returnFarmCameraToPlayer(onComplete) {
    const position = new THREE.Vector3(farmPlayer.x, 1.62, farmPlayer.z);
    const direction = new THREE.Vector3(
      Math.sin(farmPlayer.yaw) * Math.cos(farmPlayer.pitch),
      Math.sin(farmPlayer.pitch),
      -Math.cos(farmPlayer.yaw) * Math.cos(farmPlayer.pitch)
    );
    tweenFarmCamera(position, position.clone().add(direction), 0.8, onComplete);
  }
  function showFarmFarewellLine() {
    farmCutscene.phase = 'farm-farewell';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    farmCutsceneSpeaker.textContent = 'Todos';
    farmCutsceneLine.textContent = 'Tivemos saudades! Foi bom voltar a ver-te, até sempre Laurinha!';
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = true;
    const focus = new THREE.Vector3(60, 1.15, -52.1);
    tweenFarmCamera(farmShotPosition(focus, 15, 5), focus, 1.05, () => { farmCutscene.revealTimer = 4.2; });
  }
  function beginFarmFarewell() {
    if (farmFarewellComplete || activeOutsideLocation !== 'fazenda') return;
    farmFarewellComplete = true;
    hideFarmSubtitle();
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmFx.beginFarmFarewellScene();
    farmCutscene.active = true;
    farmCutscene.phase = 'farm-farewell';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    showFarmFarewellLine();
  }
  function takeLauraBackToPortugal() {
    farmCutscene.active = false;
    farmCutscene.phase = 'idle';
    farmCutscene.ready = false;
    farmCutscene.cameraTween = null;
    farmCutscenePanel.hidden = true;
    experience.classList.remove('is-farm-cutscene');
    farmFx.resetAfterFarewell();
    if (farmVuvuzelaEquipped) {
      farmVuvuzelaEquipped = false;
      farmFx.setVuvuzelaEquipped(camera, false);
      renderFarmInventory();
    }
    hideFarmSubtitle();
    closeLocationMap(false);
    launchFlightTransition(true);
    const view = outsideMapViews.gingerbread;
    beginTransition(camera.position.clone(), controls.target.clone(), view.position.clone(), view.target.clone(), 'outside', null, () => {
      setOutsideLocation('gingerbread');
      setOutsideCameraLimits(view.position, view.target);
      syncFireplaceSound();
    }, () => {
      farmPlayer.active = false;
      farmPlayer.lookPointer = null;
      farmKeys.clear(); resetFarmStick();
      farmReturn = null;
      openLocationMap();
    });
    transitionData.duration = 2700;
  }
  function beginFarmRewardPickup(type, onCollected) {
    const shouldStartFarmFarewell = type === 'race-trophy' && farmRace.completed && !farmFarewellComplete;
    const names = { key: 'Chave do galinheiro', 'house-key': 'Chave da casa', cassava: 'Mandioca', 'brazil-flag': 'Bandeira do Brasil', vuvuzela: 'Vuvuzela', 'race-trophy': 'Troféu Melhor Cowboy da Quinta' };
    hideFarmSubtitle();
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'item-pickup';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = true;
    farmPickupName.textContent = names[type] || 'Objeto';
    farmPickupFocus.hidden = false;
    experience.classList.add('is-farm-cutscene', 'is-farm-item-pickup');
    const focus = farmFx.getRewardFocus(type);
    const cameraFocus = focus.clone().add(new THREE.Vector3(0, 1.2, 0));
    tweenFarmCamera(farmShotPosition(cameraFocus, 5.2, 0.3), cameraFocus, 0.62, () => { farmCutscene.ready = true; });
    farmFx.collectRewardItem(type, camera, () => {
      onCollected?.();
      farmPickupFocus.hidden = true;
      farmFx.setMusicianNameTagsVisible(true);
      returnFarmCameraToPlayer(() => {
        farmCutscene.active = false;
        farmCutscene.phase = 'idle';
        farmCutscene.cameraTween = null;
        farmCutscenePanel.hidden = true;
        experience.classList.remove('is-farm-cutscene', 'is-farm-item-pickup');
        farmPlayer.active = true;
        updateFarmMovement(0);
        if (shouldStartFarmFarewell) beginFarmFarewell();
      });
    }, 0.72);
  }
  function finishFarmMajuKeyCutscene() {
    beginFarmRewardPickup('key', () => {
      farmMajuHelped = true;
      if (addFarmInventoryItem('key', 'Chave')) showToast('A Maju deu-te a chave. Seleciona-a no inventario para abrir o portao.');
    });
  }
  function beginFarmMusicQuizCutscene(root) {
    const musicianPosition = root?.getWorldPosition?.(new THREE.Vector3());
    if (musicianPosition && Math.hypot(farmPlayer.x - musicianPosition.x, farmPlayer.z - musicianPosition.z) > 7.5) {
      showToast('Aproxima-te do palco para falares com Helena e Arlindo.');
      return;
    }
    hideFarmSubtitle();
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'music-quiz-intro';
    farmCutscene.lineIndex = 0;
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    farmFx.setMusicianNameTagsVisible(false);
    farmFx.faceMusiciansTowardCamera(true);
    showFarmCutsceneLine(farmMusicQuizIntroDialogue[0]);
  }
  function finishFarmChickenCutscene(onReturn = null) {
    farmCutscene.phase = 'chicken-quest-return';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = true;
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = true;
    returnFarmCameraToPlayer(() => {
      farmCutscene.active = false;
      farmCutscene.phase = 'idle';
      farmCutscene.ready = false;
      farmCutscene.cameraTween = null;
      experience.classList.remove('is-farm-cutscene');
      farmPlayer.active = true;
      onReturn?.();
      updateFarmMovement(0);
    });
  }
  function beginFarmChickenQuestDialogue() {
    farmFx.faceChickenCousinsTowardPlayer(farmPlayer.x, farmPlayer.z);
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'chicken-quest-dialogue';
    farmCutscene.lineIndex = 0;
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    showFarmCutsceneLine(farmChickenQuestDialogue[0]);
  }
  function beginFarmChickenThanksDialogue() {
    farmChickenQuest.delivered = true;
    farmFx.faceChickenCousinsTowardPlayer(farmPlayer.x, farmPlayer.z);
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'chicken-thanks-dialogue';
    farmCutscene.lineIndex = 0;
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    showFarmCutsceneLine(farmChickenThanksDialogue[0]);
  }
  function interactWithFarmChickenCousin(root) {
    if (!farmFx.isChickenGateOpen()) {
      showToast('Abre o portão do galinheiro para falares com os primos.');
      return;
    }
    const focus = farmFx.getCharacterFocus(root.userData.cousinId);
    if (Math.hypot(farmPlayer.x - focus.x, farmPlayer.z - focus.z) > 4.7) {
      showToast(`Aproxima-te de ${root.userData.cousinId === 'timoteo' ? 'Timóteo' : root.userData.cousinId === 'betina' ? 'Betina' : 'Samuel'} para falar.`);
      return;
    }
    if (!farmChickenQuest.accepted) {
      beginFarmChickenQuestDialogue();
      return;
    }
    if (farmChickenQuest.delivered) {
      showToast('Os primos voltaram a brincar com as galinhas.');
      return;
    }
    if (farmChickenQuest.grains >= 4) {
      beginFarmChickenThanksDialogue();
      return;
    }
    showToast(`Os primos ainda precisam de grãos. Já tens ${farmChickenQuest.grains} de 4; procura a casinha.`);
  }
  function beginFarmPigletQuestDialogue() {
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'piglet-quest-dialogue';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    farmCutsceneSpeaker.textContent = 'Rosinha';
    farmCutsceneLine.textContent = farmPigletIntroLine;
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = false;
    farmCutsceneNext.innerHTML = 'Procurar os filhotes <span aria-hidden="true">↵</span>';
    const focus = farmFx.getRosinhaFocus();
    tweenFarmCamera(farmShotPosition(focus, 4.8, 0.4), focus, 0.72, () => {
      farmCutscene.ready = true;
      farmCutsceneNext.disabled = false;
      farmCutsceneNext.focus();
    });
  }
  function interactWithRosinha() {
    const proximity = farmFx.interactRosinha(farmPlayer.x, farmPlayer.z);
    if (proximity === 'too-far') { showToast('Aproxima-te da Rosinha para falares com ela.'); return; }
    if (farmPigletQuest.completed) { showToast('Rosinha e os filhotes estão juntos e felizes.'); return; }
    if (farmPigletQuest.carrying) {
      farmFx.returnLostPiglet(farmPigletQuest.carrying);
      farmPigletQuest.carrying = null;
      farmPigletQuest.returned++;
      if (farmPigletQuest.returned >= 2) beginFarmRosinhaThanksDialogue();
      else showToast(`Um filhote voltou para junto da Rosinha. Falta encontrar o outro (${farmPigletQuest.returned} de 2 devolvidos).`);
      return;
    }
    if (!farmPigletQuest.accepted) { beginFarmPigletQuestDialogue(); return; }
    showToast(`A Rosinha ainda espera os filhotes. Devolveste ${farmPigletQuest.returned} de 2.`);
  }
  function pickUpFarmPiglet(root) {
    if (!farmPigletQuest.accepted) { showToast('Fala com a Rosinha para saberes quem são estes filhotes.'); return; }
    if (farmPigletQuest.carrying) { showToast('Leva primeiro este filhote de volta à Rosinha.'); return; }
    const result = farmFx.pickUpLostPiglet(root.userData.pigletId, camera);
    if (result !== 'picked-up') { showToast('Este filhote já está a salvo.'); return; }
    farmPigletQuest.carrying = root.userData.pigletId;
    farmPigletQuest.found++;
    showToast('Apanhaste um filhote! Leva-o até à Rosinha.');
  }
  function beginFarmRosinhaThanksDialogue() {
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'piglet-thanks-dialogue';
    farmCutscene.lineIndex = 0;
    farmCutscene.ready = true;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    farmCutsceneSpeaker.textContent = 'Rosinha';
    farmCutsceneLine.textContent = farmPigletThanksLine;
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = false;
    farmCutsceneNext.disabled = false;
    farmCutsceneNext.innerHTML = 'Receber recompensa <span aria-hidden="true">↵</span>';
    farmCutsceneNext.focus();
  }
  function finishFarmRosinhaReward() {
    farmPigletQuest.completed = true;
    beginFarmRewardPickup('house-key', () => {
      addFarmInventoryItem('house-key', 'Chave da casa');
      showToast('A Rosinha deu-te a chave da casa com janelas.');
    });
  }
  function enterFarmhouse() {
    const hasKey = hasFarmInventoryItem('house-key') && farmSelectedItem === 'house-key';
    const result = farmFx.openFarmhouse(farmPlayer.x, farmPlayer.z, hasKey);
    if (result === 'too-far') { showToast('Aproxima-te da porta da casa com janelas.'); return; }
    if (result === 'needs-key') { showToast(hasFarmInventoryItem('house-key') ? 'Seleciona a chave da casa no inventário.' : 'A Rosinha tem a chave da casa. Ajuda-a a encontrar os filhotes.'); return; }
    if (result === 'opened') removeFarmInventoryItem('house-key');
    farmHouseReturn = { x: farmPlayer.x, z: farmPlayer.z, yaw: farmPlayer.yaw, pitch: farmPlayer.pitch };
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'farmhouse-opening';
    farmCutscene.ready = false;
    farmCutscene.revealTimer = 0;
    farmCutscenePanel.hidden = true;
    experience.classList.add('is-farm-cutscene');
    const focus = farmFx.getFarmhouseDoorFocus();
    tweenFarmCamera(farmShotPosition(focus, 4.4, 0.4), focus, 0.72, () => { farmCutscene.revealTimer = 0.72; });
  }
  function beginFarmhouseInteriorEntry() {
    farmCutscene.phase = 'farmhouse-entering';
    farmFx.setFarmhouseInterior(true);
    const view = farmFx.getFarmhouseInteriorView();
    tweenFarmCamera(view.position, view.target, 0.9, () => {
      farmHouseInteriorActive = true;
      const direction = view.target.clone().sub(view.position).normalize();
      farmPlayer.x = view.position.x;
      farmPlayer.z = view.position.z;
      farmPlayer.yaw = Math.atan2(direction.x, -direction.z);
      farmPlayer.pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
      farmPlayer.active = true;
      farmCutscene.active = false;
      farmCutscene.phase = 'idle';
      farmCutscene.ready = false;
      farmCutscene.cameraTween = null;
      farmCutscenePanel.hidden = true;
      experience.classList.remove('is-farm-cutscene');
      $('#leave-button').textContent = 'Sair da casa';
      updateFarmMovement(0);
      showToast(farmBeethovenUnlocked ? 'Beethoven passeia pela fazenda.' : 'Há um ovo dentro da casa. Aproxima-te e clica nele.');
    });
  }
  function exitFarmhouse() {
    if (!farmHouseInteriorActive || farmCutscene.active) return;
    const saved = farmHouseReturn || { x: 60, z: -56.4, yaw: 0, pitch: -0.05 };
    farmPlayer.x = saved.x;
    farmPlayer.z = saved.z;
    farmPlayer.yaw = saved.yaw;
    farmPlayer.pitch = saved.pitch;
    farmPlayer.active = false;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'farmhouse-exit';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = true;
    experience.classList.add('is-farm-cutscene');
    returnFarmCameraToPlayer(() => {
      farmFx.setFarmhouseInterior(false);
      farmHouseInteriorActive = false;
      farmCutscene.active = false;
      farmCutscene.phase = 'idle';
      farmCutscene.cameraTween = null;
      farmCutscenePanel.hidden = true;
      experience.classList.remove('is-farm-cutscene');
      farmPlayer.active = true;
      $('#leave-button').textContent = 'Voltar ao Mapa';
      updateFarmMovement(0);
    });
  }
  function hatchFarmhouseBeethoven() {
    if (!farmHouseInteriorActive) return;
    if (farmBeethovenUnlocked) { showToast('Beethoven já saiu do ovo e anda pela fazenda.'); return; }
    farmPlayer.active = false;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'beethoven-hatch-shake';
    farmCutscene.ready = false;
    farmCutscene.revealTimer = 0;
    farmCutscenePanel.hidden = true;
    experience.classList.add('is-farm-cutscene');
    farmFx.beginBeethovenHatch();
    const focus = farmFx.getFarmhouseEggFocus();
    const cameraPosition = new THREE.Vector3(focus.x + 2.4, focus.y + 0.9, focus.z - 3.8);
    tweenFarmCamera(cameraPosition, focus, 0.7, () => {
      farmCutscene.revealTimer = 0.9;
    });
  }
  function farmBeethovenShot(focus) {
    return new THREE.Vector3(
      THREE.MathUtils.clamp(focus.x + 2.4, 52.3, 68.5),
      Math.max(1.8, focus.y + 1.0),
      Math.max(-65.1, focus.z - 4.2)
    );
  }
  function showBeethovenDialogue(phase, speaker, line, focus) {
    farmCutscene.phase = phase;
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    farmCutsceneSpeaker.textContent = speaker;
    farmCutsceneLine.textContent = line;
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = false;
    farmCutsceneNext.disabled = true;
    farmCutsceneNext.innerHTML = 'Continuar <span aria-hidden="true">↵</span>';
    tweenFarmCamera(farmBeethovenShot(focus), focus, 0.68, () => {
      farmCutscene.ready = true;
      farmCutsceneNext.disabled = false;
      farmCutsceneNext.focus();
    });
  }
  function interactWithFarmGrainShed() {
    if (!farmFx.isChickenGateOpen()) {
      showToast('Abre o portão do galinheiro primeiro.');
      return;
    }
    if (!farmChickenQuest.accepted) {
      showToast('Fala com os primos para saberes o que precisam.');
      return;
    }
    if (farmChickenQuest.grains >= 4) {
      showToast('Já tens os quatro grãos. Leva-os aos primos!');
      return;
    }
    const result = farmFx.openGrainShed(farmPlayer.x, farmPlayer.z);
    if (result === 'too-far') {
      showToast('Aproxima-te da porta da casinha para entrar.');
      return;
    }
    farmGrainGame.returnPosition = { x: farmPlayer.x, z: farmPlayer.z, yaw: farmPlayer.yaw, pitch: farmPlayer.pitch };
    beginFarmGrainShedOpening(result === 'opened');
  }
  function beginFarmGrainShedOpening(openedNow) {
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'grain-shed-opening';
    farmCutscene.ready = false;
    farmCutscene.revealTimer = 0;
    farmCutscenePanel.hidden = true;
    experience.classList.add('is-farm-cutscene');
    const focus = farmFx.getGrainShedFocus();
    tweenFarmCamera(farmShotPosition(focus, 4.2, 0.55), focus, 0.72, () => {
      farmCutscene.revealTimer = openedNow ? 1.05 : 0.16;
    });
  }
  function beginFarmGrainShedEntry() {
    farmCutscene.phase = 'grain-shed-entering';
    const view = farmFx.getGrainShedInteriorView();
    tweenFarmCamera(view.position, view.target, 0.95, () => {
      const direction = view.target.clone().sub(view.position).normalize();
      farmPlayer.x = view.position.x;
      farmPlayer.z = view.position.z;
      farmPlayer.yaw = Math.atan2(direction.x, -direction.z);
      farmPlayer.pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
      beginFarmGrainSnakeWarning();
    });
  }
  function beginFarmGrainSnakeWarning() {
    farmPlayer.active = false;
    farmCutscene.active = true;
    farmCutscene.phase = 'grain-snake-warning';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    farmCutsceneSpeaker.textContent = 'Laura';
    farmCutsceneLine.textContent = 'Oh não, uma cascavel está a guardar os grãos! É melhor ter cuidado a pegar os grãos.';
    farmCutsceneForm.hidden = true;
    farmCutsceneNext.hidden = false;
    farmCutsceneNext.disabled = true;
    farmCutsceneNext.innerHTML = 'Continuar <span aria-hidden="true">↵</span>';
    const focus = farmFx.getGrainShedSnakeFocus();
    tweenFarmCamera(farmShotPosition(focus, 2.45, 0.18), focus, 0.68, () => {
      farmCutscene.ready = true;
      farmCutsceneNext.disabled = false;
      farmCutsceneNext.focus();
    });
  }
  function startFarmGrainMinigame() {
    farmCutscene.active = false;
    farmCutscene.phase = 'idle';
    farmCutscene.ready = false;
    farmCutscene.cameraTween = null;
    farmCutscenePanel.hidden = true;
    experience.classList.remove('is-farm-cutscene');
    experience.classList.add('is-farm-grain-game');
    farmGrainGameOverlay.hidden = false;
    farmGrainGame.active = true;
    farmGrainGame.phase = 'playing';
    farmGrainGame.grains = farmChickenQuest.grains;
    farmGrainGame.elapsed = 0;
    farmGrainGame.marker = 0.02;
    farmGrainGame.direction = 1;
    farmGrainGame.safeStart = 0.12 + Math.random() * 0.64;
    farmGrainGame.wakeTimer = 0;
    farmPlayer.active = true;
    renderFarmGrainGame('A cascavel está na mesa. Pressiona Espaço quando o marcador passar pela faixa calma.');
    farmGrainGameTakeButton.focus();
  }
  function renderFarmGrainGame(message) {
    farmGrainGameCount.textContent = `${farmGrainGame.grains} / 4 grãos`;
    farmGrainGameSafeZone.style.left = `${farmGrainGame.safeStart * 100}%`;
    farmGrainGameNeedle.style.left = `${farmGrainGame.marker * 100}%`;
    farmGrainGameGrainSlots.forEach((slot, index) => slot.classList.toggle('is-collected', index < farmGrainGame.grains));
    farmGrainGameSnake.textContent = farmGrainGame.phase === 'waking' ? '🐍 A cascavel acordou!' : '🐍 Cascavel a dormir';
    farmGrainGameOverlay.classList.toggle('is-snake-awake', farmGrainGame.phase === 'waking');
    farmGrainGameTakeButton.disabled = farmGrainGame.phase !== 'playing';
    farmGrainGameTakeButton.hidden = farmGrainGame.phase === 'success';
    farmGrainGameExitButton.hidden = farmGrainGame.phase !== 'success';
    farmGrainGameStatus.textContent = message;
  }
  function takeFarmGrain() {
    if (!farmGrainGame.active || farmGrainGame.phase !== 'playing') return;
    const safeEnd = farmGrainGame.safeStart + 0.2;
    if (farmGrainGame.marker >= farmGrainGame.safeStart && farmGrainGame.marker <= safeEnd) {
      farmGrainGame.grains++;
      farmChickenQuest.grains = farmGrainGame.grains;
      if (farmGrainGame.grains >= 4) {
        farmGrainGame.phase = 'success';
        renderFarmGrainGame('Conseguiste os quatro grãos sem acordar a cascavel. Sai da casinha e leva-os aos primos!');
        farmGrainGameExitButton.focus();
      } else {
        farmGrainGame.safeStart = 0.12 + Math.random() * 0.64;
        renderFarmGrainGame(`A cascavel continua dormindo. Tens ${farmGrainGame.grains} de 4 grãos; pega o próximo!`);
      }
      return;
    }
    farmGrainGame.phase = 'waking';
    farmGrainGame.wakeTimer = 1.45;
    renderFarmGrainGame('A cascavel se mexeu! Fica quietinha enquanto ela volta a dormir.');
  }
  function updateFarmGrainGame(delta) {
    if (!farmGrainGame.active) return;
    farmGrainGame.elapsed += delta;
    if (farmGrainGame.phase === 'playing' || farmGrainGame.phase === 'waking') {
      farmGrainGame.marker += farmGrainGame.direction * delta * 0.76;
      if (farmGrainGame.marker >= 0.98) { farmGrainGame.marker = 0.98; farmGrainGame.direction = -1; }
      if (farmGrainGame.marker <= 0.02) { farmGrainGame.marker = 0.02; farmGrainGame.direction = 1; }
      farmGrainGameNeedle.style.left = `${farmGrainGame.marker * 100}%`;
    }
    if (farmGrainGame.phase === 'waking') {
      farmGrainGame.wakeTimer -= delta;
      if (farmGrainGame.wakeTimer <= 0) {
        farmGrainGame.phase = 'playing';
        renderFarmGrainGame(`A cascavel voltou a dormir. Já tens ${farmGrainGame.grains} de 4 grãos; tenta outra vez!`);
      }
    }
  }
  function leaveFarmGrainShed() {
    if (!farmGrainGame.active || farmGrainGame.phase !== 'success') return;
    farmGrainGame.active = false;
    farmGrainGameOverlay.hidden = true;
    experience.classList.remove('is-farm-grain-game');
    farmCutscene.active = true;
    farmCutscene.phase = 'grain-shed-exit';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = true;
    experience.classList.add('is-farm-cutscene');
    const returnPosition = farmGrainGame.returnPosition;
    if (returnPosition) {
      farmPlayer.x = returnPosition.x;
      farmPlayer.z = returnPosition.z;
      farmPlayer.yaw = returnPosition.yaw;
      farmPlayer.pitch = returnPosition.pitch;
    }
    returnFarmCameraToPlayer(() => {
      farmCutscene.active = false;
      farmCutscene.phase = 'idle';
      farmCutscene.ready = false;
      farmCutscene.cameraTween = null;
      experience.classList.remove('is-farm-cutscene');
      farmPlayer.active = true;
      updateFarmMovement(0);
      showToast('Os quatro grãos estão contigo. Leva-os aos primos!');
    });
  }
  const farmMusicQuestions = [
    { instrument: 'Guitarra', performer: 'Arlindo', prompt: 'Que acorde aparece neste diagrama?', answer: 'Sol (G)', choices: ['Sol (G)', 'Dó (C)', 'Ré (D)'], image: () => guitarChordDiagram('SOL (G)', [3, 2, 0, 0, 0, 3]) },
    { instrument: 'Guitarra', performer: 'Arlindo', prompt: 'E neste diagrama, que acorde de guitarra está desenhado?', answer: 'Dó (C)', choices: ['Mi menor (Em)', 'Dó (C)', 'Lá menor (Am)'], image: () => guitarChordDiagram('DÓ (C)', ['x', 3, 2, 0, 1, 0]) },
    { instrument: 'Trompete', performer: 'Helena', prompt: 'No trompete em Si♭, que nota é tocada com as três válvulas abertas?', answer: 'Sol (G)', choices: ['Fá (F) · válvula 1', 'Sol (G) · abertas', 'Ré (D) · válvulas 1 e 3'], image: () => trumpetValveDiagram('SOL (G)', []) },
    { instrument: 'Trompete', performer: 'Helena', prompt: 'Qual combinação de válvulas toca Fá (F) no trompete em Si♭?', answer: 'Válvula 1', choices: ['Válvula 1', 'Válvulas 1 e 2', 'Válvula 2'], image: () => trumpetValveDiagram('FÁ (F)', [1]) }
  ];
  const farmMusicCorrectChoice = [0, 1, 1, 0];
  function guitarChordDiagram(name, frets) {
    const stringXs = [54, 86, 118, 150, 182, 214], fretYs = [62, 92, 122, 152, 182];
    const strings = stringXs.map((x, i) => `<line x1="${x}" y1="62" x2="${x}" y2="182" stroke="#1c1c1c" stroke-width="${i === 0 || i === 5 ? 2.4 : 1.7}"/>`).join('');
    const fretsSvg = fretYs.map((y, i) => `<line x1="54" y1="${y}" x2="214" y2="${y}" stroke="#444" stroke-width="${i === 0 ? 5 : 2}"/>`).join('');
    const notes = ['E', 'A', 'D', 'G', 'B', 'e'].map((note, i) => `<text x="${stringXs[i]}" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="#d23838">${note}</text>`).join('');
    const dots = frets.map((fret, i) => {
      if (fret === 'x') return `<text x="${stringXs[i]}" y="60" text-anchor="middle" font-size="18" font-weight="700" fill="#d23838">×</text>`;
      if (fret === 0) return `<circle cx="${stringXs[i]}" cy="42" r="5" fill="none" stroke="#1d55d4" stroke-width="2.5"/>`;
      return `<circle cx="${stringXs[i]}" cy="${62 + (fret - 0.5) * 30}" r="10" fill="#e43f48" stroke="#fff" stroke-width="1.5"/><text x="${stringXs[i]}" y="${66 + (fret - 0.5) * 30}" text-anchor="middle" font-size="11" font-weight="700" fill="white">${fret}</text>`;
    }).join('');
    return `<svg viewBox="0 0 268 218" xmlns="http://www.w3.org/2000/svg" aria-label="Diagrama de acorde de guitarra"><rect width="268" height="218" fill="#fffdf6"/><text x="134" y="24" text-anchor="middle" font-family="Arial,sans-serif" font-size="17" font-weight="800" fill="#111">GUITARRA</text>${notes}${strings}${fretsSvg}${dots}<text x="134" y="208" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" fill="#57534b">cordas da guitarra · casas 1 a 4</text></svg>`;
  }
  function trumpetValveDiagram(note, pressed) {
    const valves = [1, 2, 3].map((number, index) => {
      const x = 89 + index * 42, isPressed = pressed.includes(number);
      return `<rect x="${x}" y="92" width="26" height="58" rx="8" fill="${isPressed ? '#16804a' : '#d9c99c'}" stroke="#635331" stroke-width="2"/><rect x="${x - 3}" y="${isPressed ? 82 : 75}" width="32" height="13" rx="5" fill="${isPressed ? '#16804a' : '#d8b15c'}" stroke="#635331" stroke-width="2"/><text x="${x + 13}" y="172" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#30271b">${number}</text>`;
    }).join('');
    return `<svg viewBox="0 0 268 218" xmlns="http://www.w3.org/2000/svg" aria-label="Diagrama de válvulas de trompete"><rect width="268" height="218" fill="#fffdf6"/><text x="134" y="27" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="800" fill="#111">TROMPETE</text><path d="M43 69h28l18 13h99l23-18v45l-23-18H89L71 104H43z" fill="#d9ad36" stroke="#795d1c" stroke-width="3" stroke-linejoin="round"/><circle cx="43" cy="86" r="18" fill="#e5c25b" stroke="#795d1c" stroke-width="3"/>${valves}<text x="134" y="201" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" fill="#57534b">válvulas pressionadas a verde</text></svg>`;
  }
  function beginFarmMusicQuiz() {
    farmCutscene.active = false;
    farmCutscene.phase = 'idle';
    farmCutscene.ready = false;
    farmCutscene.cameraTween = null;
    farmCutscenePanel.hidden = true;
    experience.classList.remove('is-farm-cutscene');
    farmMusicQuiz.active = true;
    farmMusicQuiz.index = 0;
    farmMusicQuiz.answered = false;
    farmMusicQuizOverlay.hidden = false;
    experience.classList.add('is-farm-music-quiz');
    renderFarmMusicQuestion();
  }
  function renderFarmMusicQuestion() {
    const question = farmMusicQuestions[farmMusicQuiz.index];
    farmMusicQuizProgress.textContent = `Desafio musical · pergunta ${farmMusicQuiz.index + 1} de ${farmMusicQuestions.length} · ${question.instrument}`;
    farmMusicQuizTitle.textContent = `Pergunta de ${question.instrument.toLowerCase()}`;
    farmMusicQuizSpeaker.textContent = question.performer;
    farmMusicQuizPrompt.textContent = question.prompt;
    farmMusicQuizVisual.innerHTML = question.image();
    farmMusicQuizChoices.replaceChildren();
    farmMusicQuizFeedback.textContent = '';
    farmMusicQuiz.answered = false;
    farmMusicQuizNext.hidden = true;
    question.choices.forEach((answer, choiceIndex) => {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.className = 'farm-quiz-choice';
      choice.textContent = answer;
      choice.addEventListener('click', () => {
        if (farmMusicQuiz.answered) return;
        if (choiceIndex !== farmMusicCorrectChoice[farmMusicQuiz.index]) {
          farmMusicQuizFeedback.textContent = 'Ainda não — tenta outra opção. Podes tentar quantas vezes quiseres.';
          return;
        }
        farmMusicQuiz.answered = true;
        farmMusicQuizFeedback.textContent = 'Isso mesmo! Acertaste.';
        for (const button of farmMusicQuizChoices.querySelectorAll('button')) button.disabled = true;
        choice.classList.add('is-correct');
        farmMusicQuizNext.hidden = false;
        farmMusicQuizNext.focus();
      });
      farmMusicQuizChoices.append(choice);
    });
    farmMusicQuizChoices.querySelector('button')?.focus();
  }
  function beginFarmMusicRewardCutscene() {
    farmMusicQuiz.active = false;
    farmMusicQuiz.completed = true;
    farmMusicQuizOverlay.hidden = true;
    experience.classList.remove('is-farm-music-quiz');
    farmCutscene.active = true;
    farmCutscene.phase = 'music-reward-dialogue';
    farmCutscene.lineIndex = 0;
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    farmFx.faceMusiciansTowardCamera(true);
    const lines = [
      { id: 'arlindo', speaker: 'Arlindo', line: 'Opaa, mandou bem demais!' },
      { id: 'helena', speaker: 'Helena', line: 'Deve ter colado da minha versão maior, achei zoado!' },
      { id: 'arlindo', speaker: 'Arlindo', line: 'Tem aqui uma vuvuzela pra ti, usa ela quando achar necessário!' }
    ];
    farmCutscene.rewardLines = lines;
    showFarmCutsceneLine(lines[0]);
  }
  function finishFarmMusicReward() {
    farmFx.faceMusiciansTowardCamera(false);
    beginFarmRewardPickup('vuvuzela', () => {
      if (addFarmInventoryItem('vuvuzela', 'Vuvuzela')) {
        farmVuvuzelaOwned = true;
        showToast('Ganhaste a vuvuzela. Toca no item para a equipar; depois usa F ou Tocar.');
      }
    });
  }
  farmMusicQuizNext.addEventListener('click', () => {
    if (!farmMusicQuiz.active || !farmMusicQuiz.answered) return;
    farmMusicQuiz.index++;
    if (farmMusicQuiz.index >= farmMusicQuestions.length) beginFarmMusicRewardCutscene();
    else renderFarmMusicQuestion();
  });
  farmGrainGameTakeButton.addEventListener('click', takeFarmGrain);
  farmGrainGameExitButton.addEventListener('click', leaveFarmGrainShed);
  function playFarmVuvuzela() {
    if (!farmVuvuzelaOwned || !farmVuvuzelaEquipped || activeOutsideLocation !== 'fazenda' || locationMapOpen || farmCutscene.active || farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active || farmSplash.active) return;
    startAudioOnce();
    if (audioContext) {
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      const start = audioContext.currentTime + 0.015;
      const oscillator = audioContext.createOscillator();
      const sub = audioContext.createOscillator();
      const filter = audioContext.createBiquadFilter();
      const gain = audioContext.createGain();
      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(228, start);
      oscillator.frequency.linearRampToValueAtTime(217, start + 0.92);
      sub.type = 'square'; sub.frequency.setValueAtTime(114, start);
      filter.type = 'lowpass'; filter.frequency.setValueAtTime(740, start); filter.Q.setValueAtTime(1.2, start);
      oscillator.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(audioContext.destination);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.04);
      gain.gain.setValueAtTime(0.14, start + 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.02);
      oscillator.start(start); sub.start(start);
      oscillator.stop(start + 1.04); sub.stop(start + 1.04);
    }
    if (!farmRace.completed) beginFarmRaceCall();
    else showToast('Já conquistaste o título Melhor Cowboy da Quinta!');
  }
  farmVuvuzelaUseButton.addEventListener('click', playFarmVuvuzela);
  function beginFarmRaceCall() {
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmRace.active = true;
    farmRace.phase = 'call';
    farmRace.selectedAnimal = null;
    farmRace.runners = [];
    farmCutscene.active = true;
    farmCutscene.phase = 'race-call';
    farmCutscene.ready = false;
    farmCutscene.revealTimer = 0;
    farmCutscenePanel.hidden = true;
    experience.classList.remove('is-farm-race');
    experience.classList.add('is-farm-cutscene');
    farmFx.faceChickenCousinsTowardPlayer(farmPlayer.x, farmPlayer.z);
    const focus = farmFx.getCutsceneFocus('chicken-cousins');
    tweenFarmCamera(farmShotPosition(focus, 8.5, 1.1), focus, 0.8, () => { farmCutscene.revealTimer = 0.85; });
  }
  function resetFarmRacePanel() {
    farmRaceSelection.hidden = false;
    farmRaceCountdown.hidden = true;
    farmRaceLanes.hidden = true;
    farmRaceShout.hidden = true;
    farmRaceSpectators.hidden = true;
    farmRaceRunButton.hidden = true;
    farmRaceResult.hidden = true;
    farmRaceCloseButton.hidden = true;
    farmRaceStartButton.disabled = !farmRace.selectedAnimal;
    farmRaceChoiceButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.farmRaceChoice === farmRace.selectedAnimal));
    });
  }
  function openFarmRaceSelection() {
    farmRace.phase = 'selection';
    farmRaceOverlay.classList.remove('is-3d-race');
    farmRaceOverlay.hidden = false;
    farmRaceStatus.textContent = 'Escolhe o animal que vai correr contigo desde o lado direito da ponte até à casa em frente ao galinheiro.';
    farmRaceShout.textContent = '';
    resetFarmRacePanel();
    farmRaceChoiceButtons[0]?.focus();
  }
  farmRaceChoiceButtons.forEach((button) => button.addEventListener('click', () => {
    if (!farmRace.active || farmRace.phase !== 'selection') return;
    farmRace.selectedAnimal = button.dataset.farmRaceChoice;
    farmRaceStartButton.disabled = false;
    farmRaceChoiceButtons.forEach((choice) => choice.setAttribute('aria-pressed', String(choice === button)));
    farmRaceStatus.textContent = 'Boa escolha! O teu corredor está pronto para correr contigo até à casa.';
  }));
  function buildFarmRaceRunners() {
    const chosen = farmRaceAnimals.find((animal) => animal.id === farmRace.selectedAnimal);
    const remaining = farmRaceAnimals.filter((animal) => animal !== chosen).sort(() => Math.random() - 0.5);
    farmRace.runners = [{ driver: 'Laura', driverId: 'laura', animal: chosen, player: true, progress: 0, speed: 0.071 + chosen.pace * 0.004 }];
    farmRaceDrivers.forEach((driver, index) => {
      farmRace.runners.push({
        driver: driver.name, driverId: driver.id, animal: remaining[index], player: false, progress: 0,
        speed: 0.071 + Math.random() * 0.013 + remaining[index].pace * 0.004
      });
    });
    const scene = farmFx.startFarmRaceScene(farmPlayer.x, farmPlayer.z, farmRace.runners, farmBrazilFlagOwned);
    const view = scene?.camera;
    if (view) {
      camera.position.copy(view.position);
      camera.lookAt(view.target);
      controls.target.copy(view.target);
    }
    farmFx.setMusicianNameTagsVisible(false);
  }
  function startFarmRace() {
    if (!farmRace.active || farmRace.phase !== 'selection' || !farmRace.selectedAnimal) return;
    buildFarmRaceRunners();
    farmRaceOverlay.classList.add('is-3d-race');
    farmRaceSelection.hidden = true;
    farmRaceCountdown.hidden = false;
    farmRaceLanes.hidden = true;
    farmRaceSpectators.hidden = true;
    farmRaceStatus.textContent = 'Helena vai dar o sinal de partida!';
    farmRaceCountdownNumber.textContent = '5';
    farmRace.elapsed = 0;
    farmRace.countdown = 0;
    farmRace.pace = 0;
    farmRace.lastBoostAt = -Infinity;
    farmRace.nextShoutAt = 3.2;
    farmRace.shoutIndex = 0;
    farmRace.phase = 'countdown';
    startAudioOnce();
    playFarmInstrumentPhrase('helena');
  }
  farmRaceStartButton.addEventListener('click', startFarmRace);
  farmRaceCancelButton.addEventListener('click', () => closeFarmRace(true));
  farmRaceRunButton.addEventListener('click', boostFarmRace);
  function boostFarmRace() {
    if (!farmRace.active || farmRace.phase !== 'running' || farmRace.elapsed - farmRace.lastBoostAt < 0.15) return;
    farmRace.lastBoostAt = farmRace.elapsed;
    farmRace.pace = Math.min(1, farmRace.pace + 0.34);
    farmRaceStatus.textContent = 'A Laura e o seu corredor aceleram!';
  }
  function finishFarmRace(winner) {
    farmRace.phase = 'result';
    farmRaceOverlay.classList.remove('is-3d-race');
    farmRace.completed = Boolean(winner?.player);
    farmRaceRunButton.hidden = true;
    farmRaceCountdown.hidden = true;
    farmRaceShout.hidden = true;
    farmRaceResult.hidden = false;
    farmRaceCloseButton.hidden = false;
    if (winner?.player) {
      farmRaceResultTitle.textContent = 'Melhor Cowboy da Quinta';
      farmRaceResultLine.textContent = 'Ganhaste a corrida e conquistaste o prémio!';
      farmRaceStatus.textContent = 'A família celebra a campeã da quinta!';
    } else {
      farmRaceResultTitle.textContent = `${winner?.driver || 'Um dos primos'} venceu a corrida`;
      farmRaceResultLine.textContent = 'Quase! Toca em Correr ou carrega várias vezes na tecla Espaço para ganhar velocidade.';
      farmRaceStatus.textContent = 'A próxima corrida pode ser tua.';
    }
    farmRaceCloseButton.focus();
  }
  function updateFarmRace(delta) {
    if (!farmRace.active) return;
    const playerRunner = farmRace.runners.find((runner) => runner.player);
    const progress = playerRunner?.progress || 0;
    farmFx.updateFarmRaceScene(clock.elapsedTime, delta, farmRace.runners, farmRace.phase === 'running');
    const view = farmFx.getFarmRaceCamera(progress);
    const pose = farmFx.getFarmRacePose(progress);
    if (pose) {
      farmPlayer.x = pose.position.x;
      farmPlayer.z = pose.position.z;
      farmPlayer.yaw = pose.yaw;
      farmPlayer.pitch = 0;
    }
    if (view) {
      camera.position.copy(view.position);
      camera.lookAt(view.target);
      controls.target.copy(view.target);
    }
    if (farmRace.phase === 'countdown') {
      farmRace.countdown += delta;
      const number = Math.max(1, 5 - Math.floor(farmRace.countdown));
      farmRaceCountdownNumber.textContent = String(number);
      if (farmRace.countdown >= 5) {
        farmRace.phase = 'running';
        farmRace.elapsed = 0;
        farmRaceCountdown.hidden = true;
        farmRaceRunButton.hidden = false;
        farmRaceSpectators.hidden = true;
        farmRaceStatus.textContent = 'Já! Carrega em Espaço ou toca em Correr para acelerar!';
        farmRaceShout.hidden = false;
      }
      return;
    }
    if (farmRace.phase !== 'running') return;
    farmRace.elapsed += delta;
    farmRace.pace = Math.max(0, farmRace.pace - delta * 0.82);
    let winner = null;
    for (const runner of farmRace.runners) {
      const speed = runner.player
        ? runner.speed + farmRace.pace * 0.035
        : runner.speed;
      runner.progress = Math.min(1, runner.progress + speed * delta);
      if (!winner && runner.progress >= 1) winner = runner;
    }
    farmFx.updateFarmRaceScene(clock.elapsedTime, delta, farmRace.runners, true);
    const updatedProgress = playerRunner?.progress || 0;
    const updatedView = farmFx.getFarmRaceCamera(updatedProgress);
    const updatedPose = farmFx.getFarmRacePose(updatedProgress);
    if (updatedPose) {
      farmPlayer.x = updatedPose.position.x;
      farmPlayer.z = updatedPose.position.z;
      farmPlayer.yaw = updatedPose.yaw;
    }
    if (updatedView) {
      camera.position.copy(updatedView.position);
      camera.lookAt(updatedView.target);
      controls.target.copy(updatedView.target);
    }
    if (farmRace.elapsed >= farmRace.nextShoutAt) {
      const lines = [
        'Arlindo: Vai minha parceira das caminhadas!', 'Helena: Vai perder hein',
        'Jair: Corre, Laura, tu consegues!', 'Beatriz: Vai com tudo, prima!', 'Fabrício: Estamos na torcida!'
      ];
      farmRaceShout.textContent = lines[farmRace.shoutIndex % lines.length];
      farmRace.shoutIndex++;
      farmRace.nextShoutAt = farmRace.elapsed + 3.1 + Math.random() * 1.5;
    }
    if (winner) finishFarmRace(winner);
  }
  farmRaceCloseButton.addEventListener('click', () => closeFarmRace(false));
  function closeFarmRace(cancelled = false) {
    if (!farmRace.active) return;
    if (cancelled && farmRace.phase !== 'selection') return;
    farmRaceOverlay.hidden = true;
    farmRaceOverlay.classList.remove('is-3d-race');
    farmRace.phase = cancelled ? 'idle' : 'returning';
    farmCutscene.active = true;
    farmCutscene.phase = 'race-exit';
    farmCutscene.ready = false;
    farmCutscenePanel.hidden = true;
    experience.classList.remove('is-farm-race');
    experience.classList.add('is-farm-cutscene');
    if (!cancelled) {
      const playerRunner = farmRace.runners.find((runner) => runner.player);
      const pose = farmFx.getFarmRacePose(playerRunner?.progress || 0);
      if (pose) {
        farmPlayer.x = pose.position.x;
        farmPlayer.z = pose.position.z;
        farmPlayer.yaw = pose.yaw;
        farmPlayer.pitch = 0;
      }
    }
    farmFx.endFarmRaceScene();
    returnFarmCameraToPlayer(() => {
      farmCutscene.active = false;
      farmCutscene.phase = 'idle';
      farmCutscene.ready = false;
      farmCutscene.cameraTween = null;
      farmRace.active = false;
      experience.classList.remove('is-farm-cutscene');
      farmFx.setMusicianNameTagsVisible(true);
      farmPlayer.active = true;
      farmPlayer.lookPointer = null;
      updateFarmMovement(0);
      if (cancelled) return;
      if (farmRace.completed && !farmRace.trophyClaimed) {
        farmRace.trophyClaimed = true;
        beginFarmRewardPickup('race-trophy', () => {
          farmRaceTrophyOwned = addFarmInventoryItem('race-trophy', 'Troféu Melhor Cowboy');
        });
      } else if (farmRace.completed) showToast('Já tens o troféu Melhor Cowboy da Quinta no inventário!');
      else showToast('Toca na vuvuzela para tentares outra corrida.');
    });
  }
  function advanceFarmCutscene() {
    if (!farmCutscene.active || !farmCutscene.ready) return;
    if (farmCutscene.phase === 'cousins-dialogue') {
      farmCutscene.lineIndex++;
      if (farmCutscene.lineIndex < farmCousinDialogue.length) {
        showFarmCutsceneLine(farmCousinDialogue[farmCutscene.lineIndex]);
      } else {
        askFarmMusicianNames();
      }
      return;
    }
    if (farmCutscene.phase === 'musician-question-dialogue') {
      showFarmMusicianAnswer();
      return;
    }
    if (farmCutscene.phase === 'music-quiz-intro') {
      farmCutscene.lineIndex++;
      if (farmCutscene.lineIndex < farmMusicQuizIntroDialogue.length) {
        showFarmCutsceneLine(farmMusicQuizIntroDialogue[farmCutscene.lineIndex]);
      } else {
        beginFarmMusicQuiz();
      }
      return;
    }
    if (farmCutscene.phase === 'chicken-quest-dialogue') {
      farmCutscene.lineIndex++;
      if (farmCutscene.lineIndex < farmChickenQuestDialogue.length) {
        showFarmCutsceneLine(farmChickenQuestDialogue[farmCutscene.lineIndex]);
      } else {
        farmChickenQuest.accepted = true;
        finishFarmChickenCutscene(() => showToast('A casinha está ao lado do galinheiro. Vai buscar quatro grãos para os pintinhos.'));
      }
      return;
    }
    if (farmCutscene.phase === 'chicken-thanks-dialogue') {
      farmCutscene.lineIndex++;
      if (farmCutscene.lineIndex < farmChickenThanksDialogue.length) showFarmCutsceneLine(farmChickenThanksDialogue[farmCutscene.lineIndex]);
      else finishFarmChickenCutscene(() => showToast('Os pintinhos já têm comida. Obrigado pela ajuda!'));
      return;
    }
    if (farmCutscene.phase === 'piglet-quest-dialogue') {
      farmPigletQuest.accepted = true;
      farmFx.beginLostPigletSearch();
      finishFarmChickenCutscene(() => showToast('Dois filhotes estão espalhados pela fazenda. Apanha-os e leva-os de volta à Rosinha.'));
      return;
    }
    if (farmCutscene.phase === 'piglet-thanks-dialogue') {
      finishFarmRosinhaReward();
      return;
    }
    if (farmCutscene.phase === 'grain-snake-warning') {
      startFarmGrainMinigame();
      return;
    }
    if (farmCutscene.phase === 'beethoven-laura') {
      farmFx.startBeethovenWolf();
      showBeethovenDialogue('beethoven-wolf-hungry', 'Lobo', 'fome...', new THREE.Vector3(60, 0.8, -60.4));
      return;
    }
    if (farmCutscene.phase === 'beethoven-wolf-hungry') {
      farmCutscene.phase = 'beethoven-wolf-approach';
      farmCutscenePanel.hidden = true;
      farmCutscene.revealTimer = 0.45;
      return;
    }
    if (farmCutscene.phase === 'beethoven-rawr') {
      farmFx.scareWolfAway();
      farmCutscene.phase = 'beethoven-wolf-retreat';
      farmCutsceneSpeaker.textContent = 'Lobo';
      farmCutsceneLine.textContent = 'VISH VOU ME METER COM O BICHO NÃO TOU FORA';
      farmCutsceneNext.hidden = true;
      farmCutscenePanel.hidden = false;
      farmCutscene.revealTimer = 1.7;
      return;
    }
    if (farmCutscene.phase === 'maju-key') {
      if (farmCutscene.lineIndex === 0) {
        farmCutscene.lineIndex = 1;
        farmCutscene.ready = false;
        showFarmMajuLine('Toma, esta chave abre o galinheiro!');
      } else finishFarmMajuKeyCutscene();
      return;
    }
    if (farmCutscene.phase === 'music-reward-dialogue') {
      farmCutscene.lineIndex++;
      if (farmCutscene.lineIndex < farmCutscene.rewardLines.length) showFarmCutsceneLine(farmCutscene.rewardLines[farmCutscene.lineIndex]);
      else finishFarmMusicReward();
      return;
    }
    if (farmCutscene.phase === 'cassava-guardians-dialogue') {
      farmCutscene.lineIndex++;
      if (farmCutscene.lineIndex < farmCassavaGuardiansDialogue.length) {
        showFarmCutsceneLine(farmCassavaGuardiansDialogue[farmCutscene.lineIndex]);
      } else {
        farmCutscene.active = false;
        farmCutscene.phase = 'idle';
        farmCutscene.ready = false;
        farmCutscene.cameraTween = null;
        farmCutscenePanel.hidden = true;
        experience.classList.remove('is-farm-cutscene');
        farmFx.faceGuardiansTowardCamera(false);
        farmPlayer.active = true;
        updateFarmMovement(0);
        startFarmCassavaGame();
      }
      return;
    }
    if (farmCutscene.phase === 'success-dialogue') {
      farmCutscene.lineIndex++;
      if (farmCutscene.lineIndex < farmSuccessDialogue.length) {
        showFarmCutsceneLine(farmSuccessDialogue[farmCutscene.lineIndex]);
      } else {
        beginChickenCoopReveal();
      }
    }
  }
  farmCutsceneNext.addEventListener('click', advanceFarmCutscene);
  farmCutsceneForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!farmCutscene.active || farmCutscene.phase !== 'musician-question' || !farmCutscene.ready) return;
    const answer = farmCutsceneInput.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const names = answer.replace(/[^a-z+]+/g, ' ').split(/[\s+]+/).filter((word) => word && word !== 'e');
    const correct = names.length === 2 && names.includes('arlindo') && names.includes('helena');
    if (!correct) {
      farmCutsceneFeedback.textContent = 'Ainda não! Tenta outra vez: escreve os dois nomes em qualquer ordem.';
      farmCutsceneInput.select();
      return;
    }
    farmCutsceneFeedback.textContent = '';
    showFarmSuccessDialogue();
  });
  function updateFarmCutscene(delta) {
    if (!farmCutscene.active) return;
    const tween = farmCutscene.cameraTween;
    if (tween) {
      tween.elapsed += delta;
      const progress = THREE.MathUtils.clamp(tween.elapsed / tween.duration, 0, 1);
      const eased = progress * progress * (3 - 2 * progress);
      camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
      const target = new THREE.Vector3().lerpVectors(tween.fromTarget, tween.toTarget, eased);
      camera.lookAt(target);
      controls.target.copy(target);
      if (progress >= 1) {
        farmCutscene.cameraTween = null;
        tween.onComplete?.();
      }
      return;
    }
    if (farmCutscene.phase === 'beethoven-hatch-shake') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) {
        farmFx.peekBeethoven();
        farmCutscene.phase = 'beethoven-hatch-peek';
        farmCutscene.revealTimer = 1.15;
      }
      return;
    }
    if (farmCutscene.phase === 'beethoven-hatch-peek') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) {
        farmFx.jumpBeethoven();
        farmCutscene.phase = 'beethoven-hatch-jump';
        const focus = new THREE.Vector3(61.5, 1, -59.3);
        tweenFarmCamera(farmBeethovenShot(focus), focus, 0.42, () => { farmCutscene.revealTimer = 1.05; });
      }
      return;
    }
    if (farmCutscene.phase === 'beethoven-hatch-jump') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) {
        farmFx.landBeethoven();
        showBeethovenDialogue('beethoven-laura', 'Laura', 'Beethoven!! Olha onde ce foi se meter menino', new THREE.Vector3(61.5, 1.1, -59.3));
      }
      return;
    }
    if (farmCutscene.phase === 'beethoven-wolf-approach') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) {
        farmFx.protectWithBeethoven();
        showBeethovenDialogue('beethoven-rawr', 'Beethoven', 'rawr', new THREE.Vector3(62, 1.1, -59.8));
      }
      return;
    }
    if (farmCutscene.phase === 'beethoven-wolf-retreat') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) {
        farmFx.finishBeethovenHatch();
        farmBeethovenUnlocked = true;
        farmCutscenePanel.hidden = true;
        returnFarmCameraToPlayer(() => {
          farmCutscene.active = false;
          farmCutscene.phase = 'idle';
          farmCutscene.cameraTween = null;
          experience.classList.remove('is-farm-cutscene');
          farmPlayer.active = true;
          updateFarmMovement(0);
          showToast('Beethoven nasceu e jÃ¡ passeia pela fazenda.');
        });
      }
      return;
    }
    if (farmCutscene.phase === 'farm-farewell') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) takeLauraBackToPortugal();
      return;
    }
    if (farmCutscene.phase === 'chicken-reveal') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) {
        farmCutscene.phase = 'return';
        const position = new THREE.Vector3(0, 1.62, -19);
        const target = new THREE.Vector3(9, 1.62, -43);
        tweenFarmCamera(position, target, 1.15, finishFarmIntroduction);
      }
      return;
    }
    if (farmCutscene.phase === 'grain-shed-opening') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) beginFarmGrainShedEntry();
      return;
    }
    if (farmCutscene.phase === 'farmhouse-opening') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) beginFarmhouseInteriorEntry();
      return;
    }
    if (farmCutscene.phase === 'race-call') {
      farmCutscene.revealTimer -= delta;
      if (farmCutscene.revealTimer <= 0) {
        farmCutscene.active = false;
        farmCutscene.phase = 'idle';
        farmCutscene.ready = false;
        farmCutscene.cameraTween = null;
        experience.classList.remove('is-farm-cutscene');
        experience.classList.add('is-farm-race');
        openFarmRaceSelection();
      }
    }
  }
  const farmTicTacToeLines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];
  function getFarmTicTacToeWin(board) {
    return farmTicTacToeLines.find((line) => board[line[0]] && board[line[0]] === board[line[1]] && board[line[1]] === board[line[2]]) || null;
  }
  function renderFarmCassavaGame() {
    for (let index = 0; index < farmCassavaCells.length; index++) {
      const cell = farmCassavaCells[index];
      const mark = farmTicTacToe.board[index];
      cell.textContent = mark || '';
      cell.disabled = farmTicTacToe.phase !== 'player-turn' || Boolean(mark);
      cell.classList.toggle('is-x', mark === 'X');
      cell.classList.toggle('is-o', mark === 'O');
      cell.classList.toggle('is-winning-cell', farmTicTacToe.winningCells.includes(index));
      cell.setAttribute('aria-label', `Casa ${index + 1}, ${mark ? `marca ${mark}` : 'vazia'}`);
    }
  }
  function startFarmGameCameraTween(position, target, duration, onComplete = null) {
    farmTicTacToe.cameraTween = {
      fromPosition: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPosition: position.clone(),
      toTarget: target.clone(),
      duration, elapsed: 0, onComplete
    };
  }
  function advanceFarmGameCameraTween(delta) {
    const tween = farmTicTacToe.cameraTween;
    if (!tween) return false;
    tween.elapsed += delta;
    const progress = THREE.MathUtils.clamp(tween.elapsed / tween.duration, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
    const target = new THREE.Vector3().lerpVectors(tween.fromTarget, tween.toTarget, eased);
    camera.lookAt(target);
    controls.target.copy(target);
    if (progress >= 1) {
      farmTicTacToe.cameraTween = null;
      tween.onComplete?.();
    }
    return true;
  }
  function finishFarmCassavaChallengeClose() {
    const won = farmTicTacToe.returnWon;
    const cassavaReady = farmTicTacToe.returnCassava;
    farmTicTacToe.returnCassava = false;
    farmTicTacToe.active = false;
    farmTicTacToe.phase = 'idle';
    farmTicTacToe.cameraTween = null;
    farmTicTacToe.returnView = null;
    farmCassavaOverlay.hidden = true;
    experience.classList.remove('is-farm-game');
    if (won && cassavaReady) {
      beginFarmRewardPickup('cassava', () => {
        addFarmInventoryItem('cassava', 'Mandioca');
        showToast('Mandioca guardada. Seleciona o item e clica na Maju para lha dar.');
      });
    } else if (won) showToast('Ganhaste! A mandioca esta desbloqueada. Aproxima-te da plantacao para a colher.');
    else showToast('Para colher mandioca, tens de ganhar o jogo do galo aos guardioes.');
  }
  function beginFarmCassavaGuardiansDialogue() {
    hideFarmSubtitle();
    farmPlayer.active = false;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
    farmCutscene.active = true;
    farmCutscene.phase = 'cassava-guardians-dialogue';
    farmCutscene.lineIndex = 0;
    farmCutscene.ready = true;
    farmCutscene.revealTimer = 0;
    farmCutscenePanel.hidden = false;
    experience.classList.add('is-farm-cutscene');
    farmFx.faceGuardiansTowardCamera(true);
    showFarmCutsceneLine(farmCassavaGuardiansDialogue[0]);
  }
  function startFarmCassavaGame() {
    if (farmTicTacToe.active) return;
    if (!farmCassavaGuardiansIntroduced) {
      farmCassavaGuardiansIntroduced = true;
      beginFarmCassavaGuardiansDialogue();
      return;
    }
    const result = farmFx.startCassavaChallenge(farmPlayer.x, farmPlayer.z);
    if (result === 'too-far') { showToast('Aproxima-te da plantação para desafiares Fabrício, Beatriz e Jair.'); return; }
    if (result === 'already-harvested') { showToast('Já colheste mandioca. Leva-a até à Maju.'); return; }
    farmTicTacToe.active = true;
    farmTicTacToe.phase = 'drawing-grid';
    farmTicTacToe.board = Array(9).fill(null);
    farmTicTacToe.opponentTurn = 0;
    farmTicTacToe.winningCells = [];
    farmTicTacToe.returnView = { position: camera.position.clone(), target: controls.target.clone() };
    farmTicTacToe.returnWon = false;
    farmTicTacToe.returnCassava = false;
    farmKeys.clear(); resetFarmStick(); farmPlayer.lookPointer = null;
    farmCassavaStatus.textContent = 'Fabrício risca o tabuleiro na terra com um pau. Vais jogar primeiro com X.';
    farmCassavaRetry.hidden = true;
    farmCassavaClose.hidden = true;
    farmCassavaOverlay.hidden = false;
    experience.classList.add('is-farm-game');
    renderFarmCassavaGame();
    const focus = farmFx.getCassavaBoardFocus();
    startFarmGameCameraTween(focus.clone().add(new THREE.Vector3(0, 5.5, 7.3)), focus, 0.9);
  }
  function finishFarmCassavaGame(outcome, winningCells = []) {
    farmTicTacToe.phase = outcome;
    farmTicTacToe.winningCells = winningCells;
    if (outcome === 'won') {
      farmFx.unlockCassavaChallenge();
      const harvested = farmFx.harvestCassava(farmPlayer.x, farmPlayer.z) === 'harvested';
      farmTicTacToe.returnCassava = harvested;
      farmCassavaStatus.textContent = harvested
        ? 'Ganhaste! Venceste Fabrício, Beatriz e Jair. A mandioca é tua!'
        : 'Ganhaste! A mandioca ficou desbloqueada; aproxima-te da plantação para a colher.';
    } else if (outcome === 'lost') {
      farmCassavaStatus.textContent = 'Desta vez ganharam eles. Podes tentar outra partida.';
    } else {
      farmCassavaStatus.textContent = 'Empate! Eles ainda não te deixam colher. Tenta outra partida.';
    }
    farmCassavaRetry.hidden = outcome === 'won';
    farmCassavaClose.hidden = false;
    farmCassavaClose.textContent = outcome === 'won' ? 'Guardar mandioca' : 'Fechar desafio';
    renderFarmCassavaGame();
    farmCassavaClose.focus();
  }
  function playFarmCassavaCell(index) {
    if (!farmTicTacToe.active || farmTicTacToe.phase !== 'player-turn' || farmTicTacToe.board[index]) return;
    farmTicTacToe.board[index] = 'X';
    farmTicTacToe.phase = 'player-mark';
    farmCassavaStatus.textContent = 'Riscas um X na terra com o pau...';
    farmFx.drawCassavaMark(index, 'X');
    renderFarmCassavaGame();
  }
  function updateFarmCassavaGame(delta) {
    if (!farmTicTacToe.active) return;
    if (advanceFarmGameCameraTween(delta)) return;
    if (farmFx.isCassavaBoardAnimating()) return;
    if (farmTicTacToe.phase === 'drawing-grid') {
      farmTicTacToe.phase = 'player-turn';
      farmCassavaStatus.textContent = 'É a tua vez. Escolhe uma casa para desenhares um X.';
      renderFarmCassavaGame();
      farmCassavaCells[0].focus();
      return;
    }
    if (farmTicTacToe.phase === 'player-mark') {
      const winningLine = getFarmTicTacToeWin(farmTicTacToe.board);
      if (winningLine) { finishFarmCassavaGame('won', winningLine); return; }
      if (farmTicTacToe.board.every(Boolean)) { finishFarmCassavaGame('draw'); return; }
      const available = farmTicTacToe.board.flatMap((mark, index) => mark ? [] : [index]);
      const opponentIds = ['fabricio', 'beatriz', 'jair'];
      const opponentNames = ['Fabrício', 'Beatriz', 'Jair'];
      const turn = farmTicTacToe.opponentTurn++ % opponentIds.length;
      const index = available[Math.floor(Math.random() * available.length)];
      farmTicTacToe.board[index] = 'O';
      farmTicTacToe.phase = 'opponent-mark';
      farmCassavaStatus.textContent = `${opponentNames[turn]} risca um O na terra...`;
      farmFx.drawCassavaMark(index, 'O', opponentIds[turn]);
      renderFarmCassavaGame();
      return;
    }
    if (farmTicTacToe.phase === 'opponent-mark') {
      const winningLine = getFarmTicTacToeWin(farmTicTacToe.board);
      if (winningLine) { finishFarmCassavaGame('lost', winningLine); return; }
      if (farmTicTacToe.board.every(Boolean)) { finishFarmCassavaGame('draw'); return; }
      farmTicTacToe.phase = 'player-turn';
      farmCassavaStatus.textContent = 'Agora é a tua vez. A tua marca continua a ser X.';
      renderFarmCassavaGame();
      const nextCell = farmCassavaCells.find((cell) => !farmTicTacToe.board[Number(cell.dataset.farmCell)]);
      nextCell?.focus();
    }
  }
  farmCassavaCells.forEach((cell) => cell.addEventListener('click', () => playFarmCassavaCell(Number(cell.dataset.farmCell))));
  farmCassavaRetry.addEventListener('click', () => {
    if (!farmTicTacToe.active) return;
    farmTicTacToe.board = Array(9).fill(null);
    farmTicTacToe.winningCells = [];
    farmTicTacToe.opponentTurn = 0;
    farmTicTacToe.phase = 'drawing-grid';
    farmCassavaStatus.textContent = 'Os guardiões estão a riscar outro tabuleiro na terra.';
    farmCassavaRetry.hidden = true;
    farmCassavaClose.hidden = true;
    farmFx.startCassavaChallenge(farmPlayer.x, farmPlayer.z);
    renderFarmCassavaGame();
  });
  farmCassavaClose.addEventListener('click', () => {
    if (!farmTicTacToe.active) return;
    const won = farmTicTacToe.phase === 'won';
    farmTicTacToe.returnWon = won;
    farmTicTacToe.phase = 'returning';
    farmCassavaOverlay.hidden = true;
    farmFx.hideCassavaBoard();
    const view = farmTicTacToe.returnView;
    if (view) startFarmGameCameraTween(view.position, view.target, 0.8, finishFarmCassavaChallengeClose);
    else finishFarmCassavaChallengeClose();
  });
  function updateFarmStick(event) {
    if (!farmJoystick || !farmJoystickKnob) return;
    const r = farmJoystick.getBoundingClientRect(), limit = Math.min(r.width, r.height) * 0.34;
    const dx = event.clientX - (r.left + r.width / 2), dy = event.clientY - (r.top + r.height / 2);
    const length = Math.hypot(dx, dy), scale = length > limit ? limit / length : 1;
    farmMove.x = dx * scale / limit; farmMove.y = dy * scale / limit;
    farmJoystickKnob.style.transform = `translate(calc(-50% + ${farmMove.x * limit}px), calc(-50% + ${farmMove.y * limit}px))`;
  }
  if (farmJoystick) {
    farmJoystick.addEventListener('pointerdown', (event) => { if (!farmSite.visible || farmCutscene.active || farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active) return; event.preventDefault(); farmMove.pointer = event.pointerId; farmJoystick.setPointerCapture(event.pointerId); updateFarmStick(event); });
    farmJoystick.addEventListener('pointermove', (event) => { if (farmMove.pointer === event.pointerId) updateFarmStick(event); });
  }
  const resetFarmStick = (event) => { if (event && farmMove.pointer !== event.pointerId) return; farmMove.pointer = null; farmMove.x = farmMove.y = 0; if (farmJoystickKnob) farmJoystickKnob.style.transform = 'translate(-50%,-50%)'; };
  farmJoystick?.addEventListener('pointerup', resetFarmStick); farmJoystick?.addEventListener('pointercancel', resetFarmStick);
  function onFarmLookDown(event) {
    if (!farmPlayer.active || farmCutscene.active || farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active || transitioning || locationMapOpen || event.button !== 0 || event.target !== canvas) return;
    farmPlayer.lookPointer = event.pointerId; farmPlayer.lastX = event.clientX; farmPlayer.lastY = event.clientY;
    canvas.setPointerCapture?.(event.pointerId);
  }
  function onFarmLookMove(event) {
    if (!farmPlayer.active || farmPlayer.lookPointer !== event.pointerId) return;
    const sensitivity = event.pointerType === 'touch' ? 0.0042 : 0.0032;
    farmPlayer.yaw += (event.clientX - farmPlayer.lastX) * sensitivity;
    farmPlayer.pitch = THREE.MathUtils.clamp(farmPlayer.pitch - (event.clientY - farmPlayer.lastY) * sensitivity, -0.62, 0.58);
    farmPlayer.lastX = event.clientX; farmPlayer.lastY = event.clientY; event.preventDefault();
  }
  function endFarmLook(event) { if (farmPlayer.lookPointer === event.pointerId) farmPlayer.lookPointer = null; }
  canvas.addEventListener('pointerdown', onFarmLookDown);
  canvas.addEventListener('pointermove', onFarmLookMove);
  canvas.addEventListener('pointerup', endFarmLook);
  canvas.addEventListener('pointercancel', endFarmLook);
  function openFarmSplashChallenge() {
    if (farmSplash.active || activeOutsideLocation !== 'fazenda' || farmHouseInteriorActive || farmCutscene.active || farmRace.active) return;
    if (farmSplash.completed || farmBrazilFlagOwned) { showToast('Já conquistaste a bandeira do Brasil no desafio do lago.'); return; }
    farmSplash.active = true;
    farmSplash.phase = 'ground-ready';
    farmSplash.elapsed = 0;
    farmSplash.valentinaScore = 0;
    farmSplash.lauraScore = 0;
    farmSplash.jumpingFromRock = false;
    farmSplash.jumpingStage = null;
    farmSplashCancelButton.hidden = false;
    farmSplashClimbButton.hidden = true;
    farmSplashCloseButton.hidden = true;
    farmSplashStatus.textContent = 'Começa com um salto do chão para a água. Depois Valentina vai tentar fazer um splash ainda maior.';
    farmSplashOverlay.hidden = false;
    experience.classList.add('is-farm-splash');
    const start = farmFx.getLakeGroundJumpStart();
    const lake = farmFx.getLakeJumpTarget();
    farmPlayer.x = start.x;
    farmPlayer.z = start.z;
    farmPlayer.height = 0;
    farmPlayer.yaw = Math.atan2(lake.x - start.x, -(lake.z - start.z));
    farmPlayer.pitch = -0.04;
    farmFx.placeValentinaAtGroundJumpStart();
    updateFarmMovement(0);
    farmPlayer.active = true;
    farmPlayer.lookPointer = null;
    farmKeys.clear(); resetFarmStick();
  }
  function updateFarmSplash(delta) {
    if (!farmSplash.active || !['valentina-ground-jumping', 'valentina-small-jumping', 'valentina-small-arriving'].includes(farmSplash.phase)) return;
    farmSplash.elapsed += delta;
    const duration = farmSplash.phase === 'valentina-small-arriving' ? 1.05 : 1.65;
    if (farmSplash.elapsed < duration) return;
    if (farmSplash.phase === 'valentina-ground-jumping') {
      farmSplash.phase = 'small-offered';
      farmSplashClimbButton.textContent = 'Subir na pedra pequena';
      farmSplashClimbButton.hidden = false;
      farmSplashStatus.textContent = `Laura: ${farmSplash.lauraScore.toFixed(1)} m · Valentina: ${farmSplash.valentinaScore.toFixed(1)} m. Sobe para a pedra pequena e vê se Valentina te acompanha.`;
    } else if (farmSplash.phase === 'valentina-small-jumping') {
      farmSplash.phase = 'big-offered';
      farmSplashClimbButton.textContent = 'Subir na pedra maior';
      farmSplashClimbButton.hidden = false;
      farmSplashStatus.textContent = `Laura: ${farmSplash.lauraScore.toFixed(1)} m · Valentina: ${farmSplash.valentinaScore.toFixed(1)} m. Agora tenta a pedra maior.`;
    } else {
      farmSplash.phase = 'small-ready';
      farmSplashStatus.textContent = 'Valentina chegou à pedra pequena! Salta para a água com Espaço ou no botão Saltar.';
    }
    farmPlayer.active = true;
    updateFarmMovement(0);
  }
  function finishFarmSplashJump(stage) {
    if (!farmSplash.active) return;
    if (!farmFx.isInsideLake(farmPlayer.x, farmPlayer.z)) {
      farmSplash.phase = `${stage}-ready`;
      farmSplashStatus.textContent = 'Ainda não caíste na água. Tenta novamente a partir da pedra.';
      farmPlayer.active = true;
      return;
    }
    const position = new THREE.Vector3(farmPlayer.x, 0, farmPlayer.z);
    farmSplash.lauraScore = stage === 'big' ? 11.4 : stage === 'small' ? 8.6 : 6.1;
    farmFx.createLakeSplash(position, farmSplash.lauraScore);
    if (stage === 'ground') {
      farmSplash.valentinaScore = 7.6;
      farmSplash.phase = 'valentina-ground-jumping';
      farmSplash.elapsed = 0;
      farmSplashStatus.textContent = 'Laura fez o primeiro splash! Agora Valentina salta do chão para a água.';
      farmFx.startValentinaLakeJump(farmFx.getLakeJumpTarget(), farmSplash.valentinaScore);
      farmPlayer.active = false;
      return;
    }
    if (stage === 'small') {
      farmSplash.valentinaScore = 9.4;
      farmSplash.phase = 'valentina-small-jumping';
      farmSplash.elapsed = 0;
      farmSplashStatus.textContent = 'Laura saltou da pedra pequena! Valentina vai atrás para fazer o seu splash.';
      farmFx.startValentinaLakeJump(farmFx.getLakeJumpTarget(), farmSplash.valentinaScore);
      farmPlayer.active = false;
      return;
    }
    farmSplash.phase = 'result';
    farmFx.valentinaGivesUp();
    farmSplashStatus.textContent = `Laura: ${farmSplash.lauraScore.toFixed(1)} m · Valentina: ${farmSplash.valentinaScore.toFixed(1)} m. Valentina desiste da pedra maior. Ganhaste e a bandeira do Brasil é tua!`;
    farmSplashCancelButton.hidden = true;
    farmSplashCloseButton.hidden = false;
    farmPlayer.active = false;
    farmJumpButton.hidden = true;
  }
  function climbFarmSplashRock() {
    if (!farmSplash.active || !['small-offered', 'big-offered'].includes(farmSplash.phase)) return;
    const lake = farmFx.getLakeJumpTarget();
    const goingToSmallRock = farmSplash.phase === 'small-offered';
    const rock = goingToSmallRock ? farmFx.getLakeSmallRockPosition() : farmFx.getLakeRockPosition();
    farmPlayer.x = rock.x;
    farmPlayer.z = rock.z;
    farmPlayer.height = goingToSmallRock ? 1.24 : 2.5;
    farmPlayer.yaw = Math.atan2(lake.x - rock.x, -(lake.z - rock.z));
    farmPlayer.pitch = 0;
    farmSplashClimbButton.hidden = true;
    if (goingToSmallRock) {
      farmSplash.phase = 'valentina-small-arriving';
      farmSplash.elapsed = 0;
      farmSplashStatus.textContent = 'Valentina salta para a pedra pequena. Espera que ela chegue para saltarem juntas.';
      farmFx.valentinaJumpsToSmallRock();
      farmPlayer.active = true;
      updateFarmMovement(0);
      farmPlayer.active = false;
    } else {
      farmSplash.phase = 'big-ready';
      farmSplashStatus.textContent = 'Chegaste à pedra maior. Salta para fazer o splash final!';
      farmPlayer.active = true;
      updateFarmMovement(0);
    }
  }
  function closeFarmSplashChallenge() {
    if (!farmSplash.active || farmSplash.phase !== 'result') return;
    const start = farmFx.getLakeGroundJumpStart();
    farmSplashOverlay.hidden = true;
    experience.classList.remove('is-farm-splash');
    farmSplash.active = false;
    farmSplash.phase = 'idle';
    farmSplash.completed = true;
    farmPlayer.x = start.x;
    farmPlayer.z = start.z;
    farmPlayer.height = 0;
    const lake = farmFx.getLakeJumpTarget();
    farmPlayer.yaw = Math.atan2(lake.x - start.x, -(lake.z - start.z));
    farmPlayer.pitch = 0;
    beginFarmRewardPickup('brazil-flag', () => {
      farmBrazilFlagOwned = addFarmInventoryItem('brazil-flag', 'Bandeira do Brasil');
      showToast(farmBrazilFlagOwned ? 'Ganhaste a bandeira do Brasil no desafio do lago!' : 'A bandeira do Brasil ficou como recompensa do desafio do lago.');
    });
  }
  function cancelFarmSplashChallenge() {
    if (!farmSplash.active) return;
    const start = farmFx.getLakeGroundJumpStart();
    const lake = farmFx.getLakeJumpTarget();
    farmFx.cancelValentinaLakeJump();
    farmJump.active = false;
    farmPlayer.x = start.x;
    farmPlayer.z = start.z;
    farmPlayer.height = 0;
    farmPlayer.yaw = Math.atan2(lake.x - farmPlayer.x, -(lake.z - farmPlayer.z));
    farmPlayer.pitch = 0;
    farmPlayer.active = true;
    farmSplashOverlay.hidden = true;
    experience.classList.remove('is-farm-splash');
    farmSplash.active = false;
    farmSplash.phase = 'idle';
    updateFarmMovement(0);
  }
  farmSplashCancelButton.addEventListener('click', cancelFarmSplashChallenge);
  farmSplashClimbButton.addEventListener('click', climbFarmSplashRock);
  farmSplashCloseButton.addEventListener('click', closeFarmSplashChallenge);
  function tryFarmJump() {
    if (!farmPlayer.active || farmJump.active || farmHouseInteriorActive || farmCutscene.active || farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active) return;
    if (farmSplash.active && !['ground-ready', 'small-ready', 'big-ready'].includes(farmSplash.phase)) return;
    if (!farmFx.isNearLakeRock(farmPlayer.x, farmPlayer.z)) {
      showToast('Aproxima-te da margem ou de uma pedra do lago para saltar.');
      return;
    }
    const lake = farmFx.getLakeJumpTarget();
    const directionX = lake.x - farmPlayer.x;
    const directionZ = lake.z - farmPlayer.z;
    const distance = Math.hypot(directionX, directionZ) || 1;
    const jumpingStage = farmSplash.active
      ? farmSplash.phase === 'small-ready' ? 'small' : farmSplash.phase === 'big-ready' ? 'big' : 'ground'
      : null;
    const jumpingFromRock = jumpingStage === 'small' || jumpingStage === 'big';
    const jumpDistance = jumpingFromRock ? distance : Math.min(6.2, distance);
    farmJump.active = true;
    farmJump.elapsed = 0;
    farmJump.fromX = farmPlayer.x;
    farmJump.fromZ = farmPlayer.z;
    farmJump.toX = farmPlayer.x + directionX / distance * jumpDistance;
    farmJump.toZ = farmPlayer.z + directionZ / distance * jumpDistance;
    farmJump.startHeight = farmPlayer.height || 0;
    farmPlayer.height = 0;
    farmJump.arcHeight = jumpingStage === 'big' ? 3.3 : jumpingStage === 'small' ? 2.45 : 1.65;
    farmSplash.jumpingFromRock = jumpingFromRock;
    if (farmSplash.active) {
      farmSplash.jumpingStage = jumpingStage;
      farmSplash.phase = `${jumpingStage}-jumping`;
    }
  }
  farmJumpButton.addEventListener('click', tryFarmJump);
  function updateFarmMovement(delta) {
    if (!farmPlayer.active || farmCutscene.active || farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active || transitioning || locationMapOpen) return;
    let jumpHeight = 0;
    if (farmJump.active) {
      farmJump.elapsed += delta;
      const progress = THREE.MathUtils.clamp(farmJump.elapsed / farmJump.duration, 0, 1);
      const eased = progress * progress * (3 - 2 * progress);
      farmPlayer.x = THREE.MathUtils.lerp(farmJump.fromX, farmJump.toX, eased);
      farmPlayer.z = THREE.MathUtils.lerp(farmJump.fromZ, farmJump.toZ, eased);
      jumpHeight = farmJump.startHeight * (1 - progress) + Math.sin(progress * Math.PI) * farmJump.arcHeight;
      if (progress >= 1) {
        farmJump.active = false;
        const jumpingStage = farmSplash.jumpingStage;
        farmJump.startHeight = 0;
        farmJump.arcHeight = 1.65;
        if (farmSplash.active) finishFarmSplashJump(jumpingStage);
      }
    } else {
      let x = farmMove.x + (farmKeys.has('d') ? 1 : 0) - (farmKeys.has('a') ? 1 : 0);
      let z = farmMove.y + (farmKeys.has('s') ? 1 : 0) - (farmKeys.has('w') ? 1 : 0);
      const length = Math.hypot(x, z);
      if (length > 1) { x /= length; z /= length; }
      if (length > 0.08) {
        const forward = -z;
        const moveX = Math.cos(farmPlayer.yaw) * x + Math.sin(farmPlayer.yaw) * forward;
        const moveZ = Math.sin(farmPlayer.yaw) * x - Math.cos(farmPlayer.yaw) * forward;
        const speed = farmKeys.has('shift') ? 6.2 : 2.45;
        const bounds = farmHouseInteriorActive
          ? { minX: 51, maxX: 69, minZ: -65.8, maxZ: -58.4 }
          : farmFx.bounds || { minX: -54, maxX: 72, minZ: -112, maxZ: 38 };
        const nextX = THREE.MathUtils.clamp(farmPlayer.x + moveX * speed * delta, bounds.minX, bounds.maxX);
        const nextZ = THREE.MathUtils.clamp(farmPlayer.z + moveZ * speed * delta, bounds.minZ, bounds.maxZ);
        if (farmFx.canCrossChickenFence(farmPlayer.x, farmPlayer.z, nextX, nextZ)) {
          farmPlayer.x = nextX;
          farmPlayer.z = nextZ;
        }
      }
    }
    camera.position.set(farmPlayer.x, 1.62 + (farmPlayer.height || 0) + jumpHeight, farmPlayer.z);
    const cosPitch = Math.cos(farmPlayer.pitch);
    const farmTarget = new THREE.Vector3(camera.position.x + Math.sin(farmPlayer.yaw) * cosPitch,
      camera.position.y + Math.sin(farmPlayer.pitch),
      camera.position.z - Math.cos(farmPlayer.yaw) * cosPitch);
    camera.lookAt(farmTarget); controls.target.copy(farmTarget);
    const splashCanJump = farmSplash.active && ['ground-ready', 'small-ready', 'big-ready'].includes(farmSplash.phase);
    farmJumpButton.hidden = farmHouseInteriorActive || !farmFx.isNearLakeRock(farmPlayer.x, farmPlayer.z) || (farmSplash.active && !splashCanJump);
    if (splashCanJump) farmJumpButton.firstChild.textContent = farmSplash.phase === 'ground-ready' ? 'Saltar do chão ' : farmSplash.phase === 'small-ready' ? 'Saltar da pedra pequena ' : 'Saltar da pedra maior ';
    else if (!farmSplash.active) farmJumpButton.firstChild.textContent = 'Saltar ';
  }
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (activeOutsideLocation !== 'fazenda' || locationMapOpen) return;
    if (key === 'f' && farmVuvuzelaOwned && farmVuvuzelaEquipped && farmStage === 'farm' && !event.repeat) {
      playFarmVuvuzela();
      event.preventDefault();
      return;
    }
    if (farmTicTacToe.active || farmCutscene.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active || (farmSplash.active && ['ground-jumping', 'small-jumping', 'big-jumping', 'valentina-ground-jumping', 'valentina-small-jumping', 'valentina-small-arriving', 'result'].includes(farmSplash.phase))) return;
    if (['1', '2', '3'].includes(key) && !event.repeat && !event.target.matches?.('input, textarea, select, [contenteditable="true"]')) {
      const slotIndex = Number(key) - 1;
      if (farmInventory[slotIndex]) {
        useFarmInventorySlot(slotIndex);
        event.preventDefault();
        return;
      }
    }
    if (event.code === 'Space' && !event.repeat && (!farmSplash.active || ['ground-ready', 'small-ready', 'big-ready'].includes(farmSplash.phase)) && farmFx.isNearLakeRock(farmPlayer.x, farmPlayer.z)) {
      tryFarmJump();
      event.preventDefault();
      return;
    }
    if (['w', 'a', 's', 'd', 'shift'].includes(key)) {
      farmKeys.add(key);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => farmKeys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => { farmKeys.clear(); resetFarmStick(); });
  function travelToFarm() {
    if (roomState !== 'outside' || transitioning) return;
    farmStage = 'forest';
    farmReturn = { location: activeOutsideLocation, position: camera.position.clone(), target: controls.target.clone() };
    closeLocationMap(false);
    launchFlightTransition(false);
    const view = outsideMapViews.fazenda;
    beginTransition(camera.position.clone(), controls.target.clone(), view.position.clone(), view.target.clone(), 'outside', null, () => {
      setOutsideLocation('fazenda'); setOutsideCameraLimits(view.position, view.target);
      controls.outsideThetaMin = -Infinity; controls.outsideThetaMax = Infinity;
      controls.outsidePhiMin = 0.22; controls.outsidePhiMax = 1.48;
      controls.outsideRadiusMin = 2; controls.outsideRadiusMax = 90;
      syncFireplaceSound();
      $('#leave-button').textContent = '← Voltar ao Mapa';
      $('#leave-button').hidden = false;
    }, () => {
      farmPlayer.x = view.position.x; farmPlayer.z = view.position.z;
      const direction = view.target.clone().sub(view.position).normalize();
      farmPlayer.yaw = Math.atan2(direction.x, -direction.z);
      farmPlayer.pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
      farmPlayer.active = false; farmPlayer.lookPointer = null;
      farmKeys.clear(); resetFarmStick();
      camera.position.copy(view.position); camera.lookAt(view.target); controls.target.copy(view.target);
      controls.enabled = false;
      syncFarmStageUI();
      $('#enter-farm-button').focus();
    });
    transitionData.duration = 2700;
  }

  function enterFarmFromForest() {
    if (activeOutsideLocation !== 'fazenda' || farmStage !== 'forest' || transitioning) return;
    requestLandscapeLock(); startAudioOnce();
    farmStage = 'entering'; syncFarmStageUI();
    farmKeys.clear(); resetFarmStick();
    const from = camera.position.clone(), fromTarget = controls.target.clone();
    const to = new THREE.Vector3(0, 1.62, -19);
    const toTarget = new THREE.Vector3(9, 1.62, -43);
    beginTransition(from, fromTarget, to, toTarget, 'outside', [
      new THREE.Vector3(0, 2.4, 10), new THREE.Vector3(18, 1.8, -8)
    ], () => {
      setOutsideLocation('fazenda');
      $('#leave-button').textContent = '← Voltar ao Mapa';
      $('#leave-button').hidden = false;
    }, () => {
      const direction = toTarget.clone().sub(to).normalize();
      farmPlayer.x = to.x; farmPlayer.z = to.z;
      farmPlayer.yaw = Math.atan2(direction.x, -direction.z);
      farmPlayer.pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
      farmPlayer.active = true; farmPlayer.lookPointer = null;
      controls.enabled = false;
      farmStage = 'farm'; setOutsideLocation('fazenda');
      syncFarmStageUI(); updateFarmMovement(0);
      startFarmIntroduction();
    });
    transitionData.duration = 2500;
  }

  function returnFromFarm() {
    if (activeOutsideLocation !== 'fazenda' || transitioning || farmCutscene.active || farmTicTacToe.active || farmMusicQuiz.active || farmGrainGame.active || farmRace.active || farmSplash.active || farmHouseInteriorActive) return;
    if (farmVuvuzelaEquipped) {
      farmVuvuzelaEquipped = false;
      farmFx.setVuvuzelaEquipped(camera, false);
      renderFarmInventory();
    }
    hideFarmSubtitle();
    closeLocationMap(false);
    launchFlightTransition(true);
    const saved = farmReturn || { location: 'gingerbread', position: outsideMapViews.gingerbread.position, target: outsideMapViews.gingerbread.target };
    const view = outsideMapViews[saved.location] || outsideMapViews.gingerbread;
    const position = saved.position || view.position, target = saved.target || view.target;
    beginTransition(camera.position.clone(), controls.target.clone(), position.clone(), target.clone(), 'outside', null, () => {
      setOutsideLocation(saved.location); setOutsideCameraLimits(position, target);
      syncFireplaceSound();
    }, () => { farmPlayer.active = false; farmPlayer.lookPointer = null; farmKeys.clear(); resetFarmStick(); farmReturn = null; openLocationMap(); });
    transitionData.duration = 2700;
  }

  function launchFlightTransition(isReturning) {
    const flight = $('#flight-transition');
    flight.classList.remove('is-active', 'is-returning');
    void flight.offsetWidth;
    flight.classList.toggle('is-returning', isReturning);
    flight.classList.add('is-active');
    window.setTimeout(() => flight.classList.remove('is-active', 'is-returning'), 2800);
  }

  function clearHover() {
    setHoverState(hoverRoot, false);
    hoverRoot = null;
    renderer.domElement.style.cursor = 'default';
  }

  function enterCabin() {
    if (roomState !== 'outside' || transitioning) return;
    requestLandscapeLock();
    startAudioOnce();
    cabinReturn = { position: camera.position.clone(), target: controls.target.clone() };
    $('#leave-button').textContent = '← Sair da cabana';
    doorTargetAngle = -0.82;
    const from = camera.position.clone();
    const fromTarget = controls.target.clone();
    const to = new THREE.Vector3(2.7, 2.05, 3.15);
    const toTarget = new THREE.Vector3(2.7, 1.58, 0);
    beginTransition(from, fromTarget, to, toTarget, 'inside');
  }

  function enterObservatory() {
    if (roomState !== 'outside' || transitioning) return;
    requestLandscapeLock();
    startAudioOnce();
    observatoryFx.floorState.current = 'ground';
    observatoryFx.groundRoom.visible = true;
    observatoryFx.upperRoom.visible = false;
    observatoryFx.player.position.set(0, 0, 2.25);
    observatoryReturn = { position: camera.position.clone(), target: controls.target.clone() };
    $('#leave-button').textContent = 'â† Sair do observatÃ³rio';
    const center = Observatory3D.roomCenter;
    const from = camera.position.clone();
    const fromTarget = controls.target.clone();
    beginTransition(from, fromTarget,
      new THREE.Vector3(center.x, 1.62, center.z + 2.25),
      new THREE.Vector3(center.x, 1.62, center.z),
      'observatory-inside', [
        new THREE.Vector3(center.x + 2.2, 4.2, center.z + 7.0),
        new THREE.Vector3(center.x, 2.55, center.z + 3.5)
      ]);
  }
  function interactObservatory() {
    if (roomState !== 'observatory-inside' || transitioning || telescopeViewOpen) return;
    const position = observatoryFx.player.position;
    if (observatoryFx.floorState.current === 'ground') {
      const stairs = observatoryFx.stairsHit.userData.target;
      const stairsDistance = Math.hypot(position.x - stairs.x, position.z - stairs.z);
      const doorDistance = Math.hypot(position.x, position.z - 3.55);
      const solDistance = Math.hypot(position.x - observatoryFx.sol.position.x, position.z - observatoryFx.sol.position.z);
      if (solDistance <= 1.6) {
        observatoryControls.petSol();
        return;
      }
      if (stairsDistance <= 1.55) changeObservatoryFloor('upper');
      else if (doorDistance <= 1.2) leaveCabin();
      else showToast('Clica nas escadas ou aproxima-te para subir ao segundo piso.');
      return;
    }
    const telescopeTarget = observatoryFx.telescopeHit.userData.target;
    const telescopeDistance = Math.hypot(position.x - telescopeTarget.x, position.z - telescopeTarget.z);
    const stairs = observatoryFx.stairsDownHit.userData.target;
    const stairsDistance = Math.hypot(position.x - stairs.x, position.z - stairs.z);
    if (telescopeDistance <= 1.42) useObservatoryTelescope(false);
    else if (stairsDistance <= 1.55) changeObservatoryFloor('ground');
    else showToast('Aproxima-te do telescópio ou do acesso às escadas para descer.');
  }

  function changeObservatoryFloor(nextFloor) {
    if (roomState !== 'observatory-inside' || transitioning || telescopeViewOpen
      || observatoryFx.floorState.current === nextFloor) return;
    const from = camera.position.clone();
    const nextY = nextFloor === 'upper' ? observatoryFx.navigation.upperFloorY : 0;
    const viewDirection = camera.getWorldDirection(new THREE.Vector3());
    const fromTarget = from.clone().add(viewDirection);
    const to = observatoryInside.localToWorld(new THREE.Vector3(0, nextY + 1.62, 2.25));
    const toTarget = to.clone().add(viewDirection);
    observatoryControls.setActive(false, true);
    beginTransition(from, fromTarget, to, toTarget, 'observatory-floor');
    $('#floor-transition-curtain').style.opacity = '0';
    transitionData.nextObservatoryFloor = nextFloor;
  }

  function openObservatoryHatch() {
    if (roomState !== 'observatory-inside' || observatoryFx.floorState.current !== 'upper'
      || transitioning || hatchCinematic || observatoryHatchOpen) return;
    observatoryHatchOpen = true;
    observatoryControls.setActive(false, true);
    $('#leave-button').hidden = true;
    const from = camera.position.clone();
    const fromTarget = from.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5));
    const center = Observatory3D.roomCenter;
    outside.visible = true;
    observatoryInside.visible = false;
    hatchCinematic = {
      stage: 'outside', elapsed: 0, duration: 1.05,
      from, fromTarget, returnPosition: from.clone(), returnTarget: fromTarget.clone(),
      to: new THREE.Vector3(center.x + 11, 13.2, center.z + 13),
      toTarget: new THREE.Vector3(center.x, 6.1, center.z)
    };
  }

  function updateHatchCinematic(delta) {
    const view = hatchCinematic;
    if (!view) return;
    view.elapsed += delta;
    if (view.stage === 'outside') {
      const progress = THREE.MathUtils.clamp(view.elapsed / view.duration, 0, 1);
      const eased = progress * progress * (3 - 2 * progress);
      camera.position.lerpVectors(view.from, view.to, eased);
      camera.lookAt(new THREE.Vector3().lerpVectors(view.fromTarget, view.toTarget, eased));
      if (progress >= 1) {
        view.stage = 'opening';
        view.elapsed = 0;
        observatoryFx.hatch.userData.setOpen(true);
        experience.classList.add('is-observatory-hatch-open');
        observatoryExteriorFx.roof.setOpen(true);
        observatoryFx.hatchAnimation.setOpen(true);
      }
      return;
    }
    if (view.stage === 'opening') {
      if (view.elapsed < 0.6 || observatoryExteriorFx.roof.progress < 0.97 || observatoryFx.hatchAnimation.progress < 0.97) return;
      view.stage = 'returning';
      view.elapsed = 0;
      view.duration = 1.05;
      view.from = camera.position.clone();
      view.fromTarget = view.from.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5));
      view.to = view.returnPosition;
      view.toTarget = view.returnTarget;
      return;
    }
    const progress = THREE.MathUtils.clamp(view.elapsed / view.duration, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    camera.position.lerpVectors(view.from, view.to, eased);
    camera.lookAt(new THREE.Vector3().lerpVectors(view.fromTarget, view.toTarget, eased));
    if (progress >= 1) {
      outside.visible = false;
      observatoryInside.visible = true;
      camera.position.copy(view.returnPosition);
      camera.lookAt(view.returnTarget);
      controls.target.copy(view.returnTarget);
      $('#leave-button').hidden = false;
      hatchCinematic = null;
      observatoryControls.setActive(true, true);
    }
  }

  function useObservatoryTelescope(fromClick) {
    if (roomState !== 'observatory-inside' || observatoryFx.floorState.current !== 'upper'
      || transitioning || telescopeViewOpen) return;
    if (!observatoryHatchOpen) {
      showToast('Talvez devia abrir a escotilha primeiro...');
      return;
    }
    const position = observatoryFx.player.position;
    const target = observatoryFx.telescopeHit.userData.target;
    const distance = Math.hypot(position.x - target.x, position.z - target.z);
    if (distance > 1.42) {
      if (fromClick) showToast('Aproxima-te da ocular do telescópio para observar a Lua.');
      return;
    }
    telescopeViewOpen = true;
    observatoryControls.setActive(false);
    observatoryControls.setScopeViewActive(true);
    telescopeView.open();
  }

  function openMoonView() {
    if (roomState !== 'observatory-inside' || observatoryFx.floorState.current !== 'upper'
      || transitioning || telescopeViewOpen) return;
    if (!observatoryHatchOpen) {
      showToast('Talvez devia abrir a escotilha primeiro...');
      return;
    }
    telescopeViewOpen = true;
    observatoryControls.setActive(false);
    observatoryControls.setScopeViewActive(true);
    telescopeView.open();
  }
  function closeTelescopeView() {
    if (!telescopeViewOpen) return;
    telescopeView.close();
  }

  function enterBirdhouse() {
    if (roomState !== 'outside' || transitioning) return;
    requestLandscapeLock();
    startAudioOnce();
    birdhouseReturn = { position: camera.position.clone(), target: controls.target.clone() };
    const from = camera.position.clone();
    const fromTarget = controls.target.clone();
    // O percurso termina no centro da abertura circular da casinha.
    beginTransition(from, fromTarget,
      new THREE.Vector3(7.5, 2.54, 2.45),
      new THREE.Vector3(7.07, 2.05, 2.45),
      'birdhouse-inside', [
        new THREE.Vector3(10.2, 3.2, 8.4),
        new THREE.Vector3(8.5, 2.7, 1.8)
      ]);
  }

  function enterMysteryCabin() {
    if (roomState !== 'outside' || transitioning) return;
    requestLandscapeLock();
    const from = camera.position.clone();
    const fromTarget = controls.target.clone();
    mysteryReturn = { position: from.clone(), target: fromTarget.clone() };
    beginTransition(from, fromTarget, new THREE.Vector3(-13, 1.65, -4.7), new THREE.Vector3(-13, 1.4, -7), 'mystery-inside');
  }

  function openMysteryLetter() {
    if (roomState !== 'mystery-inside' || transitioning || mysteryLetterOpen) return;
    const focusPoint = mysteryInside.localToWorld(mysteryLetter.focusPoint.clone());
    mysteryLetterCameraState = {
      position: camera.position.clone(),
      quaternion: camera.quaternion.clone(),
      target: controls.target.clone(),
      fov: camera.fov,
      controlsEnabled: controls.enabled,
      outsideLookOnly: controls.outsideLookOnly,
      deltaTheta: controls.deltaTheta,
      deltaPhi: controls.deltaPhi,
      radiusScale: controls.radiusScale
    };
    const focusTarget = focusPoint.clone().add(new THREE.Vector3(0, 0.045, 0));
    const focusPosition = focusPoint.clone().add(new THREE.Vector3(0.18, 1.22, 0.92));
    controls.enabled = false;
    controls.deltaTheta = 0;
    controls.deltaPhi = 0;
    controls.radiusScale = 1;
    mysteryLetterOpen = true;
    mysteryLetter.setOpenProgress(0);
    clearHover();
    letterSequence = {
      phase: 'opening',
      start: performance.now(),
      duration: 1000,
      fromPosition: camera.position.clone(),
      toPosition: focusPosition,
      fromTarget: controls.target.clone(),
      toTarget: focusTarget
    };
  }

  function closeMysteryLetter() {
    if (!mysteryLetterOpen || letterSequence || !mysteryLetterCameraState) return;
    $('#gift-modal').classList.remove('is-mystery-letter');
    $('#modal-backdrop').classList.remove('is-open');
    $('#modal-backdrop').setAttribute('aria-hidden', 'true');
    const saved = mysteryLetterCameraState;
    letterSequence = {
      phase: 'closing',
      start: performance.now(),
      duration: 1000,
      fromPosition: camera.position.clone(),
      toPosition: saved.position.clone(),
      fromTarget: controls.target.clone(),
      toTarget: saved.target.clone(),
      saved
    };
  }

  function advanceMysteryLetter(now) {
    const sequence = letterSequence;
    if (!sequence) return;
    const progress = THREE.MathUtils.clamp((now - sequence.start) / sequence.duration, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    camera.position.lerpVectors(sequence.fromPosition, sequence.toPosition, eased);
    const target = new THREE.Vector3().lerpVectors(sequence.fromTarget, sequence.toTarget, eased);
    camera.lookAt(target);
    controls.target.copy(target);
    mysteryLetter.setOpenProgress(sequence.phase === 'opening' ? eased : 1 - eased);
    if (progress < 1) return;

    if (sequence.phase === 'opening') {
      camera.position.copy(sequence.toPosition);
      controls.target.copy(sequence.toTarget);
      camera.lookAt(controls.target);
      letterSequence = null;
      const message = '"Um presente que vale por dois, festa a dobrar, prenda pela metade."\nParabéns Laurinha.\nConsiderado um dia mau para fazer anos mas sempre será especial porque são os TEUS anos.\nVindo do Polo Norte.\nEnviada 30 de Novembro.\nDe: Pai Natal,\nPara: Namorada do Bumbum do Rafael';
      $('#gift-modal').classList.remove('is-gift-opening');
      $('#gift-modal').classList.add('is-mystery-letter');
      $('#modal-copy').innerHTML = `<p id="modal-title" class="letter-message modal-message">${escapeHtml(message)}</p>`;
      openModal();
      return;
    }

    const saved = sequence.saved;
    camera.position.copy(saved.position);
    camera.quaternion.copy(saved.quaternion);
    camera.fov = saved.fov;
    camera.updateProjectionMatrix();
    controls.target.copy(saved.target);
    controls.outsideLookOnly = saved.outsideLookOnly;
    controls.enabled = saved.controlsEnabled;
    controls.deltaTheta = saved.deltaTheta;
    controls.deltaPhi = saved.deltaPhi;
    controls.radiusScale = saved.radiusScale;
    mysteryLetterCameraState = null;
    letterSequence = null;
    mysteryLetterOpen = false;
    updateHover();
  }

  function leaveCabin() {
    if ((roomState !== 'inside' && roomState !== 'mystery-inside' && roomState !== 'birdhouse-inside' && roomState !== 'observatory-inside') || transitioning || letterSequence || mysteryLetterOpen || telescopeViewOpen) return;
    const from = camera.position.clone();
    const fromTarget = controls.target.clone();
    const fromBirdhouse = roomState === 'birdhouse-inside';
    const fromObservatory = roomState === 'observatory-inside';
    const savedReturn = roomState === 'inside' ? cabinReturn : roomState === 'mystery-inside' ? mysteryReturn : fromBirdhouse ? birdhouseReturn : fromObservatory ? observatoryReturn : null;
    const to = savedReturn ? savedReturn.position.clone() : new THREE.Vector3(18.8, 9.0, 20.5);
    const toTarget = savedReturn ? savedReturn.target.clone() : new THREE.Vector3(5.5, 4.2, 0.5);
    const route = fromBirdhouse ? [
      new THREE.Vector3(7.58, 2.55, 2.45),
      new THREE.Vector3(9.9, 3.4, 7.8)
    ] : null;
    observatoryControls.setActive(false);
    beginTransition(from, fromTarget, to, toTarget, 'outside', route);
  }

  function beginTransition(from, fromTarget, to, toTarget, destination, route = null, onSwap = null, onComplete = null) {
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
      toFov: destination === 'outside' ? controls.baseFov : destination === 'birdhouse-inside' ? 64 : destination === 'observatory-inside' ? 50 : camera.fov,
      destination,
      route,
      onSwap,
      onComplete,
      swapped: false
    };
  }

  function advanceTransition(now) {
    if (!transitionData) return;
    const data = transitionData;
    const progress = THREE.MathUtils.clamp((now - data.start) / data.duration, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    const floorTransition = data.destination === 'observatory-floor';
    if (floorTransition) $('#floor-transition-curtain').style.opacity = String(Math.sin(Math.PI * progress));
    if (data.route) {
      const [controlOne, controlTwo] = data.route;
      const inverse = 1 - eased;
      camera.position.set(
        inverse ** 3 * data.from.x + 3 * inverse ** 2 * eased * controlOne.x + 3 * inverse * eased ** 2 * controlTwo.x + eased ** 3 * data.to.x,
        inverse ** 3 * data.from.y + 3 * inverse ** 2 * eased * controlOne.y + 3 * inverse * eased ** 2 * controlTwo.y + eased ** 3 * data.to.y,
        inverse ** 3 * data.from.z + 3 * inverse ** 2 * eased * controlOne.z + 3 * inverse * eased ** 2 * controlTwo.z + eased ** 3 * data.to.z
      );
    } else {
      camera.position.lerpVectors(data.from, data.to, eased);
    }
    const nextFov = data.fromFov + (data.toFov - data.fromFov) * eased;
    if (Math.abs(camera.fov - nextFov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    const target = new THREE.Vector3().lerpVectors(data.fromTarget, data.toTarget, eased);
    camera.lookAt(target);
    controls.target.copy(target);
    const swapAt = floorTransition ? 0.5 : data.destination === 'birdhouse-inside' || data.destination === 'observatory-inside' ? 0.94 : 0.48;
    if (!data.swapped && progress >= swapAt) {
      const goingInside = data.destination === 'inside' || data.destination === 'mystery-inside' || data.destination === 'birdhouse-inside' || data.destination === 'observatory-inside' || floorTransition;
      controls.outsideLookOnly = !goingInside;
      controls.deltaTheta = 0;
      controls.deltaPhi = 0;
      controls.radiusScale = 1;
      outside.visible = !goingInside && activeOutsideLocation !== 'fazenda';
      inside.visible = data.destination === 'inside';
      mysteryInside.visible = data.destination === 'mystery-inside';
      nestInside.visible = data.destination === 'birdhouse-inside';
      observatoryInside.visible = data.destination === 'observatory-inside' || floorTransition;
      if (floorTransition) {
        const nextFloor = data.nextObservatoryFloor;
        const floorY = nextFloor === 'upper' ? observatoryFx.navigation.upperFloorY : 0;
        observatoryFx.floorState.current = nextFloor;
        observatoryFx.groundRoom.visible = nextFloor === 'ground';
        observatoryFx.upperRoom.visible = nextFloor === 'upper';
        observatoryFx.player.position.set(0, floorY, 2.25);
      }
      roomState = floorTransition ? 'observatory-inside' : data.destination;
      observatoryControls.setActive(false);
      data.swapped = true;
      experience.classList.toggle('is-inside', goingInside);
      $('#welcome-panel').classList.toggle('is-hidden', goingInside || (data.destination === 'outside' && activeOutsideLocation !== 'gingerbread'));
      $('#leave-button').hidden = !goingInside;
      $('#leave-button').textContent = data.destination === 'birdhouse-inside' ? '← Voltar ao exterior' : data.destination === 'observatory-inside' || floorTransition ? '← Sair do observatório' : '← Sair da cabana';
      $('#interior-hint').classList.toggle('is-visible', goingInside);
      $('#interior-hint').lastChild.textContent = data.destination === 'birdhouse-inside' ? ' Frodo está à tua espera' : data.destination === 'observatory-inside' || floorTransition ? ' Arrasta para olhar · WASD mover · Shift para agachar · controlos táteis · clica nas escadas para mudar de piso' : ' Arrasta para olhar à volta';
      updateChimneyState();
      syncFireplaceSound();
      data.onSwap?.();
    }
    if (progress === 1) {
      transitionData = null;
      transitioning = false;
      outside.visible = roomState === 'outside' && activeOutsideLocation !== 'fazenda';
      farmSite.visible = roomState === 'outside' && activeOutsideLocation === 'fazenda';
      inside.visible = roomState === 'inside';
      mysteryInside.visible = roomState === 'mystery-inside';
      nestInside.visible = roomState === 'birdhouse-inside';
      observatoryInside.visible = roomState === 'observatory-inside';
      controls.outsideLookOnly = roomState === 'outside';
      controls.enabled = roomState === 'outside' || roomState === 'inside' || roomState === 'mystery-inside' || roomState === 'birdhouse-inside';
      controls.thetaMin = roomState === 'birdhouse-inside' ? Math.PI / 2 - 0.53 : null;
      controls.thetaMax = roomState === 'birdhouse-inside' ? Math.PI / 2 + 0.53 : null;
      if (roomState === 'birdhouse-inside') {
        controls.minDistance = 0.44;
        controls.maxDistance = 0.56;
        controls.minPolarAngle = 0.74;
        controls.maxPolarAngle = 1.72;
      } else {
        const isMysteryCabin = roomState === 'mystery-inside';
        controls.minDistance = roomState === 'inside' || isMysteryCabin ? 2.3 : 0;
        controls.maxDistance = isMysteryCabin ? 3.2 : roomState === 'inside' ? 3.9 : Infinity;
        controls.minPolarAngle = 0.56;
        controls.maxPolarAngle = Math.PI / 2.04;
      }
      controls.target.copy(data.toTarget);
      if (controls.enabled) controls.update();
      else camera.lookAt(controls.target);
      observatoryControls.setActive(roomState === 'observatory-inside', floorTransition);
      if (floorTransition) $('#floor-transition-curtain').style.opacity = '0';
      if (roomState === 'outside') doorTargetAngle = -0.35;
      if (roomState === 'outside') observatoryReturn = null;
      data.onComplete?.();
      clearHover();
    }
  }

  function animate(now = performance.now()) {
    requestAnimationFrame(animate);
    if (farmPerformanceMode) {
      farmFrameAccumulator += Math.min(now - farmLastFrameTime, 100);
      farmLastFrameTime = now;
      if (farmFrameAccumulator < 1000 / 30) return;
      farmFrameAccumulator %= 1000 / 30;
    } else {
      farmFrameAccumulator = 0;
      farmLastFrameTime = now;
    }
    const delta = Math.min(clock.getDelta(), 0.04);
    const elapsed = clock.elapsedTime;
    if (transitionData) advanceTransition(performance.now());
    if (letterSequence) advanceMysteryLetter(performance.now());
    if (!transitioning && !hatchCinematic && controls.enabled) {
      controls.update();
    }
    doorAngle = THREE.MathUtils.damp(doorAngle, doorTargetAngle, 2.5, delta);
    door.rotation.y = doorAngle;
    for (const root of interactive) {
      if (root.userData.kind === 'gift') {
        root.userData.lid.rotation.x = THREE.MathUtils.damp(root.userData.lid.rotation.x, root.userData.lidTargetRotation, 5.5, delta);
      }
      if (root.userData.kind === 'mystery-window') {
        const points = root.userData.snow;
        const values = points.geometry.attributes.position.array;
        for (let i = 0; i < values.length / 3; i++) {
          values[i * 3] += (-0.75 - values[i * 3]) * delta * 1.5;
          values[i * 3 + 1] += (1.25 - values[i * 3 + 1]) * delta * 1.5;
          values[i * 3 + 2] -= (0.72 + points.userData.speeds[i] * 0.55) * delta;
          if (values[i * 3 + 2] < 1.12) {
            values[i * 3] = -0.75 + randomBetween(-0.12, 0.12);
            values[i * 3 + 1] = 1.25 + randomBetween(-0.2, 0.2);
            values[i * 3 + 2] = randomBetween(1.58, 1.84);
          }
        }
        points.geometry.attributes.position.needsUpdate = true;
      }
    }
    updateSnow(snow, delta);
    snow.villageFx.update(elapsed, delta, roomState === 'outside');
    updateSmoke(chimneySmoke, delta, roomState === 'outside' && hasUnopenedUnlockedGifts());
    indoorFx.update(elapsed, roomState === 'inside');
    mysteryFx.update(elapsed, roomState === 'mystery-inside', delta);
      birdhouseFx.update(elapsed, delta, roomState === 'birdhouse-inside', camera);
    observatoryControls.update(delta);
    observatoryFx.starNote.userData.updateProximity(
      observatoryFx.player.position,
      delta,
      roomState === 'observatory-inside' && observatoryFx.floorState.current === 'ground'
    );
    observatoryExteriorFx.roof.update(delta);
    if (farmSite.visible) {
      farmFx.update(elapsed, delta, farmPlayer.x, farmPlayer.z);
      updateFarmCutscene(delta);
      updateFarmCassavaGame(delta);
      updateFarmGrainGame(delta);
      updateFarmRace(delta);
      updateFarmSplash(delta);
      updateFarmMovement(delta);
    }
    observatoryFx.hatchAnimation.update(delta);
    updateHatchCinematic(delta);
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
    const isFinalGift = item.day === 25;
    const requiredTaps = isFinalGift ? 2003 : 3;
    const openingCopy = isFinalGift
      ? 'A fita est\u00e1 bem apertada. Clica 2003 vezes para descobrir a surpresa.'
      : 'A fita est\u00e1 apertada. Clica tr\u00eas vezes para abrir a caixa.';
    const openingTitle = isConfirmed
      ? 'Vamos abrir juntos?'
      : isFinalGift ? 'Queres descobrir a surpresa do dia 25?' : `Queres abrir a prenda do dia ${item.day}?`;
    const openingPrompt = isFinalGift
      ? 'A surpresa est\u00e1 mesmo \u00e0 tua frente. Queres descobrir o que \u00e9?'
      : 'A prenda est\u00e1 mesmo \u00e0 tua frente. Abre-a agora?';
    const categoryMarkup = `<p class="modal-category category-${escapeHtml(item.type.toLowerCase())}">${escapeHtml(item.type)}</p>`;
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
        ${categoryMarkup}
        <h2 class="gift-opening-title" id="modal-title">${openingTitle}</h2>
        <p class="gift-opening-copy">${isConfirmed ? openingCopy : openingPrompt}</p>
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
      <p class="modal-signoff">com carinho</p>`;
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
      <p class="modal-signoff">com carinho</p>`;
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
      <p class="modal-signoff">com carinho</p>`;
    openModal();
  }

  function showFarmhousePhoto(source) {
    const modal = $('#gift-modal');
    modal.classList.remove('is-gift-opening', 'is-mystery-letter', 'is-shimi-bone');
    modal.classList.add('is-farm-photo');
    modal.removeAttribute('aria-labelledby');
    modal.setAttribute('aria-label', 'Fotografia da quinta');
    $('#modal-copy').innerHTML = `
      <figure class="farmhouse-lightbox"><img src="${escapeHtml(source)}" alt="Fotografia da quinta" /></figure>`;
    openModal();
  }

  function showShimiBone() {
    $('#gift-modal').classList.remove('is-gift-opening', 'is-mystery-letter');
    $('#gift-modal').classList.add('is-shimi-bone');
    $('#modal-copy').innerHTML = `
      <p class="modal-eyebrow">uma prenda especial</p>
      <div class="shimi-bone-art" aria-hidden="true">
        <svg viewBox="0 0 360 96" role="presentation">
          <defs>
            <linearGradient id="shimi-bone-fill" x1="0" y1="0" x2="0.2" y2="1">
              <stop offset="0" stop-color="#ffe9a8" />
              <stop offset="0.48" stop-color="#e8c36d" />
              <stop offset="1" stop-color="#c5913f" />
            </linearGradient>
          </defs>
          <path class="shimi-bone-shape" d="M80 35C63 35 59 14 40 14 19 14 8 34 22 48 8 62 19 82 40 82 59 82 63 61 80 61h200c17 0 21 21 40 21 21 0 32-20 18-34 14-14 3-34-18-34-19 0-23 21-40 21z" />
          <path class="shimi-bone-glint" d="M80 40h200" />
          <text x="180" y="57" text-anchor="middle">Shimi</text>
          <path class="shimi-bone-spark" d="M181 3v10m-5-5h10M4 48h9m-4.5-4.5v9M347 48h9m-4.5-4.5v9" />
        </svg>
      </div>
      <h2 class="shimi-visually-hidden" id="modal-title">Shimi</h2>
      <p class="shimi-bone-note">Shimi o Guardião</p>`;
    openModal();
  }

  function showObservatoryPoem() {
    const poem = [
      'Troquei o breu do abismo pelo prisma da tua m\u00e3o,',
      'num assalto clandestino, sem pedido de perd\u00e3o:',
      'a Lua \u00e9 s\u00f3 o pretexto, o fulgor \u00e9 a raz\u00e3o,',
      'para iluminar a nossa constela\u00e7\u00e3o.',
      'Escalo o c\u00e9u escuro como quem sobe um telhado,',
      'tiro um astro de cada canto, deixo o espa\u00e7o apagado,',
      'mesmo sabendo, vendo o que tenho ao meu lado,',
      'que j\u00e1 segurei o universo todo num s\u00f3 abra\u00e7o apertado.'
    ].join('\n');
    $('#gift-modal').classList.remove('is-gift-opening');
    $('#modal-copy').innerHTML = `
      <p class="modal-eyebrow">uma nota encontrada no observat\u00f3rio</p>
      <h2 id="modal-title">A nossa constela\u00e7\u00e3o</h2>
      <p class="modal-message observatory-poem-text">${escapeHtml(poem).replace(/\n/g, '<br>')}</p>`;
    openModal();
  }

  function showLauraStarNote() {
    $('#gift-modal').classList.remove('is-gift-opening');
    $('#modal-copy').innerHTML = `
      <p class="modal-eyebrow">uma dedicat\u00f3ria na estrela</p>
      <h2 id="modal-title">Uma mensagem para ti</h2>
      <p class="modal-message">-Tu \u00e9s a minha luz<br>Para: Minha Estrela</p>`;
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
      <p class="modal-signoff">Feito com amor por Rafael Teixeira</p>`;
    openModal();
  }

  function openModal() {
    $('#modal-backdrop').classList.add('is-open');
    $('#modal-backdrop').setAttribute('aria-hidden', 'false');
    $('#modal-close').focus({ preventScroll: true });
  }

  function closeModal() {
    if (mysteryLetterOpen) {
      closeMysteryLetter();
      return;
    }
    if (giftOpeningTimer) {
      window.clearTimeout(giftOpeningTimer);
      giftOpeningTimer = null;
    }
    activeGiftOpening = null;
    $('#gift-modal').classList.remove('is-gift-opening');
    $('#gift-modal').classList.remove('is-mystery-letter');
    $('#gift-modal').classList.remove('is-shimi-bone');
    $('#gift-modal').classList.remove('is-farm-photo');
    $('#gift-modal').setAttribute('aria-labelledby', 'modal-title');
    $('#gift-modal').removeAttribute('aria-label');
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
    setNoiseLevel(farmWind, activeOutsideLocation === 'fazenda' ? 0.045 : 0);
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
      farmWind = createSoftWindLoop(audioContext);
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

function buildOutside(group, interactive = [], grandmaGarageCenter = new THREE.Vector3(31, 0, 5)) {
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

  const observatoryCenter = window.Observatory3D.roomCenter;
  for (let i = 0; i < 19; i++) {
    const angle = (i / 19) * Math.PI * 2;
    const radius = randomBetween(12, 24);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 4;
    if ((Math.abs(x) < 5.2 && z > -5 && z < 7)
      || Math.hypot(x - observatoryCenter.x, z - observatoryCenter.z) < 6.4) continue;
    buildPine(group, x, 0, z, randomBetween(0.85, 1.45), '#335348');
  }

  buildFarCabin(group, [9, 0, -16], 0.9);
  buildFarCabin(group, [-18, 0, 4], 0.62);
  const villageFx = buildVillageCabins(group, observatoryCenter, grandmaGarageCenter);

  return { points: snow, speeds, villageFx };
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

function buildWinterBirdhouse(outdoor, interior, interactive) {
  // Ajusta estes três valores para pousar a casinha noutra parte da parede direita.
  const placement = { wallX: 6.7, wallY: 0, wallZ: 2.45 };
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 512;
  grainCanvas.height = 512;
  const grainContext = grainCanvas.getContext('2d');
  grainContext.fillStyle = '#fffaf0';
  grainContext.fillRect(0, 0, grainCanvas.width, grainCanvas.height);
  for (let i = 0; i < 260; i++) {
    const x = randomBetween(0, grainCanvas.width);
    grainContext.strokeStyle = `rgba(93, 57, 34, ${randomBetween(0.025, 0.095)})`;
    grainContext.lineWidth = randomBetween(0.35, 1.8);
    grainContext.beginPath();
    grainContext.moveTo(x, 0);
    grainContext.bezierCurveTo(x + randomBetween(-12, 12), 165, x + randomBetween(-14, 14), 350, x + randomBetween(-8, 8), 512);
    grainContext.stroke();
  }
  for (let i = 0; i < 450; i++) {
    grainContext.fillStyle = `rgba(120, 78, 49, ${randomBetween(0.025, 0.09)})`;
    grainContext.fillRect(randomBetween(0, 512), randomBetween(0, 512), randomBetween(1, 3), randomBetween(1, 4));
  }
  const grainTexture = new THREE.CanvasTexture(grainCanvas);
  grainTexture.colorSpace = THREE.SRGBColorSpace;
  grainTexture.wrapS = grainTexture.wrapT = THREE.RepeatWrapping;
  grainTexture.repeat.set(1.7, 1.2);
  const outer = new THREE.Group();
  outer.position.set(placement.wallX, placement.wallY, placement.wallZ);
  outdoor.add(outer);

  const wood = material('#ad7951', { roughness: 0.9, map: grainTexture });
  const paleWood = material('#d2aa84', { roughness: 0.88, map: grainTexture });
  const roofWood = material('#79503a', { roughness: 0.96, map: grainTexture });
  const darkWood = material('#4c3025', { roughness: 1 });
  const snow = material('#f4f7f5', { roughness: 1 });
  const snowShade = material('#dce8ed', { roughness: 1 });

  // A caixa fica encostada ao plano x=6.7 da parede lateral da cabana.
  const backing = addMesh(outer, new THREE.BoxGeometry(0.08, 1.57, 1.62), wood, [0.035, 2.48, 0]);
  backing.castShadow = true;
  const body = addMesh(outer, new THREE.BoxGeometry(0.86, 1.34, 1.43), wood, [0.44, 2.45, 0]);
  body.castShadow = true;
  body.receiveShadow = true;

  // Frente em forma de casa, extrudida com um furo real para a entrada circular.
  const frontShape = new THREE.Shape();
  frontShape.moveTo(-0.72, 0);
  frontShape.lineTo(0.72, 0);
  frontShape.lineTo(0.72, 1.3);
  frontShape.lineTo(0, 2.12);
  frontShape.lineTo(-0.72, 1.3);
  frontShape.closePath();
  const entrance = new THREE.Path();
  entrance.absellipse(0, 0.98, 0.245, 0.29, 0, Math.PI * 2, true, 0);
  frontShape.holes.push(entrance);
  const front = new THREE.Mesh(
    new THREE.ExtrudeGeometry(frontShape, { depth: 0.11, bevelEnabled: false, curveSegments: 32 }),
    paleWood
  );
  front.position.set(0.78, 1.77, 0);
  front.rotation.y = Math.PI / 2;
  front.castShadow = true;
  front.receiveShadow = true;
  outer.add(front);

  const frontTrim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 10, 36), wood);
  frontTrim.position.set(0.94, 2.75, 0);
  frontTrim.rotation.y = Math.PI / 2;
  outer.add(frontTrim);
  const darkTunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.245, 0.34, 36, 1, true),
    darkWood
  );
  darkTunnel.position.set(0.77, 2.75, 0);
  darkTunnel.rotation.z = Math.PI / 2;
  outer.add(darkTunnel);
  const darkEnd = new THREE.Mesh(
    new THREE.CircleGeometry(0.23, 36),
    new THREE.MeshBasicMaterial({ color: '#23150f', side: THREE.DoubleSide })
  );
  darkEnd.position.set(0.59, 2.75, 0);
  darkEnd.rotation.y = Math.PI / 2;
  outer.add(darkEnd);

  // Telhado de duas águas em madeira, com mantos irregulares de neve volumétrica.
  const roofSlope = 0.78;
  const SNOW_MOUNDS_PER_SLOPE = 4; // Aumenta este valor para acumular mais neve no telhado.
  for (const side of [-1, 1]) {
    const roofPanel = addMesh(outer,
      new THREE.BoxGeometry(1.02, 0.1, 1.05), roofWood,
      [0.43, 3.48, side * 0.42], [side * roofSlope, 0, 0]);
    roofPanel.castShadow = true;
    const snowCap = addMesh(outer,
      new THREE.BoxGeometry(1.08, 0.095, 1.1), snow,
      [0.43, 3.55, side * 0.42], [side * roofSlope, 0, 0]);
    snowCap.castShadow = true;
    for (let i = 0; i < SNOW_MOUNDS_PER_SLOPE; i++) {
      const mound = addMesh(outer, new THREE.SphereGeometry(0.2, 12, 9), i % 2 ? snow : snowShade,
        [0.08 + i * 0.23, 3.6 - i * 0.09, side * (0.12 + i * 0.17)],
        [side * roofSlope, randomBetween(-0.15, 0.15), randomBetween(-0.18, 0.18)],
        [1.35, 0.32, 0.78]);
      mound.castShadow = true;
    }
  }
  const ridgeSnow = addMesh(outer, new THREE.SphereGeometry(0.34, 16, 10), snow,
    [0.43, 4.0, 0], [0, 0, Math.PI / 2], [1.5, 0.36, 0.48]);
  ridgeSnow.castShadow = true;
  addMesh(outer, new THREE.BoxGeometry(0.11, 0.09, 1.58), snow, [0.94, 3.04, 0]);
  addMesh(outer, new THREE.BoxGeometry(0.7, 0.09, 0.12), snowShade, [0.25, 1.82, -0.75]);
  addMesh(outer, new THREE.SphereGeometry(0.17, 12, 9), snow, [0.09, 1.86, -0.77], [0, 0, 0], [1.4, 0.35, 0.76]);

  // Poleiro e uma pequena camada de neve na entrada.
  const perch = addMesh(outer, new THREE.BoxGeometry(0.38, 0.075, 0.52), darkWood, [0.98, 2.26, 0]);
  perch.castShadow = true;
  addMesh(outer, new THREE.BoxGeometry(0.36, 0.045, 0.49), snowShade, [0.99, 2.31, 0]);
  for (const z of [-0.16, 0.02, 0.18]) {
    addMesh(outer, new THREE.SphereGeometry(0.075, 10, 8), snow, [1.0, 2.34, z], [0, 0, z], [1.7, 0.34, 0.8]);
  }

  const warmRim = new THREE.PointLight('#ffd18c', 0, 1.8, 2);
  warmRim.position.set(1.0, 2.76, 0);
  outer.add(warmRim);

  // Caixa de madeira por dentro, colocada no mesmo ponto da casinha.
  interior.position.set(placement.wallX, 0, placement.wallZ);
  const innerWood = material('#936746', { roughness: 0.96, map: grainTexture });
  const floor = addMesh(interior, new THREE.BoxGeometry(0.85, 0.09, 1.34), innerWood, [0.43, 1.85, 0]);
  floor.receiveShadow = true;
  addMesh(interior, new THREE.BoxGeometry(0.07, 1.48, 1.37), wood, [0.06, 2.58, 0]);
  addMesh(interior, new THREE.BoxGeometry(0.82, 1.48, 0.065), innerWood, [0.43, 2.58, -0.66]);
  addMesh(interior, new THREE.BoxGeometry(0.82, 1.48, 0.065), innerWood, [0.43, 2.58, 0.66]);
  for (const side of [-1, 1]) {
    const ceiling = addMesh(interior, new THREE.BoxGeometry(0.83, 0.055, 0.72), roofWood,
      [0.43, 3.25, side * 0.34], [side * roofSlope, 0, 0]);
    ceiling.receiveShadow = true;
  }

  // Palhinhas soltas formam o ninho no chão.
  const strawMats = ['#d3a75d', '#edcc83', '#aa8248', '#f0d99a'].map((color) => material(color, { roughness: 1 }));
  for (let i = 0; i < 66; i++) {
    const x = randomBetween(0.1, 0.72);
    const z = randomBetween(-0.55, 0.55);
    const points = [
      new THREE.Vector3(x, 1.91 + randomBetween(0, 0.025), z),
      new THREE.Vector3(x + randomBetween(-0.1, 0.1), 1.92 + randomBetween(0.01, 0.07), z + randomBetween(-0.13, 0.13)),
      new THREE.Vector3(x + randomBetween(-0.16, 0.16), 1.91 + randomBetween(0, 0.035), z + randomBetween(-0.18, 0.18))
    ];
    const curve = new THREE.CatmullRomCurve3(points);
    interior.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.008, 5, false), strawMats[i % strawMats.length]));
  }

  // O nome Frodo é desenhado com fibras reais, letra a letra, sobre o chão.
  const glyphs = {
    F: [[[0, 0], [0, 1]], [[0, 1], [0.78, 1]], [[0, 0.57], [0.63, 0.57]]],
    r: [[[0, 0], [0, 0.72], [0.22, 0.82], [0.48, 0.64]]],
    o: [[[0.5, 0.72], [0.18, 0.82], [0.02, 0.57], [0.06, 0.16], [0.28, 0.02], [0.52, 0.16], [0.54, 0.55], [0.5, 0.72]]],
    d: [[[0.5, 0.72], [0.2, 0.82], [0.02, 0.57], [0.06, 0.16], [0.28, 0.02], [0.53, 0.16], [0.54, 1.02]]]
  };
  const letters = ['F', 'r', 'o', 'd', 'o'];
  const letterWidth = 0.145;
  const gap = 0.033;
  const wordWidth = letters.length * letterWidth + (letters.length - 1) * gap;
  // A palavra mantém-se no chão e vira-se suavemente para quem estiver a olhar.
  const nameGroup = new THREE.Group();
  nameGroup.position.set(0.56, 0, 0);
  interior.add(nameGroup);
  let cursor = 0;
  for (const letter of letters) {
    for (const stroke of glyphs[letter]) {
      const path = stroke.map(([u, v]) => new THREE.Vector3(
        -v * 0.21,
        1.91 + Math.sin(u * Math.PI) * 0.009,
        wordWidth / 2 - cursor - u * letterWidth
      ));
      const curve = new THREE.CatmullRomCurve3(path);
      const outline = new THREE.CatmullRomCurve3(path.map((point) => point.clone().add(new THREE.Vector3(0, -0.006, 0.008))));
      nameGroup.add(new THREE.Mesh(new THREE.TubeGeometry(outline, 20, 0.015, 6, false), strawMats[2]));
      nameGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.011, 6, false), strawMats[3]));
      const fineFiber = new THREE.CatmullRomCurve3(path.map((point) => point.clone().add(new THREE.Vector3(0.006, 0.011, -0.006))));
      nameGroup.add(new THREE.Mesh(new THREE.TubeGeometry(fineFiber, 20, 0.0045, 5, false), strawMats[1]));
    }
    cursor += letterWidth + gap;
  }

  const sunbeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.9, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffd68e', transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false })
  );
  sunbeam.position.set(0.74, 2.35, 0);
  sunbeam.rotation.z = -Math.PI / 2;
  interior.add(sunbeam);
  const goldenLight = new THREE.PointLight('#ffcf7e', 2.2, 2.5, 2);
  goldenLight.position.set(0.77, 2.72, 0);
  interior.add(goldenLight);
  const nestFill = new THREE.PointLight('#edbd70', 0.8, 1.6, 2);
  nestFill.position.set(0.25, 2.15, 0);
  interior.add(nestFill);

  // Agapornis estilizado: corpo verde, peito dourado e cabeça cor de pêssego.
  const bird = new THREE.Group();
  // Reduz o conjunto inteiro sem alterar a geometria nem os ciclos de animação.
  bird.scale.setScalar(0.78);
  bird.position.set(0.29, 1.91, 0);
  bird.userData.kind = 'bird';
  bird.userData.root = bird;
  interior.add(bird);
  const green = material('#51a84d', { roughness: 0.72 });
  const wingGreen = material('#347c42', { roughness: 0.78 });
  const featherGreen = material('#6ac05a', { roughness: 0.72 });
  const peach = material('#ec8754', { roughness: 0.65 }); // Ajusta aqui os tons de cabeça e peito do Frodo.
  const goldenChest = material('#e7a349', { roughness: 0.74 });
  const paleBeak = material('#f4dfb7', { roughness: 0.48 });
  const eyeWhite = material('#fff8e9', { roughness: 0.25 });
  const pupil = new THREE.MeshStandardMaterial({ color: '#1e2625', roughness: 0.12 });
  const bodyFeather = addMesh(bird, new THREE.SphereGeometry(1, 24, 18), green, [0, 0.27, 0], [0, 0, -0.08], [0.23, 0.31, 0.2]);
  const chest = addMesh(bird, new THREE.SphereGeometry(1, 20, 16), goldenChest, [0.15, 0.28, 0], [0, 0, -0.1], [0.105, 0.22, 0.145]);
  const head = new THREE.Group();
  head.position.set(0.07, 0.49, 0);
  bird.add(head);
  addMesh(head, new THREE.SphereGeometry(0.18, 20, 16), peach, [0.025, 0.02, 0], [0, 0, 0], [1, 1, 0.95]);
  addMesh(head, new THREE.SphereGeometry(0.125, 16, 12), material('#e7a148', { roughness: 0.68 }), [0.115, -0.1, 0], [0, 0, 0], [0.72, 0.74, 0.82]);
  const eyes = [];
  for (const side of [-1, 1]) {
    const white = addMesh(head, new THREE.SphereGeometry(0.048, 16, 12), eyeWhite, [0.154, 0.055, side * 0.112]);
    const dark = addMesh(head, new THREE.SphereGeometry(0.026, 14, 10), pupil, [0.189, 0.055, side * 0.12]);
    addMesh(head, new THREE.SphereGeometry(0.009, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0.207, 0.067, side * 0.125]);
    eyes.push({ white, dark });
  }
  const beak = addMesh(head, new THREE.ConeGeometry(0.07, 0.12, 7), paleBeak, [0.23, -0.02, 0], [0, 0, -Math.PI / 2]);
  beak.castShadow = true;
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = addMesh(bird, new THREE.SphereGeometry(1, 18, 14), wingGreen,
      [-0.01, 0.29, side * 0.17], [side * 0.15, 0, -0.08], [0.16, 0.075, 0.065]);
    wing.castShadow = true;
    wings.push({ mesh: wing, side });
    for (let i = 0; i < 3; i++) {
      addMesh(bird, new THREE.SphereGeometry(1, 12, 8), featherGreen,
        [-0.09 + i * 0.06, 0.31 - i * 0.035, side * 0.205], [0, 0, -0.13], [0.07, 0.027, 0.025]);
    }
  }
  for (const z of [-0.08, 0.08]) {
    const tail = addMesh(bird, new THREE.ConeGeometry(0.045, 0.27, 8), wingGreen,
      [-0.19, 0.1, z], [0, 0, Math.PI / 2]);
    tail.castShadow = true;
  }
  const feetMat = material('#b67855', { roughness: 0.78 });
  for (const z of [-0.09, 0.09]) {
    addMesh(bird, new THREE.SphereGeometry(0.045, 10, 8), feetMat, [0.015, 0.035, z], [0, 0, 0], [1.25, 0.5, 0.9]);
    for (const toe of [-1, 0, 1]) {
      addMesh(bird, new THREE.CylinderGeometry(0.009, 0.012, 0.075, 6), feetMat,
        [0.055, 0.012, z + toe * 0.032], [0, 0, Math.PI / 2]);
    }
  }
  bird.traverse((part) => {
    if (part.isMesh) part.castShadow = true;
  });
  const birdHit = addMesh(bird, new THREE.SphereGeometry(0.36, 12, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }),
    [0.04, 0.33, 0], [0, 0, 0], [1, 1.08, 0.86]);
  bird.userData.hitTarget = birdHit;
  bird.userData.setHover = (active) => {
    head.scale.setScalar(active ? 1.035 : 1);
  };

  // A própria casinha é a raiz de interação e inclui um alvo invisível maior.
  outer.userData.kind = 'birdhouse';
  outer.userData.root = outer;
  outer.userData.setHover = (active) => {
    warmRim.intensity = active ? 2.4 : 0;
    frontTrim.material.emissive.set(active ? '#e79d52' : '#000000');
    frontTrim.material.emissiveIntensity = active ? 0.45 : 0;
  };
  const hitBox = addMesh(outer, new THREE.BoxGeometry(1.28, 2.35, 1.95),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }), [0.45, 2.86, 0]);
  hitBox.userData.root = outer;
  interactive.push(outer);
  interactive.push(bird);

  let reactionUntil = 0;
  let nextAutoHop = randomBetween(8, 13);
  let autoHopStarted = -Infinity;
  return {
    react() {
      reactionUntil = performance.now() + 1000;
      bird.userData.hop = true;
    },
    update(time, delta, visible, camera) {
      warmRim.intensity = THREE.MathUtils.damp(warmRim.intensity, visible ? 0 : warmRim.intensity, 3, delta);
      const towardViewerX = camera.position.x - (placement.wallX + nameGroup.position.x);
      const towardViewerZ = camera.position.z - placement.wallZ;
      const desiredNameAngle = Math.atan2(-towardViewerZ, towardViewerX);
      const nameTurn = Math.atan2(Math.sin(desiredNameAngle - nameGroup.rotation.y), Math.cos(desiredNameAngle - nameGroup.rotation.y));
      nameGroup.rotation.y += nameTurn * Math.min(1, delta * 4);
      bird.position.y = 1.91 + Math.sin(time * 2.1) * 0.012;
      bird.rotation.z = Math.sin(time * 0.8) * 0.035;
      head.rotation.z = Math.sin(time * 0.72) * 0.075 + (performance.now() < reactionUntil ? Math.sin(time * 13) * 0.09 : 0);
      const blinkPhase = time % 4.7;
      const blink = blinkPhase > 4.48 ? Math.sin(((blinkPhase - 4.48) / 0.22) * Math.PI) : 0;
      for (const eye of eyes) {
        eye.white.scale.y = 1 - blink * 0.9;
        eye.dark.scale.y = 1 - blink * 0.9;
      }
      if (bird.userData.hop) {
        bird.position.y += Math.max(0, Math.sin((performance.now() - (reactionUntil - 1000)) / 230 * Math.PI)) * 0.085;
        if (performance.now() >= reactionUntil) bird.userData.hop = false;
      }
      if (time >= nextAutoHop) {
        autoHopStarted = time;
        nextAutoHop = time + randomBetween(8, 13);
      }
      if (time - autoHopStarted < 0.42) {
        bird.position.y += Math.sin(((time - autoHopStarted) / 0.42) * Math.PI) * 0.055;
      }
      for (const wing of wings) {
        wing.mesh.rotation.x = wing.side * (0.15 + Math.sin(time * 2.6) * 0.025 + (time - autoHopStarted < 0.42 ? Math.sin(time * 22) * 0.12 : 0));
      }
      bodyFeather.scale.y = 0.31 * (1 + Math.sin(time * 2.8) * 0.018);
      chest.scale.y = 0.22 * (1 + Math.sin(time * 2.8) * 0.018);
    }
  };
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
  const cabinWall = addMesh(group, new THREE.BoxGeometry(8, 4, 7.35), wood, [0, 2.04, 0]);
  cabinWall.receiveShadow = true;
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

function buildGrandmaGarage(group) {
  const concrete = material('#a8aaa4', { roughness: 1 });
  const concreteEdge = material('#858984', { roughness: 1 });
  const plaster = material('#e5dfc9', { roughness: 0.96 });
  const brick = material('#b84d35', { roughness: 0.95 });
  const brickShadow = material('#8c382b', { roughness: 1 });
  const greenMetal = material('#345c4b', { metalness: 0.28, roughness: 0.72 });
  const greenWire = material('#62806b', { metalness: 0.14, roughness: 0.84 });
  const roof = material('#777c79', { metalness: 0.16, roughness: 0.84 });
  const roofRidge = material('#979b96', { metalness: 0.2, roughness: 0.8 });
  const darkBay = material('#292e2a', { roughness: 0.98 });

  // Pavimento exterior e passeio em frente ao portao.
  addMesh(group, new THREE.BoxGeometry(20, 0.18, 19), concrete, [0, -0.08, 1.6]);
  addMesh(group, new THREE.BoxGeometry(17.6, 0.05, 3.8), concreteEdge, [0, 0.035, 7.15]);
  const pavingLine = material('#939791', { roughness: 1 });
  for (let x = -9; x <= 9; x += 1.5) {
    addMesh(group, new THREE.BoxGeometry(0.025, 0.012, 18), pavingLine, [x, 0.016, 1.5]);
  }
  for (let z = -7; z <= 10; z += 1.5) {
    addMesh(group, new THREE.BoxGeometry(19, 0.012, 0.025), pavingLine, [0, 0.016, z]);
  }

  // Fachada exterior simples sob a cobertura, sem objetos no interior.
  addMesh(group, new THREE.BoxGeometry(15.2, 3.65, 0.28), plaster, [0, 2.15, -3.65]);
  for (const x of [-4.95, 0, 4.95]) {
    addMesh(group, new THREE.BoxGeometry(4.45, 2.75, 0.12), darkBay, [x, 1.9, -3.46]);
    for (let slat = 0; slat < 9; slat++) {
      addMesh(group, new THREE.BoxGeometry(4.3, 0.025, 0.025), greenMetal, [x, 0.72 + slat * 0.285, -3.38]);
    }
  }

  // Telhado de uma agua com chapas onduladas cinzentas.
  const roofCenterY = 5.42;
  const roofCenterZ = -0.2;
  const roofPitch = 0.09;
  const roofDeck = addMesh(group, new THREE.BoxGeometry(15.8, 0.16, 8.7), roof, [0, roofCenterY, roofCenterZ], [roofPitch, 0, 0]);
  roofDeck.castShadow = true;
  for (let z = -4.35; z <= 4.15; z += 0.34) {
    const y = roofCenterY - (z - roofCenterZ) * Math.sin(roofPitch) + 0.09;
    const ridge = addMesh(group, new THREE.BoxGeometry(15.7, 0.045, 0.085), roofRidge, [0, y, z], [roofPitch, 0, 0]);
    ridge.castShadow = true;
  }

  // Pilares e travessas da estrutura verde.
  const eaveFrontZ = 3.95;
  for (const x of [-7.55, -5.05, -2.55, 0, 2.55, 5.05, 7.55]) {
    addMesh(group, new THREE.BoxGeometry(0.13, 5.0, 0.13), greenMetal, [x, 2.58, eaveFrontZ]);
    addMesh(group, new THREE.BoxGeometry(0.13, 5.7, 0.13), greenMetal, [x, 2.9, -3.3]);
  }
  addMesh(group, new THREE.BoxGeometry(15.5, 0.14, 0.16), greenMetal, [0, 4.88, eaveFrontZ]);
  addMesh(group, new THREE.BoxGeometry(15.5, 0.14, 0.16), greenMetal, [0, 5.62, -3.3]);

  // Muretas de entrada com tijolo vermelho, reboco claro e capeamento terracota.
  for (const side of [-1, 1]) {
    const x = side * 8.2;
    addMesh(group, new THREE.BoxGeometry(2.15, 0.76, 0.48), brick, [x, 0.4, 4.62]);
    addMesh(group, new THREE.BoxGeometry(2.15, 1.12, 0.48), plaster, [x, 1.34, 4.62]);
    addMesh(group, new THREE.BoxGeometry(2.35, 0.16, 0.58), brick, [x, 1.98, 4.62]);
    for (let course = 0; course < 2; course++) {
      addMesh(group, new THREE.BoxGeometry(2.08, 0.025, 0.5), brickShadow, [x, 0.2 + course * 0.42, 4.62]);
    }
    addMesh(group, new THREE.BoxGeometry(0.44, 1.86, 2.55), plaster, [side * 9.18, 0.95, 2.85]);
    addMesh(group, new THREE.BoxGeometry(0.47, 0.72, 2.58), brick, [side * 9.18, 0.4, 2.85]);
    addMesh(group, new THREE.BoxGeometry(0.5, 0.14, 2.62), brick, [side * 9.18, 1.91, 2.85]);
  }

  // Portao de duas folhas com rede metalica verde, fechado como na fotografia.
  const gateWidth = 14.25;
  const gateBottom = 0.34;
  const gateTop = 2.84;
  const gateHeight = gateTop - gateBottom;
  const gateZ = 4.2;
  const wireCanvas = document.createElement('canvas');
  wireCanvas.width = 1200;
  wireCanvas.height = 210;
  const wireContext = wireCanvas.getContext('2d');
  wireContext.strokeStyle = 'rgba(72, 103, 78, .82)';
  wireContext.lineWidth = 2.2;
  for (let offset = -wireCanvas.height; offset < wireCanvas.width + wireCanvas.height; offset += 31) {
    wireContext.beginPath(); wireContext.moveTo(offset, 0); wireContext.lineTo(offset + wireCanvas.height, wireCanvas.height); wireContext.stroke();
    wireContext.beginPath(); wireContext.moveTo(offset, wireCanvas.height); wireContext.lineTo(offset + wireCanvas.height, 0); wireContext.stroke();
  }
  const wireTexture = new THREE.CanvasTexture(wireCanvas);
  wireTexture.colorSpace = THREE.SRGBColorSpace;
  const wireMesh = new THREE.Mesh(new THREE.PlaneGeometry(gateWidth, gateHeight), new THREE.MeshBasicMaterial({
    map: wireTexture, transparent: true, side: THREE.DoubleSide, depthWrite: false
  }));
  wireMesh.position.set(0, gateBottom + gateHeight / 2, gateZ);
  group.add(wireMesh);

  const gateFrame = (x, width) => {
    addMesh(group, new THREE.BoxGeometry(width, 0.105, 0.12), greenMetal, [x, gateBottom, gateZ + 0.08]);
    addMesh(group, new THREE.BoxGeometry(width, 0.105, 0.12), greenMetal, [x, gateTop, gateZ + 0.08]);
    addMesh(group, new THREE.BoxGeometry(0.11, gateHeight, 0.12), greenMetal, [x - width / 2, (gateBottom + gateTop) / 2, gateZ + 0.08]);
    addMesh(group, new THREE.BoxGeometry(0.11, gateHeight, 0.12), greenMetal, [x + width / 2, (gateBottom + gateTop) / 2, gateZ + 0.08]);
    addMesh(group, new THREE.BoxGeometry(0.055, gateHeight, 0.11), greenWire, [x, (gateBottom + gateTop) / 2, gateZ + 0.1]);
  };
  gateFrame(-gateWidth / 4, gateWidth / 2);
  gateFrame(gateWidth / 4, gateWidth / 2);
  for (const x of [-7.25, 0, 7.25]) {
    addMesh(group, new THREE.BoxGeometry(0.15, 2.85, 0.18), greenMetal, [x, 1.68, gateZ + 0.12]);
  }
  addMesh(group, new THREE.BoxGeometry(0.055, 0.46, 0.07), roofRidge, [-0.12, 1.58, gateZ + 0.18]);
  addMesh(group, new THREE.BoxGeometry(0.055, 0.46, 0.07), roofRidge, [0.12, 1.58, gateZ + 0.18]);

  // Copas de arvores ao fundo, do lado de fora da cobertura.
  const foliage = [material('#617b4e', { roughness: 1 }), material('#78915a', { roughness: 1 }), material('#486c49', { roughness: 1 })];
  for (const [x, y, z, sx, sy, sz, shade] of [
    [-8.1, 6.15, -4.6, 2.4, 1.4, 1.1, 0], [-5.8, 6.65, -5.2, 2.6, 1.8, 1.2, 1],
    [6.4, 6.5, -5.1, 2.8, 1.6, 1.35, 2], [8.8, 5.95, -4.5, 2.1, 1.25, 1.0, 1]
  ]) {
    addMesh(group, new THREE.SphereGeometry(1, 16, 12), foliage[shade], [x, y, z], [0, 0, 0], [sx, sy, sz]);
  }
}
function buildFarCabin(group, position, scale, interactive = null) {
  const cabin = new THREE.Group();
  cabin.position.set(...position);
  cabin.scale.setScalar(scale);
  group.add(cabin);
  addMesh(cabin, new THREE.BoxGeometry(3.2, 2, 2.8), material('#524044'), [0, 1, 0]);
  addMesh(cabin, new THREE.ConeGeometry(2.5, 2.1, 4), material('#36404a'), [0, 3, 0], [0, Math.PI / 4, 0]);
  for (const x of (interactive ? [] : [-0.75, 0.75])) {
    addMesh(cabin, new THREE.PlaneGeometry(0.46, 0.62), material('#e8a35a', { emissive: '#d8873d', emissiveIntensity: 1.6 }), [x, 1.25, 1.42]);
  }
  if (interactive) {
    const windowRoot = new THREE.Group();
    windowRoot.position.set(-0.75, 1.25, 1.49);
    windowRoot.rotation.y = 0.55;
    cabin.add(windowRoot);
    const frame = material('#30292a', { roughness: 1 });
    const glass = material('#8da2b0', { roughness: 0.5, transparent: true, opacity: 0.54, emissive: '#8498a7', emissiveIntensity: 0.04, side: THREE.DoubleSide });
    addMesh(windowRoot, new THREE.BoxGeometry(0.58, 0.75, 0.09), frame, [0, 0, 0]);
    addMesh(windowRoot, new THREE.BoxGeometry(0.04, 0.62, 0.035), frame, [0, 0, 0.09]);
    addMesh(windowRoot, new THREE.BoxGeometry(0.46, 0.04, 0.035), frame, [0, 0, 0.09]);
    const shardShape = new THREE.Shape();
    shardShape.moveTo(-0.08, -0.07);
    shardShape.lineTo(0.09, -0.025);
    shardShape.lineTo(0.025, 0.09);
    shardShape.closePath();
    const glassShard = new THREE.Mesh(new THREE.ShapeGeometry(shardShape), glass);
    glassShard.position.set(-0.16, 0.23, 0.09);
    windowRoot.add(glassShard);
    const lowerShard = new THREE.Mesh(new THREE.ShapeGeometry(shardShape), glass);
    lowerShard.position.set(0.17, -0.22, 0.09);
    lowerShard.rotation.z = Math.PI;
    windowRoot.add(lowerShard);
    const crackMat = material('#c4d2d6', { roughness: 0.5, transparent: true, opacity: 0.58 });
    for (const [x, y, angle] of [[-0.09, 0.08, 0.52], [-0.01, 0.02, -0.76], [0.07, -0.06, 0.42]]) {
      const crack = addMesh(windowRoot, new THREE.BoxGeometry(0.19, 0.008, 0.012), crackMat, [x, y, 0.09]);
      crack.rotation.z = angle;
    }
    const coldGlow = new THREE.PointLight('#9badbd', 0, 3.2, 2);
    coldGlow.position.set(-0.75, 1.25, 1.85);
    cabin.add(coldGlow);
    const windowSnow = makeWindowSnow(cabin);
    windowRoot.userData.kind = 'mystery-window';
    windowRoot.userData.snow = windowSnow;
    windowRoot.userData.toggle = () => {
      const active = coldGlow.intensity === 0;
      coldGlow.intensity = active ? 1.4 : 0;
      glass.emissiveIntensity = active ? 0.38 : 0.04;
    };
    interactive.push(windowRoot);
  }
  addMesh(cabin, new THREE.IcosahedronGeometry(1.05, 1), material('#f1f3eb'), [-0.1, 0.24, 0.2], [0, 0, 0], [1.9, 0.32, 1.65]);
  return cabin;
}

function buildVillageCabins(group, observatoryCenter, grandmaGarageCenter) {
  const approachStart = { x: observatoryCenter.x - 5.8, z: observatoryCenter.z + 11.5 };
  const approachEnd = { x: observatoryCenter.x, z: observatoryCenter.z + 4.9 };
  const approachX = approachEnd.x - approachStart.x;
  const approachZ = approachEnd.z - approachStart.z;
  const approachLengthSq = approachX * approachX + approachZ * approachZ;
  const blocksObservatoryApproach = (x, z, scale = 1) => {
    const along = THREE.MathUtils.clamp(
      ((x - approachStart.x) * approachX + (z - approachStart.z) * approachZ) / approachLengthSq,
      0,
      1
    );
    const pathX = approachStart.x + approachX * along;
    const pathZ = approachStart.z + approachZ * along;
    return Math.hypot(x - pathX, z - pathZ) < 3.4 + scale * 0.65
      || Math.hypot(x - observatoryCenter.x, z - observatoryCenter.z) < 8.5 + scale * 0.4;
  };
  const garageRoofCenterZ = grandmaGarageCenter.z - 0.2;
  const blocksGrandmaGarageRoof = (x, z, scale = 1) =>
    Math.abs(x - grandmaGarageCenter.x) < 7.9 + scale * 2.5 + 0.6
      && Math.abs(z - garageRoofCenterZ) < 4.35 + scale * 2.5 + 0.6;
  const homes = [
    [-25, -13, 0.62, '#5d4b44', '#39434b'], [-7, -21, 0.7, '#655249', '#42434a'],
    [6, -25, 0.56, '#5b4842', '#343e48'], [24, -16, 0.72, '#5d4a45', '#3b454d'],
    [20, 7, 0.55, '#665149', '#3e4348'], [-25, 12, 0.68, '#5c4a44', '#3d454b']
  ];
  const warmGlass = material('#e9b86f', { emissive: '#d88a3d', emissiveIntensity: 0.95, roughness: 0.48 });
  const windowFrame = material('#352b2a', { roughness: 0.9 });
  const wreathMaterial = material('#245346', { roughness: 0.9 });
  const festiveTreeMaterial = material('#174e40', { roughness: 0.9 });
  const chimneyMaterial = material('#594139', { roughness: 0.92 });
  const chimneyCapMaterial = material('#302b2a', { roughness: 0.9 });
  const smokeHomes = [];

  for (let homeIndex = 0; homeIndex < homes.length; homeIndex++) {
    const [x, z, scale, wallColor, roofColor] = homes[homeIndex];
    if (blocksObservatoryApproach(x, z, scale) || blocksGrandmaGarageRoof(x, z, scale)) continue;
    const home = new THREE.Group();
    home.position.set(x, 0, z);
    home.scale.setScalar(scale);
    group.add(home);
    addMesh(home, new THREE.BoxGeometry(3.2, 2, 2.8), material(wallColor, { roughness: 1 }), [0, 1, 0]);
    addMesh(home, new THREE.ConeGeometry(2.5, 2.1, 4), material(roofColor, { roughness: 1 }), [0, 3, 0], [0, Math.PI / 4, 0]);
    addMesh(home, new THREE.ConeGeometry(2.53, 2.12, 4), material('#e9eef0', { roughness: 1 }), [0, 3.02, 0], [0, Math.PI / 4, 0]);
    for (const windowX of [-0.75, 0.75]) {
      addMesh(home, new THREE.BoxGeometry(0.58, 0.75, 0.08), windowFrame, [windowX, 1.28, 1.43]);
      addMesh(home, new THREE.PlaneGeometry(0.46, 0.62), warmGlass, [windowX, 1.28, 1.48]);
      addMesh(home, new THREE.BoxGeometry(0.035, 0.62, 0.025), windowFrame, [windowX, 1.28, 1.5]);
      addMesh(home, new THREE.BoxGeometry(0.46, 0.035, 0.025), windowFrame, [windowX, 1.28, 1.5]);
    }
    if (homeIndex % 2 === 0) {
      addMesh(home, new THREE.TorusGeometry(0.2, 0.045, 6, 12), wreathMaterial, [0, 1.78, 1.48]);
      addMesh(home, new THREE.SphereGeometry(0.065, 7, 6), material('#ae4542', { emissive: '#7d2729', emissiveIntensity: 0.6 }), [0, 1.98, 1.51]);
    } else {
      addMesh(home, new THREE.ConeGeometry(0.16, 0.42, 5), festiveTreeMaterial, [-0.75, 1.28, 1.52]);
      addMesh(home, new THREE.SphereGeometry(0.035, 6, 5), material('#f4c664', { emissive: '#d99436', emissiveIntensity: 1.4 }), [-0.75, 1.2, 1.55]);
    }
    if (homeIndex % 3 === 0) {
      addMesh(home, new THREE.BoxGeometry(0.42, 0.9, 0.42), chimneyMaterial, [0.95, 3.72, -0.25]);
      addMesh(home, new THREE.BoxGeometry(0.5, 0.1, 0.5), chimneyCapMaterial, [0.95, 4.22, -0.25]);
      smokeHomes.push({ x: x + 0.95 * scale, z: z - 0.25 * scale, y: 4.27 * scale });
    }
  }

  const distantHomes = [];
  for (let row = 0; row < 5; row++) {
    for (let column = -5; column <= 5; column++) {
      const x = column * 8 + (row % 2) * 3.5;
      if (Math.abs(x) < 9) continue;
      distantHomes.push({ x, z: -16 - row * 8, scale: 0.62 + ((row + column + 20) % 4) * 0.055, rotation: ((row * 3 + column + 30) % 5 - 2) * 0.08 });
    }
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 6; row++) {
      const x = side * (21 + row * 4.5);
      const z = 9 - row * 6.5;
      if (distantHomes.some((home) => Math.hypot(home.x - x, home.z - z) < 7)) continue;
      distantHomes.push({ x, z, scale: 0.62 + (row % 4) * 0.055, rotation: side * 0.12 });
    }
  }
  for (let i = distantHomes.length - 1; i >= 0; i--) {
    const home = distantHomes[i];
    if (blocksObservatoryApproach(home.x, home.z, home.scale) || blocksGrandmaGarageRoof(home.x, home.z, home.scale)) distantHomes.splice(i, 1);
  }

  const count = distantHomes.length;
  const windowMaterial = material('#edbd74', { emissive: '#d58a40', emissiveIntensity: 0.82, roughness: 0.42, side: THREE.DoubleSide });
  const walls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(3.2, 2, 2.8), material('#625049', { roughness: 1 }), count
  );
  const roofs = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.5, 2.1, 4), material('#3b454d', { roughness: 1 }), count
  );
  const windows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.46, 0.62), windowMaterial, count * 2
  );
  const snowCaps = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.55, 6, 4), material('#e9eef0', { roughness: 1 }), count
  );
  const chimneyHomes = distantHomes.filter((home, index) => index % 3 === 0);
  const chimneys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.9, 0.42), chimneyMaterial, chimneyHomes.length);
  const chimneyCaps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), chimneyCapMaterial, chimneyHomes.length);
  const wreathHomes = distantHomes.filter((home, index) => index % 5 === 2);
  const wreaths = new THREE.InstancedMesh(new THREE.TorusGeometry(0.2, 0.045, 6, 12), wreathMaterial, wreathHomes.length);
  const treeHomes = distantHomes.filter((home, index) => index % 5 === 4);
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.42, 5), festiveTreeMaterial, treeHomes.length);
  const holidayHomes = distantHomes.filter((home, index) => index % 3 === 1);
  const palette = ['#d94945', '#4fa87a', '#f0c767'];
  const holidayLights = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.055, 6, 5),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.86, depthWrite: false, toneMapped: false }),
    holidayHomes.length * 3
  );
  const proxy = new THREE.Object3D();
  const worldOffset = (home, localX, localZ) => ({
    x: home.x + localX * Math.cos(home.rotation) + localZ * Math.sin(home.rotation),
    z: home.z - localX * Math.sin(home.rotation) + localZ * Math.cos(home.rotation)
  });
  let windowIndex = 0;
  for (let i = 0; i < count; i++) {
    const home = distantHomes[i];
    proxy.position.set(home.x, home.scale, home.z);
    proxy.rotation.set(0, home.rotation, 0);
    proxy.scale.setScalar(home.scale);
    proxy.updateMatrix();
    walls.setMatrixAt(i, proxy.matrix);

    proxy.position.set(home.x, 3 * home.scale, home.z);
    proxy.rotation.set(0, home.rotation + Math.PI / 4, 0);
    proxy.updateMatrix();
    roofs.setMatrixAt(i, proxy.matrix);

      proxy.position.set(home.x, 4.0 * home.scale, home.z);
    proxy.rotation.set(0, home.rotation, 0);
    proxy.scale.set(1.7 * home.scale, 0.14 * home.scale, 0.28 * home.scale);
    proxy.updateMatrix();
    snowCaps.setMatrixAt(i, proxy.matrix);

    for (const side of [-1, 1]) {
      const localX = side * 0.75 * home.scale;
      const localZ = 1.42 * home.scale;
      proxy.position.set(
        home.x + localX * Math.cos(home.rotation) + localZ * Math.sin(home.rotation),
        1.28 * home.scale,
        home.z - localX * Math.sin(home.rotation) + localZ * Math.cos(home.rotation)
      );
      proxy.rotation.set(0, home.rotation, 0);
      proxy.scale.setScalar(home.scale);
      proxy.updateMatrix();
      windows.setMatrixAt(windowIndex++, proxy.matrix);
    }
  }

  for (let i = 0; i < chimneyHomes.length; i++) {
    const home = chimneyHomes[i];
    const chimneyBase = worldOffset(home, 0.95 * home.scale, -0.25 * home.scale);
    proxy.position.set(chimneyBase.x, 3.72 * home.scale, chimneyBase.z);
    proxy.rotation.set(0, home.rotation, 0);
    proxy.scale.setScalar(home.scale);
    proxy.updateMatrix();
    chimneys.setMatrixAt(i, proxy.matrix);
    proxy.position.y = 4.22 * home.scale;
    proxy.updateMatrix();
    chimneyCaps.setMatrixAt(i, proxy.matrix);
    smokeHomes.push({ x: chimneyBase.x, z: chimneyBase.z, y: 4.27 * home.scale });
  }

  let wreathIndex = 0;
  for (const home of wreathHomes) {
    const front = worldOffset(home, 0, 1.49 * home.scale);
    proxy.position.set(front.x, 1.78 * home.scale, front.z);
    proxy.rotation.set(0, home.rotation, 0);
    proxy.scale.setScalar(home.scale);
    proxy.updateMatrix();
    wreaths.setMatrixAt(wreathIndex++, proxy.matrix);
  }
  let treeIndex = 0;
  for (const home of treeHomes) {
    const front = worldOffset(home, -0.75 * home.scale, 1.52 * home.scale);
    proxy.position.set(front.x, 1.28 * home.scale, front.z);
    proxy.rotation.set(0, home.rotation, 0);
    proxy.scale.setScalar(home.scale);
    proxy.updateMatrix();
    trees.setMatrixAt(treeIndex++, proxy.matrix);
  }
  let lightIndex = 0;
  for (const home of holidayHomes) {
    for (let bulb = 0; bulb < 3; bulb++) {
      const localX = (bulb - 1) * 0.48 * home.scale;
      const front = worldOffset(home, localX, 1.47 * home.scale);
      proxy.position.set(front.x, 1.93 * home.scale, front.z);
      proxy.rotation.set(0, home.rotation, 0);
      proxy.scale.setScalar(home.scale);
      proxy.updateMatrix();
      holidayLights.setMatrixAt(lightIndex, proxy.matrix);
      holidayLights.setColorAt(lightIndex, new THREE.Color(palette[(bulb + lightIndex) % palette.length]));
      lightIndex++;
    }
  }

  walls.instanceMatrix.needsUpdate = true;
  roofs.instanceMatrix.needsUpdate = true;
  windows.instanceMatrix.needsUpdate = true;
  snowCaps.instanceMatrix.needsUpdate = true;
  chimneys.instanceMatrix.needsUpdate = true;
  chimneyCaps.instanceMatrix.needsUpdate = true;
  wreaths.instanceMatrix.needsUpdate = true;
  trees.instanceMatrix.needsUpdate = true;
  holidayLights.instanceMatrix.needsUpdate = true;
  if (holidayLights.instanceColor) holidayLights.instanceColor.needsUpdate = true;
  group.add(walls, roofs, snowCaps, windows, chimneys, chimneyCaps, wreaths, trees, holidayLights);

  const smokeCount = smokeHomes.length * 5;
  const smokePositions = new Float32Array(smokeCount * 3);
  const smokeSpeeds = new Float32Array(smokeCount);
  const smokeBaseY = new Float32Array(smokeCount);
  const smokeBaseX = new Float32Array(smokeCount);
  const smokeBaseZ = new Float32Array(smokeCount);
  for (let i = 0; i < smokeCount; i++) {
    const home = smokeHomes[Math.floor(i / 5)];
    smokeBaseY[i] = home.y;
    smokeBaseX[i] = home.x;
    smokeBaseZ[i] = home.z;
    smokePositions[i * 3] = home.x + randomBetween(-0.1, 0.1);
    smokePositions[i * 3 + 1] = home.y + randomBetween(0, 1.1);
    smokePositions[i * 3 + 2] = home.z + randomBetween(-0.1, 0.1);
    smokeSpeeds[i] = randomBetween(0.45, 0.8);
  }
  const smokeGeometry = new THREE.BufferGeometry();
  smokeGeometry.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
  const smokePoints = new THREE.Points(smokeGeometry, new THREE.PointsMaterial({ color: '#eaf0f2', size: 0.16, transparent: true, opacity: 0.48, depthWrite: false }));
  group.add(smokePoints);
  return {
    update(time, delta, visible) {
      windowMaterial.emissiveIntensity = visible ? 0.78 + Math.sin(time * 1.9) * 0.08 : 0.78;
      holidayLights.material.opacity = visible ? 0.78 + (Math.sin(time * 2.4) + 1) * 0.1 : 0.86;
      if (!visible || !smokeCount) return;
      for (let i = 0; i < smokeCount; i++) {
        const index = i * 3;
        smokePositions[index + 1] += smokeSpeeds[i] * delta;
        smokePositions[index] += Math.sin(time * 0.8 + i) * delta * 0.07;
        if (smokePositions[index + 1] > smokeBaseY[i] + 1.8) {
          smokePositions[index] = smokeBaseX[i] + randomBetween(-0.1, 0.1);
          smokePositions[index + 1] = smokeBaseY[i] + randomBetween(0, 0.16);
          smokePositions[index + 2] = smokeBaseZ[i] + randomBetween(-0.1, 0.1);
        }
      }
      smokeGeometry.attributes.position.needsUpdate = true;
    }
  };
}

function makeWindowSnow(parent) {
  const count = 8;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = -0.75 + randomBetween(-0.12, 0.12);
    positions[i * 3 + 1] = 1.25 + randomBetween(-0.2, 0.2);
    positions[i * 3 + 2] = randomBetween(1.58, 1.84);
    speeds[i] = randomBetween(0.35, 0.65);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#edf4f6', size: 0.04, transparent: true, opacity: 0.52, depthWrite: false }));
  points.userData.speeds = speeds;
  parent.add(points);
  return points;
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
    positions[i * 3] = CHIMNEY_WORLD_X + randomBetween(-0.18, 0.18);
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
        array[i * 3] = CHIMNEY_WORLD_X + randomBetween(-0.18, 0.18);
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
  buildFireplaceShelfCats(group);
  buildTree(group);
  buildSkateboard(group);
  buildSurfboard(group);
  buildMicrophoneStand(group);
  buildStoolWithCake(group);
  buildMiniPond(group);
  buildDuckFamily(group);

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

function buildMysteryInterior(group, interactive) {
  const rotten = material('#382f2e', { roughness: 1 });
  const oldWood = material('#514139', { roughness: 1 });
  const splinter = material('#68503e', { roughness: 1 });
  const snowMaterial = material('#e4ebed', { roughness: 1 });
  addMesh(group, new THREE.BoxGeometry(8.15, 0.24, 8.1), oldWood, [0, -0.12, 0]);
  for (let i = -4; i <= 4; i++) {
    const plank = addMesh(group, new THREE.BoxGeometry(0.82, 0.09, randomBetween(5.8, 7.8)), material(i % 2 ? '#514139' : '#443733', { roughness: 1 }), [i * 0.88, 0.02, randomBetween(-0.2, 0.2)], [randomBetween(-0.025, 0.025), randomBetween(-0.025, 0.025), randomBetween(-0.035, 0.035)]);
    plank.castShadow = true;
  }
  addMesh(group, new THREE.BoxGeometry(8.3, 4.9, 0.24), rotten, [0, 2.44, -4.06]);
  addMesh(group, new THREE.BoxGeometry(8.3, 4.9, 0.24), rotten, [0, 2.44, 4.06]);
  addMesh(group, new THREE.BoxGeometry(0.24, 4.9, 8.1), oldWood, [-4.06, 2.44, 0]);
  addMesh(group, new THREE.BoxGeometry(0.24, 4.9, 8.1), rotten, [4.06, 2.44, 0]);
  addMesh(group, new THREE.BoxGeometry(8.3, 0.2, 8.3), material('#292726', { roughness: 1 }), [0, 4.9, 0]);
  for (const [x, z, angle] of [[-3.3, -3.72, 0.02], [3.2, -3.72, -0.03], [-3.6, 3.65, -0.04], [3.1, 3.7, 0.025]]) {
    addMesh(group, new THREE.BoxGeometry(0.34, 4.7, 0.34), splinter, [x, 2.35, z], [0, angle, angle]);
  }
  // Broken and displaced boards make gaps visible without changing the shared room lighting.
  for (const [x, y, z, rz] of [[-3.2, 4.65, 0, 0.08], [-1.4, 4.66, 0, -0.06], [1.8, 4.66, 0, 0.04], [3.1, 4.66, 0, -0.08]]) {
    addMesh(group, new THREE.BoxGeometry(1.7, 0.14, 8), splinter, [x, y, z], [0, 0, rz]);
  }
  for (const [x, z, radius] of [[-2.7, 2.1, 0.9], [-2.2, 1.4, 0.65], [-1.8, 2.7, 0.55], [2.4, 2.6, 0.5]]) {
    addMesh(group, new THREE.SphereGeometry(radius, 7, 5), snowMaterial, [x, 0.06, z], [0, 0, 0], [1.5, 0.16, 1]);
  }
  for (let i = 0; i < 7; i++) {
    addMesh(group, new THREE.BoxGeometry(randomBetween(0.8, 1.55), 0.08, 0.18), splinter, [randomBetween(-3.5, 3.5), 0.08, randomBetween(-3.3, 3.3)], [0, randomBetween(-0.2, 0.2), randomBetween(-0.12, 0.12)]);
  }
  const coldLight = new THREE.PointLight('#9badbd', 0.5, 10, 1.8);
  coldLight.position.set(-2.6, 2.6, 2.8);
  group.add(coldLight);
  const dog = buildDogTrophy(group);
  dog.position.set(0, 2.85, -3.74);
  dog.scale.setScalar(0.82);
  dog.userData.kind = 'mystery-dog';
  const dogHitTarget = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.05, 0.9), new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, colorWrite: false, depthWrite: false
  }));
  dogHitTarget.position.y = 0.24;
  dog.add(dogHitTarget);
  interactive.push(dog);

  // Tattered sofa beneath Shimi's trophy, with exposed spring coils and foam.
  const sofa = new THREE.Group();
  sofa.position.set(0, 0, -2.05);
  group.add(sofa);
  const upholstery = material('#443c3a', { roughness: 1 });
  const torn = material('#272526', { roughness: 1 });
  const foam = material('#b69c78', { roughness: 1 });
  const spring = material('#7c8587', { metalness: 0.78, roughness: 0.36 });
  addMesh(sofa, new THREE.BoxGeometry(3.55, 0.52, 1.1), upholstery, [0, 0.62, 0]);
  addMesh(sofa, new THREE.BoxGeometry(3.8, 0.68, 0.34), upholstery, [0, 1.25, -0.42]);
  addMesh(sofa, new THREE.BoxGeometry(0.38, 1.05, 1.1), upholstery, [-1.78, 0.92, 0]);
  addMesh(sofa, new THREE.BoxGeometry(0.38, 1.05, 1.1), torn, [1.78, 0.92, 0]);
  addMesh(sofa, new THREE.BoxGeometry(1.5, 0.18, 0.75), torn, [1.18, 0.95, 0.02], [0, 0, -0.1]);
  for (let i = 0; i < 5; i++) {
    const x = -0.95 + i * 0.47;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0.5, 0.34), new THREE.Vector3(x + 0.12, 0.32, 0.43),
      new THREE.Vector3(x, 0.15, 0.43), new THREE.Vector3(x - 0.12, 0.32, 0.43),
      new THREE.Vector3(x, 0.5, 0.34)
    ]);
    addMesh(sofa, new THREE.TubeGeometry(curve, 18, 0.035, 6, false), spring, [0, 0, 0]);
  }
  for (const [x, y, z, sx, sy, sz] of [[1.45, 0.85, 0.12, 0.36, 0.18, 0.3], [0.85, 0.54, 0.28, 0.25, 0.15, 0.22], [-1.52, 1.2, 0.24, 0.3, 0.2, 0.22]]) {
    addMesh(sofa, new THREE.DodecahedronGeometry(0.5, 0), foam, [x, y, z], [0.2, 0.3, -0.25], [sx, sy, sz]);
  }
  const letter = buildMysteryFloorFinds(group, interactive);
  const flakesCount = 64;
  const flakePositions = new Float32Array(flakesCount * 3);
  const flakeSpeeds = new Float32Array(flakesCount);
  for (let i = 0; i < flakesCount; i++) {
    const trailProgress = i / (flakesCount - 1);
    flakePositions[i * 3] = -0.54 + randomBetween(-0.24, 0.24) + trailProgress * randomBetween(-0.75, 0.75);
    flakePositions[i * 3 + 1] = randomBetween(0.65, 4.25);
    flakePositions[i * 3 + 2] = 1.34 - trailProgress * 2.6;
    flakeSpeeds[i] = randomBetween(0.25, 0.5);
  }
  const flakesGeometry = new THREE.BufferGeometry();
  flakesGeometry.setAttribute('position', new THREE.BufferAttribute(flakePositions, 3));
  const flakes = new THREE.Points(flakesGeometry, new THREE.PointsMaterial({ color: '#edf4f6', size: 0.05, transparent: true, opacity: 0.62, depthWrite: false }));
  group.add(flakes);
  return {
    letter,
    update(time, visible, delta) {
      if (!visible) return;
      const positions = flakes.geometry.attributes.position.array;
      for (let i = 0; i < flakesCount; i++) {
        positions[i * 3] += Math.sin(time * 0.8 + i) * delta * 0.09;
        positions[i * 3 + 1] -= (0.12 + flakeSpeeds[i] * 0.28) * delta;
        positions[i * 3 + 2] -= (0.32 + flakeSpeeds[i] * 0.7) * delta;
        if (positions[i * 3 + 2] < -2.4 || positions[i * 3 + 1] < 0.08) {
          positions[i * 3] = -0.54 + randomBetween(-0.14, 0.14);
          positions[i * 3 + 1] = randomBetween(0.65, 4.25);
          positions[i * 3 + 2] = randomBetween(0.85, 1.45);
        }
      }
      flakes.geometry.attributes.position.needsUpdate = true;
    }
  };
}

function buildMysteryFloorFinds(group, interactive) {
  const paperCenter = new THREE.Vector3(0.75, 0.06, 1.55);
  const paperGeometry = new THREE.BufferGeometry();
  const folds = [
    [0.005, 0.025, 0.005, 0.04], [0.015, 0.055, 0.025, 0.01],
    [0.045, 0.005, 0.065, 0.025], [0.01, 0.035, 0.01, 0.055]
  ];
  const paperPositions = [];
  const paperColors = [];
  const paperIndices = [];
  const steps = 4;
  for (let row = 0; row < steps; row++) {
    for (let column = 0; column < steps; column++) {
      const x = -0.55 + column * (1.1 / (steps - 1));
      const z = -0.43 + row * (0.86 / (steps - 1));
      const height = folds[row][column];
      paperPositions.push(x, height, z);
      const shade = 0.79 + height * 0.9;
      paperColors.push(shade, shade * 0.9, shade * 0.72);
    }
  }
  for (let row = 0; row < steps - 1; row++) {
    for (let column = 0; column < steps - 1; column++) {
      const a = row * steps + column;
      const b = a + 1;
      const c = a + steps;
      const d = c + 1;
      paperIndices.push(a, c, b, b, c, d);
    }
  }
  paperGeometry.setAttribute('position', new THREE.Float32BufferAttribute(paperPositions, 3));
  paperGeometry.setAttribute('color', new THREE.Float32BufferAttribute(paperColors, 3));
  paperGeometry.setIndex(paperIndices);
  paperGeometry.computeVertexNormals();
  const crumpledSheet = new THREE.Mesh(paperGeometry, new THREE.MeshStandardMaterial({
    color: '#fff7e2', vertexColors: true, roughness: 1, side: THREE.DoubleSide
  }));
  crumpledSheet.position.copy(paperCenter);
  group.add(crumpledSheet);
  const originalPaperPositions = new Float32Array(paperGeometry.attributes.position.array);

  const creaseMaterial = material('#938a78', { roughness: 1, transparent: true, opacity: 0.9 });
  // Short, scattered pencil-like curls read as scribbles instead of a large cross.
  for (const points of [
    [[-0.43, 0.045, -0.27], [-0.38, 0.052, -0.22], [-0.33, 0.046, -0.26], [-0.36, 0.05, -0.30]],
    [[-0.13, 0.06, -0.31], [-0.08, 0.052, -0.27], [-0.03, 0.061, -0.30], [-0.07, 0.048, -0.24]],
    [[0.20, 0.047, -0.17], [0.27, 0.056, -0.20], [0.31, 0.05, -0.15], [0.24, 0.045, -0.12]],
    [[-0.27, 0.048, 0.02], [-0.21, 0.057, 0.07], [-0.25, 0.046, 0.11], [-0.17, 0.052, 0.13]],
    [[0.08, 0.052, 0.04], [0.15, 0.062, 0.02], [0.19, 0.047, 0.08], [0.13, 0.055, 0.12]],
    [[-0.40, 0.04, 0.28], [-0.34, 0.05, 0.24], [-0.29, 0.043, 0.29], [-0.33, 0.052, 0.33]]
  ]) {
    const creaseCurve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const crease = new THREE.Mesh(new THREE.TubeGeometry(creaseCurve, 16, 0.005, 4, false), creaseMaterial);
    crease.position.copy(paperCenter);
    group.add(crease);
  }

  // Extruded triangular layers give the cake a solid base that rests on the paper.
  const cakeX = paperCenter.x;
  const cakeZ = paperCenter.z;
  const cake = new THREE.Group();
  cake.position.set(cakeX, paperCenter.y + 0.04, cakeZ);
  group.add(cake);
  const makeSliceLayer = (halfWidth, backDepth, tipDepth, thickness, y, color) => {
    const shape = new THREE.Shape();
    shape.moveTo(-halfWidth, -backDepth);
    shape.lineTo(halfWidth, -backDepth);
    shape.lineTo(halfWidth * 0.8, backDepth * 0.05);
    shape.lineTo(0, tipDepth);
    shape.lineTo(-halfWidth * 0.8, backDepth * 0.05);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1 });
    geometry.rotateX(-Math.PI / 2);
    const layer = new THREE.Mesh(geometry, material(color, { roughness: 0.9 }));
    layer.position.y = y;
    cake.add(layer);
    return layer;
  };
  makeSliceLayer(0.37, 0.27, 0.33, 0.18, 0, '#c78a52');
  makeSliceLayer(0.36, 0.26, 0.31, 0.045, 0.18, '#f4dfb9');
  makeSliceLayer(0.37, 0.27, 0.33, 0.15, 0.225, '#d99b60');
  makeSliceLayer(0.36, 0.26, 0.31, 0.045, 0.375, '#69aeb7');

  const hitSurface = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.28), new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide
  }));
  hitSurface.rotation.x = -Math.PI / 2;
  hitSurface.position.set(0, 0.76, 0);
  crumpledSheet.add(hitSurface);
  crumpledSheet.userData.kind = 'mystery-paper';
  interactive.push(crumpledSheet);

  // Torn wrapping, an open box and a loose ribbon lie beside the paper.
  const giftX = 2.02;
  const giftZ = 1.6;
  const wrap = material('#75524d', { roughness: 1 });
  const darkWrap = material('#493a3a', { roughness: 1 });
  const ribbon = material('#b79a68', { roughness: 0.72 });
  addMesh(group, new THREE.BoxGeometry(0.62, 0.11, 0.58), darkWrap, [giftX, 0.13, giftZ]);
  addMesh(group, new THREE.BoxGeometry(0.62, 0.29, 0.07), wrap, [giftX, 0.31, giftZ - 0.25]);
  addMesh(group, new THREE.BoxGeometry(0.07, 0.29, 0.5), wrap, [giftX - 0.275, 0.31, giftZ + 0.015]);
  addMesh(group, new THREE.BoxGeometry(0.07, 0.24, 0.5), darkWrap, [giftX + 0.275, 0.285, giftZ + 0.015], [0, 0, -0.12]);
  addMesh(group, new THREE.BoxGeometry(0.58, 0.035, 0.16), wrap, [giftX + 0.02, 0.44, giftZ + 0.19], [-0.16, 0, 0]);
  const lid = addMesh(group, new THREE.BoxGeometry(0.68, 0.045, 0.4), wrap, [giftX + 0.04, 0.47, giftZ - 0.47], [-0.72, 0, 0.12]);
  lid.rotation.z = 0.08;

  const tornShape = new THREE.Shape();
  tornShape.moveTo(-0.34, -0.17);
  tornShape.lineTo(-0.12, -0.2);
  tornShape.lineTo(-0.02, -0.13);
  tornShape.lineTo(0.11, -0.22);
  tornShape.lineTo(0.34, -0.15);
  tornShape.lineTo(0.27, 0.02);
  tornShape.lineTo(0.35, 0.18);
  tornShape.lineTo(0.02, 0.14);
  tornShape.lineTo(-0.14, 0.22);
  tornShape.lineTo(-0.31, 0.1);
  tornShape.closePath();
  const wrappingScrap = new THREE.Mesh(new THREE.ShapeGeometry(tornShape), new THREE.MeshStandardMaterial({ color: '#8a5b55', roughness: 1, side: THREE.DoubleSide }));
  wrappingScrap.position.set(giftX - 0.48, 0.085, giftZ + 0.38);
  wrappingScrap.rotation.x = -Math.PI / 2;
  wrappingScrap.rotation.z = -0.18;
  group.add(wrappingScrap);
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(giftX + 0.04, 0.09, giftZ - 0.52),
    new THREE.Vector3(giftX + 0.38, 0.1, giftZ - 0.6),
    new THREE.Vector3(giftX + 0.48, 0.11, giftZ - 0.27),
    new THREE.Vector3(giftX + 0.24, 0.1, giftZ - 0.1),
    new THREE.Vector3(giftX + 0.58, 0.09, giftZ + 0.02)
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 24, 0.018, 5, false), ribbon));

  return {
    focusPoint: new THREE.Vector3(paperCenter.x, paperCenter.y, paperCenter.z),
    setOpenProgress(progress) {
      const positions = paperGeometry.attributes.position.array;
      for (let i = 0; i < originalPaperPositions.length; i += 3) {
        positions[i] = originalPaperPositions[i];
        positions[i + 1] = THREE.MathUtils.lerp(originalPaperPositions[i + 1], 0.008, progress);
        positions[i + 2] = originalPaperPositions[i + 2];
      }
      paperGeometry.attributes.position.needsUpdate = true;
      paperGeometry.computeVertexNormals();
      crumpledSheet.scale.set(1 + progress * 0.1, 1, 1 + progress * 0.1);
      crumpledSheet.rotation.y = progress * -0.035;
      creaseMaterial.opacity = 0.9 * (1 - progress * 0.9);
      cake.position.x = cakeX + progress * 0.28;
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

function buildFireplaceShelfCats(group) {
  const shelfWood = material('#76513a', { roughness: 0.9 });
  const shelfEdge = material('#5a3d2e', { roughness: 0.94 });
  const shelf = new THREE.Group();
  shelf.name = 'fireplace-shelf-and-cats';
  group.add(shelf);
  // Lift the full display above the permanent mantel portraits so their frames stay visible.
  shelf.position.y = 0.52;

  // The shelf remains safely above the existing fireplace; its geometry does not touch the hearth.
  const plank = addMesh(shelf, new THREE.BoxGeometry(3.62, 0.16, 0.86), shelfWood, [0, 3.0, -3.55]);
  plank.castShadow = true;
  plank.receiveShadow = true;
  addMesh(shelf, new THREE.BoxGeometry(3.58, 0.1, 0.12), shelfEdge, [0, 2.95, -3.12]);
  addMesh(shelf, new THREE.BoxGeometry(3.38, 0.13, 0.14), shelfWood, [0, 2.86, -3.88]);

  const bracketMaterial = material('#65452f', { roughness: 0.92 });
  const addBrace = (x) => {
    const start = new THREE.Vector3(x, 2.57, -3.88);
    const end = new THREE.Vector3(x, 2.91, -3.22);
    const direction = end.clone().sub(start);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, direction.length(), 8), bracketMaterial);
    brace.position.copy(start).add(end).multiplyScalar(0.5);
    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    brace.castShadow = true;
    shelf.add(brace);
  };
  for (const x of [-1.28, 0, 1.28]) addBrace(x);

  // A woven red rug with a muted gold border sits on the shelf top.
  const rugCanvas = document.createElement('canvas');
  rugCanvas.width = 512;
  rugCanvas.height = 256;
  const rugContext = rugCanvas.getContext('2d');
  rugContext.fillStyle = '#8d2027';
  rugContext.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 5) {
    rugContext.fillStyle = y % 10 === 0 ? 'rgba(255,220,174,.10)' : 'rgba(37,13,16,.10)';
    rugContext.fillRect(0, y, 512, 2);
  }
  for (let x = 0; x < 512; x += 7) {
    rugContext.fillStyle = x % 14 === 0 ? 'rgba(255,220,174,.07)' : 'rgba(37,13,16,.08)';
    rugContext.fillRect(x, 0, 2, 256);
  }
  rugContext.strokeStyle = '#d7bd85';
  rugContext.lineWidth = 8;
  rugContext.strokeRect(17, 17, 478, 222);
  rugContext.strokeStyle = 'rgba(237,215,164,.75)';
  rugContext.lineWidth = 2;
  rugContext.strokeRect(30, 30, 452, 196);
  for (let x = 70; x < 470; x += 44) {
    rugContext.beginPath();
    rugContext.moveTo(x, 128);
    rugContext.lineTo(x + 12, 108);
    rugContext.lineTo(x + 24, 128);
    rugContext.lineTo(x + 12, 148);
    rugContext.closePath();
    rugContext.fillStyle = 'rgba(228,196,135,.38)';
    rugContext.fill();
  }
  const rugTexture = new THREE.CanvasTexture(rugCanvas);
  rugTexture.colorSpace = THREE.SRGBColorSpace;
  const rug = addMesh(shelf, new THREE.BoxGeometry(3.48, 0.035, 0.76),
    new THREE.MeshStandardMaterial({ map: rugTexture, roughness: 1 }), [0, 3.097, -3.55]);
  rug.receiveShadow = true;

  const makeCat = (variant, centerX) => {
    const cat = new THREE.Group();
    cat.name = variant === 'black' ? 'cat-one-black' : 'cat-two-grey-tabby';
    cat.position.set(centerX, 3.115, -3.58);
    shelf.add(cat);

    const isBlackCat = variant === 'black';
    // The left cat is solid black; the right cat uses the cool grey-and-white palette from its photo.
    const coat = material(isBlackCat ? '#111214' : '#777d81', { roughness: 0.96 });
    const darkFur = material(isBlackCat ? '#090a0b' : '#383d41', { roughness: 0.98 });
    const markings = material(isBlackCat ? '#111214' : '#555b5f', { roughness: 0.98 });
    const bib = material(isBlackCat ? '#111214' : '#e1e2e1', { roughness: 0.94 });
    const pawMaterial = isBlackCat ? coat : bib;
    const earPink = material(isBlackCat ? '#101113' : '#a9adaf', { roughness: 0.95 });
    const eyeLine = material(isBlackCat ? '#050506' : '#34393c', { roughness: 0.96 });
    const muzzle = material(isBlackCat ? '#141517' : '#e5e5e3', { roughness: 0.92 });
    const nose = material(isBlackCat ? '#08090a' : '#8c7c7d', { roughness: 0.55 });
    const whiskers = material(isBlackCat ? '#242629' : '#e6e6e3', { roughness: 0.8 });
    const sphere = new THREE.SphereGeometry(1, 22, 16);
    const part = (parent, meshMaterial, position, scale, rotation = [0, 0, 0]) => {
      const mesh = addMesh(parent, sphere, meshMaterial, position, rotation, scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };
    const tube = (points, tubeMaterial, radius = 0.012) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, radius, 6, false), tubeMaterial);
      mesh.castShadow = true;
      cat.add(mesh);
      return mesh;
    };

    // Both cats rest low on their bellies, facing into the room with relaxed tucked paws.
    part(cat, coat, [0, 0.18, -0.035], [0.49, 0.19, 0.29]);
    part(cat, darkFur, [-0.32, 0.09, -0.12], [0.18, 0.105, 0.18], [0, 0, 0.12]);
    part(cat, darkFur, [0.32, 0.09, -0.12], [0.18, 0.105, 0.18], [0, 0, -0.12]);
    part(cat, pawMaterial, [-0.17, 0.045, 0.275], [0.14, 0.07, 0.18]);
    part(cat, pawMaterial, [0.17, 0.045, 0.275], [0.14, 0.07, 0.18]);
    part(cat, pawMaterial, [-0.36, 0.04, -0.14], [0.14, 0.065, 0.13]);
    part(cat, pawMaterial, [0.36, 0.04, -0.14], [0.14, 0.065, 0.13]);

    // A curled tail rests around the outside of each body.
    tube([[0.32, 0.1, -0.15], [0.52, 0.11, -0.2], [0.62, 0.09, -0.04], [0.55, 0.07, 0.09], [0.4, 0.07, 0.045]], darkFur, 0.058);

    part(cat, coat, [0, 0.205, 0.19], [0.235, 0.215, 0.225]);
    const earLeft = addMesh(cat, new THREE.ConeGeometry(0.12, 0.2, 4), coat, [-0.145, 0.385, 0.2], [0, 0, 0.12]);
    const earRight = addMesh(cat, new THREE.ConeGeometry(0.12, 0.2, 4), coat, [0.145, 0.385, 0.2], [0, 0, -0.12]);
    earLeft.castShadow = earRight.castShadow = true;
    part(cat, earPink, [-0.145, 0.39, 0.245], [0.055, 0.105, 0.022], [0, 0, 0.12]);
    part(cat, earPink, [0.145, 0.39, 0.245], [0.055, 0.105, 0.022], [0, 0, -0.12]);

    // Keep the black cat monochrome; the grey tabby has a pale bib and muzzle.
    part(cat, bib, [0, 0.075, 0.37], [0.155, 0.105, 0.09]);
    if (!isBlackCat) part(cat, muzzle, [0, 0.255, 0.398], [0.072, 0.13, 0.055]);
    part(cat, muzzle, [-0.055, 0.14, 0.398], [0.075, 0.055, 0.055]);
    part(cat, muzzle, [0.055, 0.14, 0.398], [0.075, 0.055, 0.055]);
    const noseMesh = addMesh(cat, new THREE.SphereGeometry(0.05, 12, 8), nose, [0, 0.18, 0.452], [0, 0, 0], [1, 0.72, 0.65]);
    noseMesh.castShadow = true;

    // Closed eyelids, soft whiskers and sleepy forehead markings.
    for (const side of [-1, 1]) {
      tube([[side * 0.16, 0.245, 0.378], [side * 0.105, 0.225, 0.412], [side * 0.055, 0.245, 0.42]], eyeLine, 0.012);
      for (let line = 0; line < 3; line++) {
        const startY = 0.13 + line * 0.024;
        tube([[side * 0.09, startY, 0.422], [side * 0.24, startY + 0.025, 0.408], [side * 0.38, startY + (line - 1) * 0.045, 0.37]], whiskers, 0.0035);
      }
    }

    if (!isBlackCat) {
      // Dark curved bands across the back and forehead echo the second reference cat's tabby markings.
      const stripe = material('#34393c', { roughness: 1 });
      for (let index = 0; index < 5; index++) {
        const z = -0.17 + index * 0.075;
        const points = [-0.36, -0.18, 0, 0.18, 0.36].map((x) => {
          const inside = Math.max(0.08, 1 - (x / 0.5) ** 2 - (z / 0.3) ** 2);
          return [x, 0.18 + 0.19 * Math.sqrt(inside) + 0.006, z + Math.sin((x + 0.36) * 6) * 0.025];
        });
        tube(points, stripe, 0.016);
      }
      tube([[-0.13, 0.385, 0.315], [-0.06, 0.405, 0.33], [0, 0.37, 0.365], [0.06, 0.405, 0.33], [0.13, 0.385, 0.315]], darkFur, 0.018);
      part(cat, markings, [-0.18, 0.33, 0.31], [0.07, 0.035, 0.035], [0, 0, 0.3]);
      part(cat, markings, [0.18, 0.33, 0.31], [0.07, 0.035, 0.035], [0, 0, -0.3]);
      for (const x of [-0.17, 0.17]) {
        tube([[x, 0.3, 0.38], [x * 0.72, 0.18, 0.43], [x * 0.4, 0.12, 0.44]], stripe, 0.011);
      }
    }
  };

  makeCat('black', -0.84);
  makeCat('grey-tabby', 0.84);
}

function buildDogTrophy(group) {
  const mount = new THREE.Group();
  mount.position.set(0, 3.27, -3.48);
  group.add(mount);

  const fur = material('#d29451', { roughness: 0.88 });
  const lightFur = material('#e5ad69', { roughness: 0.88 });
  const whiteFur = material('#f7f3e8', { roughness: 0.9 });
  const blackFur = material('#24231f', { roughness: 0.9 });
  const darkBrown = material('#493326', { roughness: 0.82 });
  const earInner = material('#b86e65', { roughness: 0.9 });
  const eyeMaterial = material('#30231c', { roughness: 0.48 });
  const noseMaterial = material('#242522', { roughness: 0.38 });
  const pink = material('#ed8492', { roughness: 0.58 });
  const collarMaterial = material('#bd4648', { roughness: 0.48 });
  const wood = material('#73543b', { roughness: 0.78 });
  const plaqueFace = material('#9c7652', { roughness: 0.82 });
  const antlerMaterial = material('#9a744e', { roughness: 0.8 });
  const gold = material('#d8b15c', { metalness: 0.72, roughness: 0.3 });
  const sphere = new THREE.SphereGeometry(1, 28, 20);
  const part = (parent, meshMaterial, position, scale, rotation = [0, 0, 0]) => {
    const mesh = addMesh(parent, sphere, meshMaterial, position, rotation, scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const makeShield = (width, height) => {
    const shape = new THREE.Shape();
    shape.moveTo(-width * 0.42, height * 0.48);
    shape.quadraticCurveTo(-width * 0.5, height * 0.48, -width * 0.5, height * 0.38);
    shape.lineTo(-width * 0.4, -height * 0.12);
    shape.quadraticCurveTo(-width * 0.3, -height * 0.38, 0, -height * 0.5);
    shape.quadraticCurveTo(width * 0.3, -height * 0.38, width * 0.4, -height * 0.12);
    shape.lineTo(width * 0.5, height * 0.38);
    shape.quadraticCurveTo(width * 0.5, height * 0.48, width * 0.42, height * 0.48);
    shape.closePath();
    return shape;
  };
  const plaque = new THREE.Mesh(new THREE.ExtrudeGeometry(makeShield(0.94, 1.02), {
    depth: 0.075,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.018,
    bevelThickness: 0.015,
    steps: 1
  }), wood);
  plaque.position.set(0, 0.02, -0.17);
  plaque.castShadow = true;
  plaque.receiveShadow = true;
  mount.add(plaque);
  const inset = new THREE.Mesh(new THREE.ExtrudeGeometry(makeShield(0.84, 0.91), {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.008,
    bevelThickness: 0.006,
    steps: 1
  }), plaqueFace);
  inset.position.set(0, 0.02, -0.075);
  inset.castShadow = true;
  mount.add(inset);

  for (const side of [-1, 1]) {
    part(mount, gold, [side * 0.37, 0.21, -0.045], [0.022, 0.022, 0.012]);
  }

  const addAntlerCurve = (side, points, radius) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(side * x, y, z)));
    const antler = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, radius, 9, false), antlerMaterial);
    antler.castShadow = true;
    mount.add(antler);
    return antler;
  };
  const addTine = (side, points, radius = 0.022) => {
    addAntlerCurve(side, points, radius);
  };
  for (const side of [-1, 1]) {
    part(mount, darkBrown, [side * 0.235, 0.54, -0.12], [0.065, 0.095, 0.065]);
    addAntlerCurve(side, [
      [0.22, 0.52, -0.12],
      [0.28, 0.68, -0.13],
      [0.42, 0.77, -0.12],
      [0.57, 0.79, -0.12],
      [0.69, 0.88, -0.12],
      [0.78, 1.04, -0.12]
    ], 0.037);
    addTine(side, [[0.31, 0.7, -0.12], [0.27, 0.87, -0.12], [0.23, 0.98, -0.12]], 0.021);
    addTine(side, [[0.44, 0.77, -0.12], [0.45, 0.96, -0.12], [0.42, 1.08, -0.12]], 0.02);
    addTine(side, [[0.58, 0.8, -0.12], [0.66, 0.98, -0.12], [0.7, 1.1, -0.12]], 0.018);
  }

  // The head is a compact tri-colour beagle mix, facing into the room.
  part(mount, fur, [0, 0.27, 0.13], [0.31, 0.39, 0.29]);
  part(mount, blackFur, [-0.235, 0.27, 0.28], [0.075, 0.22, 0.12]);
  part(mount, blackFur, [0.235, 0.27, 0.28], [0.065, 0.19, 0.1]);
  part(mount, whiteFur, [0, 0.31, 0.392], [0.065, 0.29, 0.045]);
  part(mount, lightFur, [-0.15, 0.42, 0.365], [0.085, 0.035, 0.03], [0, 0, -0.08]);
  part(mount, lightFur, [0.15, 0.42, 0.365], [0.085, 0.035, 0.03], [0, 0, 0.08]);
  part(mount, blackFur, [-0.15, 0.29, 0.39], [0.065, 0.055, 0.028]);
  part(mount, blackFur, [0.15, 0.29, 0.39], [0.065, 0.055, 0.028]);
  part(mount, eyeMaterial, [-0.15, 0.3, 0.416], [0.031, 0.022, 0.016]);
  part(mount, eyeMaterial, [0.15, 0.3, 0.416], [0.031, 0.022, 0.016]);
  const eyeGlint = material('#e9d8bd', { emissive: '#e9d8bd', emissiveIntensity: 0.08, roughness: 0.32 });
  part(mount, eyeGlint, [-0.16, 0.309, 0.432], [0.004, 0.005, 0.003]);
  part(mount, eyeGlint, [0.14, 0.309, 0.432], [0.004, 0.005, 0.003]);

  // One upright ear and one softer folded ear match the reference photos.
  part(mount, fur, [-0.3, 0.55, 0.08], [0.125, 0.29, 0.085], [0, 0, 0.12]);
  part(mount, earInner, [-0.3, 0.56, 0.153], [0.07, 0.21, 0.02], [0, 0, 0.12]);
  part(mount, fur, [0.3, 0.49, 0.08], [0.15, 0.23, 0.09], [0, 0, -0.65]);
  part(mount, earInner, [0.3, 0.49, 0.155], [0.09, 0.15, 0.02], [0, 0, -0.65]);

  part(mount, whiteFur, [-0.075, 0.03, 0.38], [0.145, 0.11, 0.15]);
  part(mount, whiteFur, [0.075, 0.03, 0.38], [0.145, 0.11, 0.15]);
  part(mount, noseMaterial, [0, 0.09, 0.52], [0.115, 0.08, 0.075]);
  part(mount, material('#141514', { roughness: 0.8 }), [-0.037, 0.098, 0.578], [0.016, 0.011, 0.008]);
  part(mount, material('#141514', { roughness: 0.8 }), [0.037, 0.098, 0.578], [0.016, 0.011, 0.008]);
  part(mount, material('#d8d0bd', { roughness: 0.35 }), [-0.028, 0.126, 0.588], [0.025, 0.009, 0.006]);

  const mouth = part(mount, blackFur, [0, -0.13, 0.45], [0.155, 0.105, 0.075]);
  mouth.material = material('#211b1a', { roughness: 0.9 });
  const toothMaterial = material('#fff8e9', { roughness: 0.4 });
  for (const x of [-0.075, -0.038, 0, 0.038, 0.075]) {
    part(mount, toothMaterial, [x, -0.105, 0.516], [0.017, 0.026, 0.012]);
  }
  for (const side of [-1, 1]) {
    const canine = addMesh(mount, new THREE.ConeGeometry(0.022, 0.06, 10), toothMaterial, [side * 0.105, -0.14, 0.51], [Math.PI, 0, side * 0.08]);
    canine.castShadow = true;
  }
  const tongueShape = new THREE.Shape();
  tongueShape.moveTo(-0.05, 0.055);
  tongueShape.quadraticCurveTo(-0.06, 0.02, -0.048, -0.02);
  tongueShape.quadraticCurveTo(0, -0.105, 0.048, -0.02);
  tongueShape.quadraticCurveTo(0.06, 0.02, 0.05, 0.055);
  tongueShape.quadraticCurveTo(0, 0.075, -0.05, 0.055);
  const tongue = new THREE.Mesh(new THREE.ShapeGeometry(tongueShape, 14), pink);
  tongue.position.set(0, -0.18, 0.532);
  tongue.castShadow = true;
  mount.add(tongue);

  const whiskerMaterial = material('#e5d9c3', { roughness: 0.78 });
  for (const side of [-1, 1]) {
    for (const offset of [-0.045, 0, 0.045]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.13, 0.015 + offset, 0.485),
        new THREE.Vector3(side * 0.22, 0.015 + offset * 1.2, 0.46),
        new THREE.Vector3(side * 0.34, 0.02 + offset * 1.4, 0.42)
      ]);
      const whisker = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.0025, 5, false), whiskerMaterial);
      mount.add(whisker);
    }
    for (const dot of [-0.035, 0, 0.035]) {
      part(mount, darkBrown, [side * 0.115, 0.025 + dot, 0.514], [0.009, 0.009, 0.006]);
    }
  }

  const collar = addMesh(mount, new THREE.TorusGeometry(0.245, 0.03, 8, 24), collarMaterial, [0, -0.255, 0.04], [Math.PI / 2, 0, 0]);
  collar.castShadow = true;

  // A small gold bone plaque carries the dog's name below the head.
  const boneShape = new THREE.Shape();
  boneShape.moveTo(-0.055, -0.035);
  boneShape.quadraticCurveTo(-0.09, -0.082, -0.12, -0.058);
  boneShape.quadraticCurveTo(-0.15, -0.033, -0.125, 0.003);
  boneShape.quadraticCurveTo(-0.15, 0.042, -0.12, 0.07);
  boneShape.quadraticCurveTo(-0.085, 0.096, -0.052, 0.045);
  boneShape.lineTo(0.052, 0.045);
  boneShape.quadraticCurveTo(0.085, 0.096, 0.12, 0.07);
  boneShape.quadraticCurveTo(0.15, 0.042, 0.125, 0.003);
  boneShape.quadraticCurveTo(0.15, -0.033, 0.12, -0.058);
  boneShape.quadraticCurveTo(0.09, -0.082, 0.055, -0.035);
  boneShape.closePath();
  const bone = new THREE.Mesh(new THREE.ExtrudeGeometry(boneShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.006,
    bevelThickness: 0.004,
    steps: 1
  }), gold);
  bone.position.set(0, -0.55, 0.285);
  bone.castShadow = true;
  mount.add(bone);
  const nameCanvas = document.createElement('canvas');
  nameCanvas.width = 512;
  nameCanvas.height = 192;
  const nameContext = nameCanvas.getContext('2d');
  nameContext.clearRect(0, 0, 512, 192);
  nameContext.textAlign = 'center';
  nameContext.textBaseline = 'middle';
  nameContext.font = '700 82px Georgia, serif';
  nameContext.fillStyle = '#513b20';
  nameContext.fillText('shimi', 256, 100);
  const nameTexture = new THREE.CanvasTexture(nameCanvas);
  nameTexture.colorSpace = THREE.SRGBColorSpace;
  const namePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.06), new THREE.MeshBasicMaterial({
    map: nameTexture,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false
  }));
  namePlate.position.set(0, -0.55, 0.313);
  mount.add(namePlate);
  const tagLoop = addMesh(mount, new THREE.TorusGeometry(0.022, 0.006, 6, 14), gold, [0, -0.43, 0.3]);
  tagLoop.castShadow = true;

  return mount;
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

function buildSkateboard(group) {
  const skateboard = new THREE.Group();
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-0.16, -0.93);
  deckShape.quadraticCurveTo(-0.29, -0.94, -0.29, -0.72);
  deckShape.lineTo(-0.28, 0.68);
  deckShape.quadraticCurveTo(-0.28, 0.9, -0.15, 0.94);
  deckShape.quadraticCurveTo(0, 0.99, 0.15, 0.94);
  deckShape.quadraticCurveTo(0.28, 0.9, 0.28, 0.68);
  deckShape.lineTo(0.29, -0.72);
  deckShape.quadraticCurveTo(0.29, -0.94, 0.16, -0.93);
  deckShape.quadraticCurveTo(0, -0.99, -0.16, -0.93);
  deckShape.closePath();

  const deck = new THREE.Mesh(
    new THREE.ExtrudeGeometry(deckShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.018,
      bevelThickness: 0.014,
      curveSegments: 12,
      steps: 1
    }),
    new THREE.MeshStandardMaterial({ color: '#77735f', roughness: 0.62, metalness: 0.04 })
  );
  deck.castShadow = true;
  deck.receiveShadow = true;
  skateboard.add(deck);

  const burst = new THREE.Shape();
  for (let point = 0; point < 36; point++) {
    const angle = -Math.PI / 2 + (point / 36) * Math.PI * 2;
    const radius = point % 2 === 0 ? 1 : 0.79;
    const x = Math.cos(angle) * 0.255 * radius;
    const y = Math.sin(angle) * 0.82 * radius;
    if (point === 0) burst.moveTo(x, y);
    else burst.lineTo(x, y);
  }
  burst.closePath();
  const panel = new THREE.Mesh(
    new THREE.ShapeGeometry(burst),
    new THREE.MeshBasicMaterial({ color: '#eef0e5', side: THREE.DoubleSide, toneMapped: false })
  );
  panel.position.z = 0.096;
  skateboard.add(panel);

  const birdShape = new THREE.Shape();
  birdShape.moveTo(-0.24, 0.02);
  birdShape.quadraticCurveTo(-0.13, 0.08, -0.05, 0.29);
  birdShape.quadraticCurveTo(-0.01, 0.13, 0.02, 0.02);
  birdShape.quadraticCurveTo(0.12, 0.16, 0.27, 0.22);
  birdShape.quadraticCurveTo(0.17, 0.05, 0.03, -0.03);
  birdShape.quadraticCurveTo(0.13, -0.13, 0.19, -0.26);
  birdShape.quadraticCurveTo(0.02, -0.16, -0.04, -0.04);
  birdShape.quadraticCurveTo(-0.16, -0.16, -0.28, -0.21);
  birdShape.quadraticCurveTo(-0.18, -0.06, -0.14, 0.01);
  birdShape.closePath();
  const birdMaterial = new THREE.MeshBasicMaterial({ color: '#13201d', side: THREE.DoubleSide, toneMapped: false });
  const birds = [
    { x: 0.01, y: 0.62, scale: 0.55, angle: 0.14 },
    { x: -0.035, y: 0.31, scale: 0.44, angle: 2.7 },
    { x: 0.025, y: -0.015, scale: 0.68, angle: -0.2 },
    { x: -0.02, y: -0.36, scale: 0.48, angle: 2.55 },
    { x: 0.015, y: -0.67, scale: 0.58, angle: 0.08 }
  ];
  for (const pose of birds) {
    const bird = new THREE.Mesh(new THREE.ShapeGeometry(birdShape, 12), birdMaterial);
    bird.position.set(pose.x, pose.y, 0.101);
    bird.rotation.z = pose.angle;
    bird.scale.setScalar(pose.scale);
    skateboard.add(bird);
  }

  const accentShape = new THREE.Shape();
  accentShape.moveTo(0, 0.045);
  accentShape.lineTo(-0.024, -0.03);
  accentShape.lineTo(0.024, -0.03);
  accentShape.closePath();
  const accentMaterial = new THREE.MeshBasicMaterial({ color: '#c95b45', side: THREE.DoubleSide, toneMapped: false });
  const accents = [
    { x: -0.11, y: 0.67, angle: -0.35 },
    { x: 0.11, y: 0.38, angle: 0.3 },
    { x: -0.13, y: 0.03, angle: -0.6 },
    { x: 0.11, y: -0.34, angle: 0.4 },
    { x: -0.08, y: -0.65, angle: -0.25 }
  ];
  for (const accentPose of accents) {
    const accent = new THREE.Mesh(new THREE.ShapeGeometry(accentShape), accentMaterial);
    accent.position.set(accentPose.x, accentPose.y, 0.103);
    accent.rotation.z = accentPose.angle;
    skateboard.add(accent);
  }

  const truckMaterial = new THREE.MeshStandardMaterial({ color: '#aeb0a7', metalness: 0.72, roughness: 0.32 });
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: '#171918', metalness: 0.02, roughness: 0.88 });
  for (const truckY of [-0.57, 0.57]) {
    const baseplate = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.045, 0.13), truckMaterial);
    baseplate.position.set(0, truckY, 0.10);
    skateboard.add(baseplate);

    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 10), truckMaterial);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, truckY, 0.15);
    skateboard.add(axle);

    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.085, 18), wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.31, truckY, 0.17);
      wheel.castShadow = true;
      skateboard.add(wheel);
    }
  }

  // Keep the board along the wall between the cake and the far corner post.
  skateboard.position.set(3.96, 0.96, -1.1);
  skateboard.rotation.set(-0.22, -Math.PI / 2, 0);
  group.add(skateboard);
}

function buildSurfboard(group) {
  const surfboard = new THREE.Group();
  const board = new THREE.Group();
  surfboard.add(board);

  const shape = new THREE.Shape();
  shape.moveTo(0, -1.08);
  shape.bezierCurveTo(-0.12, -1.03, -0.3, -0.94, -0.35, -0.72);
  shape.lineTo(-0.3, 0.52);
  shape.bezierCurveTo(-0.24, 0.82, -0.1, 1.08, 0, 1.19);
  shape.bezierCurveTo(0.1, 1.08, 0.24, 0.82, 0.3, 0.52);
  shape.lineTo(0.35, -0.72);
  shape.bezierCurveTo(0.3, -0.94, 0.12, -1.03, 0, -1.08);
  shape.closePath();

  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const deckGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  deckGradient.addColorStop(0, '#dcae12');
  deckGradient.addColorStop(0.48, '#f5cf1c');
  deckGradient.addColorStop(1, '#ec7d20');
  ctx.fillStyle = deckGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#168db8';
  ctx.fillRect(18, 152, 364, 270);
  ctx.fillStyle = '#68d4e5';
  ctx.fillRect(26, 160, 24, 254);
  ctx.fillRect(350, 160, 24, 254);
  ctx.strokeStyle = '#45b9d8';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(46, 156);
  ctx.lineTo(139, 419);
  ctx.moveTo(82, 153);
  ctx.lineTo(175, 421);
  ctx.stroke();

  const square = 20;
  const checkerLeft = 50;
  const checkerTop = 213;
  for (let row = 0; row < 6; row++) {
    for (let column = 0; column < 15; column++) {
      ctx.fillStyle = (row + column) % 2 === 0 ? '#f5f1e4' : '#28323a';
      ctx.fillRect(checkerLeft + column * square, checkerTop + row * square, square, square);
    }
  }

  ctx.strokeStyle = '#182a34';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(294, 171);
  ctx.quadraticCurveTo(322, 184, 298, 199);
  ctx.quadraticCurveTo(280, 211, 306, 218);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(303, 185);
  ctx.quadraticCurveTo(323, 196, 306, 209);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(107, 78, 20, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 28);
  ctx.lineTo(128, 1000);
  ctx.stroke();

  const deckTexture = new THREE.CanvasTexture(canvas);
  deckTexture.colorSpace = THREE.SRGBColorSpace;
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.014,
      bevelThickness: 0.012,
      curveSegments: 18,
      steps: 1
    }),
    new THREE.MeshStandardMaterial({ color: '#d9d0ba', roughness: 0.48, metalness: 0.06 })
  );
  body.castShadow = true;
  body.receiveShadow = true;
  board.add(body);

  const faceGeometry = new THREE.ShapeGeometry(shape, 24);
  const uv = faceGeometry.attributes.uv;
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, (uv.getX(index) + 0.44) / 0.88, (uv.getY(index) + 1.08) / 2.27);
  }
  uv.needsUpdate = true;
  const face = new THREE.Mesh(
    faceGeometry,
    new THREE.MeshStandardMaterial({ map: deckTexture, roughness: 0.55, metalness: 0.02, side: THREE.DoubleSide })
  );
  face.position.z = 0.084;
  face.scale.set(0.975, 0.99, 1);
  face.castShadow = true;
  board.add(face);

  const finShape = new THREE.Shape();
  finShape.moveTo(-0.035, -0.055);
  finShape.quadraticCurveTo(-0.025, 0.025, 0.045, 0.13);
  finShape.quadraticCurveTo(0.065, 0.015, 0.035, -0.06);
  finShape.closePath();
  const finMaterial = new THREE.MeshStandardMaterial({ color: '#f4e3b0', roughness: 0.58, side: THREE.DoubleSide });
  const finBoxMaterial = new THREE.MeshStandardMaterial({ color: '#c6b586', metalness: 0.12, roughness: 0.56 });
  for (const [x, angle] of [[-0.17, -0.2], [0, 0], [0.17, 0.2]]) {
    const finBox = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.075), finBoxMaterial);
    finBox.position.set(x, -0.78, 0.093);
    finBox.castShadow = true;
    finBox.receiveShadow = true;
    board.add(finBox);
    const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.085, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), finMaterial);
    fin.position.set(x, -0.73, 0.12);
    fin.rotation.z = angle;
    fin.castShadow = true;
    board.add(fin);
  }

  board.scale.set(1.25, 1.28, 1.35);
  // Day 2 beach photo is on the left wall at z=1.35; the nearby post is at z=3.3.
  surfboard.position.set(-3.82, 1.34, 2.4);
  surfboard.rotation.y = Math.PI / 2;
  board.rotation.x = -0.08;
  group.add(surfboard);
}

function buildMicrophoneStand(group) {
  const stand = new THREE.Group();
  const blackMetal = new THREE.MeshStandardMaterial({ color: '#17191a', metalness: 0.64, roughness: 0.34 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#101112', roughness: 0.84 });
  const micGrille = new THREE.MeshStandardMaterial({ color: '#a4a8a8', metalness: 0.16, roughness: 0.48 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.055, 32), rubber);
  base.position.y = 0.035;
  base.castShadow = true;
  base.receiveShadow = true;
  stand.add(base);

  const baseHub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.08, 16), blackMetal);
  baseHub.position.y = 0.09;
  stand.add(baseHub);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.027, 1.52, 12), blackMetal);
  pole.position.set(0, 0.85, 0);
  pole.castShadow = true;
  stand.add(pole);

  const adjustmentCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.07, 12), blackMetal);
  adjustmentCollar.position.y = 1.44;
  stand.add(adjustmentCollar);

  const addRod = (start, end, radius, material, segments = 10) => {
    const direction = new THREE.Vector3().subVectors(end, start);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), segments), material);
    rod.position.copy(start).add(end).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    rod.castShadow = true;
    stand.add(rod);
    return rod;
  };

  addRod(new THREE.Vector3(0, 1.48, 0), new THREE.Vector3(-0.76, 1.78, 0.045), 0.016, blackMetal, 8);
  const micHead = new THREE.Vector3(-1.02, 1.92, 0.11);
  const micBodyEnd = new THREE.Vector3(-0.73, 1.77, 0.06);
  addRod(micHead, micBodyEnd, 0.037, blackMetal, 14);
  const micCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 14), micGrille);
  micCap.position.copy(micHead);
  micCap.castShadow = true;
  stand.add(micCap);

  const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 16), blackMetal);
  clamp.rotation.x = Math.PI / 2;
  clamp.position.set(0, 1.49, 0);
  stand.add(clamp);

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.99, 1.89, 0.13),
    new THREE.Vector3(-0.77, 1.76, 0.08),
    new THREE.Vector3(-0.12, 1.48, 0.04),
    new THREE.Vector3(-0.08, 1.08, 0.04),
    new THREE.Vector3(-0.07, 0.48, 0.04),
    new THREE.Vector3(-0.06, 0.08, 0.04),
    new THREE.Vector3(0.12, 0.025, 0.12),
    new THREE.Vector3(0.3, 0.02, 0.18)
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 36, 0.008, 6, false), rubber);
  cable.castShadow = true;
  stand.add(cable);

  // The day 16 singing photo hangs on the right wall at z=2.7.
  stand.position.set(3.55, 0, 2.15);
  group.add(stand);
}
function buildStoolWithCake(group) {
  const stool = new THREE.Group();
  stool.position.set(3.22, 0, 1.0);
  group.add(stool);

  const wood = material('#9a6b42', { roughness: 0.84 });
  const woodLight = material('#ae8053', { roughness: 0.82 });
  const seat = addMesh(stool, new THREE.CylinderGeometry(0.35, 0.34, 0.105, 36), woodLight, [0, 0.78, 0]);
  seat.castShadow = true;
  seat.receiveShadow = true;

  const angles = [Math.PI / 2, Math.PI / 2 + (Math.PI * 2) / 3, Math.PI / 2 + (Math.PI * 4) / 3];
  const legs = angles.map((angle, index) => {
    const top = new THREE.Vector3(Math.cos(angle) * 0.17, 0.735, Math.sin(angle) * 0.17);
    const bottom = new THREE.Vector3(Math.cos(angle) * 0.34, 0.045, Math.sin(angle) * 0.34);
    const direction = new THREE.Vector3().subVectors(top, bottom);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.052, direction.length(), 12), index === 1 ? woodLight : wood);
    leg.position.copy(top).add(bottom).multiplyScalar(0.5);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    leg.castShadow = true;
    leg.receiveShadow = true;
    stool.add(leg);
    return { top, bottom };
  });

  const bracePoints = legs.map(({ top, bottom }) => {
    const t = (0.34 - bottom.y) / (top.y - bottom.y);
    return bottom.clone().lerp(top, t);
  });
  for (let i = 0; i < bracePoints.length; i++) {
    const start = bracePoints[i];
    const end = bracePoints[(i + 1) % bracePoints.length];
    const direction = new THREE.Vector3().subVectors(end, start);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, direction.length(), 9), wood);
    brace.position.copy(start).add(end).multiplyScalar(0.5);
    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    brace.castShadow = true;
    stool.add(brace);
  }

  const board = addMesh(stool, new THREE.CylinderGeometry(0.355, 0.355, 0.022, 36), material('#d2b88e', { roughness: 0.86 }), [0, 0.844, 0]);
  board.castShadow = true;
  const cake = new THREE.Group();
  stool.add(cake);

  const cakeSide = material('#426d7b', { roughness: 0.82 });
  const icing = material('#6babb4', { roughness: 0.72 });
  const cakeBody = addMesh(cake, new THREE.CylinderGeometry(0.34, 0.36, 0.37, 40), cakeSide, [0, 1.05, 0]);
  cakeBody.castShadow = true;
  cakeBody.receiveShadow = true;
  addMesh(cake, new THREE.CylinderGeometry(0.35, 0.35, 0.04, 40), icing, [0, 1.24, 0]);
  const icingEdge = addMesh(cake, new THREE.TorusGeometry(0.34, 0.018, 8, 40), icing, [0, 1.205, 0], [Math.PI / 2, 0, 0]);
  icingEdge.castShadow = true;

  const dripGeometry = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const drip = new THREE.Mesh(dripGeometry, icing);
    drip.position.set(Math.cos(angle) * 0.342, 1.19 - (i % 3) * 0.025, Math.sin(angle) * 0.342);
    drip.scale.set(0.035, 0.075 + (i % 2) * 0.018, 0.035);
    drip.castShadow = true;
    cake.add(drip);
  }

  const writingCanvas = document.createElement('canvas');
  writingCanvas.width = 512;
  writingCanvas.height = 384;
  const writing = writingCanvas.getContext('2d');
  writing.clearRect(0, 0, writingCanvas.width, writingCanvas.height);
  writing.textAlign = 'center';
  writing.textBaseline = 'middle';
  writing.font = '700 84px Georgia, serif';
  writing.fillStyle = '#e5ad48';
  writing.fillText('25', 256, 65);
  writing.font = '700 67px Georgia, serif';
  writing.fillStyle = '#bd5550';
  writing.fillText('YEARS', 256, 186);
  writing.fillStyle = '#efbd51';
  writing.fillText('LATER', 256, 307);
  const writingTexture = new THREE.CanvasTexture(writingCanvas);
  writingTexture.colorSpace = THREE.SRGBColorSpace;
  const cakeWriting = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.39), new THREE.MeshBasicMaterial({
    map: writingTexture,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false
  }));
  cakeWriting.rotation.x = -Math.PI / 2;
  cakeWriting.position.set(0, 1.263, 0);
  cake.add(cakeWriting);

  const candleColors = ['#fff0d3', '#f4d5a5', '#fff4df', '#f5d6b1', '#fff0d3', '#f4d5a5', '#fff4df', '#f5d6b1'];
  const candleFlame = new THREE.MeshStandardMaterial({ color: '#ffb24c', emissive: '#ff6b25', emissiveIntensity: 1.6, roughness: 0.38 });
  const flameCore = new THREE.MeshBasicMaterial({ color: '#fff0a0', toneMapped: false });
  for (let i = 0; i < candleColors.length; i++) {
    const angle = (i / candleColors.length) * Math.PI * 2;
    const x = Math.cos(angle) * 0.26;
    const z = Math.sin(angle) * 0.26;
    const candle = addMesh(cake, new THREE.CylinderGeometry(0.014, 0.017, 0.22, 10), material(candleColors[i], { roughness: 0.62 }), [x, 1.37, z]);
    candle.castShadow = true;
    addMesh(cake, new THREE.CylinderGeometry(0.003, 0.003, 0.035, 6), material('#514139'), [x, 1.497, z]);
    const flame = addMesh(cake, new THREE.ConeGeometry(0.026, 0.075, 8), candleFlame, [x, 1.55, z]);
    flame.castShadow = true;
    addMesh(cake, new THREE.SphereGeometry(0.012, 8, 6), flameCore, [x, 1.535, z]);
  }
  const candleGlow = new THREE.PointLight('#ffbb6c', 0.75, 2.2, 2);
  candleGlow.position.set(0, 1.62, 0);
  cake.add(candleGlow);
}

function buildMiniPond(group) {
  const outline = new THREE.Shape();
  outline.moveTo(-1.02, 0.06);
  outline.bezierCurveTo(-1.2, 0.4, -0.86, 0.78, -0.39, 0.71);
  outline.bezierCurveTo(0.02, 0.84, 0.39, 0.67, 0.78, 0.53);
  outline.bezierCurveTo(1.16, 0.39, 1.15, 0.07, 0.9, -0.11);
  outline.bezierCurveTo(0.68, -0.31, 1.01, -0.53, 0.7, -0.7);
  outline.bezierCurveTo(0.41, -0.86, 0.06, -0.69, -0.24, -0.76);
  outline.bezierCurveTo(-0.55, -0.87, -0.89, -0.65, -0.83, -0.37);
  outline.bezierCurveTo(-1.12, -0.26, -1.2, -0.1, -1.02, 0.06);
  outline.closePath();

  const pond = new THREE.Group();
  pond.position.set(-2.15, 0, -2.68);
  pond.rotation.y = Math.PI;
  pond.scale.set(1.2, 1, 1.15);
  group.add(pond);

  const edgeGeometry = new THREE.ShapeGeometry(outline, 20);
  edgeGeometry.rotateX(-Math.PI / 2);
  const edge = new THREE.Mesh(edgeGeometry, new THREE.MeshStandardMaterial({
    color: '#187fa8', roughness: 0.38, metalness: 0.04, side: THREE.DoubleSide
  }));
  edge.position.y = 0.014;
  edge.receiveShadow = true;
  pond.add(edge);

  const surfaceGeometry = new THREE.ShapeGeometry(outline, 20);
  surfaceGeometry.rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(surfaceGeometry, new THREE.MeshPhysicalMaterial({
    color: '#42bfe3', roughness: 0.24, metalness: 0.05,
    clearcoat: 0.5, clearcoatRoughness: 0.22, side: THREE.DoubleSide
  }));
  surface.position.y = 0.026;
  surface.scale.set(0.96, 0.96, 1);
  surface.receiveShadow = true;
  pond.add(surface);

  const glintMaterial = new THREE.MeshBasicMaterial({
    color: '#c4f4ff', transparent: true, opacity: 0.4,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false
  });
  for (const [x, z, width, height] of [
    [-0.75, 0.04, 0.17, 0.055],
    [0.78, -0.08, 0.13, 0.045],
    [0.22, 0.69, 0.1, 0.035]
  ]) {
    const glint = new THREE.Mesh(new THREE.CircleGeometry(1, 24), glintMaterial);
    glint.rotation.x = -Math.PI / 2;
    glint.position.set(x, 0.039, z);
    glint.scale.set(width, height, 1);
    pond.add(glint);
  }
}

function buildDuckFamily(group) {
  const sphere = new THREE.SphereGeometry(1, 28, 20);
  const mallardMaterials = {
    body: material('#928f87', { roughness: 0.92 }),
    wing: material('#b4b0a7', { roughness: 0.9 }),
    feather: material('#77776f', { roughness: 0.9 }),
    breast: material('#79503f', { roughness: 0.88 }),
    neck: material('#087653', { roughness: 0.64 }),
    head: material('#07805b', { roughness: 0.62 }),
    speculum: material('#28556a', { roughness: 0.55, metalness: 0.08 }),
    white: material('#f5eee0', { roughness: 0.82 }),
    bill: material('#f0b313', { roughness: 0.55 }),
    lowerBill: material('#d78315', { roughness: 0.6 }),
    nostril: material('#513c22', { roughness: 0.7 }),
    feet: material('#df5b2b', { roughness: 0.68 }),
    eyeWhite: material('#f4f0e5', { roughness: 0.55 }),
    eye: material('#171a19', { roughness: 0.28 }),
    glint: material('#ffffff', { roughness: 0.25, emissive: '#ffffff', emissiveIntensity: 0.12 })
  };
  const whiteMaterials = {
    body: material('#f0eee7', { roughness: 0.94 }),
    wing: material('#fffdf7', { roughness: 0.9 }),
    feather: material('#dedbd3', { roughness: 0.9 }),
    breast: material('#f5f2ea', { roughness: 0.9 }),
    neck: material('#f7f4ed', { roughness: 0.82 }),
    head: material('#fbf9f2', { roughness: 0.78 }),
    speculum: material('#3c4148', { roughness: 0.85 }),
    white: material('#fffdf8', { roughness: 0.82 }),
    bill: material('#f4a51b', { roughness: 0.58 }),
    lowerBill: material('#c97820', { roughness: 0.64 }),
    nostril: material('#59402a', { roughness: 0.7 }),
    feet: material('#cf612a', { roughness: 0.72 }),
    eyeWhite: material('#f5f0e6', { roughness: 0.55 }),
    eye: material('#17191a', { roughness: 0.26 }),
    glint: material('#ffffff', { roughness: 0.25, emissive: '#ffffff', emissiveIntensity: 0.12 })
  };

  const placements = [
    { type: 'mallard', scale: 0.58, x: -2.2, z: -2.85, yaw: -Math.PI / 2 },
    { type: 'mallard', scale: 0.4, x: -1.7, z: -3.18, yaw: Math.PI / 2 },
    { type: 'mallard', scale: 0.4, x: -2.72, z: -3.18, yaw: -Math.PI / 2 },
    { type: 'white', scale: 0.36, x: -1.05, z: -2.95, yaw: Math.PI / 2 },
    { type: 'white', scale: 0.47, x: -2.72, z: -2.35, yaw: -Math.PI / 2 }
  ];

  for (const pose of placements) {
    const duck = new THREE.Group();
    duck.position.set(pose.x, -0.055, pose.z);
    duck.rotation.y = pose.yaw;
    duck.scale.setScalar(pose.scale);
    group.add(duck);
    buildDuck(duck, sphere, pose.type === 'mallard' ? mallardMaterials : whiteMaterials, pose.type);
  }
}

function buildDuck(parent, sphere, colors, type) {
  const part = (meshMaterial, position, scale, rotation = [0, 0, 0]) => {
    const mesh = addMesh(parent, sphere, meshMaterial, position, rotation, scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Rounded body, raised neck and head, with the beak facing toward the room.
  part(colors.body, [0, 0.53, -0.09], [0.42, 0.36, 0.64], [0.05, 0, 0]);
  part(colors.breast, [0, 0.61, 0.3], [0.34, 0.3, 0.34]);
  part(colors.neck, [0, 0.91, 0.31], [0.22, 0.36, 0.22], [-0.12, 0, 0]);
  if (type === 'mallard') {
    part(colors.white, [0, 0.91, 0.31], [0.226, 0.045, 0.226]);
  }
  part(colors.head, [0, 1.22, 0.38], [0.27, 0.27, 0.29]);

  // Broad flat bill, lower edge, nostrils and glossy eyes on both sides.
  part(colors.bill, [0, 1.115, 0.64], [0.16, 0.085, 0.22], [0.08, 0, 0]);
  part(colors.lowerBill, [0, 1.075, 0.63], [0.135, 0.035, 0.18]);
  for (const side of [-1, 1]) {
    part(colors.nostril, [side * 0.067, 1.166, 0.665], [0.016, 0.012, 0.027]);
    part(colors.eyeWhite, [side * 0.232, 1.255, 0.43], [0.061, 0.066, 0.059]);
    part(colors.eye, [side * 0.27, 1.259, 0.447], [0.038, 0.044, 0.035]);
    part(colors.glint, [side * 0.279, 1.276, 0.466], [0.012, 0.013, 0.01]);

    part(colors.wing, [side * 0.315, 0.565, -0.13], [0.145, 0.235, 0.41], [0.04, 0, side * 0.08]);
    for (let featherIndex = 0; featherIndex < 3; featherIndex++) {
      part(colors.feather, [side * 0.405, 0.48 - featherIndex * 0.055, -0.33 + featherIndex * 0.15], [0.044, 0.09, 0.16], [0, 0, side * 0.12]);
    }
    if (type === 'mallard') {
      part(colors.speculum, [side * 0.425, 0.565, -0.19], [0.022, 0.09, 0.19]);
      part(colors.white, [side * 0.443, 0.568, -0.34], [0.012, 0.025, 0.085]);
      part(colors.white, [side * 0.443, 0.568, -0.045], [0.012, 0.023, 0.058]);
    }
  }

  // Dark tail on the white ducks; subtle raised tail feathers on the mallards.
  const tailColor = type === 'white' ? colors.speculum : colors.feather;
  for (const side of [-1, 0, 1]) {
    const feather = addMesh(parent, new THREE.ConeGeometry(0.074, 0.23, 9), tailColor,
      [side * 0.085, 0.61, -0.63 + Math.abs(side) * 0.025], [-Math.PI / 2, 0, side * 0.16]);
    feather.castShadow = true;
  }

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
  context.font = '16px Georgia, serif';
  context.fillText('MEMÓRIA', 160, 160);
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

function createSoftWindLoop(audioContext) {
  const sampleRate = audioContext.sampleRate;
  const buffer = audioContext.createBuffer(1, sampleRate * 9, sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * 0.012;
  const source = audioContext.createBufferSource(); source.buffer = buffer; source.loop = true;
  const filter = audioContext.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
  const gain = audioContext.createGain(); gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(audioContext.destination); source.start();
  return { gain };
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
