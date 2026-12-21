import Lenis from 'lenis';
import * as THREE from 'three';
import {
  PRODUCTS,
  SHEET_HEIGHT,
  SHEET_URLS,
  SHEET_WIDTH,
  type Product,
} from '../data/products';
import { drawContours } from './contour';
import {
  clamp,
  damp,
  easeInOutCubic,
  hash,
  lerp,
  mod,
  smoothstep,
} from './math';

export type MaterialFilter = 'all' | 'acetate' | 'metal';

export interface FilterState {
  round: boolean;
  aviator: boolean;
  under150: boolean;
  material: MaterialFilter;
}

export interface EngineCallbacks {
  onFocusProductChange: (product: Product | null) => void;
  onGridActiveChange: (active: boolean) => void;
  onFlatExit: () => void;
}

export interface EngineRefs {
  bgCanvas: HTMLCanvasElement;
  glCanvas: HTMLCanvasElement;
  shadowEl: HTMLDivElement;
  pillEl: HTMLElement;
  minusEl: HTMLButtonElement;
  focusEl: HTMLDivElement;
  focusNameEl: HTMLDivElement;
  focusPriceEl: HTMLDivElement;
  focusRowEl: HTMLDivElement;
  hoverTagEl: HTMLDivElement;
  hoverNameEl: HTMLSpanElement;
  hoverPriceEl: HTMLSpanElement;
  closeEl: HTMLButtonElement;
}

interface HitSlot {
  i: number;
  j: number;
  product: Product;
  sx: number;
  sy: number;
  w: number;
  h: number;
  order: number;
  opacity: number;
}

interface FocusCell {
  i: number;
  j: number;
  product: Product;
}

interface FilterPhase {
  mode: 'idle' | 'out' | 'in';
  elapsed: number;
  pending: Product[] | null;
}

export function filterProducts(f: FilterState): Product[] {
  return PRODUCTS.filter((p) => {
    if (f.round && !p.round) return false;
    if (f.aviator && !p.aviator) return false;
    if (f.under150 && !p.under150) return false;
    if (f.material === 'acetate' && !p.acetate) return false;
    if (f.material === 'metal' && !p.metal) return false;
    return true;
  });
}

function orderSubset(items: Product[]): Product[] {
  return [...items].sort((a, b) => hash(a.id, 17) - hash(b.id, 17));
}

function computePeriod(n: number): { cols: number; rows: number } {
  const cols = Math.max(1, Math.round(Math.sqrt(1.25 * n)));
  const rows = Math.ceil(n / cols);
  return { cols, rows };
}

export class LensGridEngine {
  private refs: EngineRefs;
  private callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private lenis: Lenis;

  private sharedGeo: THREE.PlaneGeometry;
  private baseTextures: THREE.Texture[] = [];
  private productTextures: THREE.Texture[] = [];
  private pool: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private hitSlots: HitSlot[] = [];
  private hitCount = 0;

  private disposed = false;
  private ready = false;
  private rafId = 0;
  private lastTime = performance.now();

  // Viewport & layout metrics
  private vw = window.innerWidth;
  private vh = window.innerHeight;
  private rs = 300;
  private cy = -18;
  private s0 = 90;
  private sp = 310;
  private rowSp = 260;
  private slotW = 240;
  private fw = 380;

  // Subset & lattice period
  private subset: Product[];
  private periodCols = 1;
  private periodRows = 1;

  // Camera state values
  private intro = 0;
  private zoom = 0;
  private focus = 0;
  private flat = 0;
  private flatTarget = 0;
  private filterFade = 1;
  private scatterT = 0;

  // Lattice pan & rim hover
  private panX = 0;
  private panY = 0;
  private panTargetX = 0;
  private panTargetY = 0;
  private hoverOx = 0;
  private hoverOy = 0;

  // Pointer & magnifier
  private isTouch = false;
  private pointerInside = false;
  private pointerWorldX = 0;
  private pointerWorldY = 0;
  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private magX = 0;
  private magY = 0;
  private cursorPresence = 0;

  // Hover tag state
  private hoveredSlot: HitSlot | null = null;
  private hoverTagOpacity = 0;
  private hoverTagX = 0;
  private hoverTagY = 0;
  private hoverTagProduct: Product | null = null;

  // Drag / throw state
  private dragging = false;
  private activePointerId: number | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragLastTime = 0;
  private dragDist = 0;
  private velX = 0;
  private velY = 0;
  private dragMode: 'none' | 'sphere' | 'grid' = 'none';

  // Scroll & focus state
  private parked = false;
  private programmaticScroll = false;
  private programmaticEndAt = 0;
  private wheelSnapTimer: number | null = null;
  private focusCell: FocusCell | null = null;
  private lastReportedFocusId: number | null = null;
  private lastGridActive = false;

  // Filter transition phase
  private filterPhase: FilterPhase = { mode: 'idle', elapsed: 0, pending: null };

  constructor(refs: EngineRefs, callbacks: EngineCallbacks) {
    this.refs = refs;
    this.callbacks = callbacks;

    this.subset = orderSubset(PRODUCTS);
    const period = computePeriod(this.subset.length);
    this.periodCols = period.cols;
    this.periodRows = period.rows;

    // Renderer matching exact specification
    this.renderer = new THREE.WebGLRenderer({
      canvas: refs.glCanvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 1, 25000);
    this.sharedGeo = new THREE.PlaneGeometry(1, 1);

    // Lenis 1.1.13 smooth scroll (manual raf)
    this.lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      syncTouch: false,
    });

    this.handleResize();
    this.bindEvents();
    this.loadSheets();

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private getPoolMesh(index: number) {
    if (index < this.pool.length) {
      return this.pool[index];
    }
    const mat = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(this.sharedGeo, mat);
    mesh.matrixAutoUpdate = true;
    this.scene.add(mesh);
    this.pool.push(mesh);
    return mesh;
  }

  private getHitSlot(index: number): HitSlot {
    if (index < this.hitSlots.length) {
      return this.hitSlots[index];
    }
    const slot: HitSlot = {
      i: 0,
      j: 0,
      product: PRODUCTS[0],
      sx: 0,
      sy: 0,
      w: 0,
      h: 0,
      order: 0,
      opacity: 0,
    };
    this.hitSlots.push(slot);
    return slot;
  }

  private loadSheets() {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const loadOne = (url: string) =>
      new Promise<THREE.Texture>((resolve, reject) => {
        loader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 8;
            tex.needsUpdate = true;
            resolve(tex);
          },
          undefined,
          reject,
        );
      });

    Promise.all(SHEET_URLS.map(loadOne))
      .then((textures) => {
        if (this.disposed) {
          textures.forEach((t) => t.dispose());
          return;
        }
        this.baseTextures = textures;
        this.productTextures = PRODUCTS.map((p) => {
          const clone = textures[p.sheet].clone();
          clone.colorSpace = THREE.SRGBColorSpace;
          clone.anisotropy = 8;
          clone.repeat.set(p.w / SHEET_WIDTH, p.h / SHEET_HEIGHT);
          clone.offset.set(
            p.x / SHEET_WIDTH,
            1 - (p.y + p.h) / SHEET_HEIGHT,
          );
          clone.needsUpdate = true;
          return clone;
        });
        this.ready = true;
      })
      .catch((err) => {
        console.error('Failed to load sprite sheets:', err);
      });
  }

  public setFlat(flat: boolean) {
    this.flatTarget = flat ? 1 : 0;
  }

  public applyFilter(items: Product[]) {
    if (items.length === 0) return;
    const ordered = orderSubset(items);
    if (!this.ready) {
      this.subset = ordered;
      const p = computePeriod(ordered.length);
      this.periodCols = p.cols;
      this.periodRows = p.rows;
      return;
    }
    this.filterPhase = {
      mode: 'out',
      elapsed: 0,
      pending: ordered,
    };
  }

  public exitCanvas() {
    this.scrollToSection(0, 0.9);
  }

  public exitFocus() {
    this.scrollToSection(1, 0.7);
  }

  private scrollToSection(sectionIndex: number, duration: number) {
    const targetY = sectionIndex * this.vh;
    this.parked = false;
    this.programmaticScroll = true;
    this.programmaticEndAt = performance.now() + duration * 1000 + 120;
    if (this.wheelSnapTimer !== null) {
      window.clearTimeout(this.wheelSnapTimer);
      this.wheelSnapTimer = null;
    }
    if (sectionIndex === 0) {
      this.focusCell = null;
    }
    if (sectionIndex === 1) {
      this.focusCell = null;
    }
    this.lenis.start();
    this.lenis.scrollTo(targetY, {
      duration,
      easing: easeInOutCubic,
      force: true,
      onComplete: () => {
        this.programmaticScroll = false;
        if (sectionIndex === 1 && !this.disposed) {
          this.parked = true;
          this.lenis.stop();
        }
      },
    });
  }

  private focusSpecificCell(i: number, j: number, product: Product) {
    this.focusCell = { i, j, product };
    this.panTargetX = -i;
    this.panTargetY = -j;
    this.reportFocusProduct(product);

    if (this.flatTarget > 0.5) {
      this.flatTarget = 0;
      this.callbacks.onFlatExit();
    }

    const fromSphere = this.zoom < 0.5;
    if (this.focus > 0.5) {
      // Already in focus view: pan smoothly to the new cell
      return;
    }
    this.scrollToSection(2, fromSphere ? 1.05 : 0.7);
  }

  private reportFocusProduct(product: Product | null) {
    const nextId = product ? product.id : null;
    if (nextId !== this.lastReportedFocusId) {
      this.lastReportedFocusId = nextId;
      this.callbacks.onFocusProductChange(product);
    }
  }

  private handleResize = () => {
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;

    // Lens layout constants
    this.rs =
      this.vw < 700
        ? Math.min(this.vw * 0.44, this.vh * 0.3)
        : Math.min(this.vw * 0.36, this.vh * 0.37);
    this.cy = -0.02 * this.vh;
    this.s0 = 0.3 * this.rs;

    // Grid layout constants
    const cols = this.vw >= 1100 ? 4.6 : this.vw >= 700 ? 3.5 : 2.35;
    this.sp = this.vw / cols;
    this.rowSp = Math.max(0.29 * this.vh, 0.62 * this.sp);
    this.slotW = 0.78 * this.sp;

    // Focus product width
    this.fw =
      this.vw < 700
        ? Math.min(0.78 * this.vw, 360)
        : this.vw < 1100
          ? 0.45 * this.vw
          : Math.min(0.27 * this.vw, 420);

    // Camera so z = 0 is 1:1 with CSS pixels
    this.camera.aspect = this.vw / Math.max(1, this.vh);
    this.camera.position.z =
      this.vh / 2 / Math.tan((35 * Math.PI) / 360);
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.vw, this.vh, false);

    // Redraw contour canvas
    drawContours(this.refs.bgCanvas, this.vw, this.vh);

    // Update shadow size & position
    const shadow = this.refs.shadowEl;
    shadow.style.width = `${1.5 * this.rs}px`;
    shadow.style.height = '60px';
    shadow.style.top = `${this.vh / 2 - this.cy + 1.02 * this.rs}px`;
  };

  private scheduleWheelSnap() {
    if (this.wheelSnapTimer !== null) {
      window.clearTimeout(this.wheelSnapTimer);
    }
    this.wheelSnapTimer = window.setTimeout(() => {
      this.wheelSnapTimer = null;
      if (this.disposed || this.parked || this.programmaticScroll) return;
      const s = this.lenis.scroll / Math.max(1, this.vh);
      const nearest = clamp(Math.round(s), 0, 2);
      if (Math.abs(s - nearest) > 0.015) {
        this.scrollToSection(nearest, 0.55);
      }
    }, 220);
  }

  private onWheel = (e: WheelEvent) => {
    if (this.parked) {
      e.preventDefault();
      // Trackpad pinch-out exits back to sphere
      if (e.ctrlKey && e.deltaY > 4) {
        this.exitCanvas();
        return;
      }

      let dx = e.deltaX;
      let dy = e.deltaY;
      if (e.deltaMode === 1) {
        dx *= 32;
        dy *= 32;
      } else if (e.deltaMode === 2) {
        dx *= this.vh;
        dy *= this.vh;
      }

      if (e.shiftKey && Math.abs(dx) < Math.abs(dy)) {
        dx = dy;
        dy = 0;
      }

      this.panTargetX -= dx / this.sp;
      this.panTargetY -= dy / this.rowSp;
      return;
    }

    if (!this.programmaticScroll) {
      this.scheduleWheelSnap();
    }
  };

  private findHit(sx: number, sy: number): HitSlot | null {
    let best: HitSlot | null = null;
    for (let k = 0; k < this.hitCount; k++) {
      const slot = this.hitSlots[k];
      if (slot.opacity < 0.08) continue;
      if (
        Math.abs(sx - slot.sx) <= slot.w * 0.5 &&
        Math.abs(sy - slot.sy) <= slot.h * 0.5
      ) {
        if (!best || slot.order > best.order) {
          best = slot;
        }
      }
    }
    return best;
  }

  private onPointerMove = (e: PointerEvent) => {
    this.isTouch = e.pointerType === 'touch';
    this.pointerScreenX = e.clientX;
    this.pointerScreenY = e.clientY;
    this.pointerWorldX = e.clientX - this.vw / 2;
    this.pointerWorldY = this.vh / 2 - e.clientY;

    if (!this.isTouch) {
      if (!this.pointerInside) {
        this.magX = this.pointerWorldX;
        this.magY = this.pointerWorldY;
      }
      this.pointerInside = true;
    }

    if (!this.dragging || e.pointerId !== this.activePointerId) return;

    const now = performance.now();
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    const dt = Math.max(0.004, (now - this.dragLastTime) / 1000);

    this.dragDist += Math.hypot(dx, dy);
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.dragLastTime = now;

    if (this.dragMode === 'grid') {
      this.panX += dx / this.sp;
      this.panY += dy / this.rowSp;
      this.panTargetX = this.panX;
      this.panTargetY = this.panY;

      const vx = clamp(dx / dt, -2400, 2400);
      const vy = clamp(dy / dt, -2400, 2400);
      this.velX = lerp(this.velX, vx, 0.5);
      this.velY = lerp(this.velY, vy, 0.5);
    } else if (this.dragMode === 'sphere') {
      this.panX += dx / this.s0;
      this.panY += dy / (0.72 * this.s0);
      this.panTargetX = this.panX;
      this.panTargetY = this.panY;
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType !== 'touch') return;
    this.isTouch = e.pointerType === 'touch';
    this.pointerScreenX = e.clientX;
    this.pointerScreenY = e.clientY;
    this.pointerWorldX = e.clientX - this.vw / 2;
    this.pointerWorldY = this.vh / 2 - e.clientY;

    this.dragging = true;
    this.activePointerId = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.dragLastTime = performance.now();
    this.dragDist = 0;
    this.velX = 0;
    this.velY = 0;

    if (this.parked || (this.zoom > 0.6 && this.focus < 0.15)) {
      this.dragMode = 'grid';
      this.refs.glCanvas.classList.add('drag');
    } else if (this.zoom < 0.4 && this.focus < 0.1 && this.flat < 0.5) {
      this.dragMode = 'sphere';
    } else {
      this.dragMode = 'none';
    }

    try {
      this.refs.glCanvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture isn't supported
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.activePointerId) return;
    const wasClick = this.dragDist < 6;
    const mode = this.dragMode;

    this.dragging = false;
    this.activePointerId = null;
    this.dragMode = 'none';
    this.refs.glCanvas.classList.remove('drag');

    try {
      this.refs.glCanvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (mode === 'grid' && !wasClick) {
      const throwX = clamp(this.velX, -2400, 2400) * 0.22;
      const throwY = clamp(this.velY, -2400, 2400) * 0.22;
      this.panTargetX += throwX / this.sp;
      this.panTargetY += throwY / this.rowSp;
    }

    if (wasClick) {
      const hit = this.findHit(e.clientX, e.clientY);
      if (this.focus > 0.55) {
        if (
          hit &&
          (!this.focusCell ||
            hit.i !== this.focusCell.i ||
            hit.j !== this.focusCell.j)
        ) {
          this.focusSpecificCell(hit.i, hit.j, hit.product);
        } else if (!hit) {
          this.exitFocus();
        }
      } else if (hit) {
        this.focusSpecificCell(hit.i, hit.j, hit.product);
      }
    }
  };

  private onPointerLeave = () => {
    this.pointerInside = false;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (this.focus > 0.4) {
        this.exitFocus();
      } else if (this.parked || this.zoom > 0.7) {
        this.exitCanvas();
      }
      return;
    }

    if (this.parked && this.focus < 0.1) {
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          this.panTargetX += 1;
          break;
        case 'ArrowRight':
          e.preventDefault();
          this.panTargetX -= 1;
          break;
        case 'ArrowUp':
          e.preventDefault();
          this.panTargetY += 1;
          break;
        case 'ArrowDown':
          e.preventDefault();
          this.panTargetY -= 1;
          break;
      }
    }
  };

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    const gl = this.refs.glCanvas;
    gl.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    document.addEventListener('pointerleave', this.onPointerLeave);
  }

  private unbindEvents() {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    const gl = this.refs.glCanvas;
    gl.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    document.removeEventListener('pointerleave', this.onPointerLeave);
  }

  private tick = (now: number) => {
    if (this.disposed) return;

    // Manual Lenis RAF call required for Lenis 1.1.13
    this.lenis.raf(now);

    const dt = clamp((now - this.lastTime) / 1000, 0.001, 0.05);
    this.lastTime = now;

    // Clear programmatic scroll guard if elapsed
    if (this.programmaticScroll && now >= this.programmaticEndAt) {
      this.programmaticScroll = false;
    }

    // Intro fade once all 4 sheets loaded
    if (this.ready) {
      this.intro = damp(this.intro, 1, 0.45, dt);
    }

    // Filter scatter & re-form animation
    if (this.filterPhase.mode === 'out') {
      this.filterPhase.elapsed += dt;
      const t = clamp(this.filterPhase.elapsed / 0.45, 0, 1);
      this.scatterT = easeInOutCubic(t);
      this.filterFade = 1 - smoothstep(1.1 * t);
      if (t >= 1) {
        if (this.filterPhase.pending) {
          this.subset = this.filterPhase.pending;
          const p = computePeriod(this.subset.length);
          this.periodCols = p.cols;
          this.periodRows = p.rows;
          this.filterPhase.pending = null;
        }
        this.filterPhase.mode = 'in';
        this.filterPhase.elapsed = 0;
        this.scatterT = 0;
      }
    } else if (this.filterPhase.mode === 'in') {
      this.filterPhase.elapsed += dt;
      const t = clamp(this.filterPhase.elapsed / 0.4, 0, 1);
      this.filterFade = smoothstep(t);
      this.scatterT = 0;
      if (t >= 1) {
        this.filterPhase.mode = 'idle';
        this.filterFade = 1;
      }
    } else {
      this.filterFade = 1;
      this.scatterT = 0;
    }

    // Scroll mapping
    const s = this.lenis.scroll / Math.max(1, this.vh);
    const zoomTarget = clamp(s, 0, 1);
    const focusTarget = clamp(s - 1, 0, 1);

    this.zoom = damp(this.zoom, zoomTarget, 0.16, dt);
    this.focus = damp(this.focus, focusTarget, 0.16, dt);
    this.flat = damp(this.flat, this.flatTarget, 0.3, dt);

    // Park Lenis on section 2 canvas
    if (
      !this.parked &&
      !this.programmaticScroll &&
      Math.abs(s - 1) < 0.02 &&
      Math.abs(this.zoom - 1) < 0.05 &&
      this.focus < 0.03
    ) {
      this.parked = true;
      this.lenis.stop();
    }

    // Pick center cell if user scrolled into section 3 without clicking
    if (s > 1.45 && !this.focusCell && this.subset.length > 0) {
      const ci = Math.round(-this.panX);
      const cj = Math.round(-this.panY);
      const p = this.cellProduct(ci, cj);
      this.focusCell = { i: ci, j: cj, product: p };
      this.panTargetX = -ci;
      this.panTargetY = -cj;
      this.reportFocusProduct(p);
    }

    if (s < 1.15 && this.focus < 0.1 && this.focusCell) {
      this.focusCell = null;
      this.reportFocusProduct(null);
    }

    // Notify grid state for touch-action / cursor
    const isGridActive = this.zoom > 0.7 && this.focus < 0.15;
    if (isGridActive !== this.lastGridActive) {
      this.lastGridActive = isGridActive;
      this.refs.glCanvas.classList.toggle('free', isGridActive);
      this.callbacks.onGridActiveChange(isGridActive);
    }

    // Cursor magnifier damping
    const presenceTarget =
      this.pointerInside && !this.isTouch && !this.dragging && this.focus < 0.1
        ? 1
        : 0;
    this.cursorPresence = damp(this.cursorPresence, presenceTarget, 0.25, dt);
    this.magX = damp(this.magX, this.pointerWorldX, 0.1, dt);
    this.magY = damp(this.magY, this.pointerWorldY, 0.1, dt);

    // Slow idle turn on sphere
    if (this.zoom < 0.9 && !this.dragging && this.flat < 0.5) {
      const idle = dt * 0.06 * (1 - this.cursorPresence) * (1 - this.zoom);
      this.panX += idle;
      this.panTargetX += idle;
    }

    // Pan damping
    if (!this.dragging) {
      this.panX = damp(this.panX, this.panTargetX, 0.28, dt);
      this.panY = damp(this.panY, this.panTargetY, 0.28, dt);
    }

    // Rim turning on sphere
    let targetHoverOx = 0;
    let targetHoverOy = 0;
    if (
      this.pointerInside &&
      !this.isTouch &&
      !this.dragging &&
      this.zoom < 0.5 &&
      this.flat < 0.5
    ) {
      const mx = this.pointerWorldX / this.rs;
      const my = (this.cy - this.pointerWorldY) / this.rs;
      const r = Math.hypot(mx, my);
      const w =
        smoothstep((r - 0.85) / 0.3) * clamp((1.45 - r) / 0.25, 0, 1);
      targetHoverOx = -mx * 2.4 * w;
      targetHoverOy = -my * 2.4 * w;
    }
    this.hoverOx = damp(this.hoverOx, targetHoverOx, 0.55, dt);
    this.hoverOy = damp(this.hoverOy, targetHoverOy, 0.55, dt);

    if (this.ready) {
      this.renderScene(dt);
    }
    this.updateOverlays(dt);

    this.rafId = requestAnimationFrame(this.tick);
  };

  private cellProduct(i: number, j: number): Product {
    const n = this.subset.length;
    const C = this.periodCols;
    const R = this.periodRows;
    const idx = (mod(j, R) * C + mod(i, C)) % n;
    return this.subset[idx];
  }

  private renderScene(dt: number) {
    const ez = easeInOutCubic(this.zoom);
    const ef = easeInOutCubic(this.focus);
    const flatAmt = clamp(this.flat, 0, 1);

    const n = this.subset.length;
    if (n === 0) return;

    const C = this.periodCols;
    const R = this.periodRows;

    const oxLens = this.panX + this.hoverOx * (1 - ez);
    const oyLens = this.panY + this.hoverOy * (1 - ez);
    const oxGrid = this.panX;
    const oyGrid = this.panY;

    // Flat layout tile centered nearest the lattice center
    const tileI = Math.round((-this.panX - (C - 1) / 2) / C);
    const tileJ = Math.round((-this.panY - (R - 1) / 2) / R);
    const fs = Math.min(0.2 * this.rs, (0.84 * this.vw) / 11);

    // Compute cell range covering both lens and grid
    const lensHalfCols = Math.ceil((1.65 * this.rs) / this.s0) + 2;
    const lensHalfRows = Math.ceil((1.65 * this.rs) / (0.72 * this.s0)) + 2;

    const gridHalfCols = Math.ceil(this.vw / (2 * this.sp)) + 2;
    const gridHalfRows = Math.ceil(this.vh / (2 * this.rowSp)) + 2;

    const minILens = Math.floor(-oxLens) - lensHalfCols;
    const maxILens = Math.ceil(-oxLens) + lensHalfCols;
    const minJLens = Math.floor(-oyLens) - lensHalfRows;
    const maxJLens = Math.ceil(-oyLens) + lensHalfRows;

    const minIGrid = Math.floor(-oxGrid) - gridHalfCols;
    const maxIGrid = Math.ceil(-oxGrid) + gridHalfCols;
    const minJGrid = Math.floor(-oyGrid) - gridHalfRows;
    const maxJGrid = Math.ceil(-oyGrid) + gridHalfRows;

    // Union range weighted by zoom so cells don't pop mid-transition
    let i0 = Math.min(minILens, minIGrid);
    let i1 = Math.max(maxILens, maxIGrid);
    let j0 = Math.min(minJLens, minJGrid);
    let j1 = Math.max(maxJLens, maxJGrid);

    // Include focused cell if out of range
    if (this.focusCell) {
      i0 = Math.min(i0, this.focusCell.i);
      i1 = Math.max(i1, this.focusCell.i);
      j0 = Math.min(j0, this.focusCell.j);
      j1 = Math.max(j1, this.focusCell.j);
    }

    // Include flat tile if flat layout is visible
    if (flatAmt > 0.002) {
      i0 = Math.min(i0, tileI * C);
      i1 = Math.max(i1, tileI * C + C - 1);
      j0 = Math.min(j0, tileJ * R);
      j1 = Math.max(j1, tileJ * R + R - 1);
    }

    const focusY = 0.05 * this.vh;
    const focusProd = this.focusCell ? this.focusCell.product : null;
    const focusAspect = focusProd ? focusProd.h / focusProd.w : 0.4;

    const magR0 = lerp(1.25 * this.s0, 0.55 * this.sp, ez);
    const magR0Sq = magR0 * magR0;
    const magAmp = lerp(0.55, 0.16, ez) * (1 - flatAmt * 0.6);

    const gridBoundX = this.vw / 2 + this.sp;
    const gridBoundY = this.vh / 2 + this.rowSp;

    const globalFade = this.intro * this.filterFade;
    let meshIdx = 0;
    this.hitCount = 0;

    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const isFocused =
          this.focusCell !== null &&
          i === this.focusCell.i &&
          j === this.focusCell.j;

        // 1. Lens projection
        const uL = i + oxLens;
        const vL = j + oyLens;
        const ax = uL * this.s0;
        const ay = vL * this.s0 * 0.72;
        const d = Math.hypot(ax, ay);
        const theta = d / this.rs;

        let lx = 0;
        let ly = this.cy;
        let lw = 0;
        let lh = 0;
        let lo = 0;
        let lz = 0;

        if (theta <= 1.62) {
          const s = d < 1e-4 ? 1 : Math.sin(theta) / theta;
          lx = ax * s;
          ly = this.cy - ay * s;
          const k = Math.max(0, Math.cos(theta)) / s;
          const ux = d < 1e-4 ? 0 : ax / d;
          const uy = d < 1e-4 ? 0 : ay / d;
          lw = 0.86 * this.s0 * s * (1 - (1 - k) * ux * ux);
          lh = 0.86 * this.s0 * s * (1 - (1 - k) * uy * uy);
          lo = clamp((1.5 - theta) / 0.32, 0, 1);
          lz = Math.cos(Math.min(theta, 1.57)) * this.rs;
        }

        // 2. Grid position
        const uG = i + oxGrid;
        const vG = j + oyGrid;
        const gx = uG * this.sp;
        const gy = -vG * this.rowSp + 0.02 * this.vh;
        const inGrid =
          Math.abs(gx) <= gridBoundX && Math.abs(gy) <= gridBoundY;
        const go = inGrid ? 1 : 0;

        // 3. Flat block position
        let fx = lx;
        let fy = ly;
        let fwCell = fs;
        let fo = 0;
        if (flatAmt > 0.002) {
          const ci = i - tileI * C;
          const rj = j - tileJ * R;
          const flatIdx = rj * C + ci;
          if (ci >= 0 && ci < C && rj >= 0 && rj < R && flatIdx < n) {
            const rowCols = rj === R - 1 ? n - (R - 1) * C : C;
            fx = (ci - (rowCols - 1) / 2) * (1.22 * fs);
            fy = ((R - 1) / 2 - rj) * (0.7 * fs) + this.cy;
            fwCell = fs;
            fo = 1;
          }
        }

        // Skip completely invisible slots quickly
        const blendedBaseOpacity = lerp(
          lerp(lo, fo, flatAmt),
          go,
          ez,
        );
        if (!isFocused && blendedBaseOpacity < 0.003) continue;

        const product = isFocused
          ? this.focusCell!.product
          : this.cellProduct(i, j);
        const relScale = product.w / 850;
        const aspect = product.h / product.w;

        // Combine lens <-> flat
        let homeX = lx;
        let homeY = ly;
        let homeW = lw * relScale;
        let homeH = lh * relScale * aspect;
        let homeO = lo;

        if (flatAmt > 0.002) {
          homeX = lerp(lx, fx, flatAmt);
          homeY = lerp(ly, fy, flatAmt);
          homeW = lerp(homeW, fwCell * relScale, flatAmt);
          homeH = lerp(homeH, fwCell * relScale * aspect, flatAmt);
          homeO = lerp(lo, fo, flatAmt);
        }

        // Filter scatter animation (outward from lens centre)
        if (this.scatterT > 0.0001) {
          const dirX = homeX;
          const dirY = homeY - this.cy;
          const dirLen = Math.hypot(dirX, dirY);
          const nx = dirLen > 1e-4 ? dirX / dirLen : Math.cos(hash(i, j) * 6.283);
          const ny = dirLen > 1e-4 ? dirY / dirLen : Math.sin(hash(i, j) * 6.283);
          const push = this.rs * (0.35 + 0.45 * hash(i, j)) * this.scatterT;
          homeX += nx * push;
          homeY += ny * push;
        }

        // Interpolate home (lens/flat) -> grid with easeInOutCubic(zoom)
        let px = lerp(homeX, gx, ez);
        let py = lerp(homeY, gy, ez);
        let width = lerp(homeW, this.slotW * relScale, ez);
        let height = lerp(homeH, this.slotW * relScale * aspect, ez);
        let opacity = lerp(homeO, go, ez);

        // Cursor magnifier (sphere and grid)
        let g = 0;
        if (this.cursorPresence > 0.002 && ef < 0.99 && opacity > 0.003) {
          const mdx = px - this.magX;
          const mdy = py - this.magY;
          const rSq = mdx * mdx + mdy * mdy;
          g = Math.exp(-rSq / magR0Sq) * this.cursorPresence * (1 - ef);
          const magScale = 1 + magAmp * g;
          width *= magScale;
          height *= magScale;
          px += mdx * magAmp * g * 0.55;
          py += mdy * magAmp * g * 0.55;
        }

        // Focus transition
        if (isFocused) {
          px = lerp(px, 0, ef);
          py = lerp(py, focusY, ef);
          width = lerp(width, this.fw * relScale, ef);
          height = lerp(height, this.fw * relScale * aspect, ef);
          opacity = lerp(opacity, 1, ef);
        } else if (ef > 0.001) {
          opacity *= lerp(1, 0.25, ef);
          if (
            focusProd &&
            Math.abs(gx) < 0.75 * this.fw &&
            Math.abs(gy - focusY) < 0.9 * this.fw * focusAspect
          ) {
            opacity *= 1 - ef;
          }
        }

        const finalOpacity = opacity * globalFade;
        if (finalOpacity <= 0.003) continue;

        const mesh = this.getPoolMesh(meshIdx++);
        const tex = this.productTextures[product.id];
        if (mesh.material.map !== tex) {
          mesh.material.map = tex;
        }
        mesh.material.opacity = finalOpacity;
        mesh.position.set(px, py, isFocused ? 200 : lz * (1 - ez) * (1 - flatAmt));
        mesh.scale.set(Math.max(0.01, width), Math.max(0.01, height), 1);

        const order = isFocused
          ? 100000
          : Math.round(10 * lz * (1 - ez)) + Math.round(5000 * g);
        mesh.renderOrder = order;
        mesh.visible = true;

        // Record for hit testing
        const slot = this.getHitSlot(this.hitCount++);
        slot.i = i;
        slot.j = j;
        slot.product = product;
        slot.sx = px + this.vw / 2;
        slot.sy = this.vh / 2 - py;
        slot.w = width;
        slot.h = height;
        slot.order = order;
        slot.opacity = finalOpacity;
      }
    }

    // Hide unused pool meshes
    for (let k = meshIdx; k < this.pool.length; k++) {
      this.pool[k].visible = false;
    }

    // Hover state for cursor & grid hover tag
    const canHover = this.pointerInside && !this.isTouch && !this.dragging;
    const hit = canHover
      ? this.findHit(this.pointerScreenX, this.pointerScreenY)
      : null;

    this.refs.glCanvas.classList.toggle(
      'hot',
      Boolean(hit && this.zoom > 0.7 && this.focus < 0.15),
    );

    if (hit && this.zoom > 0.9 && this.focus < 0.05) {
      this.hoveredSlot = hit;
      this.hoverTagProduct = hit.product;
      this.hoverTagX = hit.sx;
      this.hoverTagY = hit.sy + hit.h / 2 + 10;
    } else {
      this.hoveredSlot = null;
    }

    const hoverTarget = this.hoveredSlot ? 1 : 0;
    this.hoverTagOpacity = damp(this.hoverTagOpacity, hoverTarget, 0.09, dt);

    this.renderer.render(this.scene, this.camera);
  }

  private updateOverlays(_dt: number) {
    const homeVis = clamp(1 - this.zoom / 0.55, 0, 1) * this.intro;

    // Shadow under sphere
    const shadowOp = homeVis * (1 - clamp(this.flat, 0, 1)) * 0.9;
    this.refs.shadowEl.style.opacity = shadowOp.toFixed(4);

    // Filter pill top-right
    const pill = this.refs.pillEl;
    pill.style.opacity = homeVis.toFixed(4);
    const pillY = (1 - homeVis) * -8;
    if (this.vw <= 760) {
      pill.style.transform = `translateX(50%) translateY(${pillY.toFixed(2)}px)`;
    } else {
      pill.style.transform = `translateY(${pillY.toFixed(2)}px)`;
    }
    pill.style.pointerEvents = homeVis > 0.5 ? 'auto' : 'none';

    // Round minus button (grid only)
    const minusOp =
      clamp((this.zoom - 0.7) / 0.3, 0, 1) * clamp(1 - 3 * this.focus, 0, 1);
    const minus = this.refs.minusEl;
    minus.style.opacity = minusOp.toFixed(4);
    minus.style.pointerEvents = minusOp > 0.5 ? 'auto' : 'none';

    // Hover tag in grid
    const tag = this.refs.hoverTagEl;
    tag.style.opacity = this.hoverTagOpacity.toFixed(4);
    if (this.hoverTagProduct && this.hoverTagOpacity > 0.004) {
      tag.style.left = `${this.hoverTagX.toFixed(1)}px`;
      tag.style.top = `${this.hoverTagY.toFixed(1)}px`;
      if (this.refs.hoverNameEl.textContent !== this.hoverTagProduct.name) {
        this.refs.hoverNameEl.textContent = this.hoverTagProduct.name;
        this.refs.hoverPriceEl.textContent = `$${this.hoverTagProduct.price}`;
      }
    }

    // Focus overlay & close button
    const focusOp = clamp((this.focus - 0.55) / 0.45, 0, 1);
    const focusEl = this.refs.focusEl;
    const closeEl = this.refs.closeEl;

    focusEl.style.opacity = focusOp.toFixed(4);
    focusEl.dataset.active = focusOp > 0.5 ? '1' : '0';

    closeEl.style.opacity = focusOp.toFixed(4);
    closeEl.style.pointerEvents = focusOp > 0.5 ? 'auto' : 'none';

    if (this.focusCell) {
      const p = this.focusCell.product;
      const actualW = this.fw * (p.w / 850);
      const actualH = this.fw * (p.h / 850);
      const centerScreenY = this.vh * 0.5 - 0.05 * this.vh;
      const pairTop = centerScreenY - actualH / 2;
      const pairBottom = centerScreenY + actualH / 2;
      const rise = (1 - focusOp) * 8;

      this.refs.focusNameEl.style.top = `${(pairBottom + 26 + rise).toFixed(1)}px`;
      this.refs.focusRowEl.style.top = `${(pairBottom + 62 + rise).toFixed(1)}px`;

      const closeLeft = Math.min(
        this.vw - 38,
        Math.max(this.vw / 2 + actualW / 2 - 6, this.vw / 2 + this.fw / 2 - 6),
      );
      closeEl.style.left = `${closeLeft.toFixed(1)}px`;
      closeEl.style.top = `${Math.max(14, pairTop - 34 + rise).toFixed(1)}px`;

      if (this.refs.focusNameEl.textContent !== p.name) {
        this.refs.focusNameEl.textContent = p.name;
        this.refs.focusPriceEl.textContent = `$${p.price}`;
      }
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.wheelSnapTimer !== null) {
      window.clearTimeout(this.wheelSnapTimer);
    }
    this.unbindEvents();
    this.lenis.destroy();

    for (const mesh of this.pool) {
      mesh.material.dispose();
      this.scene.remove(mesh);
    }
    this.pool = [];
    this.sharedGeo.dispose();

    for (const tex of this.productTextures) {
      tex.dispose();
    }
    for (const tex of this.baseTextures) {
      tex.dispose();
    }
    this.productTextures = [];
    this.baseTextures = [];

    this.renderer.dispose();
  }
}
