export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function fract(x: number): number {
  return x - Math.floor(x);
}

export function hash(x: number, y: number): number {
  return fract(Math.sin(127.1 * x + 311.7 * y) * 43758.5453);
}

export function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Critically damped spring interpolation (maath easing.damp formula):
 * omega = 2 / smoothTime, x = omega * dt, e = 1 / (1 + x + 0.48x^2 + 0.235x^3)
 */
export function damp(
  current: number,
  target: number,
  smoothTime: number,
  dt: number,
): number {
  const st = Math.max(0.0001, smoothTime);
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  return target + (current - target) * exp;
}
