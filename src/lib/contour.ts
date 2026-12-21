import { hash } from './math';

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function field(px: number, py: number): number {
  const x = px / 380 + 3.2;
  const y = py / 380 + 1.7;
  return (
    valueNoise(x, y) * 0.62 +
    valueNoise(2.1 * x + 7, 2.1 * y + 3) * 0.28 +
    valueNoise(4.3 * x + 1, 4.3 * y + 9) * 0.1
  );
}

function interpEdge(v0: number, v1: number, level: number): number {
  const denom = v1 - v0;
  if (Math.abs(denom) < 1e-6) return 0.5;
  return (level - v0) / denom;
}

/**
 * Draws faint topographic contour lines onto the #bg 2D canvas using
 * marching squares on a 6px grid over a 3-octave value-noise field.
 */
export function drawContours(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(width * dpr));
  canvas.height = Math.max(1, Math.floor(height * dpr));
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#E4E8EC';
  ctx.fillRect(0, 0, width, height);

  const cell = 6;
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const grid = new Float32Array(cols * rows);

  for (let r = 0; r < rows; r++) {
    const py = r * cell;
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      grid[rowOff + c] = field(c * cell, py);
    }
  }

  ctx.strokeStyle = 'rgba(194,200,206,.42)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();

  // Edges: 0 = top (tl->tr), 1 = right (tr->br), 2 = bottom (bl->br), 3 = left (tl->bl)
  for (let level = 0.18; level <= 0.9001; level += 0.045) {
    for (let r = 0; r < rows - 1; r++) {
      const y0 = r * cell;
      const y1 = y0 + cell;
      const rowOff = r * cols;
      const nextOff = rowOff + cols;

      for (let c = 0; c < cols - 1; c++) {
        const tl = grid[rowOff + c];
        const tr = grid[rowOff + c + 1];
        const br = grid[nextOff + c + 1];
        const bl = grid[nextOff + c];

        let mask = 0;
        if (tl >= level) mask |= 8;
        if (tr >= level) mask |= 4;
        if (br >= level) mask |= 2;
        if (bl >= level) mask |= 1;

        if (mask === 0 || mask === 15) continue;

        const x0 = c * cell;
        const x1 = x0 + cell;

        const tx = x0 + interpEdge(tl, tr, level) * cell;
        const ry = y0 + interpEdge(tr, br, level) * cell;
        const bx = x0 + interpEdge(bl, br, level) * cell;
        const ly = y0 + interpEdge(tl, bl, level) * cell;

        switch (mask) {
          case 1:
          case 14:
            ctx.moveTo(x0, ly);
            ctx.lineTo(bx, y1);
            break;
          case 2:
          case 13:
            ctx.moveTo(bx, y1);
            ctx.lineTo(x1, ry);
            break;
          case 3:
          case 12:
            ctx.moveTo(x0, ly);
            ctx.lineTo(x1, ry);
            break;
          case 4:
          case 11:
            ctx.moveTo(tx, y0);
            ctx.lineTo(x1, ry);
            break;
          case 5: {
            const center = (tl + tr + br + bl) * 0.25;
            if (center >= level) {
              ctx.moveTo(x0, ly);
              ctx.lineTo(tx, y0);
              ctx.moveTo(bx, y1);
              ctx.lineTo(x1, ry);
            } else {
              ctx.moveTo(x0, ly);
              ctx.lineTo(bx, y1);
              ctx.moveTo(tx, y0);
              ctx.lineTo(x1, ry);
            }
            break;
          }
          case 6:
          case 9:
            ctx.moveTo(tx, y0);
            ctx.lineTo(bx, y1);
            break;
          case 7:
          case 8:
            ctx.moveTo(x0, ly);
            ctx.lineTo(tx, y0);
            break;
          case 10: {
            const center = (tl + tr + br + bl) * 0.25;
            if (center >= level) {
              ctx.moveTo(x0, ly);
              ctx.lineTo(bx, y1);
              ctx.moveTo(tx, y0);
              ctx.lineTo(x1, ry);
            } else {
              ctx.moveTo(x0, ly);
              ctx.lineTo(tx, y0);
              ctx.moveTo(bx, y1);
              ctx.lineTo(x1, ry);
            }
            break;
          }
        }
      }
    }
  }

  ctx.stroke();
}
