(function () {
  const THREE = window.THREE;
  if (!THREE) return;
  const geometryCache = new Map();
  const mat = (color, roughness = 0.94) => new THREE.MeshStandardMaterial({ color, roughness });
  const shared = {
    earth: mat('#d8b26e'), grass: mat('#879047'), dry: mat('#b99b57'), bark: mat('#bcb7a5'),
    leaf: mat('#4e713d'), darkLeaf: mat('#315438'), roof: mat('#a94f35'), tile: mat('#c16b48'),
    wall: mat('#f3e8cd'), blue: mat('#344b55'), wood: mat('#76523a')
  };
  function mesh(parent, geometry, material, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
    let sharedGeometry = geometry;
    if (geometry.parameters) {
      try {
        const key = `${geometry.type}:${JSON.stringify(geometry.parameters)}`;
        const cachedGeometry = geometryCache.get(key);
        if (cachedGeometry && cachedGeometry !== geometry) {
          geometry.dispose();
          sharedGeometry = cachedGeometry;
        } else if (!cachedGeometry) {
          geometryCache.set(key, geometry);
        }
      } catch {
        // Geometrias com parâmetros não serializáveis continuam a ser individuais.
      }
    }
    const object = new THREE.Mesh(sharedGeometry, material);
    object.position.set(...position); object.scale.set(...scale); object.rotation.set(...rotation);
    object.castShadow = true; object.receiveShadow = true; parent.add(object); return object;
  }
  function makeNameTag(text, width = 2.2, height = 0.68) {
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 112;
    const context = canvas.getContext('2d');
    context.font = 'bold 48px Georgia'; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.lineJoin = 'round'; context.lineWidth = 9; context.strokeStyle = 'rgba(35, 29, 23, 0.82)';
    context.strokeText(text, 160, 57, 300);
    context.fillStyle = '#fff0d0'; context.fillText(text, 160, 57, 300);
    const texture = new THREE.CanvasTexture(canvas);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    tag.scale.set(width, height, 1); return tag;
  }
  function makeTinRoof(parent, cx, y, cz, width, depth) {
    const tin = mat('#73756f', 0.68), edge = mat('#535752', 0.72);
    mesh(parent, new THREE.BoxGeometry(width, 0.15, depth), tin, [cx, y, cz]);
    for (let x = cx - width / 2 + 0.3; x < cx + width / 2; x += 0.48) {
      mesh(parent, new THREE.BoxGeometry(0.055, 0.07, depth + 0.05), edge, [x, y + 0.09, cz]);
    }
  }
  function makeFence(parent, cx, cz, width, depth, gate = true, gateSide = 'south', gateWidth = 1.8) {
    const post = mat('#71533a'), rail = mat('#9a7650');
    const addSide = (horizontal, fixed, start, end, skipGate, openingWidth = 1.8) => {
      const step = 2.4, count = Math.ceil((end - start) / step);
      for (let i = 0; i <= count; i++) {
        const along = start + (end - start) * i / count;
        if (skipGate && i > count * 0.38 && i < count * 0.62) continue;
        const x = horizontal ? along : fixed, z = horizontal ? fixed : along;
        mesh(parent, new THREE.BoxGeometry(0.17, 1.65, 0.17), post, [x, 0.8, z]);
      }
      for (const y of [0.55, 1.14]) {
        const addBeam = (a, b) => {
          const length = b - a;
          mesh(parent, horizontal ? new THREE.BoxGeometry(length, 0.13, 0.12) : new THREE.BoxGeometry(0.12, 0.13, length), rail,
            horizontal ? [(a + b) / 2, y, fixed] : [fixed, y, (a + b) / 2]);
        };
        if (skipGate) {
          const gap = openingWidth;
          addBeam(start, (start + end - gap) / 2);
          addBeam((start + end + gap) / 2, end);
        } else addBeam(start, end);
      }
    };
    addSide(true, cz - depth / 2, cx - width / 2, cx + width / 2, gate && gateSide === 'north', gateWidth);
    addSide(true, cz + depth / 2, cx - width / 2, cx + width / 2, gate && gateSide === 'south', gateWidth);
    addSide(false, cx - width / 2, cz - depth / 2, cz + depth / 2, gate && gateSide === 'west', gateWidth);
    addSide(false, cx + width / 2, cz - depth / 2, cz + depth / 2, gate && gateSide === 'east', gateWidth);
  }
  function buildFarmPerimeter(parent, minX, maxX, minZ, maxZ) {
    const wood = mat('#80613f'), postGeo = new THREE.CylinderGeometry(0.1, 0.14, 1.55, 6);
    const post = (x, z) => {
      const object = mesh(parent, postGeo, wood, [x, 0.78, z]);
      object.castShadow = false; object.receiveShadow = false;
    };
    const spacing = 6.5;
    for (let x = minX; x < maxX; x += spacing) { post(x, minZ); post(x, maxZ); }
    post(maxX, minZ); post(maxX, maxZ);
    for (let z = minZ + spacing; z < maxZ; z += spacing) { post(minX, z); post(maxX, z); }
    for (const y of [0.58, 1.14]) {
      for (const z of [minZ, maxZ]) {
        const rail = mesh(parent, new THREE.BoxGeometry(maxX - minX, 0.12, 0.12), wood, [(minX + maxX) / 2, y, z]);
        rail.castShadow = false; rail.receiveShadow = false;
      }
      for (const x of [minX, maxX]) {
        const rail = mesh(parent, new THREE.BoxGeometry(0.12, 0.12, maxZ - minZ), wood, [x, y, (minZ + maxZ) / 2]);
        rail.castShadow = false; rail.receiveShadow = false;
      }
    }
  }
  function makeLemonTree(parent, x, z) {
    const trunk = mat('#725139'), leaf = mat('#426a3c'), lemon = mat('#e0b937');
    mesh(parent, new THREE.CylinderGeometry(0.28, 0.42, 5.6, 8), trunk, [x, 2.7, z]);
    const crown = [[0, 5.7, 0, 3.2], [-1.6, 5.2, 0.4, 2.2], [1.4, 5.4, -0.5, 2.4], [0.2, 6.7, -0.2, 2.3]];
    for (const [dx, y, dz, r] of crown) mesh(parent, new THREE.SphereGeometry(1, 11, 8), leaf, [x + dx, y, z + dz], [r, r * 0.72, r]);
    for (let i = 0; i < 18; i++) {
      const a = i * 2.399, r = 0.65 + (i % 4) * 0.43;
      mesh(parent, new THREE.SphereGeometry(0.22, 8, 6), lemon,
        [x + Math.cos(a) * r, 4.7 + (i % 5) * 0.42, z + Math.sin(a) * r], [0.85, 1.15, 0.85]);
    }
  }
  function makeHorse(parent, x, z) {
    const horse = new THREE.Group(); horse.position.set(x, 0, z); parent.add(horse);
    const white = mat('#eee9df'), patch = mat('#463d35'), mane = mat('#d4ad61');
    const muzzle = mat('#8d8175'), hoof = mat('#3f3933'), eye = mat('#161513');
    mesh(horse, new THREE.SphereGeometry(1, 16, 11), white, [-0.12, 1.43, 0], [1.34, 0.68, 0.6]);
    mesh(horse, new THREE.SphereGeometry(1, 12, 9), white, [-0.86, 1.49, 0], [0.62, 0.61, 0.57]);
    // Grandes manchas escuras nos dois flancos, como o cavalo da fotografia.
    for (const side of [-1, 1]) {
      mesh(horse, new THREE.SphereGeometry(1, 11, 8), patch, [-0.48, 1.84, side * 0.43], [0.67, 0.29, 0.2]);
      mesh(horse, new THREE.SphereGeometry(1, 10, 7), patch, [-0.97, 1.73, side * 0.4], [0.31, 0.28, 0.19]);
    }
    mesh(horse, new THREE.CylinderGeometry(0.25, 0.38, 1.22, 10), white, [0.72, 1.95, 0], [1, 1, 1], [0, 0, -0.48]);
    mesh(horse, new THREE.SphereGeometry(1, 12, 9), white, [1.21, 2.38, 0], [0.47, 0.37, 0.32], [0, 0, -0.18]);
    mesh(horse, new THREE.SphereGeometry(1, 10, 7), muzzle, [1.57, 2.2, 0], [0.28, 0.18, 0.23]);
    for (const side of [-1, 1]) {
      mesh(horse, new THREE.SphereGeometry(0.075, 8, 6), eye, [1.3, 2.48, side * 0.286]);
      mesh(horse, new THREE.ConeGeometry(0.1, 0.38, 6), white, [1.06, 2.77, side * 0.17], [0.8, 1, 0.8], [0, 0, -0.18]);
      mesh(horse, new THREE.ConeGeometry(0.11, 0.43, 7), mane, [0.88, 2.48, side * 0.18], [1, 1, 0.7], [0, 0, 0.48]);
    }
    mesh(horse, new THREE.CylinderGeometry(0.055, 0.09, 1.25, 7), mane, [-1.38, 1.04, 0], [1, 1, 1], [0, 0, 0.42]);
    const legs = [];
    for (const lx of [-0.85, 0.72]) for (const lz of [-0.37, 0.37]) {
      const leg = new THREE.Group(); leg.position.set(lx, 0, lz); horse.add(leg);
      legs.push(leg);
      mesh(leg, new THREE.CylinderGeometry(0.15, 0.115, 0.72, 8), white, [0, 0.68, 0]);
      mesh(leg, new THREE.SphereGeometry(0.14, 8, 6), white, [0, 0.31, 0], [1, 0.8, 1]);
      mesh(leg, new THREE.CylinderGeometry(0.09, 0.075, 0.34, 7), white, [0.015, 0.16, 0]);
      mesh(leg, new THREE.BoxGeometry(0.25, 0.13, 0.23), hoof, [0.055, 0.045, 0]);
    }
    horse.userData.legs = legs;
    return horse;
  }
  function makePig(parent, x, z, scale = 1, lying = false, color = '#d79a91') {
    const pig = new THREE.Group(); pig.position.set(x, 0, z); pig.scale.setScalar(scale); parent.add(pig);
    const skin = mat(color), muzzle = mat('#e6aaa0'), hoof = mat('#795c57'), black = mat('#383331');
    const bodyY = lying ? 0.56 : 0.76;
    mesh(pig, new THREE.SphereGeometry(1, 11, 8), skin, [0, bodyY, 0], lying ? [0.95, 0.48, 0.58] : [0.76, 0.56, 0.5]);
    mesh(pig, new THREE.SphereGeometry(0.43, 9, 7), skin, [0.67, bodyY + 0.05, 0.03], [0.48, 0.43, 0.42]);
    mesh(pig, new THREE.SphereGeometry(0.21, 8, 6), muzzle, [1.02, bodyY + 0.01, 0.06], [0.42, 0.29, 0.34]);
    for (const dz of [-0.23, 0.25]) {
      mesh(pig, new THREE.ConeGeometry(0.15, 0.38, 6), skin, [0.53, bodyY + 0.43, dz], [1, 1, 0.8], [0, 0, -0.42]);
      mesh(pig, new THREE.SphereGeometry(0.055, 6, 5), black, [0.83, bodyY + 0.22, dz + 0.19]);
    }
    const legs = [];
    for (let i = 0; i < 4; i++) {
      const lx = lying ? -0.48 + (i % 2) * 0.8 : -0.4 + (i % 2) * 0.85;
      const lz = i < 2 ? -0.32 : 0.32;
      const leg = new THREE.Group(); leg.position.set(lx, lying ? 0.28 : 0.36, lz); pig.add(leg); legs.push(leg);
      mesh(leg, new THREE.CylinderGeometry(0.11, 0.09, 0.38, 6), skin, [0, -0.11, 0]);
      mesh(leg, new THREE.CylinderGeometry(0.1, 0.1, 0.12, 6), hoof, [0, -0.29, 0]);
    }
    const tail = mesh(pig, new THREE.TorusGeometry(0.13, 0.035, 5, 8), skin, [-0.91, bodyY + 0.11, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    pig.userData.legs = legs;
    return pig;
  }
  function makeChicken(parent, x, z, scale = 1, chick = false, color = null) {
    const bird = new THREE.Group(); bird.position.set(x, 0, z); bird.scale.setScalar(scale); parent.add(bird);
    const feathers = mat(chick ? '#e5c54e' : (color || '#f1eee0')), red = mat('#b7473b'), beak = mat('#d79a35'), feet = mat('#9e6d37');
    mesh(bird, new THREE.SphereGeometry(0.42, 9, 7), feathers, [0, chick ? 0.28 : 0.46, 0], [0.65, 0.75, 1]);
    mesh(bird, new THREE.SphereGeometry(0.24, 8, 6), feathers, [0.22, chick ? 0.62 : 0.86, 0], [0.86, 1, 0.86]);
    if (!chick) mesh(bird, new THREE.SphereGeometry(0.13, 7, 5), red, [0.17, 1.08, 0]);
    mesh(bird, new THREE.ConeGeometry(0.09, 0.27, 5), beak, [0.43, chick ? 0.63 : 0.84, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
    for (const dz of [-0.14, 0.14]) {
      mesh(bird, new THREE.CylinderGeometry(0.035, 0.035, 0.24, 5), feet, [-0.02, 0.12, dz]);
      mesh(bird, new THREE.SphereGeometry(0.035, 5, 4), mat('#171613'), [0.28, chick ? 0.68 : 0.9, dz + 0.15]);
    }
    return bird;
  }
  function makeFarmDog(parent, x, z, name, coatColor, interactive, patchColor = null) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    parent.add(root);
    const coat = mat(coatColor), dark = mat('#302923'), muzzle = mat('#806b5d'), eye = mat('#171513');
    mesh(root, new THREE.SphereGeometry(0.58, 12, 9), coat, [-0.05, 0.64, 0], [1.18, 0.66, 0.67]);
    mesh(root, new THREE.SphereGeometry(0.38, 11, 8), coat, [0.46, 0.98, 0], [0.88, 0.92, 0.82]);
    mesh(root, new THREE.SphereGeometry(0.2, 9, 7), muzzle, [0.73, 0.82, 0], [1.05, 0.62, 0.72]);
    for (const side of [-1, 1]) {
      mesh(root, new THREE.SphereGeometry(0.055, 7, 5), eye, [0.58, 1.08, side * 0.22]);
      mesh(root, new THREE.SphereGeometry(0.19, 8, 6), patchColor ? mat(patchColor) : dark,
        [0.27, 1.26, side * 0.25], [0.57, 0.7, 0.48]);
      mesh(root, new THREE.ConeGeometry(0.16, 0.42, 6), coat,
        [0.23, 1.32, side * 0.34], [0.9, 1, 0.8], [0, 0, side * 0.12]);
    }
    if (patchColor) {
      mesh(root, new THREE.SphereGeometry(0.56, 9, 6), mat(patchColor), [-0.36, 0.93, 0.38], [0.48, 0.42, 0.18]);
      mesh(root, new THREE.SphereGeometry(0.4, 9, 6), mat(patchColor), [-0.24, 0.65, -0.39], [0.52, 0.35, 0.18]);
    }
    const legs = [];
    for (const lx of [-0.38, 0.38]) for (const lz of [-0.38, 0.38]) {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.42, lz); root.add(leg); legs.push(leg);
      mesh(leg, new THREE.CylinderGeometry(0.12, 0.095, 0.48, 7), coat, [0, -0.2, 0]);
      mesh(leg, new THREE.SphereGeometry(0.12, 7, 5), coat, [0.03, -0.42, 0.02], [1.1, 0.62, 1]);
    }
    const tail = new THREE.Group(); tail.position.set(-0.67, 0.83, 0); root.add(tail);
    mesh(tail, new THREE.ConeGeometry(0.095, 0.68, 7), coat, [-0.2, 0.25, 0], [1, 1, 1], [0, 0, -0.68]);
    const label = makeNameTag(name, 2.1, 0.56);
    label.position.set(0, 1.78, 0); root.add(label);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.88, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
    hit.position.set(0.05, 0.83, 0); root.add(hit);
    root.userData.kind = 'farm-dog';
    root.userData.dogName = name;
    interactive.push(root);
    return { root, legs, tail, active: name !== 'Beethoven', target: new THREE.Vector3(x, 0, z), nextWander: 0, phase: Math.random() * Math.PI * 2 };
  }
  function makePeacock(parent, x, z, colors = {}) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    parent.add(root);
    const teal = mat(colors.teal || '#167f78'), blue = mat(colors.blue || '#24599a');
    const green = mat(colors.green || '#277452'), gold = mat('#d4ad4b'), black = mat('#20232b');
    mesh(root, new THREE.SphereGeometry(0.38, 11, 8), teal, [0, 0.62, 0], [0.75, 1.15, 0.7]);
    mesh(root, new THREE.CylinderGeometry(0.11, 0.15, 0.68, 8), teal, [0.2, 1.12, 0], [1, 1, 1], [0, 0, -0.22]);
    mesh(root, new THREE.SphereGeometry(0.2, 9, 7), blue, [0.32, 1.48, 0], [1, 1.08, 0.9]);
    mesh(root, new THREE.ConeGeometry(0.09, 0.24, 5), gold, [0.51, 1.43, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
    mesh(root, new THREE.SphereGeometry(0.035, 6, 5), black, [0.35, 1.53, 0.16]);
    for (let crest = 0; crest < 3; crest++) {
      mesh(root, new THREE.SphereGeometry(0.045, 6, 5), crest % 2 ? blue : teal,
        [0.25 + crest * 0.07, 1.75 + (crest === 1 ? 0.04 : 0), (crest - 1) * 0.1], [0.55, 1.8, 0.55]);
    }
    const fanCount = 9;
    for (let index = 0; index < fanCount; index++) {
      const spread = index / (fanCount - 1) - 0.5;
      const angle = spread * 1.62;
      const length = 1.45 - Math.abs(spread) * 0.32;
      const feather = mesh(root, new THREE.SphereGeometry(0.16, 8, 6), index % 2 ? green : teal,
        [-0.74 - Math.cos(angle) * length * 0.43, 0.93 + Math.sin(angle) * length * 0.72, spread * 0.16],
        [0.36, length * 0.64, 0.13], [0, 0, -angle]);
      void feather;
      const eyeX = -0.74 - Math.cos(angle) * length * 0.88;
      const eyeY = 0.93 + Math.sin(angle) * length * 0.88;
      mesh(root, new THREE.SphereGeometry(0.14, 8, 6), gold, [eyeX, eyeY, spread * 0.16 + 0.05], [0.85, 1.12, 0.55]);
      mesh(root, new THREE.SphereGeometry(0.09, 8, 6), blue, [eyeX + 0.015, eyeY + 0.02, spread * 0.16 + 0.085], [0.8, 1.1, 0.6]);
      mesh(root, new THREE.SphereGeometry(0.045, 7, 5), teal, [eyeX + 0.02, eyeY + 0.035, spread * 0.16 + 0.12], [0.85, 1.1, 0.6]);
    }
    for (const side of [-1, 1]) mesh(root, new THREE.CylinderGeometry(0.035, 0.04, 0.3, 5), gold, [0.03, 0.17, side * 0.14]);
    return root;
  }
  function makeFarmWolf(parent) {
    const root = new THREE.Group();
    root.visible = false;
    parent.add(root);
    const fur = mat('#625b56'), darker = mat('#3c3836'), muzzle = mat('#a69a87'), eyes = mat('#f0b447');
    mesh(root, new THREE.SphereGeometry(0.58, 11, 8), fur, [-0.1, 0.68, 0], [1.32, 0.75, 0.78]);
    mesh(root, new THREE.SphereGeometry(0.38, 10, 8), fur, [0.45, 1.02, 0], [0.92, 0.92, 0.82]);
    mesh(root, new THREE.SphereGeometry(0.24, 9, 6), muzzle, [0.74, 0.84, 0], [1.08, 0.62, 0.72]);
    for (const side of [-1, 1]) {
      mesh(root, new THREE.ConeGeometry(0.17, 0.52, 5), darker, [0.36, 1.38, side * 0.24], [1, 1, 0.9], [0, 0, -0.1]);
      mesh(root, new THREE.SphereGeometry(0.055, 7, 5), eyes, [0.58, 1.1, side * 0.25]);
      mesh(root, new THREE.SphereGeometry(0.023, 6, 4), darker, [0.6, 1.1, side * 0.286]);
    }
    mesh(root, new THREE.ConeGeometry(0.095, 0.18, 6), darker, [0.91, 0.86, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
    const legs = [];
    for (const lx of [-0.42, 0.37]) for (const lz of [-0.4, 0.4]) {
      const leg = new THREE.Group(); leg.position.set(lx, 0.42, lz); root.add(leg); legs.push(leg);
      mesh(leg, new THREE.CylinderGeometry(0.13, 0.1, 0.52, 7), fur, [0, -0.2, 0]);
    }
    const tail = new THREE.Group(); tail.position.set(-0.74, 0.84, 0); root.add(tail);
    mesh(tail, new THREE.ConeGeometry(0.13, 0.74, 7), darker, [-0.22, 0.2, 0], [1, 1, 1], [0, 0, -0.72]);
    return { root, legs, tail };
  }
  function buildFarmLake(parent, x, z) {
    const lake = new THREE.Group(); lake.position.set(x, 0, z); parent.add(lake);
    const activeSplashes = [];
    const shore = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mat('#8f7651'));
    shore.rotation.x = -Math.PI / 2; shore.scale.set(10.2, 7.7, 1); shore.position.y = -0.12; lake.add(shore);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: '#559dab', roughness: 0.24, metalness: 0.08, transparent: true, opacity: 0.91 }));
    water.rotation.x = -Math.PI / 2; water.scale.set(9.4, 6.9, 1); water.position.y = -0.075; lake.add(water);
    const glint = mat('#8bc5c3', 0.44);
    for (const [dx, dz, sx, sz] of [[-2.8, -1.2, 1.3, 0.12], [1.1, 1.7, 1.8, 0.1], [4.1, -0.4, 1.05, 0.11]]) {
      const ripple = new THREE.Mesh(new THREE.CircleGeometry(1, 20), glint);
      ripple.rotation.x = -Math.PI / 2; ripple.scale.set(sx, sz, 1); ripple.position.set(dx, -0.048, dz); lake.add(ripple);
    }
    function createSplash(position, score, color = '#f2fbf4') {
      const effect = new THREE.Group();
      effect.position.set(position.x - x, 0, position.z - z);
      lake.add(effect);
      const strength = THREE.MathUtils.clamp(score / 10, 0.55, 1.35);
      const ringMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.075, 7, 28), ringMaterial);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; effect.add(ring);
      const dropletMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false });
      const dropletGeometry = new THREE.SphereGeometry(0.13, 7, 5);
      const droplets = [];
      for (let index = 0; index < 14; index++) {
        const angle = index * Math.PI * 2 / 14 + Math.random() * 0.12;
        const droplet = new THREE.Mesh(dropletGeometry, dropletMaterial);
        const velocity = new THREE.Vector3(Math.cos(angle) * (1.15 + Math.random() * 1.8),
          (2.6 + Math.random() * 2.5) * strength, Math.sin(angle) * (1.15 + Math.random() * 1.8));
        droplet.position.y = 0.18;
        droplet.scale.setScalar(0.55 + Math.random() * 0.8);
        effect.add(droplet);
        droplets.push({ mesh: droplet, velocity });
      }
      activeSplashes.push({ effect, ring, ringMaterial, dropletGeometry, dropletMaterial, droplets, elapsed: 0, strength });
    }
    function updateSplashes(delta) {
      for (let index = activeSplashes.length - 1; index >= 0; index--) {
        const splash = activeSplashes[index];
        splash.elapsed += delta;
        const progress = THREE.MathUtils.clamp(splash.elapsed / 1.35, 0, 1);
        const spread = 1 + progress * splash.strength * 2.25;
        splash.ring.scale.set(spread, spread, spread);
        splash.ringMaterial.opacity = (1 - progress) * 0.92;
        for (const droplet of splash.droplets) {
          const time = Math.min(splash.elapsed, 0.95);
          droplet.mesh.position.set(droplet.velocity.x * time, 0.18 + droplet.velocity.y * time - 4.8 * time * time,
            droplet.velocity.z * time);
          droplet.mesh.material.opacity = 0.9 * (1 - progress);
        }
        if (progress >= 1) {
          splash.effect.removeFromParent();
          splash.ring.geometry.dispose(); splash.ringMaterial.dispose();
          splash.dropletGeometry.dispose(); splash.dropletMaterial.dispose();
          activeSplashes.splice(index, 1);
        }
      }
    }
    const rock = new THREE.Group(); rock.position.set(x - 5.2, 0, z + 6.9); parent.add(rock);
    const stone = mat('#77766c'), stoneLight = mat('#999589'), moss = mat('#62764b');
    mesh(rock, new THREE.IcosahedronGeometry(1.5, 1), stone, [0, 0.92, 0], [1.48, 1.03, 1.2], [0.08, 0.3, -0.12]);
    mesh(rock, new THREE.IcosahedronGeometry(0.9, 1), stoneLight, [0.15, 1.74, -0.08], [1.32, 0.86, 1.08], [0, -0.15, 0.08]);
    mesh(rock, new THREE.SphereGeometry(0.7, 8, 6), moss, [-0.86, 1.53, 0.28], [0.72, 0.18, 0.9]);
    const smallRock = new THREE.Group();
    smallRock.position.set(x + 4.35, 0, z + 0.9);
    parent.add(smallRock);
    mesh(smallRock, new THREE.IcosahedronGeometry(0.9, 1), stone, [0, 0.52, 0], [1.5, 0.72, 1.2], [0.08, -0.18, -0.09]);
    mesh(smallRock, new THREE.IcosahedronGeometry(0.55, 1), stoneLight, [0.16, 1.03, -0.04], [1.15, 0.38, 0.92], [0.02, 0.2, 0.08]);
    mesh(smallRock, new THREE.SphereGeometry(0.34, 8, 6), moss, [-0.55, 0.98, 0.2], [0.72, 0.14, 0.84]);
    return { lake, rock, smallRock, smallRockTop: 1.24, bigRockTop: 2.5, groundJumpStart: new THREE.Vector3(x + 10.9, 0, z + 1), center: new THREE.Vector3(x, 0, z), radiusX: 9.4, radiusZ: 6.9, createSplash, updateSplashes };
  }
  function makeBrazilianFlag(parent, x, y, z) {
    const root = new THREE.Group(); root.position.set(x, y, z); root.visible = false; parent.add(root);
    const pole = mat('#ddd3bb'), green = mat('#138344'), yellow = mat('#f4d447'), blue = mat('#2354a2'), white = mat('#f7f0d9');
    mesh(root, new THREE.CylinderGeometry(0.035, 0.045, 2.0, 7), pole, [-0.58, 0.92, 0]);
    mesh(root, new THREE.BoxGeometry(1.2, 0.76, 0.045), green, [0.05, 1.43, 0]);
    const diamond = new THREE.Shape(); diamond.moveTo(-0.49, 0); diamond.lineTo(0, 0.29); diamond.lineTo(0.49, 0); diamond.lineTo(0, -0.29); diamond.closePath();
    const diamondMesh = new THREE.Mesh(new THREE.ShapeGeometry(diamond), yellow); diamondMesh.position.set(0.05, 1.43, 0.03); root.add(diamondMesh);
    const globe = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20), blue); globe.position.set(0.05, 1.43, 0.047); root.add(globe);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 5, 24), white); band.position.set(0.05, 1.43, 0.055); root.add(band);
    return root;
  }
  function makeFarmRaceTrophy(parent, x, y, z) {
    const root = new THREE.Group(); root.position.set(x, y, z); root.visible = false; parent.add(root);
    const gold = mat('#efc34f', 0.3), bright = mat('#ffe28a', 0.24), dark = mat('#946222', 0.42);
    mesh(root, new THREE.LatheGeometry([
      new THREE.Vector2(0.13, 0), new THREE.Vector2(0.26, 0.08),
      new THREE.Vector2(0.33, 0.38), new THREE.Vector2(0.25, 0.53), new THREE.Vector2(0.12, 0.56)
    ], 16), gold, [0, 0.62, 0]);
    for (const side of [-1, 1]) mesh(root, new THREE.TorusGeometry(0.2, 0.045, 7, 18), bright,
      [side * 0.31, 0.98, 0], [1, 1, 1], [0, Math.PI / 2, 0]);
    mesh(root, new THREE.CylinderGeometry(0.09, 0.12, 0.28, 10), gold, [0, 0.43, 0]);
    mesh(root, new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), bright, [0, 0.25, 0]);
    mesh(root, new THREE.BoxGeometry(0.7, 0.16, 0.42), dark, [0, 0.12, 0]);
    return root;
  }
  function makeFarmRaceAnimal(parent, animalId, flagOwned = false) {
    const root = new THREE.Group(); parent.add(root);
    const animal = new THREE.Group(); root.add(animal);
    const isHorse = animalId === 'hulk', isChicken = animalId === 'chicken', isDog = animalId === 'sol';
    const scale = animalId === 'piglet' ? 0.76 : animalId === 'chicken' ? 0.74 : animalId === 'hulk' || animalId === 'rosinha' ? 1.08 : 0.96;
    animal.scale.setScalar(scale);
    const coatColor = isHorse ? '#79503a' : isChicken ? '#e5c54e' : isDog ? '#d9c9a7' : animalId === 'maju' ? '#9a7062' : '#d79a91';
    const coat = mat(coatColor), dark = mat(isHorse ? '#30251f' : '#47352c'), muzzle = mat(isChicken ? '#d58a32' : '#efb4a1');
    const legs = [];
    if (isChicken) {
      mesh(animal, new THREE.SphereGeometry(0.55, 10, 8), coat, [0, 0.78, 0], [1.12, 0.85, 0.78]);
      mesh(animal, new THREE.SphereGeometry(0.34, 9, 7), coat, [0.43, 1.22, 0], [0.85, 0.98, 0.84]);
      mesh(animal, new THREE.SphereGeometry(0.075, 7, 5), dark, [0.55, 1.28, 0.23]);
      mesh(animal, new THREE.ConeGeometry(0.12, 0.27, 5), muzzle, [0.72, 1.18, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
      mesh(animal, new THREE.SphereGeometry(0.13, 7, 5), mat('#b7473b'), [0.35, 1.59, 0]);
      for (const side of [-1, 1]) mesh(animal, new THREE.SphereGeometry(0.29, 8, 6), mat('#f3d66c'), [-0.08, 0.87, side * 0.42], [0.9, 0.65, 0.18]);
    } else if (isHorse) {
      mesh(animal, new THREE.SphereGeometry(0.68, 11, 8), coat, [-0.05, 0.86, 0], [1.45, 0.67, 0.7]);
      mesh(animal, new THREE.SphereGeometry(0.28, 9, 7), coat, [0.55, 1.22, 0], [0.68, 1.55, 0.62]);
      mesh(animal, new THREE.SphereGeometry(0.27, 9, 7), coat, [0.83, 1.63, 0], [0.82, 0.86, 0.76]);
      mesh(animal, new THREE.SphereGeometry(0.19, 8, 6), dark, [0.45, 1.35, 0], [0.75, 1.55, 0.8]);
      mesh(animal, new THREE.SphereGeometry(0.06, 7, 5), dark, [0.99, 1.69, 0.2]);
      mesh(animal, new THREE.SphereGeometry(0.2, 8, 6), dark, [-0.72, 1.22, 0], [0.52, 1.45, 0.45]);
    } else if (isDog) {
      mesh(animal, new THREE.SphereGeometry(0.6, 11, 8), coat, [-0.06, 0.67, 0], [1.25, 0.66, 0.72]);
      mesh(animal, new THREE.SphereGeometry(0.36, 10, 8), coat, [0.48, 1.0, 0], [0.9, 0.95, 0.82]);
      mesh(animal, new THREE.SphereGeometry(0.19, 8, 6), dark, [0.74, 0.81, 0], [1.15, 0.62, 0.72]);
      for (const side of [-1, 1]) mesh(animal, new THREE.SphereGeometry(0.18, 8, 6), dark, [0.3, 0.9, side * 0.3], [0.55, 1.1, 0.55]);
      mesh(animal, new THREE.SphereGeometry(0.09, 7, 5), dark, [0.65, 1.13, 0.2]);
    } else {
      mesh(animal, new THREE.SphereGeometry(0.59, 11, 8), coat, [-0.04, 0.68, 0], [1.2, 0.7, 0.78]);
      mesh(animal, new THREE.SphereGeometry(0.38, 10, 8), coat, [0.45, 0.99, 0], [0.92, 0.91, 0.82]);
      mesh(animal, new THREE.CylinderGeometry(0.19, 0.22, 0.18, 9), muzzle, [0.79, 0.86, 0], [1, 1, 0.72], [0, 0, -Math.PI / 2]);
      for (const side of [-1, 1]) {
        mesh(animal, new THREE.ConeGeometry(0.16, 0.34, 6), coat, [0.28, 1.31, side * 0.25], [0.9, 1, 0.8], [0, 0, -0.16]);
        mesh(animal, new THREE.SphereGeometry(0.055, 7, 5), dark, [0.58, 1.08, side * 0.22]);
      }
    }
    const legXs = isChicken ? [-0.08, 0.25] : [-0.4, 0.39];
    const legSides = isChicken ? [0] : [-0.36, 0.36];
    for (let xIndex = 0; xIndex < legXs.length; xIndex++) for (let zIndex = 0; zIndex < legSides.length; zIndex++) {
      const leg = new THREE.Group(); leg.position.set(legXs[xIndex], isChicken ? 0.48 : 0.53, legSides[zIndex]); animal.add(leg);
      mesh(leg, new THREE.CylinderGeometry(isChicken ? 0.045 : 0.105, isChicken ? 0.04 : 0.09, isChicken ? 0.55 : 0.42, 6),
        isChicken ? mat('#9e6d37') : coat, [0, isChicken ? -0.25 : -0.19, 0]);
      mesh(leg, new THREE.SphereGeometry(isChicken ? 0.07 : 0.11, 7, 5), isChicken ? muzzle : coat,
        [0.08, isChicken ? -0.49 : -0.37, 0.02], [1.35, 0.55, 1]);
      legs.push(leg);
    }
    const tail = new THREE.Group(); tail.position.set(-0.72, 0.88, 0); animal.add(tail);
    if (isChicken) mesh(tail, new THREE.ConeGeometry(0.15, 0.4, 6), coat, [-0.18, 0.02, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    else if (!isHorse) mesh(tail, new THREE.TorusGeometry(0.12, 0.035, 6, 12), coat, [-0.18, 0.06, 0], [1, 1, 1], [0, Math.PI / 2, 0]);
    else mesh(tail, new THREE.ConeGeometry(0.12, 0.76, 7), dark, [-0.18, -0.22, 0], [1, 1, 1], [0, 0, -0.32]);
    let flag = null;
    if (flagOwned) {
      flag = makeBrazilianFlag(animal, -0.82, 0.3, -0.42);
      flag.scale.setScalar(0.58);
    }
    return { root, legs, tail, flag, phase: Math.random() * Math.PI * 2 };
  }
  function buildSimpleShed(parent, x, z, width = 8, depth = 6) {
    const shed = new THREE.Group(); shed.position.set(x, 0, z); parent.add(shed);
    const plaster = mat('#b7a88f'), stain = mat('#827967'), dark = mat('#5c5346');
    mesh(shed, new THREE.BoxGeometry(width, 2.7, depth), plaster, [0, 1.35, 0]);
    for (let i = 0; i < 11; i++) {
      const px = -width * 0.46 + i * width * 0.092;
      mesh(shed, new THREE.BoxGeometry(0.12, 0.26 + (i % 3) * 0.12, 0.018), stain, [px, 0.28 + (i % 2) * 0.34, depth / 2 + 0.012]);
    }
    mesh(shed, new THREE.BoxGeometry(1.7, 2.25, 0.12), dark, [width * 0.25, 1.12, depth / 2 + 0.07]);
    makeTinRoof(shed, 0, 2.85, 0, width + 0.8, depth + 0.8);
    return shed;
  }
  function buildGrainShed(parent, x, z, width, depth, interactive) {
    const shed = new THREE.Group(); shed.position.set(x, 0, z); parent.add(shed);
    const plaster = mat('#b7a88f'), stain = mat('#827967'), dark = mat('#5c5346');
    const doorWidth = 1.7, doorHeight = 2.25, doorCenterX = width * 0.25, wallHeight = 2.7;
    const frontZ = depth / 2;
    mesh(shed, new THREE.BoxGeometry(width - 0.25, 0.12, depth - 0.25), mat('#716553'), [0, 0.02, 0]);
    mesh(shed, new THREE.BoxGeometry(width, wallHeight, 0.22), plaster, [0, wallHeight / 2, -depth / 2]);
    for (const side of [-1, 1]) mesh(shed, new THREE.BoxGeometry(0.22, wallHeight, depth), plaster, [side * width / 2, wallHeight / 2, 0]);
    const leftWidth = width / 2 + doorCenterX - doorWidth / 2;
    const rightWidth = width / 2 - doorCenterX - doorWidth / 2;
    mesh(shed, new THREE.BoxGeometry(leftWidth, wallHeight, 0.22), plaster,
      [-width / 2 + leftWidth / 2, wallHeight / 2, frontZ]);
    mesh(shed, new THREE.BoxGeometry(rightWidth, wallHeight, 0.22), plaster,
      [doorCenterX + doorWidth / 2 + rightWidth / 2, wallHeight / 2, frontZ]);
    mesh(shed, new THREE.BoxGeometry(doorWidth, wallHeight - doorHeight, 0.22), plaster,
      [doorCenterX, (wallHeight + doorHeight) / 2, frontZ]);
    for (let i = 0; i < 11; i++) {
      const px = -width * 0.46 + i * width * 0.092;
      if (Math.abs(px - doorCenterX) < doorWidth / 2 + 0.18) continue;
      mesh(shed, new THREE.BoxGeometry(0.12, 0.26 + (i % 3) * 0.12, 0.025), stain,
        [px, 0.28 + (i % 2) * 0.34, frontZ + 0.125]);
    }


    const wood = mat('#765236'), tableTop = mat('#9a7148'), snakeMat = mat('#557b43');
    mesh(shed, new THREE.BoxGeometry(3.25, 0.14, 1.55), tableTop, [0, 1.02, -0.75]);
    for (const tx of [-1.25, 1.25]) for (const tz of [-1.3, -0.2]) {
      mesh(shed, new THREE.BoxGeometry(0.13, 0.94, 0.13), wood, [tx, 0.52, tz]);
    }
    const snakePath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.18, 1.19, -0.65), new THREE.Vector3(-0.94, 1.24, -0.93),
      new THREE.Vector3(-0.56, 1.25, -0.94), new THREE.Vector3(-0.28, 1.21, -0.66),
      new THREE.Vector3(-0.45, 1.2, -0.38), new THREE.Vector3(-0.86, 1.22, -0.38),
      new THREE.Vector3(-1.02, 1.24, -0.58)
    ], false, 'centripetal');
    mesh(shed, new THREE.TubeGeometry(snakePath, 28, 0.085, 8, false), snakeMat, [0, 0, 0]);
    mesh(shed, new THREE.SphereGeometry(0.14, 10, 7), snakeMat, [-1.08, 1.23, -0.58], [1.15, 0.82, 1]);
    mesh(shed, new THREE.SphereGeometry(0.025, 7, 5), mat('#e9d477'), [-1.17, 1.29, -0.67]);
    mesh(shed, new THREE.SphereGeometry(0.025, 7, 5), mat('#e9d477'), [-1.02, 1.29, -0.67]);
    for (const [gx, gz, tilt] of [[0.38, -0.43, -0.34], [0.75, -0.76, 0.2], [1.08, -0.42, -0.18], [0.95, -1.05, 0.36]]) {
      mesh(shed, new THREE.ConeGeometry(0.075, 0.23, 5), mat('#d5b45e'), [gx, 1.19, gz], [1, 1, 1], [0, 0, tilt]);
    }
    makeTinRoof(shed, 0, 2.85, 0, width + 0.8, depth + 0.8);

    const doorRoot = new THREE.Group();
    doorRoot.position.set(x, 0, z);
    doorRoot.userData.kind = 'farm-grain-shed';
    parent.add(doorRoot);
    const doorPivot = new THREE.Group();
    doorPivot.position.set(doorCenterX - doorWidth / 2, 0, frontZ + 0.13);
    doorRoot.add(doorPivot);
    mesh(doorPivot, new THREE.BoxGeometry(doorWidth, doorHeight, 0.12), dark,
      [doorWidth / 2, doorHeight / 2, 0]);
    mesh(doorPivot, new THREE.BoxGeometry(doorWidth - 0.3, doorHeight - 0.34, 0.035), mat('#786047'),
      [doorWidth / 2, doorHeight / 2, 0.077]);
    mesh(doorPivot, new THREE.SphereGeometry(0.055, 9, 7), mat('#d1b76e'),
      [doorWidth * 0.79, 1.08, 0.12]);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 0.42),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    hit.position.set(doorCenterX, 1.13, frontZ + 0.15);
    doorRoot.add(hit);
    interactive.push(doorRoot);
    let opened = false, angle = 0;
    return {
      open(playerX, playerZ) {
        if (Math.hypot(playerX - (x + doorCenterX), playerZ - (z + frontZ)) > 5.2) return 'too-far';
        if (opened) return 'already-open';
        opened = true;
        return 'opened';
      },
      update(delta) {
        if (!opened) return;
        angle = THREE.MathUtils.damp(angle, Math.PI * 0.49, 4.2, delta);
        doorPivot.rotation.y = angle;
      },
      getFocus() { return new THREE.Vector3(x + doorCenterX, 1.25, z + frontZ); },
      getInteriorView() {
        const position = new THREE.Vector3(x + doorCenterX, 1.62, z + frontZ - 0.88);
        const target = new THREE.Vector3(x + 0.2, 1.16, z - 1.55);
        return { position, target };
      }
    };
  }
  function makeMaju(parent) {
    const root = new THREE.Group(); parent.add(root);
    const pivot = new THREE.Group(); root.add(pivot);
    const pig = makePig(pivot, 0, 0, 0.84, false, '#c8877e');
    const name = makeNameTag('Maju', 2.15 / 0.84, 0.68 / 0.84);
    name.position.set(-0.2, 1.95, 0); pig.add(name);
    mesh(pig, new THREE.SphereGeometry(1, 12, 8), mat('#e6b5aa'), [0.05, 0.48, 0], [0.68, 0.2, 0.4]);
    const hitTarget = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
    hitTarget.position.set(0, 0.92, 0); hitTarget.scale.set(1.45, 1.1, 0.9); root.add(hitTarget);
    root.userData.kind = 'farm-maju';
    return { root, pivot, name, legs: pig.userData.legs };
  }
  function buildCassavaPlot(parent, interactive) {
    const plot = new THREE.Group(); plot.position.set(-4, 0, -58); parent.add(plot);
    const soil = mat('#8b6842'), furrow = mat('#674c31'), stalk = mat('#79563c');
    const leaves = [mat('#397343'), mat('#4c8748'), mat('#32633a')];
    mesh(plot, new THREE.PlaneGeometry(7.8, 7.8), soil, [0, -0.145, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    for (const z of [-2.4, 0, 2.4]) mesh(plot, new THREE.BoxGeometry(7.1, 0.035, 0.1), furrow, [0, -0.095, z]);

    const crop = new THREE.Group(); plot.add(crop);
    for (let row = 0; row < 3; row++) for (let column = 0; column < 3; column++) {
      const x = (column - 1) * 2.15, z = (row - 1) * 2.2;
      const plant = new THREE.Group(); plant.position.set(x, 0, z); crop.add(plant);
      mesh(plant, new THREE.CylinderGeometry(0.075, 0.12, 1.15, 6), stalk, [0, 0.57, 0]);
      for (let leaf = 0; leaf < 5; leaf++) {
        const angle = leaf * Math.PI * 2 / 5 + (row % 2) * 0.3;
        const frond = mesh(plant, new THREE.SphereGeometry(1, 8, 6), leaves[(row + column + leaf) % leaves.length],
          [Math.cos(angle) * 0.35, 1.32 + (leaf % 2) * 0.08, Math.sin(angle) * 0.35], [0.12, 0.55, 0.1]);
        frond.rotation.z = Math.cos(angle) * 0.85;
        frond.rotation.x = -Math.sin(angle) * 0.85;
      }
    }
    const harvestedRoots = new THREE.Group(); harvestedRoots.visible = false; plot.add(harvestedRoots);
    const rootMaterial = mat('#ead8ad');
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.32;
      mesh(harvestedRoots, new THREE.ConeGeometry(0.2, 1.05, 7), rootMaterial,
        [x, 0.13, (i % 2) * 0.24 - 0.12], [1, 1, 1], [0, 0, Math.PI / 2 + (i % 2 ? 0.12 : -0.12)]);
    }
    const hitTarget = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.2, 8.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
    hitTarget.position.y = 1.1; plot.add(hitTarget);
    plot.userData.kind = 'farm-cassava';
    interactive.push(plot);
    return { plot, crop, harvestedRoots, harvested: false };
  }
  function buildMudPuddle(parent, x, z) {
    const puddle = new THREE.Group(); puddle.position.set(x, 0, z); parent.add(puddle);
    puddle.scale.set(1.6, 1, 1.55);
    const rim = mat('#59402e'), mud = new THREE.MeshStandardMaterial({ color: '#805033', roughness: 0.42, metalness: 0.01 });
    function makeSplatShape(scaleX = 1, scaleY = 1) {
      const shape = new THREE.Shape();
      shape.moveTo(-3.75 * scaleX, 0.12 * scaleY);
      shape.quadraticCurveTo(-4.35 * scaleX, 0.85 * scaleY, -3.2 * scaleX, 1.15 * scaleY);
      shape.quadraticCurveTo(-3.85 * scaleX, 2.2 * scaleY, -2.25 * scaleX, 1.92 * scaleY);
      shape.quadraticCurveTo(-1.25 * scaleX, 2.65 * scaleY, -0.32 * scaleX, 2.02 * scaleY);
      shape.quadraticCurveTo(0.65 * scaleX, 2.58 * scaleY, 1.28 * scaleX, 1.76 * scaleY);
      shape.quadraticCurveTo(2.75 * scaleX, 2.15 * scaleY, 3.74 * scaleX, 1.2 * scaleY);
      shape.quadraticCurveTo(4.32 * scaleX, 0.55 * scaleY, 3.22 * scaleX, 0.13 * scaleY);
      shape.quadraticCurveTo(4.12 * scaleX, -0.62 * scaleY, 2.9 * scaleX, -0.94 * scaleY);
      shape.quadraticCurveTo(2.15 * scaleX, -1.78 * scaleY, 0.95 * scaleX, -1.42 * scaleY);
      shape.quadraticCurveTo(-0.02 * scaleX, -2.15 * scaleY, -1.12 * scaleX, -1.56 * scaleY);
      shape.quadraticCurveTo(-2.48 * scaleX, -2.04 * scaleY, -2.62 * scaleX, -0.98 * scaleY);
      shape.quadraticCurveTo(-4.02 * scaleX, -0.86 * scaleY, -3.3 * scaleX, 0.12 * scaleY);
      shape.closePath();
      return shape;
    }
    const border = new THREE.Mesh(new THREE.ShapeGeometry(makeSplatShape(), 16), rim);
    border.rotation.x = -Math.PI / 2;
    border.position.y = -0.052;
    puddle.add(border);
    const center = new THREE.Mesh(new THREE.ShapeGeometry(makeSplatShape(0.94, 0.9), 16), mud);
    center.rotation.x = -Math.PI / 2;
    center.position.y = -0.035;
    puddle.add(center);
    for (const [px, pz, sx, sz] of [[-4.45, 0.15, 0.42, 0.24], [4.35, 1.35, 0.3, 0.2], [2.65, -1.95, 0.38, 0.2]]) {
      mesh(puddle, new THREE.CircleGeometry(1, 18), mud, [px, -0.03, pz], [sx, sz, 1], [-Math.PI / 2, 0, 0]);
    }
    return puddle;
  }
  function makeTrumpet(parent) {
    const trumpet = new THREE.Group();
    const brass = mat('#d5a333', 0.58), brightBrass = mat('#f3d16b', 0.48), darkBrass = mat('#946524', 0.64);
    mesh(trumpet, new THREE.CylinderGeometry(0.043, 0.043, 0.52, 10), brass, [0.02, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(trumpet, new THREE.CylinderGeometry(0.045, 0.145, 0.27, 12, 1, true), brass, [0.34, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    const bellInterior = mat('#493519', 0.88);
    mesh(trumpet, new THREE.CylinderGeometry(0.032, 0.122, 0.235, 12, 1, true), bellInterior, [0.355, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(trumpet, new THREE.CylinderGeometry(0.052, 0.052, 0.012, 16), bellInterior, [0.235, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(trumpet, new THREE.TorusGeometry(0.14, 0.012, 6, 16), brightBrass, [0.475, 0, 0], [1, 1, 1], [0, Math.PI / 2, 0]);
    mesh(trumpet, new THREE.CylinderGeometry(0.024, 0.024, 0.15, 8), brightBrass, [-0.31, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(trumpet, new THREE.SphereGeometry(0.035, 8, 6), darkBrass, [-0.39, 0, 0]);
    for (let valve = 0; valve < 3; valve++) {
      const x = -0.11 + valve * 0.105;
      mesh(trumpet, new THREE.CylinderGeometry(0.026, 0.026, 0.18, 8), brightBrass, [x, 0.105, 0.01]);
      mesh(trumpet, new THREE.CylinderGeometry(0.04, 0.04, 0.025, 8), darkBrass, [x, 0.21, 0.01]);
      mesh(trumpet, new THREE.CylinderGeometry(0.012, 0.012, 0.16, 7), brass, [x, -0.09, 0.01]);
    }
    mesh(trumpet, new THREE.TorusGeometry(0.07, 0.014, 6, 12), brass, [-0.19, 0.015, 0], [1, 1, 1], [0, Math.PI / 2, 0]);
    trumpet.position.set(0.02, 1.43, 0.72);
    trumpet.rotation.y = -Math.PI / 2;
    parent.add(trumpet);
    return trumpet;
  }
  function makeAcousticGuitar(parent) {
    const guitar = new THREE.Group();
    const black = mat('#101114', 0.42), binding = mat('#77716a', 0.58), fretboard = mat('#29231f', 0.74);
    const metal = mat('#d1d1cb', 0.4), soundholeMaterial = mat('#090a0b', 0.98), rosette = mat('#a69a82', 0.62);

    const bodyShape = new THREE.Shape();
    bodyShape.absellipse(0.025, -0.035, 0.49, 0.52, 0, Math.PI * 2, false, 0);
    const body = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.13, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 2, steps: 1
    });
    mesh(guitar, body, black, [0, 0, 0]);

    const bindingCurve = new THREE.CatmullRomCurve3(
      bodyShape.getPoints(56).map((point) => new THREE.Vector3(point.x, point.y, 0.151)), true
    );
    guitar.add(new THREE.Mesh(new THREE.TubeGeometry(bindingCurve, 112, 0.008, 5, true), binding));

    // Boca redonda e roseta no tampo, típicas de uma guitarra acústica.
    mesh(guitar, new THREE.CircleGeometry(0.092, 24), soundholeMaterial, [0.055, 0.12, 0.16]);
    mesh(guitar, new THREE.TorusGeometry(0.112, 0.009, 6, 28), rosette, [0.055, 0.12, 0.166]);
    mesh(guitar, new THREE.TorusGeometry(0.097, 0.0035, 5, 28), binding, [0.055, 0.12, 0.168]);

    // Braço, escala, headstock e ferragens ficam no mesmo plano frontal do corpo.
    mesh(guitar, new THREE.BoxGeometry(1.12, 0.15, 0.075), black, [-0.69, 0.12, 0.06]);
    mesh(guitar, new THREE.BoxGeometry(1.1, 0.13, 0.018), fretboard, [-0.69, 0.12, 0.115]);
    const headstockShape = new THREE.Shape();
    headstockShape.moveTo(-1.22, 0.055);
    headstockShape.lineTo(-1.52, -0.005);
    headstockShape.lineTo(-1.55, 0.245);
    headstockShape.lineTo(-1.28, 0.195);
    headstockShape.closePath();
    mesh(guitar, new THREE.ExtrudeGeometry(headstockShape, { depth: 0.075, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 }), black, [0, 0, 0.008]);

    // Ponte transversal, cavalete e seis pinos sob as cordas.
    mesh(guitar, new THREE.BoxGeometry(0.075, 0.24, 0.024), black, [0.32, 0.12, 0.15]);
    mesh(guitar, new THREE.BoxGeometry(0.022, 0.19, 0.014), metal, [0.34, 0.12, 0.169]);

    for (let string = 0; string < 6; string++) {
      const y = 0.12 + (string - 2.5) * 0.021;
      mesh(guitar, new THREE.BoxGeometry(1.78, 0.004, 0.004), metal, [-0.59, y, 0.181]);
      const tunerX = string % 2 ? -1.32 : -1.48;
      mesh(guitar, new THREE.BoxGeometry(0.09, 0.018, 0.02), metal, [tunerX, y + (string % 2 ? 0.055 : -0.055), 0.13]);
      mesh(guitar, new THREE.SphereGeometry(0.026, 8, 6), black, [tunerX + (string % 2 ? 0.035 : -0.035), y + (string % 2 ? 0.055 : -0.055), 0.13]);
      mesh(guitar, new THREE.SphereGeometry(0.014, 8, 6), metal, [0.3, y, 0.17]);
    }
    for (let fret = 0; fret < 11; fret++) {
      const x = -0.18 - fret * 0.094;
      mesh(guitar, new THREE.BoxGeometry(0.009, 0.13, 0.006), metal, [x, 0.12, 0.142]);
    }
    guitar.position.set(0.03, 0.69, 0.43);
    guitar.rotation.z = -0.16;
    parent.add(guitar);
    return guitar;
  }
  function buildFarmMusicians(parent, interactive) {
    const definitions = [
      {
        id: 'helena', name: 'Helena', instrument: 'trompete', x: -1.25, phase: 0.4,
        appearance: {
          name: 'Helena', freckles: true, skin: '#efbd9d', hair: '#30201f', hairShadow: '#181315', hairHighlight: '#62413c',
          hairTipColor: '#3479d2', hairStyle: 'wavy-bob', shirtColor: '#f5f2ea', bottomStyle: 'denim-shorts',
          bottomColor: '#4d79a2', footwear: 'pink-high-boots', footwearColor: '#e778ad'
        },
        makeInstrument: makeTrumpet
      },
      {
        id: 'arlindo', name: 'Arlindo', instrument: 'guitarra', x: 1.25, phase: 1.8,
        appearance: {
          name: 'Arlindo', freckles: false, skin: '#d3a184', hair: '#b8b5ae', hairShadow: '#77736d', hairHighlight: '#e1ddd6',
          hairStyle: 'long-wavy', shirtColor: '#203d64', bottomStyle: 'solid', bottomColor: '#121317',
          sunglasses: true,
          footwear: 'black-sneakers', footwearColor: '#111114', beard: true, beardColor: '#77736e', beardHighlight: '#c4c0b9'
        },
        makeInstrument: makeAcousticGuitar
      }
    ];
    const performers = definitions.map((definition) => {
      const avatar = window.Observatory3D.createLauraStyleAvatar(definition.appearance);
      avatar.name = 'farm-musician-' + definition.id;
      avatar.position.x = definition.x;
      avatar.userData.kind = 'farm-musician';
      avatar.userData.musicianId = definition.id;
      avatar.userData.musicianName = definition.name;
      avatar.userData.instrument = definition.instrument;
      const nameTag = makeNameTag(definition.name, 1.8, 0.54);
      nameTag.position.set(0, 2.54, 0);
      avatar.add(nameTag);
      avatar.userData.nameTag = nameTag;
      parent.add(avatar);
      const animation = avatar.userData.animation;
      const instrumentMesh = definition.makeInstrument(animation.animationRoot);
      const hitTarget = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 2.15, 0.95),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false })
      );
      hitTarget.position.set(0, 1.12, 0.16);
      hitTarget.castShadow = false;
      hitTarget.receiveShadow = false;
      avatar.add(hitTarget);
      interactive.push(avatar);
      return { ...definition, avatar, animation, instrumentMesh, playUntil: 0, facingTarget: 0, stageFacing: 0 };
    });
    const familyDefinitions = [
      {
        id: 'beatriz', name: 'Beatriz', x: 11.25, phase: 0.9,
        appearance: {
          name: 'Beatriz', freckles: false, skin: '#e0aa8f', hair: '#241917', hairShadow: '#130f0e', hairHighlight: '#51372f',
          hairStyle: 'long-wavy', shirtColor: '#f2e4cf', bottomStyle: 'dress'
        }
      },
      {
        id: 'fabricio', name: 'Fabrício', x: 6.25, phase: 2.3,
        appearance: {
          name: 'Fabrício', freckles: false, skin: '#cf9b7e', hair: '#302723', hairShadow: '#171514', hairHighlight: '#62534a',
          hairStyle: 'short-crop', shirtColor: '#f5f2ea', bottomStyle: 'solid', bottomColor: '#777a7d',
          footwear: 'black-sneakers', footwearColor: '#85888b'
        }
      },
      {
        id: 'timoteo', name: 'Timóteo', x: -10, phase: 3.4,
        appearance: {
          name: 'Timóteo', freckles: false, skin: '#e0b093', hair: '#211b19', hairShadow: '#100e0d', hairHighlight: '#55443c',
          hairStyle: 'short-fringe', shirtColor: '#193d34', bottomStyle: 'solid', bottomColor: '#242629',
          footwear: 'black-sneakers', footwearColor: '#24242a', footwearAccent: '#b63d40'
        }
      },
      {
        id: 'betina', name: 'Betina', x: -7.5, phase: 4.1,
        appearance: {
          name: 'Betina', freckles: false, skin: '#e2af93', hair: '#211816', hairShadow: '#100d0c', hairHighlight: '#594038',
          hairStyle: 'long-straight', shirtColor: '#27262a', bottomStyle: 'solid', bottomColor: '#242629',
          footwear: 'black-sneakers', footwearColor: '#111114'
        }
      },
      {
        id: 'samuel', name: 'Samuel', x: -5, phase: 5.2,
        appearance: {
          name: 'Samuel', freckles: false, skin: '#d8a388', hair: '#33261f', hairShadow: '#181311', hairHighlight: '#6b5140',
          hairStyle: 'short-fringe', shirtColor: '#c6ece7', bottomStyle: 'solid', bottomColor: '#292c2d',
          footwear: 'black-sneakers', footwearColor: '#111114', footwearAccent: '#139aca'
        }
      },
      {
        id: 'jair', name: 'Jair', x: 8.75, phase: 5.9,
        appearance: {
          name: 'Jair', freckles: false, skin: '#d19b7c', hair: '#a8a6a0', hairShadow: '#6b6b68', hairHighlight: '#d4d0c8',
          hairStyle: 'short-crop', shirtColor: '#7c7d7e', bottomStyle: 'solid', bottomColor: '#e6dfd0',
          footwear: 'black-sneakers', footwearColor: '#e0dcd2', glasses: true, mustache: true,
          mustacheColor: '#89877f', wrinkles: true
        }
      }
    ];
    const family = familyDefinitions.map((definition) => {
      const avatar = window.Observatory3D.createLauraStyleAvatar(definition.appearance);
      avatar.name = 'farm-family-' + definition.id;
      avatar.position.x = definition.x;
      const nameTag = makeNameTag(definition.name, 1.8, 0.54);
      nameTag.position.set(0, 2.54, 0);
      avatar.add(nameTag);
      avatar.userData.nameTag = nameTag;
      parent.add(avatar);
      if (['timoteo', 'betina', 'samuel'].includes(definition.id)) {
        avatar.userData.kind = 'farm-cousin';
        avatar.userData.cousinId = definition.id;
        const hitTarget = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.2, 1.05),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
        hitTarget.position.set(0, 1.05, 0);
        avatar.add(hitTarget);
        interactive.push(avatar);
      }
      return { ...definition, avatar, animation: avatar.userData.animation, facingTarget: 0 };
    });
    let farewellActive = false;
    let guardiansConversing = false;
    const farewellLaura = window.Observatory3D.createLauraStyleAvatar({ name: 'Laura' });
    farewellLaura.name = 'farm-farewell-laura';
    farewellLaura.visible = false;
    const farewellLauraTag = makeNameTag('Laura', 1.8, 0.54);
    farewellLauraTag.position.set(0, 2.54, 0);
    farewellLaura.add(farewellLauraTag);
    parent.add(farewellLaura);
    function play(id, playerX, playerZ, elapsed) {
      const performer = performers.find((entry) => entry.id === id);
      if (!performer) return { status: 'missing' };
      const worldX = parent.position.x + performer.avatar.position.x;
      const worldZ = parent.position.z + performer.avatar.position.z;
      if (Math.hypot(playerX - worldX, playerZ - worldZ) > 5.2) return { status: 'too-far', name: performer.name };
      performer.playUntil = elapsed + 5.2;
      return { status: 'playing', name: performer.name, instrument: performer.instrument };
    }
    function update(elapsed, delta) {
      for (const performer of performers) {
        const { avatar, animation, instrumentMesh, id, phase, playUntil } = performer;
        window.Observatory3D.updateAvatar(avatar, delta, false);
        const facingDelta = Math.atan2(Math.sin(performer.facingTarget - avatar.rotation.y), Math.cos(performer.facingTarget - avatar.rotation.y));
        avatar.rotation.y += facingDelta * Math.min(1, delta * 4.5);
        const playing = elapsed < playUntil;
        const rhythm = Math.sin(elapsed * (playing ? 8.5 : 2.8) + phase);
        animation.animationRoot.rotation.z = rhythm * (playing ? 0.085 : 0.025);
        animation.head.rotation.y = Math.sin(elapsed * (playing ? 3.2 : 1.1) + phase) * (playing ? 0.07 : 0.025);
        if (farewellActive) {
          animation.armPivots[0].rotation.set(-0.2 + Math.sin(elapsed * 8 + phase) * 0.08, 0, 1.82 + Math.sin(elapsed * 8 + phase) * 0.3);
          continue;
        }
        if (id === 'helena') {
          animation.armPivots[0].rotation.set(-0.78 + rhythm * 0.07, 0, 1.72 + rhythm * 0.08);
          animation.armPivots[1].rotation.set(-0.78 - rhythm * 0.07, 0, -1.72 - rhythm * 0.08);
          instrumentMesh.rotation.y = -Math.PI / 2 + rhythm * (playing ? 0.035 : 0.012);
        } else {
          animation.armPivots[0].rotation.set(-0.85 + rhythm * 0.06, 0, -1.12 - rhythm * 0.08);
          animation.armPivots[1].rotation.set(-0.85 - rhythm * 0.12, 0, -0.66 + rhythm * 0.12);
          instrumentMesh.rotation.y = rhythm * (playing ? 0.045 : 0.012);
        }
      }
      for (const member of family) {
        const { avatar, animation, phase } = member;
        window.Observatory3D.updateAvatar(avatar, delta, false);
        const facingDelta = Math.atan2(Math.sin(member.facingTarget - avatar.rotation.y), Math.cos(member.facingTarget - avatar.rotation.y));
        avatar.rotation.y += facingDelta * Math.min(1, delta * 4.5);
        animation.animationRoot.rotation.z = Math.sin(elapsed * 1.15 + phase) * 0.018;
        animation.head.rotation.y = Math.sin(elapsed * 0.8 + phase) * 0.022;
        if (farewellActive) {
          animation.armPivots[0].rotation.set(-0.2 + Math.sin(elapsed * 8 + phase) * 0.08, 0, 1.82 + Math.sin(elapsed * 8 + phase) * 0.3);
          continue;
        }
        if (guardiansConversing && ['fabricio', 'jair', 'beatriz'].includes(member.id)) {
          const gesture = Math.sin(elapsed * 2.8 + phase);
          animation.armPivots[0].rotation.set(-0.32 + Math.max(0, gesture) * 0.42, 0, 0.48 + Math.max(0, gesture) * 0.36);
          animation.head.rotation.y = Math.sin(elapsed * 1.6 + phase) * 0.14;
          continue;
        }
        if (member.drawingTime > 0) {
          member.drawingTime = Math.max(0, member.drawingTime - delta);
          const stroke = Math.sin((0.72 - member.drawingTime) * 20);
          animation.armPivots[1].rotation.x = -1.02 + Math.max(0, stroke) * 0.22;
          animation.armPivots[1].rotation.z = -0.3 + stroke * 0.08;
          animation.head.rotation.x = 0.12 + Math.max(0, stroke) * 0.08;
        } else if (member.chickenSitting) {
          animation.armPivots[0].rotation.x = -0.86 + Math.sin(elapsed * 1.8 + phase) * 0.06;
          animation.armPivots[1].rotation.x = -0.94 + Math.sin(elapsed * 1.5 + phase + 1) * 0.06;
          animation.head.rotation.x = 0.14 + Math.sin(elapsed * 1.1 + phase) * 0.035;
        }
      }
      if (farewellActive) {
        window.Observatory3D.updateAvatar(farewellLaura, delta, false);
        farewellLaura.userData.animation.armPivots[0].rotation.set(-0.2 + Math.sin(elapsed * 8) * 0.08, 0, 1.82 + Math.sin(elapsed * 8) * 0.3);
      }
    }
    function setMusicianNameTagsVisible(visible) {
      for (const performer of performers) performer.avatar.userData.nameTag.visible = visible;
    }
    function placeMusiciansOnStage(stageX, stageZ, stageY = 0.24, targetX = -4, targetZ = -58) {
      const positions = { helena: stageX - 1.35, arlindo: stageX + 1.35 };
      for (const performer of performers) {
        performer.avatar.position.set(positions[performer.id] - parent.position.x, stageY, stageZ - parent.position.z);
        performer.stageFacing = Math.atan2(targetX - positions[performer.id], targetZ - stageZ);
        performer.avatar.rotation.y = performer.stageFacing;
        performer.facingTarget = performer.stageFacing;
      }
    }
    function faceMusiciansTowardCamera(towardCamera) {
      for (const performer of performers) performer.facingTarget = towardCamera ? 0 : performer.stageFacing;
    }
    function placeGuardiansAtCassavaPlot(centerX, frontZ, plotX = -4, plotZ = -58) {
      const guardians = [
        { id: 'fabricio', offsetX: -2.4 }, { id: 'jair', offsetX: 0 }, { id: 'beatriz', offsetX: 2.4 }
      ];
      for (const place of guardians) {
        const member = family.find((entry) => entry.id === place.id);
        if (!member) continue;
        const worldX = centerX + place.offsetX;
        member.avatar.position.set(worldX - parent.position.x, 0, frontZ - parent.position.z);
        member.plotFacing = Math.atan2(plotX - worldX, plotZ - frontZ);
        member.avatar.rotation.y = member.plotFacing;
        member.facingTarget = member.plotFacing;
      }
    }
    function faceGuardiansTowardCamera(towardCamera) {
      for (const id of ['fabricio', 'beatriz', 'jair']) {
        const member = family.find((entry) => entry.id === id);
        if (member) member.facingTarget = towardCamera ? 0 : (member.plotFacing ?? Math.PI);
      }
    }
    function animateGuardianDraw(id) {
      const member = family.find((entry) => entry.id === id);
      if (member) member.drawingTime = 0.72;
    }
    function getCharacterFocus(id) {
      const character = performers.find((entry) => entry.id === id) || family.find((entry) => entry.id === id);
      if (!character) return new THREE.Vector3(parent.position.x, 1.8, parent.position.z);
      const position = character.avatar.getWorldPosition(new THREE.Vector3());
      return position.add(new THREE.Vector3(0, 1.05, 0));
    }
    function placeCousinsAtChickenCoop() {
      const seating = [
        { id: 'timoteo', x: 56.5, z: -93.8, side: -1 },
        { id: 'betina', x: 58.8, z: -93.9, side: 1 },
        { id: 'samuel', x: 61.1, z: -94.8, side: -1 }
      ];
      for (const seat of seating) {
        const member = family.find((entry) => entry.id === seat.id);
        if (!member) continue;
        member.avatar.position.set(seat.x - parent.position.x, 0, seat.z - parent.position.z);
        member.avatar.rotation.y = Math.PI;
        member.facingTarget = Math.PI;
        member.chickenSitting = true;
        member.animation.seated = true;
        member.animation.seatedOffsetY = -0.58;
        member.animation.animationRoot.position.y = -0.58;
        member.avatar.userData.nameTag.position.y = 1.9;
        member.animation.legs.forEach((leg, index) => {
          leg.position.y = 0.92;
          leg.position.z = 0.1;
          leg.rotation.x = -0.72;
          leg.rotation.z = index === 0 ? seat.side * 0.12 : -seat.side * 0.12;
        });
        member.animation.armPivots.forEach((arm, index) => {
          arm.rotation.x = index === 0 ? -0.86 : -0.94;
          arm.rotation.z = index === 0 ? seat.side * 0.3 : -seat.side * 0.3;
        });
      }
    }
    function beginFarewellScene() {
      farewellActive = true;
      guardiansConversing = false;
      const placements = [
        ['helena', 54.2, -49.5], ['arlindo', 56.8, -49.5], ['jair', 59.4, -49.5],
        ['beatriz', 62, -49.5], ['fabricio', 64.6, -49.5], ['timoteo', 55.5, -52.1],
        ['betina', 58.2, -52.1], ['samuel', 60.9, -52.1], ['laura', 63.6, -52.1]
      ];
      for (const [id, x, z] of placements) {
        const member = id === 'laura' ? { avatar: farewellLaura } : family.find((entry) => entry.id === id) || performers.find((entry) => entry.id === id);
        if (!member) continue;
        member.avatar.visible = true;
        member.avatar.position.set(x - parent.position.x, 0, z - parent.position.z);
        member.avatar.rotation.y = 0;
        if (id === 'laura') continue;
        member.facingTarget = 0;
        if (member.chickenSitting) {
          member.chickenSitting = false;
          member.animation.seated = false;
          member.animation.seatedOffsetY = 0;
          member.animation.animationRoot.position.y = 0;
          member.avatar.userData.nameTag.position.y = 2.54;
          member.animation.legs.forEach((leg) => { leg.position.y = 0.62; leg.position.z = 0; leg.rotation.set(0, 0, 0); });
        }
      }
    }
    function resetAfterFarewell() {
      farewellActive = false;
      guardiansConversing = true;
      farewellLaura.visible = false;
      placeMusiciansOnStage(6.5, -77, 0.32, -4, -58);
      placeGuardiansAtCassavaPlot(-0.5, -51.2, -4, -58);
      placeCousinsAtChickenCoop();
    }
    function getCutsceneFocus(group) {
      if (group === 'chickens') return new THREE.Vector3(59, 1, -94.5);
      if (group === 'chicken-cousins') {
        const cousins = family.filter((member) => ['samuel', 'betina', 'timoteo'].includes(member.id));
        const focus = cousins.reduce((sum, member) => sum.add(member.avatar.getWorldPosition(new THREE.Vector3())), new THREE.Vector3());
        return focus.divideScalar(Math.max(1, cousins.length)).add(new THREE.Vector3(0, 1.05, 0));
      }
      if (group === 'musicians') {
        const helena = performers.find((entry) => entry.id === 'helena').avatar.getWorldPosition(new THREE.Vector3());
        const arlindo = performers.find((entry) => entry.id === 'arlindo').avatar.getWorldPosition(new THREE.Vector3());
        return helena.add(arlindo).multiplyScalar(0.5).add(new THREE.Vector3(0, 1.25, 0));
      }
      const localX = group === 'cousins' ? -7.5 : 0;
      return new THREE.Vector3(parent.position.x + localX, 1.3, parent.position.z);
    }
    function faceChickenCousinsTowardPlayer(playerX, playerZ) {
      for (const id of ['samuel', 'betina', 'timoteo']) {
        const member = family.find((entry) => entry.id === id);
        if (!member) continue;
        const position = member.avatar.getWorldPosition(new THREE.Vector3());
        member.facingTarget = Math.atan2(playerX - position.x, playerZ - position.z);
      }
    }
    function addRacePomPoms(arm, color) {
      const pom = new THREE.Group(); pom.position.set(0, -0.53, 0.02); arm.add(pom);
      const center = mat(color), bright = mat(color, 0.34);
      mesh(pom, new THREE.SphereGeometry(0.13, 8, 6), center, [0, 0, 0], [1, 1, 1]);
      for (let index = 0; index < 7; index++) {
        const angle = index * Math.PI * 2 / 7;
        mesh(pom, new THREE.SphereGeometry(0.082, 7, 5), index % 2 ? bright : center,
          [Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, Math.sin(angle * 2) * 0.06]);
      }
    }
    function createRaceCheerers(parent, placements) {
      const colors = { jair: '#f0cc57', beatriz: '#ec83a6', fabricio: '#72b9df', arlindo: '#f2a04b' };
      return placements.map((placement) => {
        const member = family.find((entry) => entry.id === placement.id) || performers.find((entry) => entry.id === placement.id);
        if (!member) return null;
        const avatar = window.Observatory3D.createLauraStyleAvatar(member.appearance);
        avatar.name = 'farm-race-spectator-' + member.id;
        avatar.position.set(placement.x, 0, placement.z);
        avatar.rotation.y = Math.atan2(placement.targetX - placement.x, placement.targetZ - placement.z);
        parent.add(avatar);
        const animation = avatar.userData.animation;
        for (const arm of animation.armPivots) addRacePomPoms(arm, colors[member.id] || '#f0cc57');
        return { avatar, animation, phase: member.phase, facing: avatar.rotation.y };
      }).filter(Boolean);
    }
    function updateRaceCheerers(cheerers, elapsed, delta) {
      for (const cheerer of cheerers) {
        window.Observatory3D.updateAvatar(cheerer.avatar, delta, false);
        cheerer.animation.armPivots.forEach((arm, index) => {
          const wave = Math.sin(elapsed * 8.5 + cheerer.phase + index * Math.PI) * 0.32;
          arm.rotation.z = (index === 0 ? 1 : -1) * (2.12 + wave);
          arm.rotation.x = Math.sin(elapsed * 7 + cheerer.phase + index * Math.PI) * 0.2;
        });
        cheerer.animation.animationRoot.position.y = Math.abs(Math.sin(elapsed * 5 + cheerer.phase)) * 0.035;
        cheerer.animation.head.rotation.z = Math.sin(elapsed * 3.2 + cheerer.phase) * 0.035;
      }
    }
    function createRaceRider(parent, id, animalId = '') {
      const character = id === 'laura'
        ? { appearance: { name: 'Laura' } }
        : family.find((entry) => entry.id === id) || performers.find((entry) => entry.id === id);
      if (!character) return null;
      const avatar = window.Observatory3D.createLauraStyleAvatar(character.appearance);
      avatar.name = 'farm-race-rider-' + id;
      avatar.scale.setScalar(0.48);
      const riderHeight = { hulk: 1.28, rosinha: 1.18, piglet: 0.5, chicken: 0.72, sol: 0.86, maju: 0.92 }[animalId] || 0.92;
      avatar.position.set(-0.24, riderHeight, 0);
      avatar.rotation.y = Math.PI / 2;
      parent.add(avatar);
      return { avatar, animation: avatar.userData.animation, phase: Math.random() * Math.PI * 2 };
    }
    function updateRaceRider(rider, elapsed, delta, running) {
      if (!rider) return;
      window.Observatory3D.updateAvatar(rider.avatar, delta, running);
      rider.animation.animationRoot.rotation.z = running ? -0.035 + Math.sin(elapsed * 12 + rider.phase) * 0.018 : 0;
      rider.animation.armPivots.forEach((arm, index) => {
        arm.rotation.z = (index === 0 ? 1 : -1) * (0.18 + Math.sin(elapsed * 12 + rider.phase + index) * 0.06);
      });
    }
    return {
      play, update, setMusicianNameTagsVisible, placeMusiciansOnStage, faceMusiciansTowardCamera,
      placeGuardiansAtCassavaPlot, faceGuardiansTowardCamera, animateGuardianDraw,
      placeCousinsAtChickenCoop, faceChickenCousinsTowardPlayer, getCutsceneFocus, getCharacterFocus,
      beginFarewellScene, resetAfterFarewell,
      createRaceCheerers, updateRaceCheerers, createRaceRider, updateRaceRider
    };
  }
  function buildRaisedFarmHouse(parent, cx, cz) {
    const house = new THREE.Group(); house.position.set(cx, 0, cz); parent.add(house);
    const ivory = mat('#e6ddc8'), weathered = mat('#b8aa91'), blue = mat('#405d65'), timber = mat('#654a34'), tile = mat('#a95239');
    // Moradia térrea sob o piso elevado, com vão aberto para a porta.
    mesh(house, new THREE.BoxGeometry(0.22, 2.55, 6), weathered, [-3, 1.35, 0.3]);
    mesh(house, new THREE.BoxGeometry(0.22, 2.55, 6), weathered, [5.2, 1.35, 0.3]);
    mesh(house, new THREE.BoxGeometry(8.4, 2.55, 0.22), weathered, [1.1, 1.35, -2.6]);
    mesh(house, new THREE.BoxGeometry(5.28, 2.55, 0.22), weathered, [-0.46, 1.35, 3.3]);
    mesh(house, new THREE.BoxGeometry(1.48, 2.55, 0.22), weathered, [4.56, 1.35, 3.3]);
    mesh(house, new THREE.BoxGeometry(1.64, 0.3, 0.22), weathered, [3, 2.4, 3.3]);
    mesh(house, new THREE.BoxGeometry(8.0, 0.12, 5.7), timber, [1.1, 0.08, 0.3]);
    mesh(house, new THREE.BoxGeometry(9.2, 0.2, 6.7), mat('#716553'), [1.1, 2.72, 0.3]);
    // Pilares e varanda que sustentam a casa superior, como na fotografia.
    for (const x of [-5.7, -1.8, 2.2, 6.4]) for (const z of [-3.6, 3.5]) {
      mesh(house, new THREE.CylinderGeometry(0.16, 0.2, 3.35, 7), timber, [x, 1.7, z]);
    }
    mesh(house, new THREE.BoxGeometry(14, 0.25, 8.3), timber, [0.35, 3.35, 0]);
    mesh(house, new THREE.BoxGeometry(13, 3.35, 7.2), ivory, [0.35, 5.12, -0.2]);
    mesh(house, new THREE.BoxGeometry(14.2, 0.28, 8.6), tile, [0.35, 6.94, -0.2]);
    mesh(house, new THREE.BoxGeometry(7.5, 0.28, 8.8), tile, [-1.4, 7.95, -0.2], [1, 1, 1], [0, 0, 0.34]);
    mesh(house, new THREE.BoxGeometry(7.5, 0.28, 8.8), tile, [2.1, 7.95, -0.2], [1, 1, 1], [0, 0, -0.34]);
    for (const x of [-3.8, 0.1, 4.0]) {
      for (const facing of [-1, 1]) {
        const windowZ = facing * 3.46;
        mesh(house, new THREE.BoxGeometry(1.7, 1.65, 0.14), blue, [x, 5.35, windowZ]);
        mesh(house, new THREE.BoxGeometry(1.9, 0.14, 0.2), timber, [x, 6.22, facing * 3.5]);
        mesh(house, new THREE.BoxGeometry(0.12, 1.65, 0.2), ivory, [x, 5.35, facing * 3.56]);
        // Persianas abertas emolduram as janelas.
        for (const side of [-1, 1]) mesh(house, new THREE.BoxGeometry(0.34, 1.7, 0.12), blue, [x + side * 1.08, 5.35, facing * 3.5]);
      }
    }
    return house;
  }
  function buildFarmhouseDoor(parent, interactive, x, z) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    root.userData.kind = 'farm-window-house';
    parent.add(root);
    const hinge = new THREE.Group(); hinge.position.set(-0.82, 0, 0); root.add(hinge);
    const wood = mat('#684b34'), inset = mat('#896447'), brass = mat('#d4b264');
    mesh(hinge, new THREE.BoxGeometry(1.64, 2.42, 0.16), wood, [0.82, 1.21, 0]);
    mesh(hinge, new THREE.BoxGeometry(1.38, 2.16, 0.04), inset, [0.82, 1.21, 0.1]);
    mesh(hinge, new THREE.SphereGeometry(0.075, 8, 6), brass, [1.42, 1.2, 0.15]);
    const lock = new THREE.Group();
    mesh(lock, new THREE.BoxGeometry(0.16, 0.21, 0.06), brass, [0, 0, 0]);
    lock.position.set(0.56, 1.18, 0.15); root.add(lock);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.55, 0.46), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
    hit.position.set(0, 1.28, 0.08); root.add(hit); interactive.push(root);
    let angle = 0, unlocked = false;
    const getDoorPosition = () => root.getWorldPosition(new THREE.Vector3());
    return {
      root,
      open(playerX, playerZ, hasKey) {
        const position = getDoorPosition();
        if (Math.hypot(playerX - position.x, playerZ - position.z) > 5.2) return 'too-far';
        if (!unlocked && !hasKey) return 'needs-key';
        const openedNow = !unlocked;
        unlocked = true;
        return openedNow ? 'opened' : 'already-open';
      },
      update(delta) { if (unlocked) { angle = THREE.MathUtils.damp(angle, Math.PI * 0.48, 4.3, delta); hinge.rotation.y = angle; lock.visible = false; } },
      isUnlocked() { return unlocked; },
      getFocus() { return getDoorPosition().add(new THREE.Vector3(0, 1.35, 0)); },
      getInteriorView() {
        const position = getDoorPosition();
        return { position: new THREE.Vector3(position.x, 1.62, position.z - 1.9), target: new THREE.Vector3(position.x, 1.42, position.z - 4.35) };
      }
    };
  }
  function buildFarmhouseInterior(parent, interactive) {
    const root = new THREE.Group(); root.visible = false; parent.add(root);
    const wall = mat('#d6cbb2'), floor = mat('#8a694b'), timber = mat('#684b34'), cloth = mat('#eadfc7');
    mesh(root, new THREE.BoxGeometry(17.5, 0.14, 7.5), floor, [-1.5, 0.04, -48]);
    mesh(root, new THREE.BoxGeometry(17.8, 4.35, 0.2), wall, [-1.5, 2.18, -51.9]);
    mesh(root, new THREE.BoxGeometry(0.2, 4.35, 7.9), wall, [-10.35, 2.18, -48]);
    mesh(root, new THREE.BoxGeometry(0.2, 4.35, 7.9), wall, [7.35, 2.18, -48]);
    mesh(root, new THREE.BoxGeometry(8.0, 4.35, 0.2), wall, [-6.4, 2.18, -44.05]);
    mesh(root, new THREE.BoxGeometry(8.0, 4.35, 0.2), wall, [3.4, 2.18, -44.05]);
    mesh(root, new THREE.BoxGeometry(1.8, 1.5, 0.2), wall, [-1.5, 3.62, -44.05]);
    mesh(root, new THREE.BoxGeometry(17.6, 0.16, 7.8), wall, [-1.5, 4.42, -48]);
    const farmhousePhotos = [
      { src: './assets/fotos/quinta/57ddba70-d2e9-4f1c-bd7b-a106988dafb4.jpeg', x: -6, aspect: 900 / 1600 },
      { src: './assets/fotos/quinta/6c35b9f3-f456-4142-aab7-8a7297a47555.jpeg', x: -2.2, aspect: 1600 / 900 },
      { src: './assets/fotos/quinta/036021f4-4b4e-49b8-9c7e-7f7d525bfc81.jpeg', x: 2, aspect: 900 / 1600 },
      { src: './assets/fotos/quinta/5f33ac9e-4c33-4adf-bdd0-33c72015f765.jpeg', x: 6, aspect: 1600 / 900 }
    ];
    const photoLoader = new THREE.TextureLoader();
    for (const photo of farmhousePhotos) {
      const height = photo.aspect < 1 ? 1.75 : 1.55;
      const width = height * photo.aspect;
      const frame = new THREE.Group();
      frame.position.set(photo.x, 2.8, -51.76);
      root.add(frame);
      const border = mesh(frame, new THREE.BoxGeometry(width + 0.2, height + 0.2, 0.13), mat('#ad7951', 0.7), [0, 0, 0]);
      mesh(frame, new THREE.BoxGeometry(width + 0.07, height + 0.07, 0.045), mat('#f0e2c6', 0.8), [0, 0, 0.075]);
      const photoMaterial = new THREE.MeshBasicMaterial({ color: '#302820' });
      mesh(frame, new THREE.PlaneGeometry(width, height), photoMaterial, [0, 0, 0.105]);
      photoLoader.load(photo.src, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        photoMaterial.map = texture;
        photoMaterial.color.set('#ffffff');
        photoMaterial.needsUpdate = true;
      });

      const photoRoot = new THREE.Group();
      photoRoot.position.copy(frame.position);
      photoRoot.userData.kind = 'farm-house-photo';
      photoRoot.userData.src = photo.src;
      photoRoot.userData.setHover = (active) => {
        border.material.emissive.set(active ? '#f0be70' : '#000000');
        border.material.emissiveIntensity = active ? 0.35 : 0;
      };
      mesh(photoRoot, new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({
        transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
      }), [0, 0, 0.145]);
      interactive.push(photoRoot);
    }
    mesh(root, new THREE.BoxGeometry(3.2, 0.16, 1.2), timber, [1.5, 0.8, -47.7]);
    for (const x of [0.35, 2.65]) for (const z of [-48.05, -47.35]) mesh(root, new THREE.BoxGeometry(0.11, 0.76, 0.11), timber, [x, 0.4, z]);
    mesh(root, new THREE.BoxGeometry(3.0, 0.08, 0.95), cloth, [-5.7, 0.42, -47.1]);
    const exitRoot = new THREE.Group(); exitRoot.userData.kind = 'farm-house-exit';
    const exitHit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.7, 0.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
    exitHit.position.set(-1.5, 1.35, -44.12); exitRoot.add(exitHit); root.add(exitRoot); interactive.push(exitRoot);
    const egg = new THREE.Group(); egg.position.set(1.5, 0.86, -47.7); egg.userData.kind = 'farm-beethoven-egg'; root.add(egg);
    const shell = mat('#eee8d8'), speck = mat('#a9936d'), hay = mat('#c4a767');
    mesh(egg, new THREE.SphereGeometry(0.55, 14, 11), hay, [0, -0.36, 0], [1.45, 0.22, 1.05]);
    const wholeShell = mesh(egg, new THREE.SphereGeometry(0.42, 12, 10), shell, [0, 0, 0], [0.78, 1.12, 0.74]);
    const crackedShell = new THREE.Group(); crackedShell.visible = false; egg.add(crackedShell);
    mesh(crackedShell, new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.53), shell, [-0.08, 0.08, 0], [0.78, 1.12, 0.74], [0, 0, -0.22]);
    mesh(crackedShell, new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), shell, [0.08, -0.06, 0], [0.78, 1.12, 0.74], [0, 0, 0.2]);
    const shellSpecks = new THREE.Group(); egg.add(shellSpecks);
    for (const [x, y, z] of [[-0.18, 0.08, 0.29], [0.17, -0.2, 0.27], [0.2, 0.19, 0.17], [-0.08, -0.34, 0.22]]) mesh(shellSpecks, new THREE.SphereGeometry(0.035, 6, 5), speck, [x, y, z]);
    const peacocks = [makePeacock(root, -7.2, -48.8), makePeacock(root, 4.4, -48.8, { teal: '#37758e', blue: '#3b4e8d', green: '#3b7856' })];
    const wolf = makeFarmWolf(root); wolf.root.position.set(-1.5, 0, -44.3); wolf.root.rotation.y = Math.PI / 2;
    const eggHit = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
    egg.add(eggHit); interactive.push(egg);
    return { root, egg, wholeShell, crackedShell, shellSpecks, peacocks, wolf, exitRoot, getEggFocus() { return egg.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.2, 0)); } };
  }
  function buildWoodenMusicStage(parent, cx, cz, width = 8, depth = 4.8) {
    const stage = new THREE.Group();
    stage.position.set(cx, 0, cz);
    parent.add(stage);
    const darkWood = mat('#493225'), edgeWood = mat('#68452d'), plankColors = ['#805638', '#8e6040', '#765033'];
    mesh(stage, new THREE.BoxGeometry(width, 0.24, depth), darkWood, [0, 0.14, 0]);
    for (let plank = 0; plank < 10; plank++) {
      const z = -depth / 2 + depth * (plank + 0.5) / 10;
      mesh(stage, new THREE.BoxGeometry(width - 0.08, 0.055, depth / 10 - 0.035), mat(plankColors[plank % plankColors.length]), [0, 0.292, z]);
    }
    for (const x of [-width / 2 + 0.04, width / 2 - 0.04]) {
      mesh(stage, new THREE.BoxGeometry(0.13, 0.28, depth + 0.06), edgeWood, [x, 0.14, 0]);
    }
    for (const z of [-depth / 2 + 0.04, depth / 2 - 0.04]) {
      mesh(stage, new THREE.BoxGeometry(width, 0.28, 0.13), edgeWood, [0, 0.14, z]);
    }
    for (const x of [-width * 0.36, width * 0.36]) {
      for (const z of [-depth * 0.34, depth * 0.34]) {
        mesh(stage, new THREE.BoxGeometry(0.22, 0.34, 0.22), darkWood, [x, -0.16, z]);
      }
    }
    mesh(stage, new THREE.BoxGeometry(2.5, 0.13, 0.58), edgeWood, [0, 0.065, depth / 2 + 0.26]);
    mesh(stage, new THREE.BoxGeometry(1.95, 0.12, 0.48), mat('#805638'), [0, 0.18, depth / 2 + 0.2]);
    return stage;
  }
  function buildStageBackdropFence(parent, cx, z, width) {
    const timber = mat('#71533a'), rail = mat('#9a7650');
    for (let x = cx - width / 2; x <= cx + width / 2 + 0.01; x += 2.4) {
      mesh(parent, new THREE.BoxGeometry(0.17, 1.65, 0.17), timber, [x, 0.8, z]);
    }
    for (const y of [0.55, 1.14]) {
      mesh(parent, new THREE.BoxGeometry(width, 0.13, 0.12), rail, [cx, y, z]);
    }
  }
  function buildCassavaGroundBoard(parent, cx, cz) {
    const root = new THREE.Group();
    root.position.set(cx, 0, cz);
    root.visible = false;
    parent.add(root);
    const groove = new THREE.LineBasicMaterial({ color: '#533a27', transparent: true, opacity: 0.96 });
    const xGroove = new THREE.LineBasicMaterial({ color: '#4d3021', transparent: true, opacity: 0.98 });
    const oGroove = new THREE.LineBasicMaterial({ color: '#704b2d', transparent: true, opacity: 0.98 });
    const cell = 1.16, extent = cell * 1.5;
    function makeStroke(points, material = groove) {
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      geometry.setDrawRange(0, 0);
      const line = new THREE.Line(geometry, material);
      line.frustumCulled = false;
      line.renderOrder = 5;
      root.add(line);
      return { line, points };
    }
    function scratchLine(x1, z1, x2, z2, material = groove, wobble = 0) {
      const points = [];
      for (let step = 0; step <= 20; step++) {
        const t = step / 20;
        const wave = Math.sin(t * Math.PI * 3) * wobble;
        points.push(new THREE.Vector3(x1 + (x2 - x1) * t + wave, 0.035, z1 + (z2 - z1) * t - wave));
      }
      return makeStroke(points, material);
    }
    const gridStrokes = [
      scratchLine(-cell / 2, -extent, -cell / 2, extent, groove, 0.025),
      scratchLine(cell / 2, -extent, cell / 2, extent, groove, 0.025),
      scratchLine(-extent, -cell / 2, extent, -cell / 2, groove, 0.025),
      scratchLine(-extent, cell / 2, extent, cell / 2, groove, 0.025)
    ];
    const marks = Array.from({ length: 9 }, (_, index) => {
      const row = Math.floor(index / 3), column = index % 3;
      const cxCell = (column - 1) * cell, czCell = (row - 1) * cell;
      const inset = cell * 0.28;
      const xMark = [
        scratchLine(cxCell - inset, czCell - inset, cxCell + inset, czCell + inset, xGroove, 0.012),
        scratchLine(cxCell + inset, czCell - inset, cxCell - inset, czCell + inset, xGroove, 0.012)
      ];
      const circlePoints = [];
      for (let step = 0; step <= 36; step++) {
        const angle = Math.PI * 2 * step / 36;
        const wobble = 1 + Math.sin(angle * 3) * 0.025;
        circlePoints.push(new THREE.Vector3(cxCell + Math.cos(angle) * inset * wobble, 0.038, czCell + Math.sin(angle) * inset * wobble));
      }
      return { X: xMark, O: [makeStroke(circlePoints, oGroove)] };
    });
    const stick = new THREE.Group();
    const stickWood = mat('#795634', 0.96), stickTip = mat('#39291d', 0.98);
    mesh(stick, new THREE.CylinderGeometry(0.026, 0.038, 0.72, 6), stickWood, [0, 0, 0], [1, 1, 1], [0, 0, 0.52]);
    mesh(stick, new THREE.ConeGeometry(0.038, 0.12, 6), stickTip, [-0.18, -0.28, 0], [1, 1, 1], [0, 0, -0.52]);
    stick.visible = false;
    root.add(stick);
    let queue = [];
    let strokeIndex = 0;
    let strokeElapsed = 0;
    let animating = false;
    function reset() {
      for (const stroke of [...gridStrokes, ...marks.flatMap((mark) => [...mark.X, ...mark.O])]) {
        stroke.line.geometry.setDrawRange(0, 0);
      }
    }
    function enqueue(strokes) {
      for (const stroke of strokes) {
        stroke.line.geometry.setDrawRange(0, 0);
        queue.push(stroke);
      }
      if (queue.length && !animating) {
        strokeIndex = 0;
        strokeElapsed = 0;
        animating = true;
        stick.visible = true;
      }
    }
    function begin() {
      root.visible = true;
      reset();
      queue = [];
      animating = false;
      stick.visible = false;
      enqueue(gridStrokes);
    }
    function drawMark(index, mark) {
      if (!Number.isInteger(index) || index < 0 || index > 8 || !marks[index]?.[mark]) return;
      enqueue(marks[index][mark]);
    }
    function update(delta) {
      if (!animating) return;
      let remaining = delta;
      while (remaining > 0 && animating) {
        const stroke = queue[strokeIndex];
        const duration = 0.24;
        const step = Math.min(remaining, duration - strokeElapsed);
        strokeElapsed += step;
        remaining -= step;
        const progress = THREE.MathUtils.clamp(strokeElapsed / duration, 0, 1);
        const visiblePoints = Math.floor(progress * stroke.points.length);
        stroke.line.geometry.setDrawRange(0, visiblePoints > 1 ? visiblePoints : 0);
        const point = stroke.points[Math.max(0, Math.min(stroke.points.length - 1, visiblePoints - 1))];
        stick.position.set(point.x + 0.12, 0.42, point.z + 0.12);
        if (progress >= 1) {
          strokeIndex++;
          strokeElapsed = 0;
          if (strokeIndex >= queue.length) {
            animating = false;
            stick.visible = false;
            queue = [];
          }
        }
      }
    }
    return { begin, drawMark, update, isAnimating: () => animating, hide() { root.visible = false; animating = false; queue = []; stick.visible = false; } };
  }
  function buildOpenAnimalPen(parent, cx, cz, width, depth, kind) {
    const soil = mat('#8c714e'), straw = mat('#b59b68'), plaster = mat('#b5a68e'), stain = mat('#817660');
    mesh(parent, new THREE.PlaneGeometry(width - 0.3, depth - 0.3), soil, [cx, -0.12, cz], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < 13; i++) {
      const x = cx - width * 0.42 + i * width * 0.07;
      mesh(parent, new THREE.BoxGeometry(0.07, 0.025, 0.8 + (i % 3) * 0.25), straw, [x, -0.075, cz - 1 + (i % 4) * 0.55], [1, 1, 1], [0, (i % 2) * 0.4, (i % 3) * 0.08]);
    }
    makeFence(parent, cx, cz, width, depth, true);
    // Paredes baixas e manchadas protegem o fundo do abrigo, mantendo os lados abertos.
    const backZ = cz - depth / 2 + 0.35;
    mesh(parent, new THREE.BoxGeometry(width * 0.68, 2.05, 0.22), plaster, [cx, 1.02, backZ]);
    mesh(parent, new THREE.BoxGeometry(0.2, 2.05, depth * 0.45), plaster, [cx - width * 0.34, 1.02, backZ + depth * 0.2]);
    for (let i = 0; i < 8; i++) {
      mesh(parent, new THREE.BoxGeometry(0.16, 0.22 + (i % 3) * 0.1, 0.025), stain,
        [cx - width * 0.31 + i * width * 0.09, 0.35 + (i % 2) * 0.48, backZ + 0.125]);
    }
    const roofX = kind === 'chickens' ? cx : cx - width * 0.08;
    const roofZ = cz - depth * 0.23;
    for (const x of [roofX - width * 0.31, roofX + width * 0.31]) for (const z of [roofZ - 2.2, roofZ + 2.2]) {
      mesh(parent, new THREE.CylinderGeometry(0.1, 0.12, 3.4, 6), mat('#674b35'), [x, 1.7, z]);
    }
    makeTinRoof(parent, roofX, 3.55, roofZ, Math.min(width * 0.78, 10.5), 5.2);
    return { cx, cz, width, depth, soil, plaster };
  }
  function buildChickenGate(parent, cx, z, interactive) {
    const root = new THREE.Group();
    root.position.set(cx - 0.92, 0, z);
    root.userData.kind = 'farm-chicken-gate';
    parent.add(root);
    const wood = mat('#704a2e'), lightWood = mat('#a4774d'), iron = mat('#524c40');
    mesh(root, new THREE.BoxGeometry(1.82, 0.13, 0.12), wood, [0.91, 0.17, 0]);
    mesh(root, new THREE.BoxGeometry(1.82, 0.13, 0.12), wood, [0.91, 1.65, 0]);
    for (let i = 0; i < 6; i++) {
      const x = 0.14 + i * 0.31;
      mesh(root, new THREE.BoxGeometry(0.1, 1.56, 0.14), lightWood, [x, 0.91, 0]);
    }
    mesh(root, new THREE.BoxGeometry(0.08, 1.55, 0.16), iron, [1.73, 0.91, 0.04]);
    const lock = new THREE.Group();
    mesh(lock, new THREE.BoxGeometry(0.2, 0.24, 0.11), mat('#d9b45e'), [0, 0, 0]);
    mesh(lock, new THREE.TorusGeometry(0.075, 0.025, 6, 12, Math.PI), mat('#c8c0aa'), [0, 0.14, 0], [1, 1, 1], [0, 0, Math.PI]);
    lock.position.set(1.62, 0.82, 0.14); root.add(lock);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.45, 0.38), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    hit.position.set(0.9, 1.13, 0.1); root.add(hit);
    let opened = false, angle = 0;
    interactive.push(root);
    return {
      root,
      open() { if (opened) return false; opened = true; lock.visible = false; return true; },
      update(delta) { if (!opened) return; angle = THREE.MathUtils.damp(angle, Math.PI * 0.48, 5, delta); root.rotation.y = angle; },
      isUnlocked() { return opened; },
      isOpen() { return opened && angle > 1.1; }
    };
  }
  function buildVuvuzela(parent, x, z) {
    const root = new THREE.Group(); root.position.set(x, -0.24, z); root.visible = false; parent.add(root);
    const yellow = mat('#f2c51d', 0.54), green = mat('#128342', 0.58), dark = mat('#183526', 0.78);
    mesh(root, new THREE.CylinderGeometry(0.34, 0.075, 2.15, 16, 1, true), yellow, [0, 0.9, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
    mesh(root, new THREE.CylinderGeometry(0.265, 0.265, 0.055, 18), dark, [1.075, 0.9, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
    mesh(root, new THREE.TorusGeometry(0.34, 0.045, 7, 18), yellow, [1.075, 0.9, 0], [1, 1, 1], [0, Math.PI / 2, 0]);
    mesh(root, new THREE.CylinderGeometry(0.295, 0.275, 0.17, 14), green, [0.55, 0.9, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
    mesh(root, new THREE.CylinderGeometry(0.09, 0.09, 0.24, 12), yellow, [-1.12, 0.9, 0], [1, 1, 1], [0, 0, -Math.PI / 2]);
    return root;
  }
  function buildFarmKey(parent, x, y, z) {
    const root = new THREE.Group(); root.position.set(x, y, z); parent.add(root);
    const gold = mat('#f4cb55', 0.42), shadow = mat('#9c7027', 0.55);
    mesh(root, new THREE.TorusGeometry(0.19, 0.065, 8, 18), gold, [-0.2, 0, 0]);
    mesh(root, new THREE.BoxGeometry(0.72, 0.12, 0.11), gold, [0.29, 0, 0]);
    mesh(root, new THREE.BoxGeometry(0.13, 0.24, 0.12), shadow, [0.48, -0.12, 0]);
    mesh(root, new THREE.BoxGeometry(0.13, 0.2, 0.12), gold, [0.13, -0.14, 0]);
    return root;
  }
  function build(group, interactive = []) {
    const bounds = { minX: -54, maxX: 72, minZ: -112, maxZ: 38 };
    const instanceTransform = new THREE.Object3D();
    const makeInstanceMatrix = (position, scale, rotation = [0, 0, 0]) => {
      instanceTransform.position.set(...position);
      instanceTransform.scale.set(...scale);
      instanceTransform.rotation.set(...rotation);
      instanceTransform.updateMatrix();
      return instanceTransform.matrix.clone();
    };
    const addInstances = (geometry, material, matrices) => {
      if (!matrices.length) return;
      const instances = new THREE.InstancedMesh(geometry, material, matrices.length);
      for (let i = 0; i < matrices.length; i++) instances.setMatrixAt(i, matrices[i]);
      instances.instanceMatrix.needsUpdate = true;
      instances.castShadow = false;
      instances.receiveShadow = false;
      instances.computeBoundingSphere();
      group.add(instances);
    };
    const bendStartZ = -37, bendLength = 35;
    mesh(group, new THREE.PlaneGeometry(200, 190), shared.grass, [0, -0.22, -42], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    // O caminho ondula muito ligeiramente e estreita em perspetiva até à casa.
    const vertices = [], indices = [], uvs = [];
    const rows = 120;
    for (let i = 0; i <= rows; i++) {
      const z = 35 - i * 1.25, t = i / rows;
      const bend = THREE.MathUtils.clamp((bendStartZ - z) / bendLength, 0, 1);
      const centerX = 25 * bend * bend * (3 - 2 * bend);
      const farmRoadWidth = 8.5 - t * 1.7;
      const forestBlend = THREE.MathUtils.clamp((8 - z) / 36, 0, 1);
      const forestEase = forestBlend * forestBlend * (3 - 2 * forestBlend);
      const width = THREE.MathUtils.lerp(2.15, farmRoadWidth, forestEase);
      const dip = -0.08 - t * 0.1;
      vertices.push(centerX - width, dip, z, centerX + width, dip, z); uvs.push(0, t * 16, 1, t * 16);
      if (i < rows) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); roadGeo.setIndex(indices); roadGeo.computeVertexNormals();
    const road = new THREE.Mesh(roadGeo, shared.earth); road.receiveShadow = true; group.add(road);
    const rut = mat('#b68c51');
    for (let side of [-1, 1]) for (let i = 0; i < 34; i++) {
      const z = 29 - i * 3.7, t = THREE.MathUtils.clamp((35 - z) / 150, 0, 1);
      const bend = THREE.MathUtils.clamp((bendStartZ - z) / bendLength, 0, 1), centerX = 25 * bend * bend * (3 - 2 * bend);
      const x = centerX + side * (2.1 + (i % 3) * 0.12);
      mesh(group, new THREE.BoxGeometry(0.13, 0.025, 2.2), rut, [x, -0.09 - t * 0.1, z], [1, 1, 1], [0, 0, (i % 2 ? 0.04 : -0.04)]);
    }
    // Fileira alinhada de eucaliptos à direita do caminho.
    const eucalyptusTrunks = [], eucalyptusBranches = [], eucalyptusCrowns = [];
    const eucalyptusBranchLeaves = [[], []];
    const eucalyptusTrunkGeometry = new THREE.CylinderGeometry(0.25, 0.42, 1, 7);
    const eucalyptusBranchGeometry = new THREE.CylinderGeometry(0.045, 0.09, 1, 5);
    const eucalyptusBranchLeafGeometry = new THREE.SphereGeometry(1, 7, 5);
    const eucalyptusCrownGeometry = new THREE.SphereGeometry(1, 9, 6);
    for (let i = 0; i < 24; i++) {
      const z = 31 - i * 4.25, bend = THREE.MathUtils.clamp((bendStartZ - z) / bendLength, 0, 1);
      const x = 9 + 25 * bend * bend * (3 - 2 * bend) + (i % 3) * 0.42, height = 13 + (i % 4) * 1.5;
      eucalyptusTrunks.push(makeInstanceMatrix([x, height / 2 - 0.2, z], [1, height, 1]));
      for (let b = 0; b < 5; b++) {
        const yy = height * (0.57 + b * 0.075), reach = 2.2 + (b % 2) * 0.8;
        eucalyptusBranches.push(makeInstanceMatrix([x - reach * 0.32, yy, z], [1, reach, 1], [0, 0, -0.72]));
        eucalyptusBranchLeaves[i % 2].push(makeInstanceMatrix([x - reach * 0.58, yy + 0.5, z], [1.4, 0.5, 0.55]));
      }
      eucalyptusCrowns.push(makeInstanceMatrix([x, height + 0.25, z], [1.55, 1.1, 1.35]));
    }
    addInstances(eucalyptusTrunkGeometry, shared.bark, eucalyptusTrunks);
    addInstances(eucalyptusBranchGeometry, shared.bark, eucalyptusBranches);
    addInstances(eucalyptusBranchLeafGeometry, shared.darkLeaf, eucalyptusBranchLeaves[0]);
    addInstances(eucalyptusBranchLeafGeometry, shared.leaf, eucalyptusBranchLeaves[1]);
    addInstances(eucalyptusCrownGeometry, shared.leaf, eucalyptusCrowns);
    // Árvores de copa larga fecham parcialmente a vista ao longo da estrada,
    // mantendo livres o caminho e as entradas dos currais.
    const trunkGeometry = new THREE.CylinderGeometry(0.28, 0.44, 1, 7);
    const canopyGeometry = new THREE.SphereGeometry(1, 9, 7);
    const canopyInstances = {
      near: { trunks: [], leaves: [[], []] },
      far: { trunks: [], leaves: [[], []] }
    };
    function makeCanopyTree(x, z, height, radius, seed = 0, distant = false) {
      const batch = distant ? canopyInstances.far : canopyInstances.near;
      batch.trunks.push(makeInstanceMatrix([x, height / 2, z], [1, height, 1]));
      const crownY = height * 0.78;
      const clumps = [
        [0, 0.16, 0, 1, 0.78, 0.94],
        [-0.62, -0.02, 0.1, 0.72, 0.62, 0.76],
        [0.58, 0.03, -0.12, 0.76, 0.64, 0.78],
        [-0.08, 0.38, -0.08, 0.69, 0.66, 0.7],
        [0.05, -0.23, 0.5, 0.68, 0.55, 0.68]
      ];
      clumps.forEach(([ox, oy, oz, sx, sy, sz], index) => {
        const materialIndex = (index + seed) % 3 === 0 ? 0 : 1;
        batch.leaves[materialIndex].push(makeInstanceMatrix(
          [x + ox * radius, crownY + oy * radius, z + oz * radius],
          [radius * sx, radius * sy, radius * sz]
        ));
      });
    }
    // Faixa irregular de árvores à esquerda, afastada da casa e do caminho.
    [
      [-24, 5, 12, 3.7], [-28, -10, 14, 4.2], [-24, -26, 13, 4.1],
      [-39, -43, 15, 4.6], [-43, -61, 14, 4.2], [-39, -79, 16, 4.8], [-45, -97, 13, 4.1]
    ].forEach(([x, z, height, radius], i) => makeCanopyTree(x, z, height, radius, i));
    // Uma borda verde distante do lado dos piquetes, sem ocupar os recintos.
    for (let i = 0; i < 7; i++) {
      const z = 4 - i * 16;
      makeCanopyTree(77 + (i % 2) * 2.5, z, 12 + (i % 3) * 1.8, 4.2 + (i % 2) * 0.45, i + 1);
    }
    // Clareira de entrada: copas e bananeiras escondem a vedação que fica atrás do bosque.
    [
      [-8.5, 36, 14, 4.1], [-9.1, 23, 13, 3.8], [-8.6, 10, 14, 4.1],
      [-9.4, -3, 13, 3.7], [-10, -15, 13, 3.8],
      [15, 34, 15, 4.2], [15.5, 21, 14, 3.9], [16, 8, 14, 4.1], [16, -5, 13, 3.8]
    ].forEach(([x, z, height, radius], i) => makeCanopyTree(x, z, height, radius, i));
    const bananaLeaves = [mat('#367b43'), mat('#4c914b'), mat('#285f38')];
    function makeBananaPlant(x, z, scale = 1) {
      mesh(group, new THREE.CylinderGeometry(0.13, 0.22, 1, 7), shared.wood,
        [x, 0.9 * scale, z], [scale, 1.8 * scale, scale]);
      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7;
        mesh(group, new THREE.SphereGeometry(1, 9, 6), bananaLeaves[i % bananaLeaves.length],
          [x + Math.cos(angle) * 0.88 * scale, 2.05 * scale + (i % 3) * 0.12, z + Math.sin(angle) * 0.88 * scale],
          [1.6 * scale, 0.14 * scale, 0.48 * scale], [0, angle, -0.42 + (i % 2) * 0.16]);
      }
    }
    [[-5.7, 29, 1], [5.8, 27, 0.9], [-5.4, 16, 0.88], [5.6, 14, 0.92], [-5.5, 3, 0.84], [5.7, 1, 0.86]]
      .forEach(([x, z, scale]) => makeBananaPlant(x, z, scale));
    // Um riacho raso e uma ponte de troncos atravessam o trilho da floresta.
    const stream = new THREE.MeshStandardMaterial({ color: '#496b57', roughness: 0.32, metalness: 0.02 });
    mesh(group, new THREE.PlaneGeometry(14, 3.1), stream, [0, -0.045, 2.4], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    const bank = mat('#71563b');
    for (const z of [0.72, 4.08]) mesh(group, new THREE.BoxGeometry(14, 0.16, 0.32), bank, [0, -0.035, z]);
    const bridgeLog = mat('#755337'), bridgePlank = mat('#98714a');
    for (const x of [-1.52, 1.52]) {
      mesh(group, new THREE.CylinderGeometry(0.2, 0.24, 6.7, 7), bridgeLog,
        [x, 0.035, 2.4], [1, 1, 1], [Math.PI / 2, 0, 0]);
      for (const z of [0.1, 4.7]) mesh(group, new THREE.CylinderGeometry(0.11, 0.14, 0.78, 6), bridgeLog, [x, 0.39, z]);
      mesh(group, new THREE.CylinderGeometry(0.09, 0.12, 4.7, 6), bridgeLog,
        [x, 0.69, 2.4], [1, 1, 1], [Math.PI / 2, 0, 0]);
    }
    for (let i = 0; i < 10; i++) {
      const z = 0.15 + i * 0.5;
      mesh(group, new THREE.BoxGeometry(3.35, 0.16, 0.43), i % 3 ? bridgePlank : bridgeLog, [0, 0.19, z],
        [1, 1, 1], [0, (i % 2 ? 0.025 : -0.025), 0]);
    }
    // Barranco seco, palmeira e mangueira no lado esquerdo.
    mesh(group, new THREE.SphereGeometry(1, 24, 12), shared.dry, [-17, 1.1, -24], [11, 4.6, 43]);
    mesh(group, new THREE.CylinderGeometry(0.26, 0.48, 12, 9), shared.bark, [-9, 5.7, -13], [1, 1, 1], [0, 0, -0.12]);
    for (let i = 0; i < 11; i++) {
      const a = i * Math.PI * 2 / 11;
      const frond = mesh(group, new THREE.ConeGeometry(0.55, 7.6, 7), shared.darkLeaf, [-9 + Math.cos(a) * 2.5, 12 + Math.sin(a * 2) * 0.7, -13 + Math.sin(a) * 2.5], [1, 1, 0.36]);
      frond.rotation.z = Math.cos(a) * 0.95; frond.rotation.x = Math.sin(a) * 0.95; frond.rotation.y = -a;
    }
    mesh(group, new THREE.CylinderGeometry(0.52, 0.72, 6.5, 9), shared.wood, [-8.5, 3.1, -1]);
    mesh(group, new THREE.SphereGeometry(1, 16, 11), shared.darkLeaf, [-8.5, 7.5, -1], [5.2, 3.5, 4.8]);
    for (let i = 0; i < 4; i++) mesh(group, new THREE.SphereGeometry(1, 9, 7), shared.leaf, [-11 + i * 1.7, 8 + (i % 2), -2 - (i % 2) * 1.5], [2.4, 1.8, 2.3]);
    // Colinas suaves e manchas de mata no horizonte.
    for (let i = 0; i < 7; i++) mesh(group, new THREE.SphereGeometry(1, 18, 10), i % 2 ? shared.dry : shared.grass, [-39 + i * 13, 3 + (i % 3), -126], [18, 8 + (i % 3), 9]);
    // Bosque em duas linhas escalonadas: as copas sobrepostas escondem o horizonte aberto.
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 25; i++) {
        const x = -76 + i * 6.35 + row * 2.9;
        const z = -110 - row * 8 - (i % 4) * 0.9;
        const height = 12 + (i * 3 + row) % 6;
        const radius = 3.9 + ((i + row) % 3) * 0.45;
        makeCanopyTree(x, z, height, radius, i + row, true);
      }
    }
    for (const batch of [canopyInstances.near, canopyInstances.far]) {
      addInstances(trunkGeometry, shared.wood, batch.trunks);
      addInstances(canopyGeometry, shared.leaf, batch.leaves[0]);
      addInstances(canopyGeometry, shared.darkLeaf, batch.leaves[1]);
    }
    // Cerca perimetral: mantém o passeio dentro de toda a área explorável.
    buildFarmPerimeter(group, bounds.minX - 2, bounds.maxX + 2, bounds.minZ - 2, bounds.maxZ + 2);
    // O interior da casa fica alinhado com a porta da casa elevada em frente ao galinheiro.
    const farmhouse = new THREE.Group(); farmhouse.position.set(61.5, 0, -14); group.add(farmhouse);
    const houseExterior = new THREE.Group(); farmhouse.add(houseExterior);
    mesh(houseExterior, new THREE.BoxGeometry(18, 5.1, 0.26), shared.wall, [-1.5, 2.35, -51.87]);
    mesh(houseExterior, new THREE.BoxGeometry(0.26, 5.1, 8), shared.wall, [-10.37, 2.35, -48]);
    mesh(houseExterior, new THREE.BoxGeometry(0.26, 5.1, 8), shared.wall, [7.37, 2.35, -48]);
    mesh(houseExterior, new THREE.BoxGeometry(8.05, 5.1, 0.26), shared.wall, [-6.4, 2.35, -44.13]);
    mesh(houseExterior, new THREE.BoxGeometry(8.05, 5.1, 0.26), shared.wall, [3.4, 2.35, -44.13]);
    mesh(houseExterior, new THREE.BoxGeometry(1.9, 2.25, 0.26), shared.wall, [-1.5, 3.975, -44.13]);
    mesh(houseExterior, new THREE.BoxGeometry(20, 0.32, 9.5), shared.roof, [-1.5, 4.98, -48]);
    mesh(houseExterior, new THREE.BoxGeometry(10.2, 0.32, 9.8), shared.tile, [-6.6, 6.15, -48], [1, 1, 1], [0, 0, 0.43]);
    mesh(houseExterior, new THREE.BoxGeometry(10.2, 0.32, 9.8), shared.tile, [3.6, 6.15, -48], [1, 1, 1], [0, 0, -0.43]);
    // Linhas subtis de telhas e cumeeira tornam o telhado legível à distância.
    for (let z = -52; z <= -44; z += 1.05) {
      mesh(houseExterior, new THREE.BoxGeometry(9.8, 0.055, 0.11), shared.roof, [-6.6, 6.15, z], [1, 1, 1], [0, 0, 0.43]);
      mesh(houseExterior, new THREE.BoxGeometry(9.8, 0.055, 0.11), shared.roof, [3.6, 6.15, z], [1, 1, 1], [0, 0, -0.43]);
    }
    mesh(houseExterior, new THREE.CylinderGeometry(0.18, 0.18, 9.8, 8), shared.roof, [-1.5, 8.2, -48], [1, 1, 1], [Math.PI / 2, 0, 0]);
    mesh(houseExterior, new THREE.BoxGeometry(7, 3.5, 6), shared.wall, [-13.3, 1.55, -47.3]);
    mesh(houseExterior, new THREE.BoxGeometry(7.6, 0.25, 6.5), shared.tile, [-13.3, 3.4, -47.3]);
    for (let x = -8.2; x <= 5.3; x += 4.5) {
      mesh(houseExterior, new THREE.BoxGeometry(1.75, 1.9, 0.16), shared.blue, [x, 2.55, -43.88]);
      mesh(houseExterior, new THREE.BoxGeometry(1.95, 0.13, 0.2), shared.wood, [x, 3.58, -43.78]);
      mesh(houseExterior, new THREE.BoxGeometry(0.12, 1.9, 0.22), shared.wall, [x, 2.55, -43.68]);
    }
    houseExterior.visible = false;
    const windowHouse = buildRaisedFarmHouse(group, 57, -62);
    const farmhouseDoor = buildFarmhouseDoor(windowHouse, interactive, 3, 3.48);
    const farmhouseInterior = buildFarmhouseInterior(farmhouse, interactive);
    const beethoven = makeFarmDog(group, -13.2, -46.6, 'Beethoven', '#f1eee5', interactive, '#262626');
    beethoven.active = false;
    beethoven.root.visible = false;
    const sol = makeFarmDog(group, 37, -60.5, 'Sol', '#d9c9a7', interactive);
    sol.active = false;
    sol.root.visible = false;
    let beethovenHatchStage = 'idle';
    let beethovenHatchElapsed = 0;
    let beethovenJumpStart = new THREE.Vector3();
    let beethovenJumpEnd = new THREE.Vector3();
    let beethovenWolfStage = 'idle';
    let beethovenWolfElapsed = 0;
    let beethovenStoryHold = false;
    // Um pequeno alpendre frontal com pilares de madeira.
    mesh(houseExterior, new THREE.BoxGeometry(5.2, 0.24, 2.3), shared.tile, [-1.5, 4.0, -42.85]);
    for (let x of [-3.8, 0.8]) mesh(houseExterior, new THREE.CylinderGeometry(0.09, 0.11, 3.8, 7), shared.wood, [x, 2.05, -42.2]);
    // O caminho curva para a direita e abre um ramal que percorre os currais.
    function makeDirtTrack(points, width) {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, -0.045, z)), false, 'centripetal');
      const positions = [], indices = [], steps = 80;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, p = curve.getPointAt(t), tangent = curve.getTangentAt(t);
        const nx = -tangent.z, nz = tangent.x;
        const w = width * (0.92 + 0.08 * Math.sin(t * Math.PI));
        positions.push(p.x - nx * w / 2, p.y, p.z - nz * w / 2, p.x + nx * w / 2, p.y, p.z + nz * w / 2);
        if (i < steps) { const n = i * 2; indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setIndex(indices); geo.computeVertexNormals();
      const track = new THREE.Mesh(geo, shared.earth); track.receiveShadow = true; group.add(track);
      const sideRut = mat('#b48b52');
      for (let i = 3; i < steps; i += 9) {
        const t = i / steps, p = curve.getPointAt(t), tangent = curve.getTangentAt(t), nx = -tangent.z, nz = tangent.x;
        for (const sign of [-1, 1]) mesh(group, new THREE.BoxGeometry(0.12, 0.025, 1.35), sideRut,
          [p.x + nx * sign * 1.55, -0.012, p.z + nz * sign * 1.55], [1, 1, 1], [0, Math.atan2(tangent.x, tangent.z), 0]);
      }
    }
    makeDirtTrack([[21, -64], [25, -72], [32, -79], [47, -82], [65, -78]], 7.2);
    makeDirtTrack([[37, -80], [37, -87], [38, -91]], 4.5);
    makeDirtTrack([[44, -81], [52, -85], [58, -91]], 4.5);


    makeLemonTree(group, 13, -57);
    makeLemonTree(group, 27, -52.5);
    const cassava = buildCassavaPlot(group, interactive);
    const cassavaBoard = buildCassavaGroundBoard(group, 1.5, -56.5);
    buildWoodenMusicStage(group, 6.5, -77, 8, 5.2);
    buildStageBackdropFence(group, 6.5, -82.5, 16);
    const farmLake = buildFarmLake(group, 6.5, -94);
    const valentina = makeFarmDog(group, 17.4, -93, 'Valentina', '#c8a47a', interactive);
    let postFarewellArrangement = false;
    let farewellGathered = false;
    let valentinaLakeJump = null;
    function startValentinaLakeJump(destination = farmLake.center, splashScore = 7.6, duration = 1.65) {
      const start = valentina.root.position.clone();
      const landing = destination.clone();
      valentina.root.rotation.set(0, 0, 0);
      valentina.active = false;
      valentinaLakeJump = { start, destination: landing, splashScore, elapsed: 0, duration };
      valentina.root.rotation.y = Math.atan2(-(destination.z - start.z), destination.x - start.x);
    }
    function placeValentinaAtGroundJumpStart() {
      valentinaLakeJump = null;
      valentina.active = false;
      valentina.root.position.copy(farmLake.groundJumpStart);
      valentina.root.rotation.set(0, Math.PI, 0);
      valentina.legs.forEach((leg) => { leg.rotation.z = 0; });
    }
    function valentinaJumpsToSmallRock() {
      valentina.active = false;
      const start = valentina.root.position.clone();
      const destination = farmLake.smallRock.position.clone();
      destination.y = farmLake.smallRockTop;
      valentinaLakeJump = { start, destination, splashScore: 0, elapsed: 0, duration: 1.05 };
      valentina.root.rotation.y = Math.atan2(-(destination.z - start.z), destination.x - start.x);
    }
    function updateValentinaLakeJump(delta) {
      if (!valentinaLakeJump) return;
      valentinaLakeJump.elapsed += delta;
      const progress = THREE.MathUtils.clamp(valentinaLakeJump.elapsed / valentinaLakeJump.duration, 0, 1);
      valentina.root.position.lerpVectors(valentinaLakeJump.start, valentinaLakeJump.destination, progress);
      valentina.root.position.y += Math.sin(progress * Math.PI) * (valentinaLakeJump.splashScore ? 2.8 : 1.25);
      valentina.legs.forEach((leg, index) => { leg.rotation.z = Math.sin(progress * Math.PI + index * Math.PI * 0.5) * 0.62; });
      if (progress >= 1) {
        valentina.root.position.copy(valentinaLakeJump.destination);
        if (valentinaLakeJump.splashScore) farmLake.createSplash(valentinaLakeJump.destination, valentinaLakeJump.splashScore);
        valentinaLakeJump = null;
      }
    }
    function valentinaGivesUp() {
      valentina.active = false;
      valentina.root.position.set(14.5, 0, -89.5);
      valentina.root.rotation.set(0, Math.PI * 0.72, -0.18);
      valentina.legs.forEach((leg, index) => { leg.rotation.z = index % 2 ? 0.32 : -0.32; });
    }
    function cancelValentinaLakeJump() {
      valentinaLakeJump = null;
      valentina.active = true;
      valentina.root.position.copy(farmLake.groundJumpStart);
      valentina.root.position.y = 0;
      valentina.root.rotation.set(0, Math.PI, 0);
      valentina.legs.forEach((leg) => { leg.rotation.z = 0; });
      valentina.target.copy(farmLake.groundJumpStart);
    }
    // Os primos ficam perto da entrada, enquanto músicos e guardiões ocupam os seus espaços.
    const characterAnchor = new THREE.Group();
    characterAnchor.name = 'farm-character-lineup-anchor';
    characterAnchor.position.set(7.5, 0, -7);
    group.add(characterAnchor);
    const musicScene = buildFarmMusicians(characterAnchor, interactive);
    musicScene.placeMusiciansOnStage(6.5, -77, 0.32, -4, -58);
    musicScene.placeGuardiansAtCassavaPlot(-0.5, -51.2, -4, -58);
    function getFarmRaceFinishPoint() {
      group.updateMatrixWorld(true);
      return group.worldToLocal(new THREE.Vector3(60, 0, -55.5));
    }
    const raceFinishPoint = getFarmRaceFinishPoint();
    const raceTrophy = makeFarmRaceTrophy(group, raceFinishPoint.x, 0.12, raceFinishPoint.z);
    let farmRaceScene = null;
    function addRaceGate(parent, curve, progress, label, finish = false) {
      const position = curve.getPointAt(progress), tangent = curve.getTangentAt(progress).normalize();
      const gate = new THREE.Group();
      gate.position.copy(position);
      gate.rotation.y = Math.atan2(-tangent.z, tangent.x);
      parent.add(gate);
      const wood = mat(finish ? '#69452d' : '#77543a'), cream = mat('#f3e7c7'), red = mat('#a94335'), black = mat('#302923');
      const half = 3.85;
      for (const side of [-1, 1]) {
        mesh(gate, new THREE.BoxGeometry(0.26, 4.15, 0.3), wood, [0, 2.02, side * half]);
        mesh(gate, new THREE.BoxGeometry(0.36, 0.3, 0.42), red, [0, 4.12, side * half]);
      }
      mesh(gate, new THREE.BoxGeometry(0.34, 0.3, half * 2 + 0.5), wood, [0, 4.0, 0]);
      const banner = new THREE.Group(); banner.position.set(-0.03, 3.38, 0); gate.add(banner);
      for (let index = 0; index < 9; index++) {
        mesh(banner, new THREE.BoxGeometry(0.12, 0.68, 0.84), index % 2 ? cream : (finish ? black : red), [0, 0, -half + index * 0.96]);
      }
      const sign = makeNameTag(label, 3.1, 0.78);
      sign.position.set(-0.12, 4.68, 0);
      sign.rotation.y = -Math.PI / 2;
      gate.add(sign);
      return gate;
    }
    function cloneFarmRaceAnimal(parent, animalId, flagOwned = false) {
      let sourceRoot, sourceLegs = [], sourceTail = null;
      if (animalId === 'sol') { sourceRoot = sol.root; sourceLegs = sol.legs; sourceTail = sol.tail; }
      else if (animalId === 'piglet') { sourceRoot = piglets[0]; sourceLegs = piglets[0].userData.legs || []; }
      else if (animalId === 'rosinha') { sourceRoot = sow; sourceLegs = sow.userData.legs || []; }
      else if (animalId === 'maju') { sourceRoot = maju.root; sourceLegs = maju.legs || []; }
      else if (animalId === 'hulk') { sourceRoot = horse; sourceLegs = horse.userData.legs || []; }
      else sourceRoot = hens[0];
      const savedUserData = [];
      sourceRoot.traverse((object) => { savedUserData.push([object, object.userData]); object.userData = {}; });
      let root;
      try { root = sourceRoot.clone(true); }
      finally { savedUserData.forEach(([object, userData]) => { object.userData = userData; }); }
      root.position.set(0, 0, 0);
      root.rotation.set(0, 0, 0);
      root.visible = true;
      parent.add(root);
      const copies = new Map();
      const pairNodes = (source, copy) => {
        copies.set(source, copy);
        source.children.forEach((child, index) => pairNodes(child, copy.children[index]));
      };
      pairNodes(sourceRoot, root);
      root.traverse((object) => { if (object.isSprite) object.visible = false; });
      const flag = flagOwned ? makeBrazilianFlag(parent, -1.1, 0.1, -0.42) : null;
      if (flag) { flag.scale.setScalar(0.58); flag.visible = true; }
      return {
        root,
        legs: sourceLegs.map((leg) => copies.get(leg)).filter(Boolean),
        tail: sourceTail ? copies.get(sourceTail) : null,
        flag,
        phase: Math.random() * Math.PI * 2
      };
    }
    function startFarmRaceScene(playerX, playerZ, runners, flagOwned) {
      if (farmRaceScene) endFarmRaceScene();
      const root = new THREE.Group(); group.add(root);
      const start = group.worldToLocal(new THREE.Vector3(6.2, 0, -2.2));
      const finish = getFarmRaceFinishPoint();
      const routePoints = [start,
        new THREE.Vector3(8.5, 0, -8), new THREE.Vector3(17, 0, -16),
        new THREE.Vector3(21, 0, -27), new THREE.Vector3(27, 0, -39),
        new THREE.Vector3(37, 0, -49), new THREE.Vector3(49, 0, -54), finish];
      const curve = new THREE.CatmullRomCurve3(routePoints, false, 'centripetal');
      const distance = curve.getLength();
      const samples = 100, halfWidth = 3.6, vertices = [], indices = [], uvs = [];
      for (let index = 0; index <= samples; index++) {
        const progress = index / samples, point = curve.getPointAt(progress), tangent = curve.getTangentAt(progress).normalize();
        const side = new THREE.Vector3(-tangent.z, 0, tangent.x);
        vertices.push(point.x - side.x * halfWidth, -0.07, point.z - side.z * halfWidth,
          point.x + side.x * halfWidth, -0.07, point.z + side.z * halfWidth);
        uvs.push(0, progress * 18, 1, progress * 18);
        if (index < samples) { const offset = index * 2; indices.push(offset, offset + 1, offset + 2, offset + 1, offset + 3, offset + 2); }
      }
      const trackGeometry = new THREE.BufferGeometry();
      trackGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      trackGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      trackGeometry.setIndex(indices); trackGeometry.computeVertexNormals();
      const track = new THREE.Mesh(trackGeometry, mat('#a17a4d'));
      track.receiveShadow = true; root.add(track);
      const edgeMaterial = new THREE.LineBasicMaterial({ color: '#e5c998', transparent: true, opacity: 0.78 });
      for (const sideSign of [-1, 1]) {
        const edgePoints = [];
        for (let index = 0; index <= samples; index++) {
          const point = curve.getPointAt(index / samples), tangent = curve.getTangentAt(index / samples).normalize();
          const side = new THREE.Vector3(-tangent.z, 0, tangent.x);
          edgePoints.push(new THREE.Vector3(point.x + side.x * halfWidth * sideSign, -0.045, point.z + side.z * halfWidth * sideSign));
        }
        root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(edgePoints), edgeMaterial));
      }
      const centerMaterial = mat('#c4a06b');
      for (let index = 0; index < 26; index++) {
        const progress = 0.035 + index * 0.036, point = curve.getPointAt(progress), tangent = curve.getTangentAt(progress);
        mesh(root, new THREE.BoxGeometry(0.78, 0.025, 0.1), centerMaterial,
          [point.x, -0.025, point.z], [1, 1, 1], [0, Math.atan2(-tangent.z, tangent.x), 0]);
      }
      addRaceGate(root, curve, 0.025, 'PARTIDA');
      addRaceGate(root, curve, 0.985, 'META', true);
      const laneOrder = [2, 0, 1, 3, 4];
      const racers = runners.map((runner, index) => {
        const actorRoot = new THREE.Group(); root.add(actorRoot);
        const visual = cloneFarmRaceAnimal(actorRoot, runner.animal.id, Boolean(runner.player && flagOwned));
        const rider = musicScene.createRaceRider(actorRoot, runner.driverId || 'laura', runner.animal.id);
        const laneIndex = runner.player ? laneOrder[0] : laneOrder[index];
        runner.visualLane = laneIndex;
        return { runner, actorRoot, visual, rider, laneOffset: (laneIndex - 2) * 1.05 };
      });
      const worldAnimalRoots = [beethoven.root, sol.root, valentina.root, sow, ...piglets, horse, ...hens, ...chicks, maju.root];
      const hiddenAnimals = worldAnimalRoots.map((animal) => ({ animal, visible: animal.visible }));
      worldAnimalRoots.forEach((animal) => { animal.visible = false; });
      const spectatorProgress = start.z < -42.5 ? [0.62, 0.69, 0.76, 0.83] : [0.32, 0.4, 0.48, 0.56];
      const spectatorPlacements = [
        { id: 'jair', progress: spectatorProgress[0] },
        { id: 'beatriz', progress: spectatorProgress[1] },
        { id: 'fabricio', progress: spectatorProgress[2] },
        { id: 'arlindo', progress: spectatorProgress[3] }
      ].map(({ id, progress }) => {
        const point = curve.getPointAt(progress), tangent = curve.getTangentAt(progress).normalize();
        const side = new THREE.Vector3(-tangent.z, 0, tangent.x);
        const x = point.x + side.x * 8.2, z = point.z + side.z * 8.2;
        return { id, x, z, targetX: point.x, targetZ: point.z };
      });
      const cheerers = musicScene.createRaceCheerers(root, spectatorPlacements);
      farmRaceScene = { root, curve, racers, cheerers, distance, finish, hiddenAnimals };
      updateFarmRaceScene(0, 0, runners, false);
      return { distance, camera: getFarmRaceCamera(0) };
    }
    function getFarmRacePose(progress = 0) {
      if (!farmRaceScene) return null;
      const t = THREE.MathUtils.clamp(progress, 0, 1);
      const position = farmRaceScene.curve.getPointAt(t);
      const tangent = farmRaceScene.curve.getTangentAt(t).normalize();
      return { position, yaw: Math.atan2(tangent.x, -tangent.z), tangent };
    }
    function getFarmRaceCamera(progress = 0) {
      const pose = getFarmRacePose(progress);
      if (!pose) return null;
      const right = new THREE.Vector3(-pose.tangent.z, 0, pose.tangent.x);
      const position = pose.position.clone().addScaledVector(pose.tangent, -6.5).addScaledVector(right, -3.2).add(new THREE.Vector3(0, 3.3, 0));
      const target = pose.position.clone().addScaledVector(pose.tangent, 5.2).add(new THREE.Vector3(0, 1.25, 0));
      return { position, target };
    }
    function updateFarmRaceScene(elapsed, delta, runners, running = false) {
      if (!farmRaceScene) return;
      for (const entry of farmRaceScene.racers) {
        const progress = THREE.MathUtils.clamp(entry.runner.progress || 0, 0, 1);
        const point = farmRaceScene.curve.getPointAt(progress), tangent = farmRaceScene.curve.getTangentAt(progress).normalize();
        const side = new THREE.Vector3(-tangent.z, 0, tangent.x);
        entry.actorRoot.position.set(point.x + side.x * entry.laneOffset, 0, point.z + side.z * entry.laneOffset);
        entry.actorRoot.rotation.y = Math.atan2(-tangent.z, tangent.x);
        const stride = elapsed * 12 + entry.visual.phase;
        entry.visual.root.position.y = running ? Math.abs(Math.sin(stride)) * 0.075 : 0;
        entry.visual.legs.forEach((leg, index) => { leg.rotation.z = running ? Math.sin(stride + (index % 2) * Math.PI) * 0.43 : 0; });
        if (entry.visual.tail) entry.visual.tail.rotation.z = running ? Math.sin(stride * 0.75) * 0.2 : 0;
        if (entry.visual.flag) entry.visual.flag.rotation.z = Math.sin(stride * 1.25) * 0.15;
        musicScene.updateRaceRider(entry.rider, elapsed, delta, running);
      }
      musicScene.updateRaceCheerers(farmRaceScene.cheerers, elapsed, delta);
      void runners;
    }
    function endFarmRaceScene() {
      if (!farmRaceScene) return;
      farmRaceScene.root.removeFromParent();
      farmRaceScene.hiddenAnimals.forEach(({ animal, visible }) => { animal.visible = visible; });
      farmRaceScene = null;
    }
    const mudPosition = new THREE.Vector3(54, 0, -80.8);
    buildMudPuddle(group, mudPosition.x, mudPosition.z);
    const horse = makeHorse(group, 39, -59);
    const horseName = makeNameTag('Hulk', 2.35, 0.66);
    horseName.position.set(-0.1, 3.35, 0); horse.add(horseName);
    const horseWalk = new THREE.CatmullRomCurve3([
      new THREE.Vector3(34.5, 0, -62.5), new THREE.Vector3(34.8, 0, -55.5),
      new THREE.Vector3(43.2, 0, -54.7), new THREE.Vector3(43.8, 0, -62.3)
    ], true, 'centripetal');
    const pigPen = buildOpenAnimalPen(group, 38, -95, 16, 14, 'pigs');
    const sow = makePig(group, 37, -95.3, 1.42, true, '#d7a09a');
    const piglets = [
      makePig(group, 36.2, -94.2, 0.42, false, '#cf8078'),
      makePig(group, 37.5, -94.4, 0.4, false, '#9b6b5b'),
      makePig(group, 38.3, -95.1, 0.43, false, '#d7b4a1'),
      makePig(group, 36.4, -96.1, 0.4, false, '#6d5951'),
      makePig(group, 38, -96.3, 0.39, false, '#ca8d80')
    ];
    for (const pig of piglets) pig.rotation.y = Math.PI * 0.5;
    sow.userData.kind = 'farm-rosinha';
    const sowHit = new THREE.Mesh(new THREE.SphereGeometry(1.45, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
    sowHit.position.y = 0.8; sow.add(sowHit); interactive.push(sow);
    const lostPiglets = [
      { id: 'lost-piglet-1', root: piglets[1], start: new THREE.Vector3(-31, 0, -73), home: new THREE.Vector3(35.9, 0, -92.6), size: 0.4 },
      { id: 'lost-piglet-2', root: piglets[3], start: new THREE.Vector3(20, 0, -87), home: new THREE.Vector3(37.4, 0, -92.7), size: 0.4 }
    ];
    for (const piglet of lostPiglets) {
      piglet.root.visible = false;
      piglet.root.userData.kind = 'farm-lost-piglet';
      piglet.root.userData.pigletId = piglet.id;
      piglet.root.userData.pigletState = 'hidden';
      piglet.root.userData.farmScale = piglet.size;
      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
      hit.position.y = 0.65; piglet.root.add(hit); interactive.push(piglet.root);
    }
    const brazilFlagReward = makeBrazilianFlag(group, farmLake.rock.position.x, 0.1, farmLake.rock.position.z + 1.2);

    // Galinheiro ao lado, com galinhas adultas, pintos e a rede sugerida pela fotografia.
    const chickenPen = buildOpenAnimalPen(group, 59, -95, 16, 14, 'chickens');
    const wirePositions = [], wireZ = chickenPen.cz + chickenPen.depth / 2 + 0.1;
    for (let x = chickenPen.cx - chickenPen.width / 2; x <= chickenPen.cx + chickenPen.width / 2; x += 0.42) {
      if (Math.abs(x - chickenPen.cx) < 1.05) continue;
      wirePositions.push(x, 0.18, wireZ, x, 2.05, wireZ);
    }
    for (let y = 0.28; y <= 2.02; y += 0.38) {
      wirePositions.push(chickenPen.cx - chickenPen.width / 2, y, wireZ, chickenPen.cx - 1.05, y, wireZ);
      wirePositions.push(chickenPen.cx + 1.05, y, wireZ, chickenPen.cx + chickenPen.width / 2, y, wireZ);
    }
    const wireGeo = new THREE.BufferGeometry(); wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
    group.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: '#b7ad98', transparent: true, opacity: 0.56 })));
    const chickenGate = buildChickenGate(group, chickenPen.cx, chickenPen.cz + chickenPen.depth / 2 + 0.13, interactive);
    const vuvuzela = buildVuvuzela(group, 9.3, -75.4);
    let heldVuvuzela = null;
    function setVuvuzelaEquipped(camera, equipped) {
      if (equipped && !heldVuvuzela) {
        heldVuvuzela = buildVuvuzela(camera, 0, 0);
        heldVuvuzela.position.set(0.56, -0.62, -1.05);
        heldVuvuzela.rotation.set(0, Math.PI / 2, -0.14);
        heldVuvuzela.scale.setScalar(0.44);
        mesh(heldVuvuzela, new THREE.CylinderGeometry(0.12, 0.15, 0.44, 8), mat('#eee8da'), [-0.62, 0.9, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
        mesh(heldVuvuzela, new THREE.SphereGeometry(0.17, 10, 8), mat('#d4a080'), [-0.34, 0.9, 0], [1, 0.85, 0.9]);
      }
      if (heldVuvuzela) heldVuvuzela.visible = equipped;
    }
    const hens = [makeChicken(group, 56.4, -94.5, 1.12, false, '#252622'), makeChicken(group, 61.5, -96, 1.06)];
    const chicks = [
      makeChicken(group, 57.7, -96, 0.55, true), makeChicken(group, 58.5, -94.8, 0.52, true),
      makeChicken(group, 60.2, -94.7, 0.51, true), makeChicken(group, 60.8, -96.5, 0.53, true)
    ];
    // Duas pequenas casas de paredes bege e telhado de chapa, perto dos currais.
    buildSimpleShed(group, 27, -106, 8, 6);
    const grainShed = buildGrainShed(group, 66, -106, 8, 6, interactive);

    // O nome acompanha a porca e fica visível sobre a cabeça.
    const pigLabel = makeNameTag('Rosinha', 2.45 / 1.42, 0.74 / 1.42);
    pigLabel.position.set(0.2, 1.68, 0); sow.add(pigLabel);

    // A Maju percorre o caminho entre o piquete e os dois currais.
    const maju = makeMaju(group);
    interactive.push(maju.root);
    const rewardAnimations = [];
    function collectRewardItem(type, camera, onComplete, startDelay = 0) {
      const isVuvuzela = type === 'vuvuzela';
      const isCassava = type === 'cassava';
      const isTrophy = type === 'race-trophy';
      const item = isVuvuzela ? vuvuzela : isCassava
        ? cassava.harvestedRoots
        : type === 'brazil-flag' ? brazilFlagReward
          : isTrophy ? raceTrophy
            : buildFarmKey(group, maju.root.position.x + 0.95, 1.05, maju.root.position.z);
      if (isCassava && item.parent !== group) group.attach(item);
      item.visible = true;
      const scale = item.scale.clone().multiplyScalar(isCassava ? 1.7 : type === 'key' ? 1.7 : 1.15);
      item.scale.copy(scale);
      item.updateMatrixWorld(true);
      rewardAnimations.push({
        item, camera, onComplete, isVuvuzela, isCassava, elapsed: -startDelay,
        origin: item.position.clone(), rotation: item.rotation.clone(), scale: item.scale.clone()
      });
    }
    function updateRewardAnimations(delta) {
      for (let index = rewardAnimations.length - 1; index >= 0; index--) {
        const animation = rewardAnimations[index];
        animation.elapsed += delta;
        if (animation.elapsed < 0) continue;
        const jumpDuration = 0.9, flyDuration = 1.35;
        const apex = animation.origin.clone().add(new THREE.Vector3(0, 3.2, 0));
        if (animation.elapsed < jumpDuration) {
          const progress = animation.elapsed / jumpDuration;
          animation.item.position.copy(animation.origin);
          animation.item.position.y += Math.sin(progress * Math.PI / 2) * 3.2;
          animation.item.rotation.set(
            animation.rotation.x + progress * Math.PI * 2.5,
            animation.rotation.y + progress * Math.PI * 3.2,
            animation.rotation.z + progress * Math.PI * 2.2
          );
        } else {
          const progress = THREE.MathUtils.clamp((animation.elapsed - jumpDuration) / flyDuration, 0, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          const worldTarget = animation.camera.getWorldPosition(new THREE.Vector3());
          const viewDirection = animation.camera.getWorldDirection(new THREE.Vector3());
          worldTarget.addScaledVector(viewDirection, 1.45);
          group.updateMatrixWorld(true);
          const target = group.worldToLocal(worldTarget);
          animation.item.position.lerpVectors(apex, target, eased);
          animation.item.position.y += Math.sin(progress * Math.PI) * 0.55;
          animation.item.rotation.set(
            animation.rotation.x + Math.PI * 2.5 + progress * Math.PI * 3.2,
            animation.rotation.y + Math.PI * 3.2 + progress * Math.PI * 4.1,
            animation.rotation.z + Math.PI * 2.2 + progress * Math.PI * 3.6
          );
          animation.item.scale.copy(animation.scale).multiplyScalar(1 - eased * 0.93);
        }
        if (animation.elapsed >= jumpDuration + flyDuration) {
          animation.item.scale.copy(animation.scale);
          if (animation.isVuvuzela) animation.item.visible = false;
          else if (animation.isCassava) animation.item.visible = false;
          else animation.item.removeFromParent();
          rewardAnimations.splice(index, 1);
          animation.onComplete?.();
        }
      }
    }
    const walkLoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(19, 0, -68), new THREE.Vector3(25, 0, -74),
      new THREE.Vector3(34, 0, -79), new THREE.Vector3(46, 0, -82),
      new THREE.Vector3(51, 0, -88), new THREE.Vector3(44, 0, -83),
      new THREE.Vector3(31, 0, -79)
    ], true, 'centripetal');

    // Poeira e pólen suspensos ao sol.
    const dustGeo = new THREE.BufferGeometry(), dustCount = 190, positions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) { positions[i * 3] = (Math.random() - 0.5) * 48; positions[i * 3 + 1] = Math.random() * 9; positions[i * 3 + 2] = 15 - Math.random() * 82; }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffe9aa', size: 0.075, transparent: true, opacity: 0.68, depthWrite: false })); group.add(dust);
    let majuPhase = 'roaming';
    let phaseStartedAt = 0;
    let lastPetAt = -Infinity;
    let petCount = 0;
    let hasSpoken = false;
    let cassavaChallengeWon = false;
    let currentElapsed = 0;
    const danceOrigin = new THREE.Vector3();
    function animateMaju(elapsed, delta) {
      currentElapsed = elapsed;
      if (majuPhase === 'farewell-belly') {
        maju.root.position.set(farewellGathered ? 47.2 : mudPosition.x, 0, farewellGathered ? -52.8 : mudPosition.z);
        maju.pivot.position.y = 1.074;
        maju.pivot.rotation.set(Math.PI, 0, 0);
        maju.root.rotation.y = -0.3;
        maju.name.visible = false;
      } else if (majuPhase === 'roaming') {
        const walkT = (elapsed * 0.023) % 1, walkPoint = walkLoop.getPointAt(walkT), tangent = walkLoop.getTangentAt(walkT);
        maju.root.position.set(walkPoint.x, 0, walkPoint.z);
        maju.root.rotation.y = Math.atan2(-tangent.z, tangent.x);
      } else if (majuPhase === 'dance') {
        const danceTime = elapsed - phaseStartedAt;
        const step = danceTime * 8;
        maju.root.position.x = danceOrigin.x + Math.sin(step) * 0.48;
        maju.root.position.y = Math.abs(Math.sin(step)) * 0.42;
        maju.root.position.z = danceOrigin.z + Math.sin(step * 2) * 0.14;
        maju.pivot.rotation.z = Math.sin(step) * 0.12;
        maju.root.rotation.y = Math.cos(step) >= 0 ? 0.18 : Math.PI - 0.18;
        if (danceTime >= 3.2) {
          majuPhase = 'to-mud';
          maju.root.position.y = 0;
          maju.pivot.rotation.z = 0;
        }
      }

      if (majuPhase === 'to-mud') {
        const dx = mudPosition.x - maju.root.position.x, dz = mudPosition.z - maju.root.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance <= 0.18) {
          maju.root.position.set(mudPosition.x, 0, mudPosition.z);
          majuPhase = 'belly';
          maju.pivot.position.y = 1.074;
          maju.pivot.rotation.set(Math.PI, 0, 0);
          maju.name.visible = false;
        } else {
          const travel = Math.min(distance, delta * 3.2);
          maju.root.position.x += dx / distance * travel;
          maju.root.position.z += dz / distance * travel;
          maju.root.position.y = 0;
          maju.root.rotation.y = Math.atan2(-dz, dx);
        }
      } else if (majuPhase === 'belly') {
        const petWiggle = currentElapsed - lastPetAt < 0.9 ? Math.sin((currentElapsed - lastPetAt) * 13) * 0.08 : 0;
        maju.pivot.rotation.x = Math.PI + petWiggle;
        maju.root.position.y = 0;
      }

      for (let i = 0; i < maju.legs.length; i++) {
        const opposite = i === 0 || i === 3 ? 0 : Math.PI;
        const stride = majuPhase === 'dance' ? 0.48 : ['belly', 'farewell-belly'].includes(majuPhase) ? 0.035 : 0.24;
        maju.legs[i].rotation.z = Math.sin(elapsed * (majuPhase === 'dance' ? 11 : 8.5) + opposite) * stride;
      }
    }
    function placeFarewellAnimals() {
      farewellGathered = true;
      const positions = [
        [beethoven, 52.2, -54.4], [sol, 55, -54.5], [valentina, 57.8, -54.5]
      ];
      for (const [dog, x, z] of positions) {
        dog.active = false;
        dog.root.visible = true;
        dog.root.position.set(x, 0, z);
        dog.root.rotation.set(0, Math.PI / 2, 0);
      }
      horse.position.set(67, 0, -53.7);
      horse.rotation.y = Math.PI / 2;
      sow.position.set(50.6, 0, -53.7);
      sow.rotation.set(0, Math.PI / 2, 0);
      const pigPlaces = [[48.4, -54.5], [49.3, -54.6], [50.2, -54.5], [51.1, -54.5], [52, -54.5]];
      piglets.forEach((pig, index) => {
        pig.visible = true;
        pig.userData.pigletState = 'home';
        pig.position.set(pigPlaces[index][0], 0, pigPlaces[index][1]);
      });
      majuPhase = 'farewell-belly';
      maju.root.position.set(47.2, 0, -52.8);
      maju.root.rotation.y = -0.3;
      hens.forEach((hen, index) => { hen.position.set(54 + index * 1.15, 0, -51.4); hen.visible = true; });
      chicks.forEach((chick, index) => { chick.position.set(53.3 + index * 0.66, 0, -50.2 + (index % 2) * 0.36); chick.visible = true; });
    }
    function resetAfterFarewell() {
      musicScene.resetAfterFarewell();
      valentinaLakeJump = null;
      farewellGathered = false;
      postFarewellArrangement = true;
      majuPhase = 'farewell-belly';
      maju.root.position.set(mudPosition.x, 0, mudPosition.z);
      maju.pivot.position.y = 1.074;
      maju.pivot.rotation.set(Math.PI, 0, 0);
      sow.position.set(50.6, 0, mudPosition.z);
      sow.rotation.set(0, Math.PI / 2, 0);
      const pigPlaces = [[51.8, -80.2], [52.7, -80.7], [53.2, -81.3], [51.5, -81.4], [52.1, -82.1]];
      piglets.forEach((pig, index) => {
        pig.visible = true;
        pig.userData.pigletState = 'home';
        pig.position.set(pigPlaces[index][0], 0, pigPlaces[index][1]);
      });
      hens.forEach((hen, index) => { hen.position.set(55 + index * 2.2, 0, -91.5 - index); hen.visible = true; });
      chicks.forEach((chick, index) => { chick.position.set(54.5 + index * 1.4, 0, -93.2 + (index % 2) * 1.7); chick.visible = true; });
      for (const dog of [beethoven, sol, valentina]) {
        dog.active = true;
        dog.root.visible = true;
        dog.nextWander = 2;
      }
      sol.root.position.set(horse.position.x, 0, horse.position.z + 1.25);
      beethoven.root.position.set(horse.position.x - 1.35, 0, horse.position.z - 1.05);
      valentina.root.position.set(horse.position.x + 1.25, 0, horse.position.z + 1.05);
    }
    function beginLostPigletSearch() {
      for (const piglet of lostPiglets) {
        if (piglet.root.userData.pigletState !== 'hidden') continue;
        piglet.root.position.copy(piglet.start);
        piglet.root.rotation.y = Math.PI * 0.5;
        piglet.root.scale.setScalar(piglet.size);
        piglet.root.userData.kind = 'farm-lost-piglet';
        piglet.root.userData.pigletState = 'lost';
        piglet.root.visible = true;
      }
    }
    function pickUpLostPiglet(id, camera) {
      const piglet = lostPiglets.find((entry) => entry.id === id);
      if (!piglet || piglet.root.userData.pigletState !== 'lost') return 'unavailable';
      piglet.root.removeFromParent();
      camera.add(piglet.root);
      piglet.root.position.set(-0.42, -0.78, -1.32);
      piglet.root.rotation.set(0, -0.24, 0.08);
      piglet.root.scale.setScalar(0.48);
      piglet.root.userData.kind = 'farm-carried-piglet';
      piglet.root.userData.pigletState = 'carried';
      return 'picked-up';
    }
    function returnLostPiglet(id) {
      const piglet = lostPiglets.find((entry) => entry.id === id);
      if (!piglet || piglet.root.userData.pigletState !== 'carried') return 'not-carried';
      piglet.root.removeFromParent();
      group.add(piglet.root);
      piglet.root.position.copy(piglet.home);
      piglet.root.rotation.set(0, Math.PI * 0.5, 0);
      piglet.root.scale.setScalar(piglet.size);
      piglet.root.userData.kind = 'farm-piglet-home';
      piglet.root.userData.pigletState = 'home';
      piglet.root.visible = true;
      return 'returned';
    }
    function interactRosinha(playerX, playerZ) {
      return Math.hypot(playerX - sow.position.x, playerZ - sow.position.z) <= 6 ? 'near' : 'too-far';
    }
    function openFarmhouse(playerX, playerZ, hasKey) {
      return farmhouseDoor.open(playerX, playerZ, hasKey);
    }
    function setFarmhouseInterior(inside) {
      windowHouse.visible = !inside;
      farmhouseInterior.root.visible = inside;
    }
    function beginBeethovenHatch() {
      if (beethoven.active || beethovenHatchStage !== 'idle') return false;
      farmhouseInterior.egg.visible = true;
      farmhouseInterior.wholeShell.visible = true;
      farmhouseInterior.crackedShell.visible = false;
      farmhouseInterior.shellSpecks.visible = true;
      farmhouseInterior.egg.rotation.set(0, 0, 0);
      farmhouseInterior.egg.position.y = 0.86;
      beethoven.root.visible = false;
      beethoven.active = false;
      beethovenStoryHold = true;
      beethovenHatchStage = 'shaking';
      beethovenHatchElapsed = 0;
      return true;
    }
    function peekBeethoven() {
      farmhouseInterior.wholeShell.visible = false;
      farmhouseInterior.crackedShell.visible = true;
      farmhouseInterior.shellSpecks.visible = false;
      farmhouseInterior.crackedShell.rotation.set(0, 0, 0);
      beethoven.root.position.set(63, 0.2, -61.7);
      beethoven.root.rotation.set(0, Math.PI / 2, 0);
      beethoven.root.scale.setScalar(0.58);
      beethoven.root.visible = true;
      beethovenHatchStage = 'peeking';
      beethovenHatchElapsed = 0;
    }
    function jumpBeethoven() {
      beethovenHatchStage = 'jumping';
      beethovenHatchElapsed = 0;
      beethovenJumpStart.set(63, 0.2, -61.7);
      beethovenJumpEnd.set(61.5, 0, -59.3);
    }
    function landBeethoven() {
      beethovenHatchStage = 'landed';
      beethoven.root.position.copy(beethovenJumpEnd);
      beethoven.root.position.y = 0;
      beethoven.root.scale.setScalar(1);
      beethoven.root.rotation.set(0, Math.PI / 2, 0);
      beethoven.active = true;
    }
    function startBeethovenWolf() {
      const wolf = farmhouseInterior.wolf;
      beethovenWolfStage = 'approach';
      beethovenWolfElapsed = 0;
      wolf.root.visible = true;
      wolf.root.position.set(-1.5, 0, -44.3);
      wolf.root.rotation.y = Math.PI / 2;
    }
    function protectWithBeethoven() {
      beethoven.root.position.set(62, 0, -59.8);
      beethoven.root.rotation.y = Math.PI / 2;
      beethoven.active = false;
    }
    function scareWolfAway() {
      beethovenWolfStage = 'retreat';
      beethovenWolfElapsed = 0;
    }
    function finishBeethovenHatch() {
      farmhouseInterior.egg.visible = false;
      farmhouseInterior.wolf.root.visible = false;
      beethoven.root.position.set(61.5, 0, -59.3);
      beethoven.root.rotation.set(0, Math.PI / 2, 0);
      beethoven.root.scale.setScalar(1);
      beethoven.active = true;
      beethoven.target.set(61.5, 0, -59.3);
      beethoven.nextWander = 0.4;
      beethovenStoryHold = false;
      beethovenHatchStage = 'idle';
      beethovenWolfStage = 'idle';
      return true;
    }
    function updateBeethovenScene(delta) {
      if (beethovenHatchStage === 'shaking') {
        beethovenHatchElapsed += delta;
        const wobble = Math.sin(beethovenHatchElapsed * 26) * 0.075;
        farmhouseInterior.egg.rotation.z = wobble;
        farmhouseInterior.egg.position.y = 0.86 + Math.abs(wobble) * 0.28;
      } else if (beethovenHatchStage === 'peeking') {
        beethovenHatchElapsed += delta;
        beethoven.root.position.y = 0.2 + Math.sin(beethovenHatchElapsed * 4.5) * 0.05;
        farmhouseInterior.crackedShell.rotation.z = Math.sin(beethovenHatchElapsed * 3) * 0.035;
      } else if (beethovenHatchStage === 'jumping') {
        beethovenHatchElapsed += delta;
        const progress = THREE.MathUtils.clamp(beethovenHatchElapsed / 1.05, 0, 1);
        beethoven.root.position.lerpVectors(beethovenJumpStart, beethovenJumpEnd, progress);
        beethoven.root.position.y += Math.sin(progress * Math.PI) * 1.32;
        beethoven.root.scale.setScalar(THREE.MathUtils.lerp(0.58, 1, progress));
      }
      const wolf = farmhouseInterior.wolf;
      if (beethovenWolfStage === 'approach') {
        beethovenWolfElapsed += delta;
        const progress = THREE.MathUtils.clamp(beethovenWolfElapsed / 1.05, 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        wolf.root.position.z = THREE.MathUtils.lerp(-44.3, -48.6, eased);
        wolf.legs.forEach((leg, index) => { leg.rotation.z = Math.sin(beethovenWolfElapsed * 12 + index * Math.PI) * 0.4; });
      } else if (beethovenWolfStage === 'retreat') {
        beethovenWolfElapsed += delta;
        const progress = THREE.MathUtils.clamp(beethovenWolfElapsed / 1.05, 0, 1);
        wolf.root.position.z = THREE.MathUtils.lerp(-48.6, -44.3, progress);
        wolf.root.rotation.z = Math.sin(beethovenWolfElapsed * 23) * 0.08;
        if (progress >= 1) {
          wolf.root.visible = false;
          wolf.root.rotation.z = 0;
          beethovenWolfStage = 'idle';
        }
      }
    }
    function getLostPigletState(id) {
      return lostPiglets.find((entry) => entry.id === id)?.root.userData.pigletState || 'missing';
    }
    function interactFarmDog(root, playerX, playerZ) {
      const dog = [beethoven, sol, valentina].find((entry) => entry.root === root);
      if (!dog) return 'missing';
      return Math.hypot(playerX - root.position.x, playerZ - root.position.z) <= 6 ? root.userData.dogName : 'too-far';
    }
    function isNearLakeRock(playerX, playerZ) {
      const nearPoint = (point, distance) => Math.hypot(playerX - point.x, playerZ - point.z) <= distance;
      return nearPoint(farmLake.rock.position, 4.1)
        || nearPoint(farmLake.smallRock.position, 3.8)
        || nearPoint(farmLake.groundJumpStart, 6.4);
    }
    function isInsideLake(playerX, playerZ) {
      const dx = (playerX - farmLake.center.x) / farmLake.radiusX;
      const dz = (playerZ - farmLake.center.z) / farmLake.radiusZ;
      return dx * dx + dz * dz <= 1;
    }
    function walkFarmDog(dog, target, elapsed, delta, speed = 1.65) {
      const dx = target.x - dog.root.position.x, dz = target.z - dog.root.position.z;
      const distance = Math.hypot(dx, dz);
      const walking = distance > 0.22;
      if (walking) {
        const step = Math.min(distance, speed * delta);
        dog.root.position.x += dx / distance * step;
        dog.root.position.z += dz / distance * step;
        dog.root.rotation.y = Math.atan2(-dz, dx);
      }
      dog.legs.forEach((leg, index) => {
        const opposite = index === 0 || index === 3 ? 0 : Math.PI;
        leg.rotation.z = walking ? Math.sin(elapsed * 11 + opposite + dog.phase) * 0.43 : Math.sin(elapsed * 2 + opposite + dog.phase) * 0.035;
      });
      dog.tail.rotation.x = Math.sin(elapsed * 8 + dog.phase) * (walking ? 0.38 : 0.65);
    }
    function updateFarmDog(dog, elapsed, delta, playerX, playerZ, following = false) {
      if (!dog.active) return;
      if (following) {
        const distance = Math.hypot(playerX - dog.root.position.x, playerZ - dog.root.position.z);
        if (distance > 1.6) walkFarmDog(dog, { x: playerX - (playerX - dog.root.position.x) / distance * 1.15, z: playerZ - (playerZ - dog.root.position.z) / distance * 1.15 }, elapsed, delta, 2.45);
        else walkFarmDog(dog, dog.root.position, elapsed, delta);
        return;
      }
      dog.nextWander -= delta;
      if (dog.nextWander <= 0 || Math.hypot(dog.target.x - dog.root.position.x, dog.target.z - dog.root.position.z) < 0.5) {
        const radiusX = dog.root.userData.dogName === 'Beethoven' ? 19 : 3.8;
        const radiusZ = dog.root.userData.dogName === 'Beethoven' ? 20 : 3.8;
      const originX = dog.root.userData.dogName === 'Beethoven' ? 55 : 17;
      const originZ = dog.root.userData.dogName === 'Beethoven' ? -62 : -93;
        dog.target.set(originX + (Math.random() - 0.5) * radiusX * 2, 0, originZ + (Math.random() - 0.5) * radiusZ * 2);
        dog.nextWander = 2.5 + Math.random() * 3.4;
      }
      walkFarmDog(dog, dog.target, elapsed, delta);
    }
    function harvestCassava(playerX, playerZ) {
      if (Math.hypot(playerX - cassava.plot.position.x, playerZ - cassava.plot.position.z) > 5.7) return 'too-far';
      if (cassava.harvested) return 'already-harvested';
      if (!cassavaChallengeWon) return 'needs-game';
      cassava.harvested = true;
      cassava.crop.visible = false;
      cassava.harvestedRoots.visible = true;
      return 'harvested';
    }
    function startCassavaChallenge(playerX, playerZ) {
      if (Math.hypot(playerX - cassava.plot.position.x, playerZ - cassava.plot.position.z) > 5.7) return 'too-far';
      if (cassava.harvested) return 'already-harvested';
      if (cassavaChallengeWon) return 'unlocked';
      cassavaBoard.begin();
      return 'started';
    }
    function interactMaju(playerX, playerZ, hasCassava) {
      if (Math.hypot(playerX - maju.root.position.x, playerZ - maju.root.position.z) > 4) return { status: 'too-far' };
      if (majuPhase === 'roaming') {
        if (!hasCassava) return { status: 'needs-cassava' };
        majuPhase = 'dance';
        phaseStartedAt = currentElapsed;
        danceOrigin.copy(maju.root.position);
        cassava.harvestedRoots.visible = false;
        return { status: 'fed' };
      }
      if (majuPhase === 'dance' || majuPhase === 'to-mud') return { status: 'busy' };
      if (majuPhase === 'belly' && !hasSpoken) {
        petCount++;
        lastPetAt = currentElapsed;
        if (petCount >= 3) {
          hasSpoken = true;
          return { status: 'subtitle', text: 'Maju: Lama e convívio... é uma boa maneira de viver.' };
        }
        return { status: 'petted', remaining: 3 - petCount };
      }
      return { status: 'already-spoken' };
    }
    function unlockChickenGate(playerX, playerZ, hasKey) {
      if (Math.hypot(playerX - chickenPen.cx, playerZ - (chickenPen.cz + chickenPen.depth / 2 + 0.13)) > 4.2) return 'too-far';
      if (chickenGate.isUnlocked()) return 'already-open';
      if (!hasKey) return 'needs-key';
      return chickenGate.open() ? 'opened' : 'already-open';
    }
    function canCrossChickenFence(fromX, fromZ, toX, toZ) {
      const south = chickenPen.cz + chickenPen.depth / 2 + 0.13;
      const north = chickenPen.cz - chickenPen.depth / 2;
      const west = chickenPen.cx - chickenPen.width / 2;
      const east = chickenPen.cx + chickenPen.width / 2;
      const wasInside = fromX > west && fromX < east && fromZ > north && fromZ < south;
      const willBeInside = toX > west && toX < east && toZ > north && toZ < south;
      if (wasInside === willBeInside) return true;
      const crossesSouth = (fromZ >= south && toZ < south) || (fromZ < south && toZ >= south);
      const withinGate = Math.max(fromX, toX) >= chickenPen.cx - 1.1 && Math.min(fromX, toX) <= chickenPen.cx + 1.1;
      return crossesSouth && withinGate && chickenGate.isOpen();
    }
    return { bounds, harvestCassava, startCassavaChallenge, drawCassavaMark(index, mark, drawerId) {
      if (drawerId) musicScene.animateGuardianDraw(drawerId);
      cassavaBoard.drawMark(index, mark);
    },
    isCassavaBoardAnimating: cassavaBoard.isAnimating, hideCassavaBoard: cassavaBoard.hide,
    unlockCassavaChallenge() { cassavaChallengeWon = true; }, interactMaju, playMusician(id, playerX, playerZ) {
      return musicScene.play(id, playerX, playerZ, currentElapsed);
    },
    unlockChickenGate, canCrossChickenFence,
    isChickenGateOpen() { return chickenGate.isOpen(); },
    openGrainShed(playerX, playerZ) { return grainShed.open(playerX, playerZ); },
    getGrainShedFocus() { return grainShed.getFocus(); },
    getGrainShedInteriorView() { return grainShed.getInteriorView(); },
    getGrainShedSnakeFocus() { return new THREE.Vector3(64.92, 1.25, -106.58); },
    collectRewardItem,
    setVuvuzelaEquipped,
    getRewardFocus(type) {
      if (type === 'cassava') return new THREE.Vector3(cassava.plot.position.x, 0.62, cassava.plot.position.z);
      if (type === 'vuvuzela') return new THREE.Vector3(vuvuzela.position.x, 0.9, vuvuzela.position.z);
      if (type === 'brazil-flag') return brazilFlagReward.position.clone();
      if (type === 'race-trophy') return raceTrophy.position.clone();
      return new THREE.Vector3(maju.root.position.x + 0.95, 1.05, maju.root.position.z);
    },
    startFarmRaceScene, updateFarmRaceScene, getFarmRaceCamera, getFarmRacePose,
    getFarmRaceFinishPoint() { return raceFinishPoint.clone(); }, endFarmRaceScene,
    beginLostPigletSearch, pickUpLostPiglet, returnLostPiglet, getLostPigletState, interactRosinha,
    openFarmhouse, getFarmhouseDoorFocus() { return farmhouseDoor.getFocus(); },
    getFarmhouseInteriorView() { return farmhouseDoor.getInteriorView(); },
    setFarmhouseInterior, getFarmhouseEggFocus() { return farmhouseInterior.getEggFocus(); },
    beginBeethovenHatch, peekBeethoven, jumpBeethoven, landBeethoven, startBeethovenWolf,
    protectWithBeethoven, scareWolfAway, finishBeethovenHatch,
    interactFarmDog, isNearLakeRock, isInsideLake, startValentinaLakeJump, placeValentinaAtGroundJumpStart,
    valentinaJumpsToSmallRock, valentinaGivesUp, cancelValentinaLakeJump,
    createLakeSplash(position, score) { farmLake.createSplash(position, score); },
    getLakeRockPosition() { return farmLake.rock.position.clone(); },
    getLakeSmallRockPosition() { return farmLake.smallRock.position.clone(); },
    getLakeGroundJumpStart() { return farmLake.groundJumpStart.clone(); },
    getLakeJumpTarget() { return farmLake.center.clone(); },
    getMajuFocus() { return new THREE.Vector3(maju.root.position.x, 0.85, maju.root.position.z); },
    getRosinhaFocus() { return new THREE.Vector3(sow.position.x, 0.9, sow.position.z); },
    setMusicianNameTagsVisible(visible) { musicScene.setMusicianNameTagsVisible(visible); },
    placeMusiciansOnStage(x, z, y, targetX, targetZ) { musicScene.placeMusiciansOnStage(x, z, y, targetX, targetZ); },
    faceMusiciansTowardCamera(towardCamera) { musicScene.faceMusiciansTowardCamera(towardCamera); },
    placeGuardiansAtCassavaPlot(x, z, plotX, plotZ) { musicScene.placeGuardiansAtCassavaPlot(x, z, plotX, plotZ); },
    faceGuardiansTowardCamera(towardCamera) { musicScene.faceGuardiansTowardCamera(towardCamera); },
    animateGuardianDraw(id) { musicScene.animateGuardianDraw(id); },
    getCharacterFocus(id) { return musicScene.getCharacterFocus(id); },
    beginFarmFarewellScene() { musicScene.beginFarewellScene(); placeFarewellAnimals(); },
    resetAfterFarewell,
    placeCousinsAtChickenCoop() { musicScene.placeCousinsAtChickenCoop(); },
    faceChickenCousinsTowardPlayer(x, z) { musicScene.faceChickenCousinsTowardPlayer(x, z); },
    getCutsceneFocus(group) { return musicScene.getCutsceneFocus(group); },
    getCassavaBoardFocus() { return new THREE.Vector3(1.5, 0.04, -56.5); },
    characterAnchor, update(elapsed, delta, playerX = 0, playerZ = 0) {
      const p = dust.geometry.attributes.position;
      for (let i = 0; i < dustCount; i++) { p.array[i * 3 + 1] += delta * (0.12 + (i % 5) * 0.025); if (p.array[i * 3 + 1] > 9) p.array[i * 3 + 1] = 0.1; }
      p.needsUpdate = true;
      animateMaju(elapsed, delta);
      updateRewardAnimations(delta);
      musicScene.update(elapsed, delta);
      updateBeethovenScene(delta);
      cassavaBoard.update(delta);
      chickenGate.update(delta);
      grainShed.update(delta);
      farmhouseDoor.update(delta);
      if (!beethovenStoryHold && !farewellGathered && !postFarewellArrangement) updateFarmDog(beethoven, elapsed, delta, playerX, playerZ);
      if (!farewellGathered && !postFarewellArrangement) updateFarmDog(valentina, elapsed, delta, playerX, playerZ, isInsideLake(playerX, playerZ));
      updateValentinaLakeJump(delta);
      farmLake.updateSplashes(delta);
      const horseT = (elapsed * 0.028) % 1, horsePoint = horseWalk.getPointAt(horseT), horseTangent = horseWalk.getTangentAt(horseT);
      if (!farewellGathered) {
        horse.position.set(horsePoint.x, Math.sin(elapsed * 1.5) * 0.025, horsePoint.z);
        horse.rotation.y = Math.atan2(-horseTangent.z, horseTangent.x);
      }
      for (let i = 0; i < horse.userData.legs.length; i++) {
        const opposite = i === 0 || i === 3 ? 0 : Math.PI;
        horse.userData.legs[i].rotation.z = Math.sin(elapsed * 7.5 + opposite) * 0.2;
      }
      if (postFarewellArrangement && !farewellGathered) {
        for (const [index, dog] of [beethoven, sol, valentina].entries()) {
          const xOffset = [-1.4, 0, 1.4][index], zOffset = [1.05, 0.1, -1.05][index];
          dog.root.position.set(horse.position.x + xOffset, 0, horse.position.z + zOffset);
          dog.root.rotation.y = horse.rotation.y;
          dog.legs.forEach((leg, legIndex) => { leg.rotation.z = Math.sin(elapsed * 10 + legIndex * Math.PI + dog.phase) * 0.38; });
          dog.tail.rotation.x = Math.sin(elapsed * 8 + dog.phase) * 0.42;
        }
      }
      for (let i = 0; i < hens.length; i++) {
        if (postFarewellArrangement && !farewellGathered) {
          hens[i].position.x = 53.8 + i * 4.1 + Math.sin(elapsed * 0.42 + i) * 2.4;
          hens[i].position.z = -91.5 + Math.cos(elapsed * 0.35 + i * 1.4) * 2.8;
          hens[i].position.y = Math.max(0, Math.sin(elapsed * 6.4 + i * 2.4)) * 0.17;
        } else {
          hens[i].position.y = 0;
          if (!farewellGathered) hens[i].position.x = [56.4, 61.5][i] + Math.sin(elapsed * 0.42 + i) * 0.12;
        }
        hens[i].rotation.y = Math.sin(elapsed * 2 + i) * 0.11;
      }
      for (let i = 0; i < chicks.length; i++) {
        if (postFarewellArrangement && !farewellGathered) {
          chicks[i].position.x = 54 + i * 1.6 + Math.sin(elapsed * 0.72 + i * 1.3) * 1.2;
          chicks[i].position.z = -93.4 + Math.cos(elapsed * 0.62 + i * 1.5) * 2.2;
          chicks[i].position.y = Math.max(0, Math.sin(elapsed * 8 + i * 2.7)) * 0.14;
        } else {
          chicks[i].position.y = 0;
          if (!farewellGathered) chicks[i].position.x = [57.7, 58.5, 60.2, 60.8][i] + Math.sin(elapsed * 1.7 + i) * 0.09;
        }
      }
      sow.rotation.z = Math.sin(elapsed * 1.4) * 0.012;
      for (let i = 0; i < piglets.length; i++) {
        if (['lost', 'carried', 'home'].includes(piglets[i].userData.pigletState)) continue;
        piglets[i].position.x = [36.2, 37.5, 38.3, 36.4, 38][i] + Math.sin(elapsed * 1.9 + i) * 0.045;
      }
      void pigPen; void chickenPen;
    } };
  }
  window.Fazenda3D = { build };
})();
