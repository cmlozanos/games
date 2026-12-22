import * as THREE from 'three';

// Paint once on load, not on each frame. Coordinates below are in kitchen metres.
export function kitchenFloor(obstacles) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.scale(32, 32);
  c.translate(16, 13);
  c.fillStyle = '#c49b73';
  c.fillRect(-16, -13, 32, 32);
  for (let z = -13; z < 19; z++) {
    for (let x = -16; x < 16; x++) {
      const light = (x + z) % 2 === 0;
      const glaze = c.createLinearGradient(x, z, x + 0.45, z + 1);
      glaze.addColorStop(0, light ? '#fff4d5' : '#f1bd87');
      glaze.addColorStop(1, light ? '#edcaa2' : '#dd9d69');
      c.fillStyle = glaze;
      c.fillRect(x, z, 0.97, 0.97);
      c.fillStyle = '#fff7dc';
      c.fillRect(x, z, 0.97, 0.035);
      if (!light) {
        c.fillStyle = '#ad604537';
        c.beginPath();
        c.moveTo(x + 0.5, z + 0.31);
        c.lineTo(x + 0.67, z + 0.5);
        c.lineTo(x + 0.5, z + 0.69);
        c.lineTo(x + 0.33, z + 0.5);
        c.fill();
      }
    }
  }
  // Soft contact and directional shadows, using the same footprints as collision.
  for (const box of obstacles) {
    const w = box.maxX - box.minX, h = box.maxZ - box.minZ;
    for (let i = 1; i <= 12; i++) {
      const d = i / 16;
      c.fillStyle = '#5424370a';
      c.fillRect(box.minX - d * 0.38, box.minZ - d * 0.34, w + d * 1.6, h + d * 1.2);
    }
  }
  const shade = c.createRadialGradient(0, 2, 3, 0, 2, 18);
  shade.addColorStop(0, '#fff7c816');
  shade.addColorStop(1, '#72354480');
  c.fillStyle = shade;
  c.fillRect(-16, -13, 32, 32);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), new THREE.MeshBasicMaterial({map, toneMapped:false}));
  plane.rotation.x = -Math.PI / 2;
  plane.position.z = 3;
  return plane;
}

// Repeat a painted cabinet module. Recessed panels and brass pulls need no extra meshes.
export function cabinetMaterial(repeat) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const c = canvas.getContext('2d');
  const gradient = c.createLinearGradient(0, 0, 0, 128);
  gradient.addColorStop(0, '#114350');
  gradient.addColorStop(0.15, '#51c2af');
  gradient.addColorStop(0.84, '#237e7d');
  gradient.addColorStop(1, '#0c444d');
  c.fillStyle = '#153e43';
  c.fillRect(0, 0, 256, 128);
  for (const x of [2, 130]) {
    c.fillStyle = gradient;
    c.fillRect(x, 1, 124, 117);
    c.fillStyle = '#8edccc';
    c.fillRect(x + 10, 14, 104, 94);
    c.fillStyle = '#145961';
    c.fillRect(x + 10, 12, 104, 93);
    c.fillStyle = gradient;
    c.fillRect(x + 14, 17, 96, 87);
    c.lineWidth = 7;
    c.lineCap = 'round';
    for (const [y, color] of [[35, '#14515b'], [31, '#b66028'], [28, '#ffe298']]) {
      c.strokeStyle = color;
      c.beginPath(); c.moveTo(x + 42, y); c.lineTo(x + 82, y); c.stroke();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = repeat;
  return new THREE.MeshLambertMaterial({map, emissive:0x072026});
}

export function counterTop(width, depth, material) {
  const w = width / 2, h = depth / 2, r = 0.14;
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  const top = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth:0.1, curveSegments:3, bevelThickness:0.04, bevelSize:0.04, bevelSegments:2
  }), material);
  top.rotation.x = -Math.PI / 2;
  return top;
}

// Painted ceramic relief and a warm dado under the shelves.
export function backsplash() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d');
  c.fillStyle = '#bd9677';
  c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = (y % 64 ? -32 : 0); x < 256; x += 64) {
      const tile = c.createLinearGradient(0, y, 0, y + 30);
      tile.addColorStop(0, '#fffcec');
      tile.addColorStop(0.15, '#ffe5c1');
      tile.addColorStop(0.93, '#fcdcb6');
      tile.addColorStop(1, '#daae85');
      c.fillStyle = tile;
      c.fillRect(x, y, 62, 30);
    }
  }
  c.fillStyle = '#237476';
  c.fillRect(0, 128, 256, 32);
  for (let x = 0; x < 256; x += 32) {
    c.save();
    c.translate(x + 16, 144);
    c.rotate(Math.PI / 4);
    c.fillStyle = '#fff4d5';
    c.fillRect(-9, -9, 18, 18);
    c.fillStyle = '#e28641';
    c.fillRect(-5, -5, 10, 10);
    c.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = 6;
  return new THREE.MeshLambertMaterial({ map });
}
