(function () {
  function makeMoonTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const base = ctx.createRadialGradient(355, 310, 35, 505, 520, 590);
    base.addColorStop(0, '#fff0bd');
    base.addColorStop(0.52, '#d7bd83');
    base.addColorStop(0.82, '#a18c64');
    base.addColorStop(1, '#514f4a');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 1024;
      const r = 0.5 + Math.random() * 2.4;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,244,208,.16)' : 'rgba(40,39,35,.12)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 155; i++) {
      const x = 70 + Math.random() * 850;
      const y = 70 + Math.random() * 850;
      const radius = 8 + Math.random() ** 2 * 54;
      const crater = ctx.createRadialGradient(x - radius * 0.24, y - radius * 0.3, radius * 0.08, x, y, radius);
      crater.addColorStop(0, 'rgba(70,65,56,.48)');
      crater.addColorStop(0.55, 'rgba(113,102,81,.16)');
      crater.addColorStop(0.82, 'rgba(242,223,174,.34)');
      crater.addColorStop(1, 'rgba(50,49,45,.4)');
      ctx.fillStyle = crater;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,239,198,.34)';
      ctx.lineWidth = Math.max(1, radius * 0.035);
      ctx.beginPath(); ctx.arc(x - radius * 0.05, y - radius * 0.05, radius * 0.83, Math.PI * 1.08, Math.PI * 1.82); ctx.stroke();
    }
    // Broad maria give the disc recognizable lunar seas while retaining a soft illustrated finish.
    ctx.fillStyle = 'rgba(95,87,68,.22)';
    for (const [x, y, rx, ry, angle] of [[325, 280, 105, 78, -0.3], [615, 420, 120, 67, 0.45], [440, 640, 72, 114, 0.16], [690, 695, 88, 52, -0.55]]) {
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2); ctx.fill();
    }
    const shade = ctx.createRadialGradient(370, 340, 70, 530, 520, 660);
    shade.addColorStop(0, 'rgba(255,245,206,.24)');
    shade.addColorStop(0.68, 'rgba(255,245,206,0)');
    shade.addColorStop(1, 'rgba(6,10,19,.78)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, 1024, 1024);
    return canvas.toDataURL('image/png');
  }

  function create(options = {}) {
    const overlay = document.querySelector('#telescope-view');
    const closeButton = document.querySelector('#telescope-close');
    const moon = document.querySelector('#moon-disc');
    const celestialPlane = document.querySelector('.scope-celestial-plane');
    const constellation = document.querySelector('.scope-constellation');
    const caption = document.querySelector('.scope-caption strong');
    moon.style.backgroundImage = `url(${makeMoonTexture()})`;
    let onClose = options.onClose || (() => {});
    let movedLeftFirst = false;

    function setAim(x = 0, y = 0, direction = null) {
      const boundedX = Math.max(-1, Math.min(1, x));
      const boundedY = Math.max(-1, Math.min(1, y));
      celestialPlane.style.setProperty('--scope-pan-x', `${boundedX * 30}%`);
      celestialPlane.style.setProperty('--scope-pan-y', `${boundedY * 30}%`);
      if (direction === 'left') {
        movedLeftFirst = true;
      } else if (direction === 'up' && movedLeftFirst) {
        movedLeftFirst = false;
        constellation.classList.add('is-revealed');
      } else if (direction === 'right' || direction === 'down') {
        movedLeftFirst = false;
        constellation.classList.remove('is-revealed');
      }
    }

    function open(target = 'moon') {
      movedLeftFirst = false;
      constellation.classList.remove('is-revealed');
      caption.textContent = target === 'moon' ? 'A Lua está no ocular' : 'Uma noite só nossa';
      setAim();
      overlay.hidden = false;
      document.body.classList.add('is-telescope-view');
      requestAnimationFrame(() => overlay.classList.add('is-open'));
      closeButton.focus({ preventScroll: true });
    }

    function close() {
      if (overlay.hidden) return;
      overlay.classList.remove('is-open');
      document.body.classList.remove('is-telescope-view');
      window.setTimeout(() => { overlay.hidden = true; }, 260);
      onClose();
    }

    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    return { open, close, setAim, get isOpen() { return !overlay.hidden; }, setOnClose(callback) { onClose = callback; } };
  }

  window.ObservatoryView = { create };
})();
