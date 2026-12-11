(function () {
  const SPEECH_LINES = [
    'Estou a ler "2003 Nomes de Beb\u00e9s"... ainda n\u00e3o sei qual escolher.',
    'Devia ir fazer um bolo.',
    '\u00c0s vezes pergunto-me: Como que o meu namorado é tão atraente?',
    'Dá festinhas a Sol!',
    'A Sol j\u00e1 tem a sua cama quentinha ao meu lado.',
    'Para de me interromper boboca, estou a tentar ler.',
    'O que é que tu achas do meu cabelo? Eu gosto dele assim.',
    'Dá festinhas a Sol!!!',
  ];

  function create(options) {
    const {
      player, lauraNpc, interior, camera, canvas, actionButton,
      speechBubble, speech3d, joystick, joystickKnob, movementButtons, crouchButton,
      scopeButtons, moonButton, telescopes, experience, onAction, onMoon, onPrompt, sol, navigation, floorState, stairTargets, canUseTelescope,
      onScopeAim = () => {}
    } = options;
    const keys = new Set();
    const stick = { x: 0, y: 0, pointerId: null };
    const scopePointers = new Map();
    const movementPointers = new Map();
    const cameraPosition = new THREE.Vector3();
    const cameraTarget = new THREE.Vector3();
    const viewDirection = new THREE.Vector3();
    let active = false;
    let scopeViewActive = false;
    let scopeAimBaseline = null;
    let prompt = '';
    let lookPointer = null;
    let lastLookX = 0;
    let lastLookY = 0;
    let yaw = 0;
    let pitch = 0;
    let savedFov = camera.fov;
    let speechTimer = null;
    let speechIndex = -1;
    let mobileCrouching = false;

    function setMobileCrouching(value) {
      mobileCrouching = Boolean(value);
      crouchButton.classList.toggle('is-active', mobileCrouching);
      crouchButton.setAttribute('aria-pressed', String(mobileCrouching));
      crouchButton.setAttribute('aria-label', mobileCrouching ? 'Levantar' : 'Agachar');
      crouchButton.textContent = mobileCrouching ? 'Levantar' : 'Agachar';
    }

    function isTyping(event) {
      return event.target.closest?.('input, textarea, select, [contenteditable="true"]');
    }

    function onKeyDown(event) {
      if (!active || isTyping(event)) return;
      const key = event.key.toLowerCase();
      if (key === 'e') {
        if (!event.repeat) onAction();
        event.preventDefault();
        return;
      }
      if (key === 'shift') {
        keys.add(key);
        event.preventDefault();
        return;
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
        keys.add(key);
        event.preventDefault();
      }
    }

    function onKeyUp(event) {
      keys.delete(event.key.toLowerCase());
    }

    function resetStick(event) {
      if (event && stick.pointerId !== event.pointerId) return;
      stick.pointerId = null;
      stick.x = 0;
      stick.y = 0;
      joystickKnob.style.transform = 'translate(-50%, -50%)';
    }

    function updateStick(event) {
      const bounds = joystick.getBoundingClientRect();
      const radius = Math.max(12, Math.min(bounds.width, bounds.height) * 0.34);
      const dx = event.clientX - (bounds.left + bounds.width / 2);
      const dy = event.clientY - (bounds.top + bounds.height / 2);
      const length = Math.hypot(dx, dy);
      const scale = length > radius ? radius / length : 1;
      stick.x = dx * scale / radius;
      stick.y = dy * scale / radius;
      joystickKnob.style.transform = `translate(calc(-50% + ${stick.x * radius}px), calc(-50% + ${stick.y * radius}px))`;
    }

    function onStickDown(event) {
      if (!active || stick.pointerId !== null) return;
      event.preventDefault();
      event.stopPropagation();
      stick.pointerId = event.pointerId;
      joystick.setPointerCapture?.(event.pointerId);
      updateStick(event);
    }

    function onStickMove(event) {
      if (stick.pointerId !== event.pointerId) return;
      event.preventDefault();
      updateStick(event);
    }

    function onLookDown(event) {
      if (!active || event.button !== 0 || event.target !== canvas) return;
      lookPointer = event.pointerId;
      lastLookX = event.clientX;
      lastLookY = event.clientY;
      canvas.setPointerCapture?.(event.pointerId);
    }

    function onLookMove(event) {
      if (!active || lookPointer !== event.pointerId) return;
      const sensitivity = event.pointerType === 'touch' ? 0.0042 : 0.0032;
      yaw += (event.clientX - lastLookX) * sensitivity;
      pitch = THREE.MathUtils.clamp(pitch - (event.clientY - lastLookY) * sensitivity, -0.62, 0.58);
      lastLookX = event.clientX;
      lastLookY = event.clientY;
      event.preventDefault();
    }

    function endLook(event) {
      if (lookPointer === event.pointerId) lookPointer = null;
    }

    function setScopePointer(event, direction, pressed) {
      if (pressed) {
        if (!active && !scopeViewActive) return;
        event.preventDefault();
        event.stopPropagation();
        scopePointers.set(event.pointerId, direction);
        event.currentTarget.setPointerCapture?.(event.pointerId);
        if (scopeViewActive) nudgeScope(direction);
      } else {
        scopePointers.delete(event.pointerId);
      }
    }

    function setMovementPointer(event, pressed) {
      if (pressed) {
        if (!active) return;
        event.preventDefault();
        event.stopPropagation();
        movementPointers.set(event.pointerId, event.currentTarget.dataset.moveDirection);
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } else {
        movementPointers.delete(event.pointerId);
      }
    }

    function talkToLaura() {
      if (!active || floorState.current !== 'ground') return;
      speechIndex = (speechIndex + 1) % SPEECH_LINES.length;
      speechBubble.textContent = SPEECH_LINES[speechIndex];
      speechBubble.hidden = false;
      speechBubble.classList.remove('is-subtitle');
      speechBubble.classList.add('is-visible');
      window.clearTimeout(speechTimer);
      speechTimer = window.setTimeout(hideSpeech, 5600);
    }

    function petSol() {
      if (!active || floorState.current !== 'ground') return false;
      const distance = Math.hypot(player.position.x - sol.position.x, player.position.z - sol.position.z);
      if (distance > 1.6) return false;
      sol.userData.pet?.();
      speechBubble.textContent = 'Sol: O Sol vê se não me esquece...';
      speechBubble.hidden = false;
      speechBubble.classList.add('is-visible', 'is-subtitle');
      speech3d.userData.setText('');
      window.clearTimeout(speechTimer);
      speechTimer = window.setTimeout(hideSpeech, 4500);
      return true;
    }

    function hideSpeech() {
      window.clearTimeout(speechTimer);
      speechTimer = null;
      speechBubble.classList.remove('is-visible', 'is-subtitle');
      speechBubble.hidden = true;
      speech3d.userData.setText('');
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => { keys.clear(); scopePointers.clear(); movementPointers.clear(); setMobileCrouching(false); resetStick(); lookPointer = null; });
    canvas.addEventListener('pointerdown', onLookDown);
    canvas.addEventListener('pointermove', onLookMove);
    canvas.addEventListener('pointerup', endLook);
    canvas.addEventListener('pointercancel', endLook);
    joystick.addEventListener('pointerdown', onStickDown);
    joystick.addEventListener('pointermove', onStickMove);
    joystick.addEventListener('pointerup', resetStick);
    joystick.addEventListener('pointercancel', resetStick);
    actionButton.addEventListener('click', () => { if (active) onAction(); });
    crouchButton.addEventListener('click', () => { if (active) setMobileCrouching(!mobileCrouching); });
    speechBubble.addEventListener('click', hideSpeech);
    moonButton.addEventListener('click', () => { if (active) aimAtMoon(); });
    for (const button of movementButtons) {
      button.addEventListener('pointerdown', (event) => setMovementPointer(event, true));
      button.addEventListener('pointerup', (event) => setMovementPointer(event, false));
      button.addEventListener('pointercancel', (event) => setMovementPointer(event, false));
      button.addEventListener('lostpointercapture', (event) => setMovementPointer(event, false));
    }
    for (const button of scopeButtons) {
      const direction = button.dataset.scopeDirection;
      button.addEventListener('pointerdown', (event) => setScopePointer(event, direction, true));
      button.addEventListener('pointerup', (event) => setScopePointer(event, direction, false));
      button.addEventListener('pointercancel', (event) => setScopePointer(event, direction, false));
      button.addEventListener('lostpointercapture', (event) => setScopePointer(event, direction, false));
      button.addEventListener('click', (event) => { if (event.detail === 0) nudgeScope(direction); });
    }

    function setActive(value, preserveFov = false) {
      const next = Boolean(value);
      if (next === active) return;
      active = next;
      experience.classList.toggle('is-observatory-inside', active);
      experience.classList.toggle('is-observatory-upper', active && floorState.current === 'upper');
      experience.classList.toggle('is-crouching', false);
      keys.clear();
      scopePointers.clear();
      movementPointers.clear();
      setMobileCrouching(false);
      resetStick();
      lookPointer = null;
      updatePrompt('');
      if (active) {
        if (!preserveFov) savedFov = camera.fov;
        camera.fov = window.matchMedia('(max-width: 700px)').matches ? 78 : 74;
        camera.updateProjectionMatrix();
        camera.getWorldDirection(viewDirection);
        yaw = Math.atan2(viewDirection.x, -viewDirection.z);
        pitch = Math.asin(THREE.MathUtils.clamp(viewDirection.y, -1, 1));
      } else {
        if (!preserveFov) {
          camera.fov = savedFov;
          camera.updateProjectionMatrix();
        }
        hideSpeech();
      }
    }

    function setScopeViewActive(value) {
      scopeViewActive = Boolean(value);
      scopePointers.clear();
      const reference = telescopes.find(Boolean);
      scopeAimBaseline = scopeViewActive && reference ? {
        azimuth: reference.userData.azimuthPivot.rotation.y,
        elevation: reference.userData.elevationPivot.rotation.x
      } : null;
      onScopeAim(0, 0);
    }

    function updatePrompt(next) {
      if (next === prompt) return;
      prompt = next;
      onPrompt(next);
      actionButton.textContent = next || 'Aproxima-te para interagir';
      actionButton.disabled = !next;
      actionButton.setAttribute('aria-label', next || 'Aproxima-te para interagir');
    }

    function movementInput() {
      const held = new Set(movementPointers.values());
      let x = stick.x + (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0)
        + (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      let z = stick.y + (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0)
        + (held.has('backward') ? 1 : 0) - (held.has('forward') ? 1 : 0);
      const length = Math.hypot(x, z);
      if (length > 1) { x /= length; z /= length; }
      return { x, z, moving: length > 0.08 };
    }

    function constrainRoom(x, z) {
      const maxRadius = floorState.current === 'upper' ? 4.05 : 3.48;
      const maxSum = 5.18;
      const upperFloor = floorState.current === 'upper';
      const valid = (testX, testZ) => {
        if (Math.hypot(testX, testZ) > maxRadius || Math.abs(testX) + Math.abs(testZ) > maxSum) return false;
        // A escada é um adereço clicável; a Laura não sobe pelos degraus em colisão livre.
        if (navigation.isStair(testX, testZ)) return false;
        if (upperFloor && Math.hypot(testX - options.telescopeTarget.x, testZ - options.telescopeTarget.z) < 1.12) return false;
        return true;
      };
      if (valid(x, z)) return { x, z };
      if (valid(x, player.position.z)) return { x, z: player.position.z };
      if (valid(player.position.x, z)) return { x: player.position.x, z };
      return { x: player.position.x, z: player.position.z };
    }
    function adjustTelescopes(delta) {
      if (floorState.current !== 'upper' || !canUseTelescope()) return;
      const directions = new Set([...scopePointers.values()]);
      for (const key of ['arrowleft', 'arrowright', 'arrowup', 'arrowdown']) if (keys.has(key)) directions.add(key.slice(5));
      const azimuthDelta = (directions.has('left') ? 1 : 0) - (directions.has('right') ? 1 : 0);
      const elevationDelta = (directions.has('down') ? 1 : 0) - (directions.has('up') ? 1 : 0);
      if (!azimuthDelta && !elevationDelta) return;
      const reference = telescopes.find(Boolean);
      if (!reference) return;
      const baseAzimuth = scopeViewActive ? scopeAimBaseline?.azimuth ?? reference.userData.initialAzimuth : reference.userData.initialAzimuth;
      const baseElevation = scopeViewActive ? scopeAimBaseline?.elevation ?? reference.userData.elevationPivot.rotation.x : 0.52;
      const azimuthRange = scopeViewActive ? 0.24 : 0.42;
      const elevationRange = scopeViewActive ? 0.15 : 0.325;
      const minimumElevation = scopeViewActive ? Math.max(0.3, baseElevation - elevationRange) : 0.38;
      const maximumElevation = scopeViewActive ? Math.min(1.03, baseElevation + elevationRange) : 1.03;
      const azimuth = THREE.MathUtils.clamp(reference.userData.azimuthPivot.rotation.y + azimuthDelta * (scopeViewActive ? 0.32 : 0.52) * delta,
        baseAzimuth - azimuthRange, baseAzimuth + azimuthRange);
      const elevation = THREE.MathUtils.clamp(reference.userData.elevationPivot.rotation.x + elevationDelta * (scopeViewActive ? 0.3 : 0.48) * delta,
        minimumElevation, maximumElevation);
      // O modelo exterior e a réplica interior acompanham a mesma orientação.
      for (const telescope of telescopes) {
        if (!telescope) continue;
        telescope.userData.azimuthPivot.rotation.y = azimuth;
        telescope.userData.elevationPivot.rotation.x = elevation;
      }
      if (scopeViewActive) {
        const aimDirection = azimuthDelta && !elevationDelta
          ? azimuthDelta > 0 ? 'left' : 'right'
          : elevationDelta && !azimuthDelta ? elevationDelta < 0 ? 'up' : 'down' : null;
        onScopeAim((azimuth - baseAzimuth) / azimuthRange, -(elevation - baseElevation) / elevationRange, aimDirection);
      }
    }

    function nudgeScope(direction) {
      if (!scopeViewActive || floorState.current !== 'upper' || !canUseTelescope()) return;
      const reference = telescopes.find(Boolean);
      if (!reference) return;
      const baseAzimuth = scopeAimBaseline?.azimuth ?? reference.userData.initialAzimuth;
      const baseElevation = scopeAimBaseline?.elevation ?? reference.userData.elevationPivot.rotation.x;
      const azimuthRange = 0.24;
      const elevationRange = 0.15;
      const horizontal = direction === 'left' ? 1 : direction === 'right' ? -1 : 0;
      const vertical = direction === 'down' ? 1 : direction === 'up' ? -1 : 0;
      const azimuth = THREE.MathUtils.clamp(reference.userData.azimuthPivot.rotation.y + horizontal * 0.12,
        baseAzimuth - azimuthRange, baseAzimuth + azimuthRange);
      const elevation = THREE.MathUtils.clamp(reference.userData.elevationPivot.rotation.x + vertical * 0.065,
        Math.max(0.3, baseElevation - elevationRange), Math.min(1.03, baseElevation + elevationRange));
      for (const telescope of telescopes) {
        if (!telescope) continue;
        telescope.userData.azimuthPivot.rotation.y = azimuth;
        telescope.userData.elevationPivot.rotation.x = elevation;
      }
      onScopeAim((azimuth - baseAzimuth) / azimuthRange, -(elevation - baseElevation) / elevationRange, direction);
    }

    function aimAtMoon() {
      if (floorState.current !== 'upper' || !canUseTelescope()) return;
      const reference = telescopes.find(Boolean);
      if (reference) {
        const azimuth = reference.userData.initialAzimuth;
        const elevation = 0.52;
        for (const telescope of telescopes) {
          if (!telescope) continue;
          telescope.userData.azimuthPivot.rotation.y = azimuth;
          telescope.userData.elevationPivot.rotation.x = elevation;
        }
      }
      onMoon();
    }

    function update(delta) {
      if (scopeViewActive) {
        adjustTelescopes(delta);
        return;
      }
      if (!active) return;
      const crouching = keys.has('shift') || mobileCrouching;
      experience.classList.toggle('is-crouching', crouching);
      const input = movementInput();
      if (input.moving) {
        const speed = crouching ? 1.35 : 2.45;
        const forward = -input.z;
        const moveX = Math.cos(yaw) * input.x + Math.sin(yaw) * forward;
        const moveZ = Math.sin(yaw) * input.x - Math.cos(yaw) * forward;
        const next = constrainRoom(player.position.x + moveX * speed * delta, player.position.z + moveZ * speed * delta);
        player.position.x = next.x;
        player.position.z = next.z;
      }
      player.position.y = floorState.current === 'upper' ? navigation.upperFloorY : 0;
      if (floorState.current === 'ground') {
        window.Observatory3D.updateLauraNpc(lauraNpc, delta, crouching);
        window.Observatory3D.updateSol(sol, delta, player, navigation);
      }
      adjustTelescopes(delta);

      const telescopeDistance = Math.hypot(player.position.x - options.telescopeTarget.x, player.position.z - options.telescopeTarget.z);
      const stairsTarget = floorState.current === 'upper' ? stairTargets.upper : stairTargets.ground;
      const stairsDistance = Math.hypot(player.position.x - stairsTarget.x, player.position.z - stairsTarget.z);
      const doorDistance = Math.hypot(player.position.x, player.position.z - 3.55);
      let prompt = '';
      if (floorState.current === 'upper' && telescopeDistance <= 1.42) prompt = canUseTelescope() ? 'E - Observar a Lua' : 'Abre a escotilha no botao da parede';
      else if (floorState.current === 'ground' && Math.hypot(player.position.x - sol.position.x, player.position.z - sol.position.z) <= 1.6) prompt = 'E · Fazer festinhas no Sol';
      else if (stairsDistance <= 1.55) prompt = floorState.current === 'upper' ? 'E · Descer para a sala da Laura' : 'E · Subir ao segundo piso';
      else if (floorState.current === 'ground' && doorDistance <= 1.2) prompt = 'E · Sair do observatório';
      updatePrompt(prompt);

      interior.updateWorldMatrix(true, false);
      cameraPosition.set(player.position.x, player.position.y + (crouching ? 1.02 : 1.62), player.position.z);
      interior.localToWorld(cameraPosition);
      camera.position.lerp(cameraPosition, 1 - Math.exp(-14 * delta));
      const cosPitch = Math.cos(pitch);
      viewDirection.set(Math.sin(yaw) * cosPitch, Math.sin(pitch), -Math.cos(yaw) * cosPitch);
      cameraTarget.copy(camera.position).add(viewDirection);
      camera.lookAt(cameraTarget);
    }

    return { setActive, setScopeViewActive, update, talkToLaura, petSol, get active() { return active; } };
  }

  window.ObservatoryControls = { create };
})();
