// Original minimalist radar crosshair + diamond craft + incoming bullets icon for Dodge 99.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n / 2;
  const cy = n / 2;
  const bullets = [
    [0.24, 0.25, 0.052, 0xf43f5e],
    [0.77, 0.28, 0.048, 0xf59e0b],
    [0.22, 0.74, 0.045, 0xf59e0b],
    [0.78, 0.72, 0.052, 0xf43f5e]
  ];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const r = Math.hypot(dx, dy) / n;
      const adx = Math.abs(dx) / n;
      const ady = Math.abs(dy) / n;
      let col = 0x111418;

      // Subtle radar rings & crosshair
      if (Math.abs(r - 0.36) < 0.009 || Math.abs(r - 0.21) < 0.007) col = 0x26303d;
      if ((adx < 0.006 && ady < 0.42) || (ady < 0.006 && adx < 0.42)) col = 0x212a36;

      // Player diamond craft
      const manhattan = adx + ady;
      if (manhattan < 0.145) col = 0xedf1f5;
      if (manhattan < 0.105) col = 0x181c22;
      if (r < 0.046) col = 0x38bdf8;

      // Geometric bullets
      for (const [bx, by, br, bc] of bullets) {
        if (Math.hypot((x + 0.5) / n - bx, (y + 0.5) / n - by) < br) col = bc;
      }

      data.writeUIntBE(col, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
