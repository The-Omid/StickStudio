'use strict';

function identity() {
  return [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ];
}

function translation(x, y, z) {
  return [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    x, y, z, 1
  ];
}

function scaling(x, y, z) {
  return [
    x, 0, 0, 0,
    0, y, 0, 0,
    0, 0, z, 0,
    0, 0, 0, 1
  ];
}

function rotationX(degrees) {
  const radians = degrees * Math.PI / 180;
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return [
    1, 0, 0, 0,
    0, c, s, 0,
    0, -s, c, 0,
    0, 0, 0, 1
  ];
}

function rotationY(degrees) {
  const radians = degrees * Math.PI / 180;
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return [
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1
  ];
}

function rotationZ(degrees) {
  const radians = degrees * Math.PI / 180;
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return [
    c, s, 0, 0,
    -s, c, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ];
}

function multiply(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[row] * b[col * 4] +
        a[4 + row] * b[col * 4 + 1] +
        a[8 + row] * b[col * 4 + 2] +
        a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function composeLocal(options) {
  const position = options.position || [0, 0, 0];
  const rotation = options.rotation || [0, 0, 0];
  const scale = options.scale || [1, 1, 1];
  const pivot = options.pivot || [0, 0, 0];

  const rx = rotationX(rotation[0]);
  const ry = rotationY(rotation[1]);
  const rz = rotationZ(rotation[2]);
  const rotationMatrix = multiply(rz, multiply(ry, rx));

  let matrix = translation(position[0], position[1], position[2]);

  if (options.usePivot) {
    matrix = multiply(matrix, translation(pivot[0], pivot[1], pivot[2]));
    matrix = multiply(matrix, rotationMatrix);
    matrix = multiply(matrix, translation(-pivot[0], -pivot[1], -pivot[2]));
    matrix = multiply(matrix, scaling(scale[0], scale[1], scale[2]));
  } else {
    matrix = multiply(matrix, rotationMatrix);
    matrix = multiply(matrix, scaling(scale[0], scale[1], scale[2]));
  }

  return matrix;
}

function transformPoint(matrix, point) {
  const x = point[0];
  const y = point[1];
  const z = point[2];
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]
  ];
}

function transformVector(matrix, vector) {
  const x = vector[0];
  const y = vector[1];
  const z = vector[2];
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z,
    matrix[1] * x + matrix[5] * y + matrix[9] * z,
    matrix[2] * x + matrix[6] * y + matrix[10] * z
  ];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

module.exports = {
  identity,
  translation,
  scaling,
  rotationX,
  rotationY,
  rotationZ,
  multiply,
  composeLocal,
  transformPoint,
  transformVector,
  clamp,
  lerp
};
