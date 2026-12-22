// Local coordinates: soles at y=0, face towards +Z. The caller owns world scale.
export function buildChef(THREE, palette) {
  const chef = new THREE.Group();
  const { shirt, overalls, cap, scarf, shoes, badge } = palette;
  const cream = 0xfff5e2, skin = 0xf6a76e, cocoa = 0x492331, ink = 0x251829;
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  const bead = new THREE.SphereGeometry(1, 8, 6);
  const oval = new THREE.SphereGeometry(1, 16, 10);
  const box = new THREE.BoxGeometry();
  const band = new THREE.CylinderGeometry(1, 1, 1, 20);

  // Bake the little pieces into one indexed draw per rigid part, without addons.
  const positions = [], normals = [], colors = [], indices = [];
  const matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3();
  const v = new THREE.Vector3(), tint = new THREE.Color();
  function piece(shape, color, x, y, z, sx, sy, sz, tilt = 0) {
    const offset = positions.length / 3;
    matrix.makeRotationZ(tilt).scale(v.set(sx, sy, sz)).setPosition(x, y, z);
    normalMatrix.getNormalMatrix(matrix);
    tint.setHex(color);
    const { position, normal } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix);
      normals.push(v.x, v.y, v.z);
      colors.push(tint.r, tint.g, tint.b);
    }
    for (const index of shape.index.array) indices.push(offset + index);
  }
  function finish(parent) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    parent.add(new THREE.Mesh(geometry, cloth));
    positions.length = normals.length = colors.length = indices.length = 0;
  }

  // Round jacket, apron bib and a heart-shaped patch on the pocket.
  piece(oval, shirt, 0, 0.92, 0, 0.415, 0.44, 0.32);
  piece(oval, overalls, 0, 0.71, 0, 0.405, 0.25, 0.325);
  piece(oval, overalls, 0, 0.91, 0.232, 0.32, 0.335, 0.113);
  piece(bead, cream, 0, 0.825, 0.333, 0.182, 0.107, 0.032);
  piece(band, cream, 0, 0.77, 0, 0.41, 0.075, 0.325);
  for (const side of [-1, 1]) {
    piece(bead, scarf, side * 0.027, 0.825, 0.366, 0.032, 0.054, 0.012, -side * 0.62);
    piece(box, overalls, side * 0.19, 1.132, 0.245, 0.086, 0.26, 0.07, -side * 0.25);
    piece(bead, badge, side * 0.16, 1.055, 0.328, 0.038, 0.038, 0.022);
    // Crossed braces and a tied apron visible from the chase camera.
    piece(box, overalls, side * 0.018, 1.002, -0.302, 0.09, 0.56, 0.055, side * 0.72);
    piece(bead, cream, side * 0.11, 0.78, -0.354, 0.128, 0.069, 0.049, side * 0.32);
    piece(box, cream, side * 0.068, 0.665, -0.343, 0.067, 0.21, 0.032, side * 0.49);
  }
  piece(bead, badge, 0, 0.775, -0.39, 0.058, 0.058, 0.036);
  piece(oval, scarf, 0, 1.217, 0, 0.402, 0.104, 0.358);
  piece(bead, scarf, 0, 1.189, 0.354, 0.088, 0.075, 0.065);
  piece(bead, scarf, 0.08, 1.107, 0.356, 0.058, 0.127, 0.032, 0.67);

  // Peach cheeks, lifted brows, sparkling eyes and a dark curled nape.
  piece(oval, cocoa, 0, 1.593, -0.08, 0.467, 0.39, 0.398);
  piece(oval, skin, 0, 1.55, 0.065, 0.461, 0.365, 0.397);
  for (const side of [-1, 1]) {
    piece(bead, skin, side * 0.452, 1.512, 0, 0.085, 0.101, 0.069);
    piece(bead, 0xea7860, side * 0.477, 1.51, 0.049, 0.037, 0.053, 0.024);
    piece(bead, cocoa, side * 0.396, 1.679, 0.139, 0.071, 0.128, 0.115, side * 0.27);
    piece(bead, ink, side * 0.168, 1.558, 0.435, 0.057, 0.079, 0.032);
    piece(bead, 0xffffff, side * 0.168 - 0.013, 1.586, 0.464, 0.018, 0.02, 0.01);
    piece(bead, cocoa, side * 0.171, 1.671, 0.414, 0.073, 0.02, 0.019, -side * 0.18);
    piece(bead, 0xf27761, side * 0.268, 1.467, 0.372, 0.073, 0.038, 0.032);
  }
  for (let i = -2; i <= 2; i++) {
    piece(bead, cocoa, i * 0.154, 1.398 + i*i * 0.019, -0.349 + i*i * 0.023, 0.132, 0.133, 0.105);
  }
  piece(bead, 0xf59059, 0, 1.492, 0.46, 0.066, 0.05, 0.049);
  piece(bead, cocoa, 0, 1.397, 0.425, 0.09, 0.054, 0.019);
  piece(bead, 0xff8175, 0, 1.376, 0.44, 0.049, 0.02, 0.008);

  // Brioche toque with a coloured ribbon, front medallion and rear knot.
  piece(band, cream, 0, 1.932, 0, 0.452, 0.34, 0.429);
  piece(band, cap, 0, 1.815, 0, 0.464, 0.118, 0.441);
  piece(bead, badge, 0, 1.818, 0.444, 0.085, 0.085, 0.026);
  piece(bead, cream, 0, 1.822, 0.469, 0.042, 0.042, 0.012);
  for (const side of [-1, 1]) {
    piece(bead, cap, side * 0.1, 1.814, -0.449, 0.119, 0.069, 0.045, side * 0.28);
    piece(oval, cream, side * 0.32, 2.167, 0, 0.253, 0.213, 0.396, side * 0.3);
    piece(oval, cream, 0, 2.206, side * 0.248, 0.32, 0.244, 0.27);
  }
  piece(bead, badge, 0, 1.817, -0.495, 0.051, 0.051, 0.027);
  piece(oval, cream, 0, 2.232, 0, 0.35, 0.215, 0.317);
  finish(chef);

  for (const side of [-1, 1]) {
    const arm = new THREE.Group(), leg = new THREE.Group();
    arm.position.set(side * 0.45, 1.135, 0.04);
    leg.position.set(side * 0.189, 0.67, 0);
    chef.add(arm, leg);
    const key = side < 0 ? 'left' : 'right';
    chef.userData[key + 'Arm'] = arm;
    chef.userData[key + 'Leg'] = leg;
    piece(bead, shirt, side * 0.026, -0.155, 0, 0.138, 0.245, 0.145, side * 0.18);
    piece(bead, cream, side * 0.057, -0.335, 0, 0.147, 0.077, 0.153);
    piece(bead, skin, side * 0.06, -0.456, 0.014, 0.118, 0.133, 0.119);
    piece(bead, skin, side * 0.014, -0.443, 0.101, 0.062, 0.076, 0.058);
    finish(arm);
    piece(bead, overalls, 0, -0.251, 0, 0.145, 0.276, 0.149);
    piece(bead, cream, 0, -0.429, 0, 0.148, 0.058, 0.152);
    piece(bead, ink, 0, -0.611, 0.065, 0.179, 0.059, 0.252);
    piece(bead, shoes, 0, -0.533, 0.066, 0.176, 0.118, 0.249);
    finish(leg);
  }

  // A single feathered contact patch, clear of the tiles even at the idle low point.
  const shadow = new THREE.CircleGeometry(1, 20);
  const shade = [];
  for (let i = 0; i < shadow.attributes.position.count; i++) {
    shade.push(0.065, 0.025, 0.012, i === 0 ? 0.58 : 0);
  }
  shadow.setAttribute('color', new THREE.Float32BufferAttribute(shade, 4));
  const patch = new THREE.Mesh(shadow, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false
  }));
  patch.rotation.x = -Math.PI / 2;
  patch.scale.set(0.65, 0.44, 1);
  patch.position.set(0, 0.022, 0.045);
  chef.add(patch);
  return chef;
}
