import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LensGridEngine,
  filterProducts,
  type FilterState,
  type MaterialFilter,
} from './lib/lensGridEngine';
import type { Product } from './data/products';

const INITIAL_FILTER: FilterState = {
  round: false,
  aviator: false,
  under150: false,
  material: 'all',
};

export default function App() {
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<HTMLCanvasElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLElement | null>(null);
  const minusRef = useRef<HTMLButtonElement | null>(null);
  const focusRef = useRef<HTMLDivElement | null>(null);
  const focusNameRef = useRef<HTMLDivElement | null>(null);
  const focusPriceRef = useRef<HTMLDivElement | null>(null);
  const focusRowRef = useRef<HTMLDivElement | null>(null);
  const hoverTagRef = useRef<HTMLDivElement | null>(null);
  const hoverNameRef = useRef<HTMLSpanElement | null>(null);
  const hoverPriceRef = useRef<HTMLSpanElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const engineRef = useRef<LensGridEngine | null>(null);
  const buyTimerRef = useRef<number | null>(null);

  const [filter, setFilter] = useState<FilterState>(INITIAL_FILTER);
  const [flatOn, setFlatOn] = useState(false);
  const [bought, setBought] = useState(false);

  useEffect(() => {
    if (
      !bgRef.current ||
      !glRef.current ||
      !shadowRef.current ||
      !pillRef.current ||
      !minusRef.current ||
      !focusRef.current ||
      !focusNameRef.current ||
      !focusPriceRef.current ||
      !focusRowRef.current ||
      !hoverTagRef.current ||
      !hoverNameRef.current ||
      !hoverPriceRef.current ||
      !closeRef.current
    ) {
      return;
    }

    const engine = new LensGridEngine(
      {
        bgCanvas: bgRef.current,
        glCanvas: glRef.current,
        shadowEl: shadowRef.current,
        pillEl: pillRef.current,
        minusEl: minusRef.current,
        focusEl: focusRef.current,
        focusNameEl: focusNameRef.current,
        focusPriceEl: focusPriceRef.current,
        focusRowEl: focusRowRef.current,
        hoverTagEl: hoverTagRef.current,
        hoverNameEl: hoverNameRef.current,
        hoverPriceEl: hoverPriceRef.current,
        closeEl: closeRef.current,
      },
      {
        onFocusProductChange: (_product: Product | null) => {
          setBought(false);
        },
        onGridActiveChange: () => {
          // Handled directly via DOM classes in engine
        },
        onFlatExit: () => {
          setFlatOn(false);
        },
      },
    );

    engineRef.current = engine;

    return () => {
      if (buyTimerRef.current !== null) {
        window.clearTimeout(buyTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const applyNextFilter = useCallback((next: FilterState, isToggle: boolean) => {
    let candidate = next;
    let items = filterProducts(candidate);

    if (items.length === 0 && isToggle && candidate.material !== 'all') {
      candidate = { ...candidate, material: 'all' };
      items = filterProducts(candidate);
    }

    if (items.length === 0) return;

    setFilter(candidate);
    engineRef.current?.applyFilter(items);
  }, []);

  const handleToggle = useCallback(
    (key: 'round' | 'aviator' | 'under150') => {
      const next: FilterState = { ...filter, [key]: !filter[key] };
      applyNextFilter(next, true);
    },
    [filter, applyNextFilter],
  );

  const handleMaterial = useCallback(
    (material: MaterialFilter) => {
      if (filter.material === material) return;
      const next: FilterState = { ...filter, material };
      applyNextFilter(next, false);
    },
    [filter, applyNextFilter],
  );

  const handleToggleFlat = useCallback(() => {
    setFlatOn((prev) => {
      const next = !prev;
      engineRef.current?.setFlat(next);
      return next;
    });
  }, []);

  const handleMinus = useCallback(() => {
    engineRef.current?.exitCanvas();
  }, []);

  const handleClose = useCallback(() => {
    engineRef.current?.exitFocus();
  }, []);

  const handleBuy = useCallback(() => {
    setBought(true);
    if (buyTimerRef.current !== null) {
      window.clearTimeout(buyTimerRef.current);
    }
    buyTimerRef.current = window.setTimeout(() => {
      setBought(false);
    }, 1600);
  }, []);

  return (
    <>
      <canvas id="bg" ref={bgRef} aria-hidden="true" />
      <canvas id="gl" ref={glRef} />

      <div id="shadow" ref={shadowRef} aria-hidden="true" />

      <nav id="pill" ref={pillRef} aria-label="Filter sunglasses">
        <button
          type="button"
          className={`plus${flatOn ? ' on' : ''}`}
          aria-label={flatOn ? 'Return to lens view' : 'Expand flat grid'}
          aria-pressed={flatOn}
          onClick={handleToggleFlat}
        >
          <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M6 1v10M1 6h10" />
          </svg>
        </button>

        <button
          type="button"
          className={`toggle${filter.round ? ' on' : ''}`}
          aria-pressed={filter.round}
          onClick={() => handleToggle('round')}
        >
          Round
        </button>

        <button
          type="button"
          className={`toggle${filter.aviator ? ' on' : ''}`}
          aria-pressed={filter.aviator}
          onClick={() => handleToggle('aviator')}
        >
          Aviator
        </button>

        <button
          type="button"
          className={`toggle${filter.under150 ? ' on' : ''}`}
          aria-pressed={filter.under150}
          onClick={() => handleToggle('under150')}
        >
          Under $150
        </button>

        <div className="seg" role="group" aria-label="Material filter">
          <button
            type="button"
            className={filter.material === 'all' ? 'on' : ''}
            aria-pressed={filter.material === 'all'}
            onClick={() => handleMaterial('all')}
          >
            All
          </button>
          <button
            type="button"
            className={filter.material === 'acetate' ? 'on' : ''}
            aria-pressed={filter.material === 'acetate'}
            onClick={() => handleMaterial('acetate')}
          >
            Acetate
          </button>
          <button
            type="button"
            className={filter.material === 'metal' ? 'on' : ''}
            aria-pressed={filter.material === 'metal'}
            onClick={() => handleMaterial('metal')}
          >
            Metal
          </button>
        </div>
      </nav>

      <button
        id="minus"
        ref={minusRef}
        type="button"
        aria-label="Zoom out to lens"
        onClick={handleMinus}
      >
        <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path d="M1.5 6h9" />
        </svg>
      </button>

      <div id="focus" ref={focusRef} data-active="0">
        <div className="name" ref={focusNameRef} />
        <div className="row" ref={focusRowRef}>
          <div className="price" ref={focusPriceRef} />
          <button type="button" className="buy" onClick={handleBuy}>
            {bought ? 'Added' : 'Buy Now'}
          </button>
        </div>
      </div>

      <div id="hoverTag" ref={hoverTagRef} aria-hidden="true">
        <span ref={hoverNameRef} />
        <span ref={hoverPriceRef} />
      </div>

      <button
        id="close"
        ref={closeRef}
        type="button"
        aria-label="Close product focus"
        onClick={handleClose}
      >
        <svg viewBox="0 0 10 10" fill="none" aria-hidden="true">
          <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
        </svg>
      </button>

      <main>
        <section className="sec">
          <h1 className="sr-only">Sunglasses collection</h1>
        </section>
        <section className="sec">
          <h2 className="sr-only">Browse the grid</h2>
        </section>
        <section className="sec">
          <h2 className="sr-only">Product focus</h2>
        </section>
      </main>
    </>
  );
}
