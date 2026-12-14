(function () {
  const GOLD = '#bd8b45';
  const BRASS = '#93642e';
  const DARK_WOOD = '#33221d';
  // Mantém o observatório à direita da cabana e mais recuado no cenário.
  // Mantém a cabana principal à frente e coloca o observatório atrás e à direita.
  const ROOM_CENTER = { x: 22.4, z: -18.5 };
  const LAURA_POSITION = { x: -1.05, z: 0.2 };
  const UPPER_FLOOR_Y = 3.45;
  const NAVIGATION = {
    upperFloorY: UPPER_FLOOR_Y,
    stair: { minX: 1.9, maxX: 3.35, minZ: 0.05, maxZ: 2.75 },
    isStair(x, z) {
      const { stair } = this;
      return x >= stair.minX && x <= stair.maxX && z >= stair.minZ && z <= stair.maxZ;
    }
  };
  function mat(color, options = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.84, ...options });
  }

  function mesh(parent, geometry, material, position, rotation = [0, 0, 0], scale) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(...position);
    object.rotation.set(...rotation);
    if (scale) object.scale.set(...scale);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  function makeFaceGeometry() {
    const geometry = new THREE.SphereGeometry(1, 48, 36);
    const positions = geometry.attributes.position;
    for (let index = 0; index < positions.count; index++) {
      const x = positions.getX(index);
      const y = positions.getY(index);
      const z = positions.getZ(index);
      const jawTaper = y < 0 ? 1 - 0.2 * -y : 1 + 0.018 * y;
      const cheekBulge = Math.exp(-(((y + 0.13) / 0.3) ** 2))
        * Math.exp(-(((Math.abs(x) - 0.53) / 0.23) ** 2)) * Math.max(z, 0) * 0.045;
      positions.setXYZ(index, x * 0.42 * jawTaper, y * 0.48, z * 0.36 + cheekBulge);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    return geometry;
  }

  function makeFaceMaterial(geometry, skinColor, frecklePoints) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const positions = geometry.attributes.position;
    const uvs = geometry.attributes.uv;
    const uvForPoint = (target) => {
      let nearest = 0;
      let nearestDistance = Infinity;
      for (let index = 0; index < positions.count; index++) {
        const dx = positions.getX(index) - target[0];
        const dy = positions.getY(index) - target[1];
        const dz = positions.getZ(index) - target[2];
        const distance = dx * dx + dy * dy + dz * dz;
        if (distance < nearestDistance) { nearestDistance = distance; nearest = index; }
      }
      return [uvs.getX(nearest) * canvas.width, (1 - uvs.getY(nearest)) * canvas.height];
    };

    for (const side of [-1, 1]) {
      const [x, y] = uvForPoint([side * 0.22, -0.18, 0.29]);
      const blush = context.createRadialGradient(x, y, 2, x, y, 34);
      blush.addColorStop(0, 'rgba(204, 116, 99, .28)');
      blush.addColorStop(1, 'rgba(204, 116, 99, 0)');
      context.fillStyle = blush;
      context.fillRect(x - 34, y - 34, 68, 68);
    }
    for (let index = 0; index < frecklePoints.length; index++) {
      const point = frecklePoints[index];
      const [x, y] = uvForPoint(point);
      const radius = 1.5 + (index % 3) * 0.55;
      context.fillStyle = index % 4 === 0 ? 'rgba(111, 58, 43, .48)' : 'rgba(130, 69, 51, .38)';
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ color: skinColor.color, map: texture, roughness: 0.84 });
  }

  function makeWoodTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#53382b';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 14; row++) {
      const y = row * 37;
      ctx.fillStyle = row % 2 ? '#60412f' : '#493126';
      ctx.fillRect(0, y, 512, 35);
      ctx.strokeStyle = 'rgba(27,17,14,.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y + 35);
      ctx.lineTo(512, y + 35);
      ctx.stroke();
      for (let grain = 0; grain < 24; grain++) {
        const x = Math.random() * 512;
        ctx.strokeStyle = `rgba(211,157,101,${0.025 + Math.random() * 0.07})`;
        ctx.lineWidth = 1 + Math.random() * 2;
        ctx.beginPath();
        ctx.moveTo(x, y + 3);
        ctx.bezierCurveTo(x + 24, y + 10, x - 16, y + 24, x + 36, y + 31);
        ctx.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 1);
    return texture;
  }

  function addGear(parent, position, radius, depth) {
    const group = new THREE.Group();
    group.position.set(...position);
    parent.add(group);
    const gold = mat(GOLD, { metalness: 0.82, roughness: 0.31 });
    mesh(group, new THREE.TorusGeometry(radius * 0.77, radius * 0.12, 10, 40), gold, [0, 0, 0]);
    mesh(group, new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, depth, 20), mat('#d3a253', { metalness: 0.86, roughness: 0.28 }), [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      mesh(group, new THREE.BoxGeometry(radius * 0.21, radius * 0.12, depth), gold,
        [Math.cos(angle) * radius * 0.91, Math.sin(angle) * radius * 0.91, 0],
        [0, 0, angle]);
      mesh(group, new THREE.BoxGeometry(radius * 0.12, radius * 1.13, depth * 0.55), gold,
        [0, 0, 0], [0, 0, angle]);
    }
    return group;
  }

  function addTelescope(parent, position, scale = 1) {
    const rig = new THREE.Group();
    rig.position.set(...position);
    rig.scale.setScalar(scale);
    parent.add(rig);
    const bronze = mat('#a87538', { metalness: 0.78, roughness: 0.32 });
    const brass = mat('#d3a553', { metalness: 0.82, roughness: 0.26 });
    const steel = mat('#525b60', { metalness: 0.74, roughness: 0.36 });
    const darkSteel = mat('#1b242c', { metalness: 0.68, roughness: 0.25 });
    const lensMat = mat('#aecdd0', { metalness: 0.4, roughness: 0.12, transparent: true, opacity: 0.86, emissive: '#264c58', emissiveIntensity: 0.34 });

    // Tripé, montura altazimutal e tubo articulado: os eixos ficam acessíveis
    // para os controlos sem deslocar a base nem atravessar o telhado.
    const tripod = new THREE.Group();
    rig.add(tripod);
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI * 2 / 3;
      const leg = mesh(tripod, new THREE.CylinderGeometry(0.095, 0.14, 1.65, 8), steel,
        [Math.cos(angle) * 0.63, 0.83, Math.sin(angle) * 0.63], [0, 0, -Math.cos(angle) * 0.35]);
      leg.rotation.z = Math.cos(angle) * 0.34;
      leg.rotation.x = Math.sin(angle) * 0.34;
      mesh(tripod, new THREE.SphereGeometry(0.12, 12, 9), brass, [Math.cos(angle) * 0.63, 0.12, Math.sin(angle) * 0.63]);
    }
    mesh(rig, new THREE.CylinderGeometry(0.88, 0.95, 0.28, 32), darkSteel, [0, 0.16, 0]);
    mesh(rig, new THREE.CylinderGeometry(0.64, 0.64, 0.1, 32), brass, [0, 0.34, 0]);
    mesh(rig, new THREE.TorusGeometry(0.67, 0.055, 9, 40), brass, [0, 0.41, 0], [Math.PI / 2, 0, 0]);
    const aim = new THREE.Vector3(0.1, 0.76, 0.64).normalize();
    const azimuthPivot = new THREE.Group();
    azimuthPivot.rotation.y = Math.atan2(aim.x, aim.z);
    rig.add(azimuthPivot);
    const elevationPivot = new THREE.Group();
    elevationPivot.position.set(0, 2.1, 0);
    elevationPivot.rotation.x = Math.acos(aim.y);
    azimuthPivot.add(elevationPivot);

    const scope = new THREE.Group();
    elevationPivot.add(scope);
    mesh(scope, new THREE.CylinderGeometry(0.53, 0.7, 3.55, 40), steel, [0, 0, 0]);
    mesh(scope, new THREE.CylinderGeometry(0.7, 0.7, 0.32, 36), bronze, [0, -0.32, 0]);
    mesh(scope, new THREE.CylinderGeometry(0.82, 0.72, 0.26, 44), brass, [0, 1.72, 0]);
    mesh(scope, new THREE.CylinderGeometry(0.79, 0.79, 0.12, 44), darkSteel, [0, 1.91, 0]);
    mesh(scope, new THREE.CircleGeometry(0.68, 48), lensMat, [0, 1.985, 0], [-Math.PI / 2, 0, 0]);
    mesh(scope, new THREE.TorusGeometry(0.83, 0.075, 12, 48), brass, [0, 1.89, 0], [Math.PI / 2, 0, 0]);
    // Aros torneados, parafusos e anéis de foco dão leitura ao corpo metálico.
    for (const y of [-1.2, -0.35, 0.68, 1.5]) {
      const radius = y > 1 ? 0.63 : 0.55;
      mesh(scope, new THREE.CylinderGeometry(radius, radius, 0.09, 36), brass, [0, y, 0]);
      for (let bolt = 0; bolt < 8; bolt++) {
        const angle = bolt * Math.PI / 4;
        mesh(scope, new THREE.SphereGeometry(0.035, 8, 6), darkSteel,
          [Math.cos(angle) * radius, y + 0.052, Math.sin(angle) * radius]);
      }
    }
    mesh(scope, new THREE.CylinderGeometry(0.23, 0.33, 0.75, 24), bronze, [0, -2.04, 0]);
    mesh(scope, new THREE.CylinderGeometry(0.19, 0.19, 0.08, 24), darkSteel, [0, -2.43, 0]);
    // Focador lateral com manípulos para tornar a ótica mais legível de perto.
    mesh(scope, new THREE.CylinderGeometry(0.16, 0.18, 0.65, 20), darkSteel,
      [0.68, -0.54, 0], [Math.PI / 2, 0, Math.PI / 2]);
    for (const side of [-1, 1]) {
      mesh(scope, new THREE.CylinderGeometry(0.09, 0.09, 0.13, 16), brass,
        [0.68 + side * 0.36, -0.54, 0], [0, 0, Math.PI / 2]);
    }

    for (const x of [-0.39, 0.39]) {
      const finder = new THREE.Group();
      finder.position.set(x, 0.62, 0.63);
      scope.add(finder);
      mesh(finder, new THREE.CylinderGeometry(0.115, 0.17, 1.05, 20), bronze, [0, 0, 0]);
      mesh(finder, new THREE.CylinderGeometry(0.22, 0.16, 0.16, 24), brass, [0, 0.55, 0]);
      mesh(finder, new THREE.CircleGeometry(0.16, 24), lensMat, [0, 0.64, 0], [-Math.PI / 2, 0, 0]);
      mesh(finder, new THREE.CylinderGeometry(0.12, 0.2, 0.14, 20), brass, [0, -0.55, 0]);
    }
    rig.userData.azimuthPivot = azimuthPivot;
    rig.userData.elevationPivot = elevationPivot;
    rig.userData.initialAzimuth = azimuthPivot.rotation.y;
    rig.userData.initialElevation = elevationPivot.rotation.x;
    return rig;
  }

  function addDomeAperture(parent) {
    // Aro escuro e guarnição de latão simulam a abertura pela qual o tubo sai.
    const axis = new THREE.Vector3(0.1, 0.76, 0.64).normalize();
    const opening = new THREE.Group();
    // Centro da abertura alinhado com o eixo do tubo ao atravessar a cúpula.
    opening.position.set(0.09, 9.83, 0.7);
    opening.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    parent.add(opening);
    mesh(opening, new THREE.CircleGeometry(1.92, 48), mat('#11191c', { roughness: 0.96, side: THREE.DoubleSide }), [0, 0, 0]);
    mesh(opening, new THREE.TorusGeometry(1.95, 0.11, 12, 56), mat('#d3a553', { metalness: 0.82, roughness: 0.28 }), [0, 0, 0.015]);
    const lid = mesh(opening, new THREE.CircleGeometry(1.78, 48), mat('#354044', { roughness: 0.78, side: THREE.DoubleSide }), [0, 0, 0.035]);
    opening.userData.lid = lid;
    for (let bolt = 0; bolt < 12; bolt++) {
      const angle = bolt * Math.PI / 6;
      mesh(opening, new THREE.SphereGeometry(0.045, 8, 6), mat('#e0b967', { metalness: 0.8, roughness: 0.3 }),
        [Math.cos(angle) * 1.95, Math.sin(angle) * 1.95, 0.11]);
    }
    return opening;
  }

  function buildExterior(outside, interactive) {
    const root = new THREE.Group();
    root.position.set(ROOM_CENTER.x, 0, ROOM_CENTER.z);
    outside.add(root);
    const woodTexture = makeWoodTexture();
    const wood = mat('#765039', { map: woodTexture, roughness: 0.94 });
    const logWood = mat('#483025', { map: woodTexture, roughness: 0.97 });
    const darkWood = mat(DARK_WOOD, { roughness: 0.9 });
    const bronze = mat(BRASS, { metalness: 0.79, roughness: 0.34 });
    const iron = mat('#353d40', { metalness: 0.65, roughness: 0.45 });

    mesh(root, new THREE.CylinderGeometry(4.25, 4.45, 0.48, 8), darkWood, [0, 0.13, 0]);
    mesh(root, new THREE.CylinderGeometry(3.82, 4.05, 0.24, 8), wood, [0, 0.49, 0]);
    for (const level of [0.63, 3.6]) {
      const radius = level < 1 ? 3.65 : 3.42;
      const wallMat = level < 1 ? wood : logWood;
      mesh(root, new THREE.CylinderGeometry(radius, radius + 0.12, 2.85, 8), wallMat, [0, level + 1.43, 0]);
      for (let course = 0; course < 7; course++) {
        const y = level + 0.25 + course * 0.41;
        const sideLength = radius * 0.83;
        for (let side = 0; side < 8; side++) {
          const angle = side * Math.PI / 4;
          const x = Math.sin(angle) * (radius + 0.03);
          const z = Math.cos(angle) * (radius + 0.03);
          const board = mesh(root, new THREE.BoxGeometry(sideLength, 0.31, 0.23), course % 2 ? logWood : wood,
            [x, y, z], [0, angle, 0]);
          if (side === 0 && level < 1 && course === 2) board.material = darkWood;
        }
      }
      for (let side = 0; side < 8; side++) {
        const angle = side * Math.PI / 4;
        const x = Math.sin(angle) * (radius - 0.08);
        const z = Math.cos(angle) * (radius - 0.08);
        mesh(root, new THREE.BoxGeometry(0.23, 2.9, 0.27), darkWood, [x, level + 1.42, z], [0, angle, 0]);
      }
    }

    for (const y of [1.92, 4.87]) {
      for (const side of [0, 1, 3, 5, 7]) {
        if (side === 0 && y < 3) continue;
        const angle = side * Math.PI / 4;
        const window = new THREE.Group();
        window.position.set(Math.sin(angle) * 3.73, y, Math.cos(angle) * 3.73);
        window.rotation.y = angle;
        root.add(window);
        mesh(window, new THREE.BoxGeometry(1.03, 1.47, 0.13), darkWood, [0, 0, 0]);
        mesh(window, new THREE.BoxGeometry(0.76, 1.19, 0.045), mat('#e9a953', { emissive: '#e28b38', emissiveIntensity: 1.35, roughness: 0.42 }), [0, 0, 0.09]);
        mesh(window, new THREE.BoxGeometry(0.065, 1.18, 0.045), bronze, [0, 0, 0.13]);
        const windowArch = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.49, -0.65, 0.15), new THREE.Vector3(-0.49, 0.25, 0.15),
          new THREE.Vector3(-0.34, 0.65, 0.15), new THREE.Vector3(0, 0.78, 0.15),
          new THREE.Vector3(0.34, 0.65, 0.15), new THREE.Vector3(0.49, 0.25, 0.15),
          new THREE.Vector3(0.49, -0.65, 0.15)
        ]);
        window.add(new THREE.Mesh(new THREE.TubeGeometry(windowArch, 24, 0.08, 8, false), bronze));
        const warmLight = new THREE.PointLight('#ffbb65', 0.42, 3.4, 1.6);
        warmLight.position.set(Math.sin(angle) * 3.9, y, Math.cos(angle) * 3.9);
        root.add(warmLight);
      }
    }

    for (const height of [3.27, 6.29]) {
      const radius = height < 4 ? 4.52 : 4.25;
      mesh(root, new THREE.CylinderGeometry(radius, radius - 0.1, 0.2, 8), logWood, [0, height, 0]);
      for (let side = 0; side < 8; side++) {
        const angle = side * Math.PI / 4;
        const x = Math.sin(angle) * radius;
        const z = Math.cos(angle) * radius;
        mesh(root, new THREE.BoxGeometry(0.14, 0.82, 0.16), darkWood, [x, height + 0.47, z], [0, angle, 0]);
        mesh(root, new THREE.BoxGeometry(radius * 0.82, 0.14, 0.18), wood,
          [Math.sin(angle) * (radius - 0.04), height + 0.86, Math.cos(angle) * (radius - 0.04)], [0, angle, 0]);
      }
    }

    // Warm arched entrance, with a direct stone path to the cabin.
    mesh(root, new THREE.BoxGeometry(1.56, 2.28, 0.16), darkWood, [0, 1.28, 3.72]);
    mesh(root, new THREE.BoxGeometry(1.34, 2.07, 0.06), mat('#b57b45', { emissive: '#a44d17', emissiveIntensity: 0.26 }), [0, 1.25, 3.83]);
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.88, 0.12, 3.79), new THREE.Vector3(-0.88, 1.38, 3.79),
      new THREE.Vector3(-0.67, 2.18, 3.79), new THREE.Vector3(0, 2.44, 3.79),
      new THREE.Vector3(0.67, 2.18, 3.79), new THREE.Vector3(0.88, 1.38, 3.79),
      new THREE.Vector3(0.88, 0.12, 3.79)
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve, 36, 0.13, 10, false), wood));
    for (let step = 0; step < 6; step++) {
      mesh(root, new THREE.BoxGeometry(1.75, 0.15, 0.48), step % 2 ? wood : logWood,
        [0, 0.45 - step * 0.075, 4.24 + step * 0.42]);
    }
    for (const x of [-1.12, 1.12]) {
      const lamp = new THREE.PointLight('#ffbb65', 1.4, 5.5, 1.8);
      lamp.position.set(x, 2.0, 4.05);
      root.add(lamp);
      mesh(root, new THREE.SphereGeometry(0.09, 12, 10), mat('#ffd890', { emissive: '#ffac4f', emissiveIntensity: 1.8 }), [x, 2.0, 4.0]);
    }

    // Octagonal dome, brass turntable and exposed decorative gears.
    mesh(root, new THREE.CylinderGeometry(3.63, 3.83, 0.27, 8), iron, [0, 6.52, 0]);
    mesh(root, new THREE.CylinderGeometry(3.78, 3.78, 0.16, 48), bronze, [0, 6.73, 0]);
    mesh(root, new THREE.TorusGeometry(3.68, 0.08, 10, 64), bronze, [0, 6.85, 0], [Math.PI / 2, 0, 0]);
    const domeShell = mesh(root, new THREE.SphereGeometry(3.13, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#354044', { roughness: 0.78, metalness: 0.16 }), [0, 6.78, 0]);
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      mesh(root, new THREE.BoxGeometry(0.28, 0.22, 0.52), bronze,
        [Math.sin(a) * 3.78, 6.77, Math.cos(a) * 3.78], [0, a, 0]);
    }
    addGear(root, [-2.42, 8.04, 2.62], 0.91, 0.2);
    addGear(root, [2.4, 8.04, 2.6], 0.75, 0.2);
    const opening = addDomeAperture(root);
    const telescope = addTelescope(root, [0, 7.08, 0.15], 1.68);
    telescope.visible = false;
    const roof = {
      progress: 0,
      target: 0,
      setOpen(open) { this.target = open ? 1 : 0; },
      update(delta) {
        this.progress = THREE.MathUtils.damp(this.progress, this.target, 2.4, delta);
        domeShell.visible = true;
        opening.userData.lid.position.x = this.progress * 2.35;
        opening.userData.lid.rotation.y = -this.progress * 0.18;
        telescope.visible = this.progress > 0.16;
        telescope.position.y = 7.08 + this.progress * 0.42;
        telescope.scale.setScalar(1.68 * (0.56 + this.progress * 0.44));
      }
    };

    // Uneven slate pavers form a short approach to the observatory entrance.
    const stone = mat('#aab0ad', { roughness: 1 });
    const trailStartX = ROOM_CENTER.x - 5.8;
    const trailStartZ = ROOM_CENTER.z + 11.5;
    const trailEndZ = ROOM_CENTER.z + 4.9;
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const x = trailStartX + t * (ROOM_CENTER.x - trailStartX);
      const z = trailStartZ + t * (trailEndZ - trailStartZ);
      mesh(outside, new THREE.DodecahedronGeometry(0.47 + (i % 3) * 0.05, 0), stone,
        [x, -0.12, z], [0, i * 0.31, 0], [1.32, 0.18, 0.85]);
    }

    const door = new THREE.Group();
    door.position.set(ROOM_CENTER.x, 0, ROOM_CENTER.z);
    door.userData.kind = 'observatory-door';
    const target = mesh(door, new THREE.PlaneGeometry(1.72, 2.72), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, side: THREE.DoubleSide, depthWrite: false }), [0, 1.35, 3.92]);
    target.castShadow = false;
    interactive.push(door);
    outside.add(door);
    return { root, door, telescope, roof };
  }

  function buildRoom(interior, interactive) {
    interior.position.set(ROOM_CENTER.x, 0, ROOM_CENTER.z);
    const groundRoom = new THREE.Group();
    groundRoom.name = 'Observatory - rés-do-chão';
    interior.add(groundRoom);

    const wood = mat('#624532', { map: makeWoodTexture(), roughness: 0.96 });
    const trim = mat('#372820', { roughness: 0.93 });
    const warmGlass = mat('#f3b660', { emissive: '#ef8a31', emissiveIntensity: 1.2, roughness: 0.32 });
    mesh(groundRoom, new THREE.CylinderGeometry(4.12, 4.12, 0.22, 8), mat('#80583b', { roughness: 0.94 }), [0, -0.11, 0]);
    for (let plank = -4; plank <= 4; plank++) {
      mesh(groundRoom, new THREE.BoxGeometry(0.035, 0.018, 7.74), trim, [plank * 0.85, 0.012, 0]);
    }
    const apothem = 3.92;
    const sideLength = 3.25;
    for (let side = 0; side < 8; side++) {
      const angle = side * Math.PI / 4;
      const cx = Math.sin(angle) * apothem;
      const cz = Math.cos(angle) * apothem;
      const rotation = [0, angle, 0];
      const wall = new THREE.Group();
      groundRoom.add(wall);
      if (side === 0) {
        for (const x of [-1.08, 1.08]) mesh(wall, new THREE.BoxGeometry(1.06, 4.5, 0.24), wood, [x, 2.28, cz], rotation);
        mesh(wall, new THREE.BoxGeometry(1.42, 1.08, 0.24), wood, [0, 4.02, cz], rotation);
        const roomArch = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.7, 0.02, cz + 0.15), new THREE.Vector3(-0.7, 1.7, cz + 0.15),
          new THREE.Vector3(-0.52, 2.25, cz + 0.15), new THREE.Vector3(0, 2.44, cz + 0.15),
          new THREE.Vector3(0.52, 2.25, cz + 0.15), new THREE.Vector3(0.7, 1.7, cz + 0.15),
          new THREE.Vector3(0.7, 0.02, cz + 0.15)
        ]);
        wall.add(new THREE.Mesh(new THREE.TubeGeometry(roomArch, 28, 0.1, 8, false), trim));
      } else {
        mesh(wall, new THREE.BoxGeometry(sideLength, 4.55, 0.24), wood, [cx, 2.28, cz], rotation);
        mesh(wall, new THREE.BoxGeometry(0.14, 4.45, 0.28), trim, [cx - Math.cos(angle) * 1.44, 2.28, cz + Math.sin(angle) * 1.44], rotation);
        mesh(wall, new THREE.BoxGeometry(0.14, 4.45, 0.28), trim, [cx + Math.cos(angle) * 1.44, 2.28, cz - Math.sin(angle) * 1.44], rotation);
      }
      if (side !== 0) {
        mesh(wall, new THREE.BoxGeometry(0.88, 1.1, 0.045), warmGlass, [cx * 0.95, 2.56, cz * 0.95], rotation);
      }
    }
    for (let beam = -2; beam <= 2; beam++) {
      mesh(groundRoom, new THREE.BoxGeometry(0.14, 0.18, 7.7), trim, [beam * 1.36, 3.32, 0]);
    }
    const ceilingGlow = new THREE.PointLight('#ffd29a', 1.45, 12, 1.4);
    ceilingGlow.position.set(0, 3.0, 0.1);
    groundRoom.add(ceilingGlow);
    const doorGlow = new THREE.PointLight('#ffc27a', 0.8, 8, 1.6);
    doorGlow.position.set(0, 1.7, 3.4);
    groundRoom.add(doorGlow);

    const stairsHit = buildDecorativeStairs(groundRoom, interactive, 'observatory-stairs-up');
    const sol = buildSol(groundRoom, interactive);
    buildGroundTable(groundRoom, interactive);
    const starNote = buildStarNote(groundRoom, interactive);

    const exitDoor = new THREE.Group();
    exitDoor.userData.kind = 'observatory-exit';
    mesh(exitDoor, new THREE.PlaneGeometry(1.65, 2.55), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, side: THREE.DoubleSide, depthWrite: false }), [0, 1.25, 3.98]);
    groundRoom.add(exitDoor);
    interactive.push(exitDoor);

    const lauraNpc = buildLauraNpc(groundRoom, interactive);
    const avatar = lauraNpc.avatar;
    const player = new THREE.Object3D();
    player.position.set(0, 0, 2.25);
    const floorState = { current: 'ground' };
    const speech3d = buildSpeechBubble(avatar);
    const upper = buildUpperRoom(interior, interactive);
    return {
      avatar, lauraNpc, player, exitDoor, stairsHit, speech3d, sol, groundRoom, starNote,
      upperRoom: upper.room, stairsDownHit: upper.stairsDownHit,
      telescope: upper.telescope, telescopeHit: upper.telescopeHit,
      hatch: upper.hatch, hatchAnimation: upper.hatchAnimation,
      floorState, navigation: NAVIGATION
    };
  }

  function buildGroundTable(room, interactive) {
    const table = new THREE.Group();
    table.position.set(-1.62, 0, -1.72);
    room.add(table);
    const wood = mat('#704b32', { roughness: 0.88 });
    const darkWood = mat('#4c3325', { roughness: 0.93 });
    mesh(table, new THREE.BoxGeometry(1.42, 0.12, 0.86), wood, [0, 0.88, 0]);
    mesh(table, new THREE.BoxGeometry(1.24, 0.11, 0.13), darkWood, [0, 0.76, 0.31]);
    for (const x of [-0.57, 0.57]) {
      for (const z of [-0.29, 0.29]) {
        mesh(table, new THREE.BoxGeometry(0.1, 0.78, 0.1), darkWood, [x, 0.39, z]);
      }
    }
    mesh(table, new THREE.BoxGeometry(1.1, 0.07, 0.08), wood, [0, 0.27, 0]);

    const vase = new THREE.Group();
    vase.position.set(0.38, 0.95, -0.07);
    table.add(vase);
    const ceramic = mat('#d9c8a9', { roughness: 0.48 });
    const vaseProfile = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.13, 0.015), new THREE.Vector2(0.21, 0.13),
      new THREE.Vector2(0.18, 0.32), new THREE.Vector2(0.1, 0.43), new THREE.Vector2(0.105, 0.49),
      new THREE.Vector2(0.08, 0.49), new THREE.Vector2(0.075, 0.39), new THREE.Vector2(0, 0.37)
    ];
    vase.add(new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 24), ceramic));
    const stemMaterial = mat('#50663b', { roughness: 0.92 });
    const flowerColors = ['#d86f78', '#f0d47a', '#f0e2d2', '#d98c5d'];
    const flowerPositions = [
      [-0.19, 0.89, 0.02], [-0.08, 0.76, -0.04], [0.08, 0.97, 0.035], [0.2, 0.82, -0.02]
    ];
    flowerPositions.forEach(([x, y, z], index) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.35, 0), new THREE.Vector3(x * 0.35, 0.51, z * 0.4),
        new THREE.Vector3(x * 0.72, 0.68, z * 0.7), new THREE.Vector3(x, y, z)
      ]);
      vase.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.018, 6, false), stemMaterial));
      const blossom = new THREE.Group();
      blossom.position.set(x, y, z);
      vase.add(blossom);
      const petalMaterial = mat(flowerColors[index], { roughness: 0.8 });
      for (let petal = 0; petal < 6; petal++) {
        const angle = petal * Math.PI / 3;
        mesh(blossom, new THREE.SphereGeometry(0.055, 10, 8), petalMaterial,
          [Math.cos(angle) * 0.075, Math.sin(angle) * 0.075, 0], [0, 0, -angle], [0.76, 1.35, 0.72]);
      }
      mesh(blossom, new THREE.SphereGeometry(0.045, 10, 8), mat('#d9aa50', { roughness: 0.72 }), [0, 0, 0.02]);
    });

    const note = new THREE.Group();
    note.position.copy(table.position);
    note.userData.kind = 'observatory-poem';
    room.add(note);
    const paperCanvas = document.createElement('canvas');
    paperCanvas.width = 512;
    paperCanvas.height = 640;
    const paperContext = paperCanvas.getContext('2d');
    paperContext.fillStyle = '#f6edda';
    paperContext.fillRect(0, 0, 512, 640);
    paperContext.strokeStyle = '#b99868';
    paperContext.lineWidth = 8;
    paperContext.strokeRect(16, 16, 480, 608);
    paperContext.textAlign = 'center';
    paperContext.fillStyle = '#633c2c';
    paperContext.font = '600 38px Georgia, serif';
    paperContext.fillText('um poema', 256, 88);
    paperContext.font = '24px Georgia, serif';
    paperContext.fillText('toca para ler', 256, 132);
    const paperTexture = new THREE.CanvasTexture(paperCanvas);
    paperTexture.colorSpace = THREE.SRGBColorSpace;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.65), new THREE.MeshBasicMaterial({ map: paperTexture, side: THREE.DoubleSide }));
    paper.rotation.x = -Math.PI / 2;
    paper.position.set(-0.33, 0.953, 0.1);
    note.add(paper);
    const target = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.74),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    target.position.set(-0.33, 0.96, 0.1);
    note.add(target);
    interactive.push(note);
    return note;
  }

  function buildStarNote(room, interactive) {
    const star = new THREE.Group();
    star.name = 'A estrela da Laura';
    // Parede esquerda para quem entra no observatório.
    star.position.set(-3.8, 1.15, 0);
    star.rotation.y = Math.PI / 2;
    star.userData.kind = 'observatory-star-note';
    room.add(star);

    const shape = new THREE.Shape();
    for (let point = 0; point < 10; point++) {
      const angle = -Math.PI / 2 + point * Math.PI / 5;
      const radius = point % 2 === 0 ? 0.82 : 0.39;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const starMaterial = mat('#edc45d', { emissive: '#b8741e', emissiveIntensity: 0.12, metalness: 0.12, roughness: 0.42 });
    const starMesh = mesh(star, new THREE.ExtrudeGeometry(shape, {
      depth: 0.075, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 4
    }), starMaterial, [0, 0, 0]);
    starMesh.castShadow = true;

    const haloMaterial = new THREE.MeshBasicMaterial({ color: '#ffd56c', transparent: true, opacity: 0.025, depthWrite: false, side: THREE.DoubleSide });
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.94, 48), haloMaterial);
    halo.position.set(0, 0, 0.008);
    star.add(halo);

    const paperCanvas = document.createElement('canvas');
    paperCanvas.width = 640;
    paperCanvas.height = 448;
    const paperContext = paperCanvas.getContext('2d');
    paperContext.fillStyle = '#fff6e3';
    paperContext.fillRect(0, 0, paperCanvas.width, paperCanvas.height);
    paperContext.strokeStyle = '#c9a56d';
    paperContext.lineWidth = 8;
    paperContext.strokeRect(14, 14, paperCanvas.width - 28, paperCanvas.height - 28);
    const paperTexture = new THREE.CanvasTexture(paperCanvas);
    paperTexture.colorSpace = THREE.SRGBColorSpace;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.66), new THREE.MeshBasicMaterial({ map: paperTexture, side: THREE.DoubleSide }));
    paper.position.set(0, 0, 0.105);
    star.add(paper);

    const stapleMaterial = mat('#d9c69e', { metalness: 0.7, roughness: 0.34 });
    mesh(star, new THREE.BoxGeometry(0.15, 0.022, 0.024), stapleMaterial, [0, 0.285, 0.124]);
    for (const x of [-0.052, 0.052]) mesh(star, new THREE.BoxGeometry(0.022, 0.06, 0.024), stapleMaterial, [x, 0.255, 0.124]);

    const target = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.8, 0.32),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    target.position.set(0, 0, 0.075);
    star.add(target);

    const light = new THREE.PointLight('#ffd76c', 0.05, 4.2, 1.8);
    light.position.set(0, 0, 0.24);
    star.add(light);
    const glowState = { proximity: 0, hover: 0, clock: 0 };
    const applyGlow = () => {
      starMaterial.emissiveIntensity = 0.12 + glowState.proximity * 1.35 + glowState.hover * 0.35;
      haloMaterial.opacity = 0.025 + glowState.proximity * 0.22 + glowState.hover * 0.1;
      light.intensity = 0.05 + glowState.proximity * 1.7 + glowState.hover * 0.45
        + Math.sin(glowState.clock * 2.8) * glowState.proximity * 0.12;
    };
    star.userData.setHover = (active) => {
      glowState.hover = active ? 1 : 0;
      applyGlow();
    };
    star.userData.updateProximity = (player, delta = 0, enabled = true) => {
      glowState.clock += delta;
      const distance = enabled ? Math.hypot(player.x - star.position.x, player.z - star.position.z) : Infinity;
      glowState.proximity = THREE.MathUtils.clamp((3.1 - distance) / 2.0, 0, 1);
      applyGlow();
    };
    interactive.push(star);
    return star;
  }

  // The staircase is a clickable scenic prop: floor changes use a short camera transition.
  function buildDecorativeStairs(room, interactive, kind) {
    const oak = mat('#68452f', { map: makeWoodTexture(), roughness: 0.94 });
    const trim = mat('#39291f', { roughness: 0.88 });
    const stepWidth = 0.92;
    const stepDepth = 0.29;
    const stepRise = 0.21;
    const stairX = 2.62;
    for (let index = 0; index < 8; index++) {
      const top = (index + 1) * stepRise;
      const z = 2.34 - index * stepDepth;
      mesh(room, new THREE.BoxGeometry(stepWidth, top, stepDepth), index % 2 ? trim : oak,
        [stairX, top / 2, z]);
      mesh(room, new THREE.BoxGeometry(stepWidth + 0.04, 0.035, stepDepth + 0.035), oak,
        [stairX, top + 0.018, z + 0.012]);
    }
    const railLength = 2.65;
    for (const x of [2.05, 3.19]) {
      mesh(room, new THREE.BoxGeometry(0.065, railLength, 0.065), trim,
        [x, 0.98, 1.25], [-0.56, 0, 0]);
      for (let post = 0; post < 4; post++) {
        const progress = post / 3;
        mesh(room, new THREE.BoxGeometry(0.055, 0.52, 0.055), trim,
          [x, 0.38 + progress * 1.47, 2.24 - progress * 2.2]);
      }
    }
    const hit = new THREE.Group();
    hit.position.set(stairX, 0, 1.25);
    hit.userData.kind = kind;
    hit.userData.target = new THREE.Vector3(stairX, 0, 1.25);
    const hitVolume = mesh(hit, new THREE.BoxGeometry(1.45, 2.05, 2.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }), [0, 1.02, 0]);
    hitVolume.castShadow = false;
    hitVolume.receiveShadow = false;
    room.add(hit);
    interactive.push(hit);
    return hit;
  }

  function buildUpperRoom(interior, interactive) {
    const room = new THREE.Group();
    room.name = 'Observatory - segundo piso';
    room.position.y = UPPER_FLOOR_Y;
    room.visible = false;
    interior.add(room);

    const wood = mat('#624532', { map: makeWoodTexture(), roughness: 0.96 });
    const trim = mat('#372820', { roughness: 0.93 });
    const warmGlass = mat('#f3b660', { emissive: '#ef8a31', emissiveIntensity: 0.8, roughness: 0.32 });
    mesh(room, new THREE.CylinderGeometry(4.12, 4.12, 0.22, 8), mat('#80583b', { roughness: 0.94 }), [0, -0.11, 0]);
    for (let plank = -4; plank <= 4; plank++) {
      mesh(room, new THREE.BoxGeometry(0.035, 0.018, 7.74), trim, [plank * 0.85, 0.012, 0]);
    }
    const apothem = 3.92;
    const sideLength = 3.25;
    for (let side = 0; side < 8; side++) {
      const angle = side * Math.PI / 4;
      const cx = Math.sin(angle) * apothem;
      const cz = Math.cos(angle) * apothem;
      const rotation = [0, angle, 0];
      const wall = new THREE.Group();
      room.add(wall);
      if (side === 0) {
        for (const x of [-1.08, 1.08]) mesh(wall, new THREE.BoxGeometry(1.06, 3.12, 0.24), wood, [x, 1.57, cz], rotation);
        mesh(wall, new THREE.BoxGeometry(1.42, 0.52, 0.24), wood, [0, 2.87, cz], rotation);
      } else {
        mesh(wall, new THREE.BoxGeometry(sideLength, 3.12, 0.24), wood, [cx, 1.57, cz], rotation);
      }
      if (side !== 0) {
        mesh(wall, new THREE.BoxGeometry(0.92, 1.12, 0.045), warmGlass, [cx * 0.95, 1.85, cz * 0.95], rotation);
      }
      mesh(wall, new THREE.BoxGeometry(0.14, 3.0, 0.28), trim,
        [cx - Math.cos(angle) * 1.44, 1.57, cz + Math.sin(angle) * 1.44], rotation);
      mesh(wall, new THREE.BoxGeometry(0.14, 3.0, 0.28), trim,
        [cx + Math.cos(angle) * 1.44, 1.57, cz - Math.sin(angle) * 1.44], rotation);
    }
    for (let beam = -2; beam <= 2; beam++) {
      mesh(room, new THREE.BoxGeometry(0.14, 0.18, 7.7), trim, [beam * 1.36, 3.08, 0]);
    }
    const roomGlow = new THREE.PointLight('#ffd29a', 1.15, 11, 1.4);
    roomGlow.position.set(0, 2.8, 0.1);
    room.add(roomGlow);

    const telescopeRoot = new THREE.Group();
    telescopeRoot.position.set(0, 0, 0);
    room.add(telescopeRoot);
    const telescope = addTelescope(telescopeRoot, [0, 0, 0], 1.08);
    telescopeRoot.visible = false;
    const telescopeHit = new THREE.Group();
    telescopeHit.position.set(0, 0, 0);
    telescopeHit.userData.kind = 'observatory-telescope';
    telescopeHit.userData.target = new THREE.Vector3(0, 0, 0);
    mesh(telescopeHit, new THREE.SphereGeometry(1.35, 12, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }), [0, 1, 0]);
    room.add(telescopeHit);
    interactive.push(telescopeHit);

    const hatchButton = new THREE.Group();
    hatchButton.position.set(1.28, 1.62, -3.72);
    hatchButton.userData.kind = 'observatory-hatch';
    room.add(hatchButton);
    mesh(hatchButton, new THREE.BoxGeometry(1.02, 0.66, 0.1), mat('#3c3028', { roughness: 0.82 }), [0, 0, 0]);
    mesh(hatchButton, new THREE.BoxGeometry(0.9, 0.54, 0.035), mat('#84623c', { metalness: 0.48, roughness: 0.52 }), [0, 0, 0.063]);
    const switchCanvas = document.createElement('canvas');
    switchCanvas.width = 640;
    switchCanvas.height = 240;
    const switchContext = switchCanvas.getContext('2d');
    const switchTexture = new THREE.CanvasTexture(switchCanvas);
    switchTexture.colorSpace = THREE.SRGBColorSpace;
    const drawHatchLabel = (open) => {
      switchContext.clearRect(0, 0, switchCanvas.width, switchCanvas.height);
      switchContext.fillStyle = '#33271e';
      switchContext.fillRect(0, 0, switchCanvas.width, switchCanvas.height);
      switchContext.textAlign = 'center';
      switchContext.textBaseline = 'middle';
      switchContext.fillStyle = '#f4dfb7';
      switchContext.font = '700 43px Georgia, serif';
      switchContext.fillText(open ? 'ESCOTILHA ABERTA' : 'ABRIR ESCOTILHA', 320, 86);
      switchContext.fillStyle = '#d9ac67';
      switchContext.font = '30px Arial, sans-serif';
      switchContext.fillText(open ? 'TELHADO EM MOVIMENTO' : 'LIBERTAR O TELESCOPIO', 320, 166);
      switchTexture.needsUpdate = true;
    };
    drawHatchLabel(false);
    const hatchLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.31), new THREE.MeshBasicMaterial({ map: switchTexture }));
    hatchLabel.position.set(0, 0, 0.084);
    hatchButton.add(hatchLabel);
    hatchButton.userData.setOpen = drawHatchLabel;
    const switchFace = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.07), mat('#bd573b', { emissive: '#6f291c', emissiveIntensity: 0.38, roughness: 0.48 }));
    switchFace.position.set(0, -0.23, 0.12);
    hatchButton.add(switchFace);
    const hatchHit = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.84, 0.22),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    hatchButton.add(hatchHit);
    interactive.push(hatchButton);
    const hatchAnimation = {
      progress: 0,
      target: 0,
      setOpen(open) { this.target = open ? 1 : 0; },
      update(delta) {
        this.progress = THREE.MathUtils.damp(this.progress, this.target, 2.15, delta);
        const eased = this.progress * this.progress * (3 - 2 * this.progress);
        telescopeRoot.visible = this.progress > 0.012;
        telescopeRoot.scale.setScalar(1.08 * (0.54 + eased * 1.02));
        telescopeRoot.position.y = eased * 0.58;
      }
    };

    const returnPad = new THREE.Group();
    returnPad.position.set(2.62, 0, 1.25);
    const landingMaterial = mat('#80583b', { roughness: 0.92 });
    mesh(returnPad, new THREE.BoxGeometry(1.24, 0.08, 1.3), landingMaterial, [0, 0.04, 0]);
    const frameMaterial = mat('#bd9652', { metalness: 0.68, roughness: 0.36 });
    for (const x of [-0.66, 0.66]) mesh(returnPad, new THREE.BoxGeometry(0.08, 0.7, 0.08), frameMaterial, [x, 0.37, 0]);
    mesh(returnPad, new THREE.BoxGeometry(1.4, 0.08, 0.08), frameMaterial, [0, 0.72, 0]);
    room.add(returnPad);
    const stairsDownHit = new THREE.Group();
    stairsDownHit.position.set(2.62, 0, 1.25);
    stairsDownHit.userData.kind = 'observatory-stairs-down';
    stairsDownHit.userData.target = new THREE.Vector3(2.62, 0, 1.25);
    const returnHitVolume = mesh(stairsDownHit, new THREE.BoxGeometry(1.55, 2.2, 1.7), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }), [0, 1.05, 0]);
    returnHitVolume.castShadow = false;
    returnHitVolume.receiveShadow = false;
    room.add(stairsDownHit);
    interactive.push(stairsDownHit);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 128;
    const labelContext = labelCanvas.getContext('2d');
    labelContext.fillStyle = 'rgba(27, 21, 17, .86)';
    labelContext.beginPath();
    labelContext.roundRect(16, 16, 480, 96, 28);
    labelContext.fill();
    labelContext.fillStyle = '#fff0d3';
    labelContext.font = '600 45px Georgia, serif';
    labelContext.textAlign = 'center';
    labelContext.textBaseline = 'middle';
    labelContext.fillText('↓  RÉS-DO-CHÃO', 256, 65);
    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    const returnLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture, transparent: true, depthTest: false }));
    returnLabel.position.set(2.62, 1.55, 1.25);
    returnLabel.scale.set(1.35, 0.34, 1);
    room.add(returnLabel);
    return { room, telescope, telescopeHit, stairsDownHit, hatch: hatchButton, hatchAnimation };
  }
  function buildSol(interior, interactive) {
    const sol = new THREE.Group();
    sol.name = 'Sol';
    sol.userData.kind = 'observatory-sol';
    sol.position.set(-1.48, 0, 0.68);
    interior.add(sol);
    const petTarget = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide
    }));
    petTarget.position.set(0, 0.44, 0.04);
    petTarget.scale.set(0.63, 0.55, 0.88);
    sol.add(petTarget);
    const home = new THREE.Group();
    home.position.copy(sol.position);
    interior.add(home);

    const rugShape = new THREE.Shape();
    rugShape.moveTo(-1.12, -0.88);
    rugShape.lineTo(1.12, -0.88);
    rugShape.quadraticCurveTo(1.27, -0.88, 1.27, -0.73);
    rugShape.lineTo(1.27, 0.73);
    rugShape.quadraticCurveTo(1.27, 0.88, 1.12, 0.88);
    rugShape.lineTo(-1.12, 0.88);
    rugShape.quadraticCurveTo(-1.27, 0.88, -1.27, 0.73);
    rugShape.lineTo(-1.27, -0.73);
    rugShape.quadraticCurveTo(-1.27, -0.88, -1.12, -0.88);
    mesh(home, new THREE.ShapeGeometry(rugShape, 10), mat('#8e252b', { roughness: 1 }),
      [0, 0.018, 0], [-Math.PI / 2, 0, 0]);
    const rugBorder = new THREE.Shape();
    rugBorder.moveTo(-1.05, -0.79);
    rugBorder.lineTo(1.05, -0.79);
    rugBorder.quadraticCurveTo(1.15, -0.79, 1.15, -0.68);
    rugBorder.lineTo(1.15, 0.68);
    rugBorder.quadraticCurveTo(1.15, 0.79, 1.05, 0.79);
    rugBorder.lineTo(-1.05, 0.79);
    rugBorder.quadraticCurveTo(-1.15, 0.79, -1.15, 0.68);
    rugBorder.lineTo(-1.15, -0.68);
    rugBorder.quadraticCurveTo(-1.15, -0.79, -1.05, -0.79);
    mesh(home, new THREE.ShapeGeometry(rugBorder, 10), mat('#c55a51', { roughness: 1 }),
      [0, 0.022, 0], [-Math.PI / 2, 0, 0]);
    mesh(home, new THREE.SphereGeometry(1, 24, 16), mat('#b94b42', { roughness: 0.98 }),
      [0, 0.16, -0.06], [0, 0, 0], [0.59, 0.16, 0.48]);
    mesh(home, new THREE.SphereGeometry(1, 24, 16), mat('#cb6458', { roughness: 0.98 }),
      [0, 0.19, -0.06], [0, 0, 0], [0.5, 0.12, 0.4]);

    const bowl = new THREE.Group();
    bowl.position.set(0.82, 0.04, 0.38);
    home.add(bowl);
    const bowlCream = mat('#f3e5cb', { roughness: 0.7 });
    const bowlRed = mat('#8e252b', { roughness: 0.55 });
    const bowlProfile = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.16, 0.02), new THREE.Vector2(0.25, 0.07),
      new THREE.Vector2(0.3, 0.2), new THREE.Vector2(0.26, 0.2), new THREE.Vector2(0.22, 0.1),
      new THREE.Vector2(0.15, 0.06), new THREE.Vector2(0, 0.055)
    ];
    bowl.add(new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 24), bowlCream));
    const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 24), bowlRed);
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.position.y = 0.19;
    bowl.add(bowlRim);
    for (let piece = 0; piece < 7; piece++) {
      mesh(bowl, new THREE.SphereGeometry(0.045, 8, 6), mat('#9c6837', { roughness: 1 }),
        [Math.cos(piece * 2.4) * 0.13, 0.12 + (piece % 2) * 0.012, Math.sin(piece * 2.4) * 0.13],
        [0, piece, 0], [1.2, 0.62, 0.84]);
    }
    const bowlLabelCanvas = document.createElement('canvas');
    bowlLabelCanvas.width = 256;
    bowlLabelCanvas.height = 96;
    const bowlLabelContext = bowlLabelCanvas.getContext('2d');
    bowlLabelContext.fillStyle = '#f3e5cb';
    bowlLabelContext.beginPath();
    bowlLabelContext.roundRect(8, 8, 240, 80, 24);
    bowlLabelContext.fill();
    bowlLabelContext.font = '700 58px Georgia, serif';
    bowlLabelContext.textAlign = 'center';
    bowlLabelContext.textBaseline = 'middle';
    bowlLabelContext.fillStyle = '#8e252b';
    bowlLabelContext.fillText('Sol', 128, 48);
    const bowlLabelTexture = new THREE.CanvasTexture(bowlLabelCanvas);
    bowlLabelTexture.colorSpace = THREE.SRGBColorSpace;
    mesh(bowl, new THREE.BoxGeometry(0.48, 0.19, 0.05), bowlCream, [0, 0.105, 0.29]);
    const bowlLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.15), new THREE.MeshBasicMaterial({ map: bowlLabelTexture, transparent: true, side: THREE.DoubleSide }));
    bowlLabel.position.set(0, 0.105, 0.318);
    bowl.add(bowlLabel);

    const gait = new THREE.Group();
    sol.add(gait);

    const caramel = mat('#c68a49', { roughness: 0.9 });
    const caramelLight = mat('#dfa965', { roughness: 0.9 });
    const cream = mat('#f0dfc5', { roughness: 0.94 });
    const earBrown = mat('#895532', { roughness: 0.96 });
    const eye = mat('#211913', { roughness: 0.28 });
    const nose = mat('#292321', { roughness: 0.3 });
    const collar = mat('#9e3f40', { roughness: 0.63 });
    const fur = new THREE.SphereGeometry(1, 18, 14);
    const part = (parent, material, position, scale, rotation = [0, 0, 0]) => {
      return mesh(parent, fur, material, position, rotation, scale);
    };

    part(gait, caramel, [0, 0.43, -0.02], [0.34, 0.32, 0.56]);
    part(gait, caramelLight, [0, 0.48, 0.31], [0.3, 0.32, 0.35]);
    part(gait, cream, [0, 0.39, 0.53], [0.22, 0.3, 0.18]);
    const head = new THREE.Group();
    head.position.set(0, 0.76, 0.48);
    gait.add(head);
    part(head, caramelLight, [0, 0, 0], [0.3, 0.29, 0.29]);
    part(head, cream, [0, -0.105, 0.215], [0.2, 0.135, 0.2]);
    part(head, cream, [0, -0.19, 0.19], [0.13, 0.07, 0.14]);
    part(head, nose, [0, -0.06, 0.397], [0.09, 0.062, 0.07]);
    for (const side of [-1, 1]) {
      const ear = part(head, earBrown, [side * 0.255, -0.07, -0.045], [0.115, 0.22, 0.1], [0, 0, side * -0.24]);
      ear.rotation.x = -0.14;
      part(head, eye, [side * 0.135, 0.055, 0.248], [0.035, 0.045, 0.025]);
      part(head, cream, [side * 0.105, -0.115, 0.34], [0.055, 0.025, 0.023]);
    }
    const collarBand = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.035, 8, 24), collar);
    collarBand.position.set(0, 0.57, 0.35);
    collarBand.rotation.x = Math.PI / 2;
    gait.add(collarBand);
    part(gait, mat('#d5b36c', { metalness: 0.42, roughness: 0.4 }), [0, 0.49, 0.57], [0.045, 0.065, 0.025]);

    const legs = [];
    for (const z of [-0.38, 0.34]) {
      for (const x of [-0.22, 0.22]) {
        const leg = new THREE.Group();
        leg.position.set(x, z < 0 ? 0.39 : 0.35, z);
        gait.add(leg);
        part(leg, caramel, [0, -0.13, 0], [0.105, 0.21, 0.11]);
        part(leg, caramelLight, [0, -0.29, 0.035], [0.12, 0.075, 0.15]);
        legs.push(leg);
      }
    }
    const tail = new THREE.Group();
    tail.position.set(0, 0.61, -0.52);
    gait.add(tail);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.1, -0.1),
      new THREE.Vector3(0, 0.25, -0.18), new THREE.Vector3(0, 0.32, -0.3)
    ]);
    tail.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.075, 8, false), caramelLight));
    part(tail, caramel, [0, 0.31, -0.3], [0.08, 0.09, 0.11]);

    sol.userData.motion = { gait, head, legs, tail, clock: 0, mode: 'rest', timer: 1.2, destination: null, yaw: 0, petTimer: 0 };
    sol.userData.pet = () => {
      const motion = sol.userData.motion;
      motion.petTimer = 2.6;
      motion.mode = 'rest';
      motion.destination = null;
      motion.timer = 2.8;
    };
    interactive.push(sol);
    return sol;
  }

  // Sol wanders the ground floor without blocking the visitor's movement.
  function updateSol(sol, delta, player, navigation) {
    const motion = sol?.userData.motion;
    if (!motion) return;
    motion.clock += delta;
    motion.timer -= delta;
    motion.petTimer = Math.max(0, motion.petTimer - delta);
    const validSpot = (x, z) => Math.hypot(x, z) < 3.42
      && Math.abs(x) + Math.abs(z) < 5.05
      && !navigation.isStair(x, z)
      && Math.hypot(x - 1.2, z + 1.55) > 1.0
      && Math.hypot(x + 1.6, z + 1.7) > 0.92;
    if (motion.petTimer > 0) {
      motion.mode = 'rest';
      motion.destination = null;
    } else if (motion.mode === 'rest' && motion.timer <= 0) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const x = THREE.MathUtils.randFloat(-3.05, 3.05);
        const z = THREE.MathUtils.randFloat(-2.95, 2.85);
        if (validSpot(x, z)) {
          motion.destination = { x, z };
          motion.mode = 'walk';
          motion.timer = 1.6 + Math.random() * 2.8;
          break;
        }
      }
      if (motion.mode === 'rest') motion.timer = 1.2;
    }
    if (motion.mode === 'walk' && motion.destination) {
      const dx = motion.destination.x - sol.position.x;
      const dz = motion.destination.z - sol.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.12 || motion.timer <= 0) {
        motion.mode = 'rest';
        motion.destination = null;
        motion.timer = 1.2 + Math.random() * 2.4;
      } else {
        const step = Math.min(distance, 0.68 * delta);
        const nextX = sol.position.x + dx / distance * step;
        const nextZ = sol.position.z + dz / distance * step;
        if (!validSpot(nextX, nextZ)) {
          motion.mode = 'rest';
          motion.destination = null;
          motion.timer = 0.6;
        } else {
          sol.position.x = nextX;
          sol.position.z = nextZ;
          motion.yaw = Math.atan2(dx, dz);
          const turn = Math.atan2(Math.sin(motion.yaw - sol.rotation.y), Math.cos(motion.yaw - sol.rotation.y));
          sol.rotation.y += turn * (1 - Math.exp(-5 * delta));
        }
      }
    }
    const walking = motion.mode === 'walk';
    const speed = walking ? 8 : 1.7;
    motion.gait.position.y = walking ? Math.abs(Math.sin(motion.clock * speed)) * 0.025 : Math.sin(motion.clock * speed) * 0.008;
    motion.legs.forEach((leg, index) => {
      const target = walking ? Math.sin(motion.clock * speed + (index % 2) * Math.PI) * 0.42 : 0;
      leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, walking ? 12 : 7, delta);
    });
    const beingPetted = motion.petTimer > 0;
    motion.head.rotation.x = THREE.MathUtils.damp(motion.head.rotation.x, beingPetted ? -0.2 : walking ? 0 : -0.035, 3, delta);
    motion.head.rotation.z = THREE.MathUtils.damp(motion.head.rotation.z, beingPetted ? Math.sin(motion.clock * 7) * 0.055 : 0, 5, delta);
    motion.gait.rotation.z = THREE.MathUtils.damp(motion.gait.rotation.z, beingPetted ? Math.sin(motion.clock * 7) * 0.035 : 0, 5, delta);
    motion.tail.rotation.x = Math.sin(motion.clock * (beingPetted ? 19 : walking ? 7 : 3.8)) * (beingPetted ? 0.42 : walking ? 0.2 : 0.12);
    motion.tail.rotation.y = THREE.MathUtils.damp(motion.tail.rotation.y, beingPetted ? Math.sin(motion.clock * 18) * 0.52 : 0, beingPetted ? 12 : 4, delta);
  }

  function buildLauraNpc(room, interactive) {
    const root = new THREE.Group();
    root.name = 'Laura - NPC';
    root.position.set(1.2, 0, -1.55);
    root.userData.kind = 'laura-npc';
    room.add(root);

    const frame = mat('#805638', { roughness: 0.84 });
    const frameDark = mat('#553a28', { roughness: 0.88 });
    const cane = mat('#bda17b', { roughness: 0.96 });
    const chair = new THREE.Group();
    root.add(chair);

    for (const x of [-0.48, 0.48]) {
      const runner = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.24, -0.78), new THREE.Vector3(x, 0.13, -0.56),
        new THREE.Vector3(x, 0.075, -0.18), new THREE.Vector3(x, 0.075, 0.2),
        new THREE.Vector3(x, 0.13, 0.56), new THREE.Vector3(x, 0.24, 0.76)
      ]);
      chair.add(new THREE.Mesh(new THREE.TubeGeometry(runner, 30, 0.055, 9, false), frameDark));
      mesh(chair, new THREE.BoxGeometry(0.075, 0.66, 0.075), frame, [x, 0.41, -0.24], [0.08, 0, 0]);
      mesh(chair, new THREE.BoxGeometry(0.075, 0.62, 0.075), frame, [x, 0.4, 0.22], [-0.08, 0, 0]);
      mesh(chair, new THREE.BoxGeometry(0.075, 0.92, 0.075), frame, [x, 1.07, -0.43], [-0.32, 0, 0]);
      mesh(chair, new THREE.BoxGeometry(0.07, 0.075, 0.62), frame, [x, 0.99, -0.13]);
    }
    for (const z of [-0.25, 0.23]) mesh(chair, new THREE.BoxGeometry(0.96, 0.065, 0.065), frame, [0, 0.65, z]);
    mesh(chair, new THREE.BoxGeometry(0.84, 0.09, 0.62), frameDark, [0, 0.65, -0.01]);
    mesh(chair, new THREE.BoxGeometry(0.77, 0.025, 0.55), cane, [0, 0.705, -0.01]);
    for (let strip = -4; strip <= 4; strip++) {
      mesh(chair, new THREE.BoxGeometry(0.012, 0.012, 0.53), frame, [strip * 0.085, 0.721, -0.01]);
      mesh(chair, new THREE.BoxGeometry(0.75, 0.012, 0.012), frame, [0, 0.722, strip * 0.067 - 0.01]);
    }
    mesh(chair, new THREE.BoxGeometry(0.74, 0.83, 0.035), cane, [0, 1.12, -0.41], [-0.32, 0, 0]);
    for (const x of [-0.4, 0.4]) {
      mesh(chair, new THREE.BoxGeometry(0.075, 0.94, 0.075), frame, [x, 1.1, -0.4], [-0.32, 0, 0]);
      mesh(chair, new THREE.BoxGeometry(0.075, 0.8, 0.02), frameDark, [x * 0.91, 1.11, -0.365], [-0.32, 0, 0]);
    }
    for (let row = 0; row < 9; row++) {
      const y = 0.79 + row * 0.08;
      mesh(chair, new THREE.BoxGeometry(0.68, 0.012, 0.012), frame, [0, y, -0.41 - (y - 1.12) * 0.32], [-0.32, 0, 0]);
    }
    for (let column = -4; column <= 4; column++) {
      mesh(chair, new THREE.BoxGeometry(0.012, 0.78, 0.012), frame, [column * 0.075, 1.12, -0.41], [-0.32, 0, 0]);
    }
    for (const x of [-0.48, 0.48]) {
      for (const z of [-0.22, 0.24]) {
        mesh(chair, new THREE.BoxGeometry(0.065, 0.34, 0.065), frame, [x, 0.81, z], [z < 0 ? 0.08 : -0.08, 0, 0]);
      }
      mesh(chair, new THREE.BoxGeometry(0.085, 0.075, 0.68), frame, [x, 1.01, -0.02]);
      mesh(chair, new THREE.SphereGeometry(0.055, 12, 8), frame, [x, 1.05, 0.28], [0, 0, 0], [1, 0.7, 1]);
    }

    const avatar = buildGirlAvatar();
    root.add(avatar);
    // Cabeça maior e corpo compacto aproximam a silhueta do boneco de referência.
    avatar.userData.animation.head.scale.set(1.45, 1.14, 1.22);
    avatar.userData.animation.seated = true;
    avatar.userData.animation.legs.forEach((leg) => { leg.rotation.x = -1.02; });
    avatar.userData.animation.armPivots.forEach((arm, index) => {
      const side = index === 0 ? -1 : 1;
      arm.rotation.x = -0.82;
      arm.rotation.z = -side * 0.2;
    });
    avatar.userData.animation.head.rotation.x = 0.14;

    const book = new THREE.Group();
    book.position.set(0, 0.7, 0.35);
    book.rotation.x = 0.34;
    avatar.userData.animation.animationRoot.add(book);
    const bookCover = mat('#79323b', { roughness: 0.88 });
    const makeBookPage = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 448;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff8e9';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = '#ddc9a8';
      context.lineWidth = 5;
      context.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      return mat('#ffffff', { map: texture, roughness: 0.95, side: THREE.DoubleSide });
    };
    const pageMaterials = [makeBookPage(), makeBookPage()];
    mesh(book, new THREE.BoxGeometry(0.04, 0.31, 0.032), mat('#63252f', { roughness: 0.84 }), [0, -0.03, 0.04]);
    for (const side of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.position.x = side * 0.012;
      leaf.rotation.y = Math.PI + side * 0.12;
      book.add(leaf);
      mesh(leaf, new THREE.BoxGeometry(0.36, 0.35, 0.025), bookCover, [side * 0.18, 0, -0.035]);
      mesh(leaf, new THREE.BoxGeometry(0.35, 0.34, 0.018), mat('#f3e7d2', { roughness: 0.94 }), [side * 0.18, 0.1, -0.006]);
      const page = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.34), pageMaterials[side < 0 ? 0 : 1]);
      page.position.set(side * 0.18, 0.1, 0.004);
      leaf.add(page);
    }

    const coverCanvas = document.createElement('canvas');
    coverCanvas.width = 768;
    coverCanvas.height = 384;
    const coverContext = coverCanvas.getContext('2d');
    coverContext.fillStyle = '#79323b';
    coverContext.fillRect(0, 0, coverCanvas.width, coverCanvas.height);
    coverContext.strokeStyle = '#d9b677';
    coverContext.lineWidth = 8;
    coverContext.strokeRect(18, 18, coverCanvas.width - 36, coverCanvas.height - 36);
    const coverTexture = new THREE.CanvasTexture(coverCanvas);
    coverTexture.colorSpace = THREE.SRGBColorSpace;
    const coverTitleCanvas = document.createElement('canvas');
    coverTitleCanvas.width = 768;
    coverTitleCanvas.height = 384;
    const coverTitleContext = coverTitleCanvas.getContext('2d');
    coverTitleContext.textAlign = 'center';
    coverTitleContext.textBaseline = 'middle';
    coverTitleContext.fillStyle = '#f2d89e';
    coverTitleContext.font = '700 68px Georgia, serif';
    coverTitleContext.fillText('2003', 384, 140);
    coverTitleContext.font = '700 58px Georgia, serif';
    coverTitleContext.fillText('Nomes de Bebés', 384, 244);
    const coverTitleTexture = new THREE.CanvasTexture(coverTitleCanvas);
    coverTitleTexture.colorSpace = THREE.SRGBColorSpace;
    for (const side of [-1, 1]) {
      const coverLeaf = new THREE.Group();
      coverLeaf.position.x = side * 0.012;
      coverLeaf.rotation.y = side * 0.08;
      book.add(coverLeaf);
      mesh(coverLeaf, new THREE.BoxGeometry(0.36, 0.31, 0.025), bookCover, [side * 0.18, -0.03, 0.04]);
      if (side > 0) {
        const coverFace = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.30), new THREE.MeshBasicMaterial({ map: coverTexture, side: THREE.DoubleSide }));
        coverFace.position.set(side * 0.18, -0.03, 0.058);
        coverLeaf.add(coverFace);
      }
    }
    mesh(book, new THREE.BoxGeometry(0.76, 0.38, 0.025), bookCover, [0, 0.02, 0.128]);
    const visibleCover = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.36),
      new THREE.MeshBasicMaterial({ map: coverTexture, side: THREE.DoubleSide })
    );
    visibleCover.position.set(0, 0.02, 0.144);
    book.add(visibleCover);
    const coverTitle = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.33),
      new THREE.MeshBasicMaterial({ map: coverTitleTexture, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    );
    coverTitle.position.set(0, 0.02, 0.148);
    coverTitle.visible = false;
    book.add(coverTitle);

    const target = new THREE.Mesh(new THREE.BoxGeometry(1.28, 2.45, 1.25),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    target.position.set(0, 1.16, 0.02);
    root.add(target);
    interactive.push(root);
    root.userData.motion = { clock: 0 };
    return { root, avatar, bookTitle: coverTitle };
  }

  function updateLauraNpc(npc, delta, crouching = false) {
    if (!npc?.root) return;
    if (npc.bookTitle) npc.bookTitle.visible = Boolean(crouching);
    const motion = npc.root.userData.motion;
    motion.clock += delta;
    npc.root.rotation.x = Math.sin(motion.clock * 1.15) * 0.026;
    npc.root.position.y = Math.sin(motion.clock * 1.15 + 0.4) * 0.009;
    updateAvatar(npc.avatar, delta, false);
  }

  function buildGirlAvatar(appearance = {}) {
    const girl = new THREE.Group();
    const animationRoot = new THREE.Group();
    girl.add(animationRoot);
    girl.userData.name = appearance.name || 'Laura';
    const skin = mat(appearance.skin || '#efbd9d', { roughness: 0.84 });
    const hair = mat(appearance.hair || '#b84d2e', { roughness: 0.94 });
    const deepHair = mat(appearance.hairShadow || '#6e2d20', { roughness: 0.96 });
    const hairHighlight = mat(appearance.hairHighlight || '#df7950', { roughness: 0.94 });
    const hairStyle = appearance.hairStyle || 'laura';
    const white = mat(appearance.shirtColor || '#f5f2ea', { roughness: 0.82 });
    const eyeOutline = mat('#1a1412', { roughness: 0.54 });
    const frecklePoints = [
      [-0.245, -0.105, 0.285], [-0.205, -0.145, 0.306], [-0.16, -0.105, 0.325],
      [-0.125, -0.17, 0.337], [-0.08, -0.125, 0.35], [-0.045, -0.16, 0.356],
      [0, -0.13, 0.359], [0.045, -0.16, 0.356], [0.09, -0.125, 0.348],
      [0.13, -0.17, 0.334], [0.17, -0.11, 0.32], [0.21, -0.145, 0.303],
      [0.245, -0.105, 0.285], [-0.22, -0.205, 0.285], [-0.16, -0.225, 0.31],
      [-0.095, -0.205, 0.337], [0.095, -0.205, 0.337], [0.16, -0.225, 0.31],
      [0.22, -0.205, 0.285], [-0.29, -0.16, 0.25], [0.29, -0.16, 0.25]
    ];
    const faceGeometry = makeFaceGeometry();
    const showFreckles = appearance.freckles ?? (!appearance.name || appearance.name === 'Laura');
    const faceMaterial = makeFaceMaterial(faceGeometry, skin, showFreckles ? frecklePoints : []);
    const bottomStyle = appearance.bottomStyle || 'plaid';
    let pants;
    if (bottomStyle === 'plaid') {
      const pantsTextureCanvas = document.createElement('canvas');
      pantsTextureCanvas.width = pantsTextureCanvas.height = 256;
      const ctx = pantsTextureCanvas.getContext('2d');
      ctx.fillStyle = '#a72e3b'; ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          ctx.fillStyle = ((x + y) / 64) % 2 ? 'rgba(224,83,83,.48)' : 'rgba(78,14,30,.24)';
          ctx.fillRect(x, y, 64, 64);
        }
      }
      for (let i = 0; i <= 256; i += 32) {
        ctx.fillStyle = 'rgba(70,13,27,.56)'; ctx.fillRect(i, 0, 7, 256); ctx.fillRect(0, i, 256, 7);
        ctx.fillStyle = 'rgba(255,231,211,.9)'; ctx.fillRect(i + 11, 0, 3, 256); ctx.fillRect(0, i + 11, 256, 3);
        ctx.fillStyle = 'rgba(255,231,211,.48)'; ctx.fillRect(i + 16, 0, 1, 256); ctx.fillRect(0, i + 16, 256, 1);
      }
      const pantsTexture = new THREE.CanvasTexture(pantsTextureCanvas);
      pantsTexture.colorSpace = THREE.SRGBColorSpace;
      pantsTexture.wrapS = pantsTexture.wrapT = THREE.RepeatWrapping;
      pantsTexture.repeat.set(2, 2);
      pants = mat('#ffffff', { map: pantsTexture, roughness: 0.95 });
    } else {
      pants = mat(appearance.bottomColor || '#1d2431', { roughness: 0.95 });
    }
    let dressFabric = null;
    if (bottomStyle === 'dress') {
      const dressCanvas = document.createElement('canvas');
      dressCanvas.width = dressCanvas.height = 256;
      const context = dressCanvas.getContext('2d');
      context.fillStyle = '#b94f32';
      context.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          context.save();
          context.translate(x + 32, y + 32);
          context.rotate(((x + y) / 64 % 2 ? 1 : -1) * 0.16);
          context.fillStyle = '#f2e4cf';
          context.strokeStyle = '#6e3428';
          context.lineWidth = 2;
          for (let petal = 0; petal < 5; petal++) {
            context.save();
            context.rotate(petal * Math.PI * 2 / 5);
            context.beginPath();
            context.ellipse(0, -13, 5, 12, 0, 0, Math.PI * 2);
            context.fill();
            context.stroke();
            context.restore();
          }
          context.fillStyle = '#d5844e';
          context.beginPath();
          context.arc(0, 0, 4, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = '#f4dfc4';
          for (const side of [-1, 1]) {
            context.beginPath();
            context.ellipse(side * 20, 15, 5, 12, side * 0.72, 0, Math.PI * 2);
            context.fill();
            context.stroke();
          }
          context.restore();
        }
      }
      const dressTexture = new THREE.CanvasTexture(dressCanvas);
      dressTexture.colorSpace = THREE.SRGBColorSpace;
      dressTexture.wrapS = dressTexture.wrapT = THREE.RepeatWrapping;
      dressTexture.repeat.set(2, 2);
      dressFabric = mat('#ffffff', { map: dressTexture, roughness: 0.95 });
    }
    const footwear = appearance.footwear || 'bare';
    const footwearMaterial = mat(appearance.footwearColor || '#171719', { roughness: 0.86 });

    // T-shirt branca larga, combinada com as mesmas calças axadrezadas e pés nus.
    const garment = dressFabric || white;
    const shirtBody = mesh(animationRoot, new THREE.CylinderGeometry(0.3, 0.49, 0.62, 20, 1, true), garment, [0, 1.0, 0]);
    shirtBody.scale.set(0.98, 0.82, 0.96);
    const pajamaWaist = mesh(animationRoot, new THREE.CylinderGeometry(0.34, 0.36, 0.19, 16), dressFabric || pants, [0, 0.67, 0]);
    pajamaWaist.scale.set(0.9, 0.82, 0.9);
    if (dressFabric) {
      mesh(animationRoot, new THREE.CylinderGeometry(0.32, 0.52, 0.62, 20), dressFabric, [0, 0.36, 0]);
    }
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.17, 0.62, 0);
      animationRoot.add(leg);
      if (bottomStyle === 'denim-shorts') {
        mesh(leg, new THREE.CylinderGeometry(0.18, 0.16, 0.29, 12), pants, [0, -0.055, 0]);
        mesh(leg, new THREE.CylinderGeometry(0.115, 0.105, 0.44, 12), skin, [0, -0.3, 0]);
      } else if (bottomStyle === 'dress') {
        mesh(leg, new THREE.CylinderGeometry(0.115, 0.105, 0.44, 12), skin, [0, -0.3, 0]);
      } else {
        mesh(leg, new THREE.CylinderGeometry(0.18, 0.15, 0.44, 12), pants, [0, -0.23, 0]);
        mesh(leg, new THREE.SphereGeometry(0.17, 12, 9), pants, [0, -0.41, 0], [0, 0, 0], [0.96, 1, 1.08]);
      }
      if (footwear === 'bare') {
        mesh(leg, new THREE.SphereGeometry(0.18, 14, 10), skin, [0, -0.49, 0.1], [0, 0, 0], [0.92, 0.42, 1.42]);
      } else if (footwear === 'pink-high-boots') {
        mesh(leg, new THREE.CylinderGeometry(0.14, 0.16, 0.56, 12), footwearMaterial, [0, -0.32, 0]);
        mesh(leg, new THREE.SphereGeometry(0.18, 14, 10), footwearMaterial, [0, -0.49, 0.11], [0, 0, 0], [0.88, 0.45, 1.35]);
        mesh(leg, new THREE.TorusGeometry(0.13, 0.018, 6, 14), footwearMaterial, [0, -0.055, 0], [Math.PI / 2, 0, 0]);
      } else {
        mesh(leg, new THREE.SphereGeometry(0.18, 14, 10), footwearMaterial, [0, -0.49, 0.11], [0, 0, 0], [0.92, 0.48, 1.35]);
        mesh(leg, new THREE.BoxGeometry(0.27, 0.045, 0.34), mat('#303034'), [0, -0.55, 0.12]);
        if (appearance.footwearAccent) {
          mesh(leg, new THREE.BoxGeometry(0.18, 0.018, 0.022), mat(appearance.footwearAccent), [0, -0.49, 0.225]);
        }
      }
      leg.scale.set(0.98, 0.78, 0.96);
      leg.userData.pivot = leg;
    }
    const armPivots = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.38, 1.25, 0.12);
      animationRoot.add(arm);
      mesh(arm, new THREE.CylinderGeometry(0.15, 0.16, 0.46, 12), garment, [side * 0.045, -0.21, 0], [0, 0, side * -0.08]);
      mesh(arm, new THREE.SphereGeometry(0.15, 12, 10), skin, [side * 0.06, -0.45, 0.02]);
      arm.scale.set(0.96, 0.9, 0.96);
      armPivots.push(arm);
    }
    const head = new THREE.Group();
    head.position.set(0, 1.63, 0.02);
    animationRoot.add(head);
    mesh(head, faceGeometry, faceMaterial, [0, 0, 0]);
    const hairCapBoundary = hairStyle === 'short-crop' ? 0.52 : hairStyle === 'short-fringe' ? 0.48 : 0.436;
    const hairCapCompression = hairStyle === 'short-crop' ? 0.7 : hairStyle === 'short-fringe' ? 0.62 : 0.45;
    const hairCapGeometry = new THREE.SphereGeometry(0.47, 48, 36);
    const capPositions = hairCapGeometry.attributes.position;
    for (let index = 0; index < capPositions.count; index++) {
      const normalizedY = capPositions.getY(index) / 0.47;
      if (normalizedY > hairCapBoundary) {
        capPositions.setY(index, (hairCapBoundary + (normalizedY - hairCapBoundary) * hairCapCompression) * 0.47);
      }
    }
    capPositions.needsUpdate = true;
    hairCapGeometry.computeVertexNormals();
    mesh(head, hairCapGeometry, hair, [0, 0.23, -0.06], [0, 0, 0], [1.03, 0.78, 0.92]);
    const curlGroup = new THREE.Group();
    head.add(curlGroup);
    const backHairScaleY = hairStyle === 'wavy-bob' ? 0.58 : hairStyle === 'long-wavy' || hairStyle === 'long-straight' ? 0.65 : hairStyle === 'short-crop' ? 0.34 : hairStyle === 'short-fringe' ? 0.38 : 0.75;
    const backHairCenterY = hairStyle === 'wavy-bob' ? -0.16 : hairStyle === 'long-wavy' || hairStyle === 'long-straight' ? -0.2 : hairStyle === 'short-crop' ? -0.06 : hairStyle === 'short-fringe' ? -0.08 : -0.24;
    if (hairStyle !== 'short-crop' && hairStyle !== 'short-fringe') {
      mesh(curlGroup, new THREE.SphereGeometry(1, 40, 30), hair, [0, backHairCenterY, -0.34], [0, 0, 0], [0.5, backHairScaleY, 0.24]);
    }
    const hairSurfaceZ = (x, y) => {
      const flattenedY = (y - 0.23) / 0.3666;
      const normalizedY = flattenedY > hairCapBoundary ? hairCapBoundary + (flattenedY - hairCapBoundary) / hairCapCompression : flattenedY;
      const inside = 1 - (x / 0.4841) ** 2 - normalizedY ** 2;
      return inside > 0 ? -0.06 + 0.432 * Math.sqrt(inside) + 0.016 : 0.025;
    };
    const backHairSurfaceZ = (x, y) => {
      const inside = 1 - (x / 0.5) ** 2 - ((y - backHairCenterY) / backHairScaleY) ** 2;
      return inside > 0 ? -0.34 - 0.24 * Math.sqrt(inside) + 0.018 : -0.47;
    };
    const addHairLock = (points, radius, material, segments = 64) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const geometry = new THREE.TubeGeometry(curve, segments, radius, 10, false);
      const positions = geometry.attributes.position;
      const radialSegments = 10;
      for (let row = 0; row <= segments; row++) {
        const progress = row / segments;
        const center = curve.getPointAt(progress);
        const taper = 0.08 + 0.92 * Math.pow(Math.sin(Math.PI * progress), 0.42);
        for (let column = 0; column <= radialSegments; column++) {
          const index = row * (radialSegments + 1) + column;
          const vertex = new THREE.Vector3().fromBufferAttribute(positions, index);
          vertex.sub(center).multiplyScalar(taper).add(center);
          positions.setXYZ(index, vertex.x, vertex.y, vertex.z);
        }
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      curlGroup.add(new THREE.Mesh(geometry, material));
    };

    // Mechas sobrepostas fazem a franja parecer entrançada, como na versão original.
    if (hairStyle === 'laura') {
    for (let braid = 0; braid < 15; braid++) {
      const x = -0.39 + braid * 0.055;
      const y = 0.29 + 0.12 * (1 - (x / 0.42) ** 2);
      const z = hairSurfaceZ(x, y) + 0.027;
      const link = mesh(curlGroup, new THREE.SphereGeometry(1, 18, 14), braid % 4 === 1 ? hairHighlight : braid % 5 === 3 ? deepHair : hair, [x, y, z], [0, 0, -x * 0.62], [0.078, 0.052, 0.057]);
      link.rotation.x = -0.12;
    }
    for (let braid = 0; braid < 2; braid++) {
      const points = [];
      for (let step = 0; step <= 48; step++) {
        const progress = step / 48;
        const x = -0.38 + progress * 0.76;
        const y = 0.29 + 0.12 * (1 - (x / 0.42) ** 2) + Math.sin(progress * Math.PI * 14 + braid * Math.PI) * 0.018;
        points.push(new THREE.Vector3(x, y, hairSurfaceZ(x, y) + 0.035));
      }
      addHairLock(points, 0.019, braid === 0 ? hairHighlight : deepHair, 64);
    }


    for (let lock = 0; lock < 7; lock++) {
      const startX = -0.3 + lock * 0.1;
      const direction = lock < 3 ? -1 : 1;
      const points = [];
      for (let step = 0; step <= 40; step++) {
        const progress = step / 40;
        const x = startX + direction * progress * 0.055 + Math.sin(progress * Math.PI * 1.6 + lock) * 0.018;
        const y = 0.37 - progress * (0.16 + (lock % 3) * 0.035);
        points.push(new THREE.Vector3(x, y, hairSurfaceZ(x, y) + 0.036));
      }
      addHairLock(points, lock % 3 === 1 ? 0.031 : 0.036, lock === 2 ? hairHighlight : lock === 5 ? deepHair : hair, 56);
    }


    for (let lock = 0; lock < 9; lock++) {
      const points = [];
      const baseX = -0.4 + lock * 0.1;
      const length = 0.78 + (lock % 3) * 0.14;
      for (let step = 0; step <= 58; step++) {
        const progress = step / 58;
        const angle = progress * Math.PI * (2.1 + (lock % 2) * 0.35) + lock * 0.7;
        const x = baseX * (0.82 + progress * 0.18) + Math.sin(angle) * 0.042;
        const y = 0.29 - progress * length;
        const z = backHairSurfaceZ(x, y) + Math.cos(angle) * 0.022;
        points.push(new THREE.Vector3(x, y, z));
      }
      addHairLock(points, lock % 3 === 1 ? 0.043 : 0.05, lock === 2 || lock === 7 ? hairHighlight : lock === 5 ? deepHair : hair, 76);
    }

    for (const side of [-1, 1]) {
      mesh(head, new THREE.SphereGeometry(0.095, 14, 10), skin, [side * 0.39, -0.04, 0]);

      for (let lock = 0; lock < 4; lock++) {
        const points = [];
        const baseX = 0.335 + lock * 0.045;
        const length = [0.78, 1.02, 0.9, 1.12][lock];
        for (let step = 0; step <= 62; step++) {
          const progress = step / 62;
          const angle = progress * Math.PI * (2.35 + (lock % 2) * 0.35) + lock * 0.9;
          const x = side * (baseX + Math.sin(angle) * (0.038 + (lock % 2) * 0.009));
          const y = 0.28 - progress * length;
          const surfaceZ = hairSurfaceZ(x, y);
          const z = (y > -0.12 ? Math.max(surfaceZ + 0.045, 0.19) : 0.17) + Math.cos(angle) * 0.027;
          points.push(new THREE.Vector3(x, y, z));
        }
        addHairLock(points, lock % 2 ? 0.049 : 0.057, lock === 1 ? hairHighlight : lock === 3 ? deepHair : hair, 82);
      }
      for (let lock = 0; lock < 2; lock++) {
        const points = [];
        const baseX = side * (0.4 + lock * 0.045);
        for (let step = 0; step <= 42; step++) {
          const progress = step / 42;
          const angle = progress * Math.PI * 2.2 + lock * 1.3;
          const x = baseX + side * Math.sin(angle) * 0.027;
          const y = 0.13 - progress * (0.46 + lock * 0.1);
          const z = -0.12 + Math.cos(angle) * 0.025;
          points.push(new THREE.Vector3(x, y, z));
        }
        addHairLock(points, 0.04, lock === 0 ? hairHighlight : hair, 60);
      }
    }
    } else {
      const tipMaterial = mat(appearance.hairTipColor || '#3276c8', { roughness: 0.9 });
      const wavePoint = (side, lock, progress, length) => {
        const phase = progress * Math.PI * (2.1 + (lock % 2) * 0.3) + lock * 0.78;
        const x = side * (0.3 + lock * 0.042 + Math.sin(phase) * 0.042);
        const y = 0.32 - progress * length;
        const z = Math.max(hairSurfaceZ(x, y) + 0.045, 0.18) + Math.cos(phase) * 0.014;
        return new THREE.Vector3(x, y, z);
      };
      for (const side of [-1, 1]) mesh(head, new THREE.SphereGeometry(0.095, 14, 10), skin, [side * 0.39, -0.04, 0]);

      if (hairStyle === 'wavy-bob') {
        for (const side of [-1, 1]) {
          mesh(curlGroup, new THREE.SphereGeometry(1, 20, 14), hair, [side * 0.38, -0.06, 0.09], [0, 0, side * -0.08], [0.15, 0.34, 0.16]);
          for (let lock = 0; lock < 4; lock++) {
            const length = 0.7 + (lock % 2) * 0.08;
            const points = [];
            for (let step = 0; step <= 8; step++) points.push(wavePoint(side, lock, step / 8, length));
            addHairLock(points, lock % 2 ? 0.037 : 0.043, lock === 0 ? hairHighlight : hair, 38);
            if (lock !== 1) {
              const tips = [];
              for (let step = 0; step <= 5; step++) {
                const tip = wavePoint(side, lock, 0.7 + step * 0.06, length);
                tip.z += 0.024;
                tips.push(tip);
              }
              addHairLock(tips, 0.026, tipMaterial, 24);
            }
          }
        }
      } else if (hairStyle === 'long-wavy') {
        for (const side of [-1, 1]) {
          mesh(curlGroup, new THREE.SphereGeometry(1, 20, 14), hair, [side * 0.39, -0.12, 0.015], [0, 0, side * -0.06], [0.14, 0.44, 0.16]);
          for (let lock = 0; lock < 4; lock++) {
            const length = 0.82 + lock * 0.05;
            const points = [];
            for (let step = 0; step <= 9; step++) points.push(wavePoint(side, lock, step / 9, length));
            addHairLock(points, lock % 2 ? 0.043 : 0.05, lock === 1 || lock === 3 ? hairHighlight : hair, 44);
          }
          const partLine = [];
          for (let step = 0; step <= 5; step++) {
            const progress = step / 5;
            const x = side * (0.015 + progress * 0.24);
            const y = 0.52 - progress * 0.15;
            partLine.push(new THREE.Vector3(x, y, hairSurfaceZ(x, y) + 0.026));
          }
          addHairLock(partLine, 0.011, hairHighlight, 24);
        }
      } else if (hairStyle === 'long-straight') {
        for (const side of [-1, 1]) {
          mesh(curlGroup, new THREE.SphereGeometry(1, 20, 14), hair, [side * 0.39, -0.1, 0.01], [0, 0, side * -0.025], [0.14, 0.42, 0.15]);
          for (let lock = 0; lock < 4; lock++) {
            const points = [];
            const baseX = 0.3 + lock * 0.04;
            const length = 0.86 + lock * 0.035;
            for (let step = 0; step <= 8; step++) {
              const progress = step / 8;
              const phase = progress * Math.PI * 1.7 + lock * 0.45;
              const x = side * (baseX + Math.sin(phase) * 0.012);
              const y = 0.31 - progress * length;
              const z = (y > -0.12 ? Math.max(hairSurfaceZ(x, y) + 0.045, 0.19) : 0.17) + Math.cos(phase) * 0.008;
              points.push(new THREE.Vector3(x, y, z));
            }
            addHairLock(points, lock % 2 ? 0.041 : 0.046, lock === 1 ? hairHighlight : hair, 40);
          }
        }
        const partLine = [];
        for (let step = 0; step <= 5; step++) {
          const progress = step / 5;
          const x = 0.015 + progress * 0.21;
          const y = 0.5 - progress * 0.15;
          partLine.push(new THREE.Vector3(x, y, hairSurfaceZ(x, y) + 0.028));
        }
        addHairLock(partLine, 0.01, hairHighlight, 22);
      } else if (hairStyle === 'short-fringe') {
        for (const side of [-1, 1]) {
          mesh(curlGroup, new THREE.SphereGeometry(1, 16, 11), hair, [side * 0.36, -0.075, 0.01], [0, 0, side * -0.04], [0.07, 0.13, 0.09]);
        }
        for (let lock = 0; lock < 6; lock++) {
          const points = [];
          const startX = -0.28 + lock * 0.105;
          for (let step = 0; step <= 5; step++) {
            const progress = step / 5;
            const x = startX + progress * 0.045;
            const y = 0.37 - progress * (0.09 + (lock % 2) * 0.025);
            points.push(new THREE.Vector3(x, y, hairSurfaceZ(x, y) + 0.038));
          }
          addHairLock(points, 0.018, lock === 2 || lock === 4 ? hairHighlight : hair, 20);
        }
      } else if (hairStyle === 'short-crop') {
        for (const side of [-1, 1]) {
          mesh(curlGroup, new THREE.SphereGeometry(1, 16, 11), hair, [side * 0.355, -0.07, 0.015], [0, 0, side * -0.08], [0.075, 0.145, 0.105]);
        }
        for (let lock = 0; lock < 5; lock++) {
          const points = [];
          const startX = -0.27 + lock * 0.1;
          for (let step = 0; step <= 7; step++) {
            const progress = step / 7;
            const x = startX + progress * 0.18;
            const y = 0.38 - progress * 0.13 + Math.sin(progress * Math.PI) * 0.018;
            points.push(new THREE.Vector3(x, y, hairSurfaceZ(x, y) + 0.04));
          }
          addHairLock(points, 0.016, lock === 1 || lock === 4 ? hairHighlight : hair, 24);
        }
        const sidePart = [
          new THREE.Vector3(0.12, 0.43, hairSurfaceZ(0.12, 0.43) + 0.035),
          new THREE.Vector3(0.18, 0.39, hairSurfaceZ(0.18, 0.39) + 0.04),
          new THREE.Vector3(0.23, 0.32, hairSurfaceZ(0.23, 0.32) + 0.035)
        ];
        addHairLock(sidePart, 0.012, hairHighlight, 20);
      }

      if (appearance.beard) {
        const beard = mat(appearance.beardColor || '#827f7a', { roughness: 0.95 });
        const beardLight = mat(appearance.beardHighlight || '#b6b2ac', { roughness: 0.94 });
        mesh(head, new THREE.SphereGeometry(1, 20, 14), beard, [0, -0.31, 0.31], [0, 0, 0], [0.32, 0.28, 0.14]);
        for (const side of [-1, 1]) {
          mesh(head, new THREE.SphereGeometry(1, 16, 11), beard, [side * 0.19, -0.25, 0.32], [0, 0, 0], [0.16, 0.21, 0.12]);
          const beardLine = [
            new THREE.Vector3(side * 0.22, -0.22, 0.405),
            new THREE.Vector3(side * 0.17, -0.38, 0.43),
            new THREE.Vector3(side * 0.1, -0.52, 0.4)
          ];
          addHairLock(beardLine, 0.018, side < 0 ? beardLight : beard, 22);
        }
        mesh(head, new THREE.SphereGeometry(1, 16, 10), beard, [0, -0.15, 0.38], [0, 0, 0], [0.2, 0.075, 0.08]);
      }
      if (appearance.mustache) {
        const mustache = mat(appearance.mustacheColor || '#8b8982', { roughness: 0.94 });
        for (const side of [-1, 1]) {
          mesh(head, new THREE.SphereGeometry(1, 16, 10), mustache, [side * 0.09, -0.225, 0.335], [0, 0, side * -0.14], [0.115, 0.055, 0.055]);
        }
      }
    }
    const eyelids = [];
    for (const side of [-1, 1]) {
      const eyeX = side * 0.175;
      mesh(head, new THREE.SphereGeometry(0.045, 14, 12), eyeOutline, [eyeX, -0.12, 0.326], [0, 0, 0], [0.92, 1.08, 0.68]);
    }

    if (appearance.wrinkles) {
      const wrinkleMaterial = new THREE.MeshBasicMaterial({ color: '#94735f', transparent: true, opacity: 0.42, depthWrite: false });
      const faceSurfaceZ = (x, y) => {
        const normalizedY = y / 0.48;
        const jawTaper = normalizedY < 0 ? 1 - 0.2 * -normalizedY : 1 + 0.018 * normalizedY;
        const normalizedX = x / (0.42 * jawTaper);
        const unitZ = Math.sqrt(Math.max(0, 1 - normalizedX ** 2 - normalizedY ** 2));
        const cheekBulge = Math.exp(-(((normalizedY + 0.13) / 0.3) ** 2))
          * Math.exp(-(((Math.abs(normalizedX) - 0.53) / 0.23) ** 2)) * unitZ * 0.045;
        return unitZ * 0.36 + cheekBulge + 0.006;
      };
      for (const side of [-1, 1]) {
        for (let line = 0; line < 2; line++) {
          const direction = line === 0 ? -1 : 1;
          const startY = -0.12 + direction * 0.014;
          const points = [
            new THREE.Vector3(side * 0.29, startY, faceSurfaceZ(side * 0.29, startY)),
            new THREE.Vector3(side * 0.315, startY + direction * 0.004, faceSurfaceZ(side * 0.315, startY + direction * 0.004)),
            new THREE.Vector3(side * 0.34, startY + direction * 0.014, faceSurfaceZ(side * 0.34, startY + direction * 0.014))
          ];
          const wrinkleCurve = new THREE.CatmullRomCurve3(points);
          head.add(new THREE.Mesh(new THREE.TubeGeometry(wrinkleCurve, 8, 0.0035, 5, false), wrinkleMaterial));
        }
      }
    }

    if (appearance.sunglasses || appearance.glasses) {
      const frame = mat(appearance.sunglassesFrame || '#17191b', { roughness: 0.42, metalness: 0.12 });
      const lens = appearance.sunglasses
        ? new THREE.MeshStandardMaterial({ color: appearance.sunglassesLens || '#252b32', roughness: 0.28, metalness: 0.18 })
        : null;
      for (const side of [-1, 1]) {
        const eyeX = side * 0.175;
        if (lens) mesh(head, new THREE.SphereGeometry(1, 18, 12), lens, [eyeX, -0.12, 0.382], [0, 0, 0], [0.145, 0.095, 0.034]);
        mesh(head, new THREE.TorusGeometry(0.13, appearance.glasses ? 0.014 : 0.018, 7, 22), frame, [eyeX, -0.12, appearance.glasses ? 0.398 : 0.405], [0, 0, 0], [1.08, 0.82, 1]);
        mesh(head, new THREE.BoxGeometry(0.2, 0.022, 0.022), frame, [side * 0.31, -0.095, 0.36], [0, 0, side * -0.12]);
      }
      mesh(head, new THREE.BoxGeometry(0.09, 0.022, 0.026), frame, [0, -0.12, appearance.glasses ? 0.407 : 0.414]);
    }

    mesh(animationRoot, new THREE.BoxGeometry(0.31, 0.035, 0.035), white, [0, 0.68, 0.36]);
    mesh(animationRoot, new THREE.TorusGeometry(0.035, 0.012, 6, 12), white, [-0.02, 0.66, 0.39], [Math.PI / 2, 0, 0]);

    girl.userData.animation = { animationRoot, head, curlGroup, eyelids, legs: [...animationRoot.children].filter((child) => child.userData.pivot), armPivots, clock: 0, nextBlink: 3.5 + Math.random() * 1.5, blinkProgress: 0, blinkDirection: 0 };
    return girl;
  }

  function updateAvatar(girl, delta, moving) {
    const state = girl.userData.animation;
    if (!state) return;
    state.clock += delta;
    const speed = moving ? 10.5 : 2.0;
    if (state.seated) {
      state.animationRoot.position.y = (state.seatedOffsetY || 0) + Math.sin(state.clock * 1.7) * 0.004;
      state.head.rotation.x = 0.14 + Math.sin(state.clock * 0.8) * 0.012;
    } else if (moving) {
      state.animationRoot.position.y = Math.abs(Math.sin(state.clock * speed)) * 0.055;
      state.legs.forEach((leg, index) => { leg.rotation.x = Math.sin(state.clock * speed + index * Math.PI) * 0.48; });
      state.armPivots.forEach((arm, index) => { arm.rotation.x = Math.sin(state.clock * speed + index * Math.PI + Math.PI) * 0.34; });
    } else {
      state.animationRoot.position.y = Math.sin(state.clock * 1.7) * 0.012;
      state.legs.forEach((leg) => { leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, 0, 8, delta); });
      state.armPivots.forEach((arm) => { arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, 0, 8, delta); });
    }
    state.curlGroup.rotation.z = Math.sin(state.clock * (moving ? speed : 1.2)) * (moving ? 0.035 : 0.012);
    if (state.blinkDirection === 0) {
      state.nextBlink -= delta;
      if (state.nextBlink <= 0) {
        state.blinkDirection = 1;
        state.nextBlink = 3 + Math.random() * 2;
      }
    }
    if (state.blinkDirection !== 0) {
      state.blinkProgress = THREE.MathUtils.clamp(state.blinkProgress + state.blinkDirection * delta * 11, 0, 1);
      if (state.blinkProgress >= 1) state.blinkDirection = -1;
      else if (state.blinkProgress <= 0) state.blinkDirection = 0;
    }
    const easedBlink = state.blinkProgress * state.blinkProgress * (3 - 2 * state.blinkProgress);
    for (const lid of state.eyelids) {
      lid.upper.position.y = lid.centerY + lid.openOffset * (1 - easedBlink);
      lid.lower.position.y = lid.centerY - lid.openOffset * (1 - easedBlink);
    }
  }

  function buildSpeechBubble(avatar) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 240;
    const context = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true, depthWrite: false });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(0, 2.65, 0);
    sprite.scale.set(2.35, 0.74, 1);
    sprite.visible = false;
    avatar.add(sprite);
    sprite.userData.setText = (text) => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      if (!text) {
        sprite.visible = false;
        return;
      }
      const left = 20;
      const top = 18;
      const width = canvas.width - 40;
      const height = canvas.height - 65;
      context.beginPath();
      context.roundRect(left, top, width, height, 48);
      context.fillStyle = '#fff3dc';
      context.fill();
      context.lineWidth = 6;
      context.strokeStyle = '#d7bd91';
      context.stroke();
      context.beginPath();
      context.moveTo(112, height + top - 3);
      context.lineTo(154, height + top + 36);
      context.lineTo(190, height + top - 3);
      context.closePath();
      context.fillStyle = '#fff3dc';
      context.fill();
      context.strokeStyle = '#d7bd91';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(118, height + top + 1);
      context.lineTo(154, height + top + 36);
      context.lineTo(184, height + top + 1);
      context.stroke();
      context.fillStyle = '#34251b';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      let fontSize = 46;
      context.font = `600 ${fontSize}px Georgia, serif`;
      while (context.measureText(text).width > width - 58 && fontSize > 30) {
        context.font = `600 ${--fontSize}px Georgia, serif`;
      }
      context.fillText(text, canvas.width / 2, top + height / 2 + 2);
      texture.needsUpdate = true;
      sprite.visible = true;
    };
    return sprite;
  }

  window.Observatory3D = { buildExterior, buildRoom, createLauraStyleAvatar: buildGirlAvatar, updateAvatar, updateLauraNpc, updateSol, roomCenter: ROOM_CENTER };
})();
