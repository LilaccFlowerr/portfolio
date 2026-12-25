import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  Show,
  useContext,
  type Accessor,
  type ParentProps,
} from "solid-js";

import { createDitherColors } from "@/lib/dither/color";
import { getThresholdMap } from "@/lib/dither/matrices";
import type { DitherMatrix } from "@/lib/dither/matrices";
import {
  createDocumentVisible,
  createInView,
  createPrefersReducedMotion,
} from "@/lib/dither/motion";
import type { DitherColor, Rgba } from "@/lib/dither/tokens";
import { cn } from "@/lib/utils";

/*
 * The lively layer: optional motion on top of a component's static look.
 *
 * Static is the default and is exactly the component as designed. Animated
 * adds a dithered sweep on hover, a dithered ripple from the press point,
 * and winking sparkles. It is one document-wide setting (`data-dither-motion`
 * on <html>, saved in localStorage), and a component can force it with its
 * own prop. It is always off on the server, during hydration and under
 * reduced motion, so static markup never changes.
 *
 * Nothing runs while idle: hover and press effects start a frame loop that
 * stops when they finish, and sparkles tick at a low rate only while their
 * box is on screen and the tab is visible. Every effect draws at one pixel
 * per dither cell into one small canvas, thresholded by the same Bayer
 * matrix as the fills, so motion stays on the grid.
 */

export type DitherMotionMode = "static" | "animated";

export const DITHER_MOTION_ATTRIBUTE = "data-dither-motion";
export const DITHER_MOTION_STORAGE_KEY = "dither-motion";

const [documentMode, setDocumentMode] = createSignal<DitherMotionMode>("static");
let observing = false;

const readDocumentMode = (): DitherMotionMode =>
  document.documentElement.getAttribute(DITHER_MOTION_ATTRIBUTE) === "animated"
    ? "animated"
    : "static";

const observeDocument = () => {
  if (observing || typeof document === "undefined") {
    return;
  }
  observing = true;
  setDocumentMode(readDocumentMode());
  new MutationObserver(() => setDocumentMode(readDocumentMode())).observe(
    document.documentElement,
    { attributeFilter: [DITHER_MOTION_ATTRIBUTE], attributes: true }
  );
};

/**
 * Inline in <head> to set the saved mode before first paint, next to the
 * theme script.
 */
export const DITHER_MOTION_SCRIPT = `(function(){try{if(localStorage.getItem("${DITHER_MOTION_STORAGE_KEY}")==="animated")document.documentElement.setAttribute("${DITHER_MOTION_ATTRIBUTE}","animated");}catch(_){}})();`;

/** The document-wide mode. `"static"` on the server. */
export const getDitherMotion = (): DitherMotionMode => {
  observeDocument();
  return documentMode();
};

/** Switch every component on the page between static and animated, and remember it. */
export const setDitherMotion = (mode: DitherMotionMode) => {
  if (typeof document === "undefined") {
    return;
  }
  observeDocument();
  if (mode === "animated") {
    document.documentElement.setAttribute(DITHER_MOTION_ATTRIBUTE, "animated");
  } else {
    document.documentElement.removeAttribute(DITHER_MOTION_ATTRIBUTE);
  }
  try {
    localStorage.setItem(DITHER_MOTION_STORAGE_KEY, mode);
  } catch {
    /* Storage can be unavailable. */
  }
  setDocumentMode(mode);
};

type MaybeAccessor<T> = T | Accessor<T>;
const read = <T,>(value: MaybeAccessor<T>): T =>
  typeof value === "function" ? (value as Accessor<T>)() : value;

/**
 * Whether lively motion is on for a component: its own `animated` prop if
 * set, else the document mode. Always false before mount and under
 * reduced motion.
 */
export const createLively = (
  animated?: MaybeAccessor<boolean | undefined>
): Accessor<boolean> => {
  const reduced = createPrefersReducedMotion();
  const [mounted, setMounted] = createSignal(false);
  onMount(() => {
    observeDocument();
    setMounted(true);
  });
  return createMemo(() => {
    if (!mounted() || reduced()) {
      return false;
    }
    return read(animated) ?? documentMode() === "animated";
  });
};

// ---------------------------------------------------------------------------
// The canvas every effect draws into.

interface Grid {
  columns: number;
  rows: number;
  cell: number;
}

const pack = ([r, g, b, a]: Rgba, alpha = 1) =>
  // ImageData is RGBA in memory; a Uint32 view on little-endian is ABGR.
  ((Math.round(a * alpha * 255) << 24) |
    (Math.round(b * 255) << 16) |
    (Math.round(g * 255) << 8) |
    Math.round(r * 255)) >>>
  0;

/**
 * A pixelated canvas over its parent, one pixel per cell. Returns the
 * parent (where events are heard), the grid and a `paint` that hands a
 * cleared pixel buffer to `draw` and shows the result.
 */
const createFxCanvas = (cell: Accessor<number>) => {
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement>();
  const [host, setHost] = createSignal<HTMLElement>();
  const [grid, setGrid] = createSignal<Grid>({ cell: 2, columns: 0, rows: 0 });
  let image: ImageData | null = null;
  let pixels: Uint32Array | null = null;

  createEffect(() => {
    const el = canvas();
    const parent = el?.parentElement?.parentElement ?? undefined;
    if (!el || !parent) {
      return;
    }
    setHost(parent);
    const size = () => {
      const step = Math.max(1, Math.round(cell()));
      const columns = Math.max(1, Math.ceil(parent.clientWidth / step));
      const rows = Math.max(1, Math.ceil(parent.clientHeight / step));
      el.width = columns;
      el.height = rows;
      el.style.width = `${columns * step}px`;
      el.style.height = `${rows * step}px`;
      image = null;
      setGrid({ cell: step, columns, rows });
    };
    size();
    const observer = new ResizeObserver(size);
    observer.observe(parent);
    onCleanup(() => observer.disconnect());
  });

  const paint = (draw: (pixels: Uint32Array, grid: Grid) => void) => {
    const el = canvas();
    const context = el?.getContext("2d");
    const g = grid();
    if (!el || !context || g.columns === 0) {
      return;
    }
    if (!image || image.width !== g.columns || image.height !== g.rows) {
      image = context.createImageData(g.columns, g.rows);
      pixels = new Uint32Array(image.data.buffer);
    }
    pixels!.fill(0);
    draw(pixels!, g);
    context.putImageData(image, 0, 0);
  };

  return { canvas, grid, host, paint, setCanvas };
};

const CANVAS_CLASS =
  "absolute top-0 left-0 block [image-rendering:pixelated]";

// ---------------------------------------------------------------------------
// Hover, press and idle effects.

/** What a box does when the pointer comes in (or it gets keyboard focus). */
export const DITHER_HOVERS = [
  "sweep",
  "spotlight",
  "scan",
  "trace",
  "rise",
  "noise",
  "none",
] as const;
export type DitherHover = (typeof DITHER_HOVERS)[number];

/** What a box does when it is pressed (pointer, Enter or Space). */
export const DITHER_PRESSES = [
  "ripple",
  "burst",
  "flash",
  "pulse",
  "glitch",
  "none",
] as const;
export type DitherPress = (typeof DITHER_PRESSES)[number];

/** What a box does on its own while on screen. */
export const DITHER_IDLES = ["none", "shimmer", "breathe", "twinkle"] as const;
export type DitherIdle = (typeof DITHER_IDLES)[number];

/**
 * Motion defaults for every `DitherFx` below a `DitherMotionProvider`. A
 * component's own props still win, except `intensity`, which scales them.
 */
export interface DitherMotionStyle {
  hover?: DitherHover;
  press?: DitherPress;
  idle?: DitherIdle;
  /** Multiplies each effect's strength. Default 1. */
  intensity?: number;
  /** Multiplies the speed of every effect. Default 1. */
  speed?: number;
  matrix?: DitherMatrix;
  /** Force motion on or off below the provider, whatever the page mode. */
  animated?: boolean;
}

const MotionStyleContext = createContext<DitherMotionStyle>({});

/** Pick the hover, press and idle effects for everything inside it. */
export const DitherMotionProvider = (props: ParentProps<DitherMotionStyle>) => {
  const parent = useContext(MotionStyleContext);
  const value: DitherMotionStyle = {
    get animated() {
      return props.animated ?? parent.animated;
    },
    get hover() {
      return props.hover ?? parent.hover;
    },
    get idle() {
      return props.idle ?? parent.idle;
    },
    get intensity() {
      return props.intensity ?? parent.intensity;
    },
    get matrix() {
      return props.matrix ?? parent.matrix;
    },
    get press() {
      return props.press ?? parent.press;
    },
    get speed() {
      return props.speed ?? parent.speed;
    },
  };
  return (
    <MotionStyleContext.Provider value={value}>
      {props.children}
    </MotionStyleContext.Provider>
  );
};

/** The motion defaults from the nearest `DitherMotionProvider`. */
export const useDitherMotionStyle = () => useContext(MotionStyleContext);

/** One-shot hover effects run this long; `spotlight` and `rise` hold. */
const HOVER_MS: Record<DitherHover, number> = {
  none: 0,
  noise: 480,
  rise: 0,
  scan: 560,
  spotlight: 0,
  sweep: 620,
  trace: 900,
};
const HELD: ReadonlySet<DitherHover> = new Set(["spotlight", "rise"]);
const HELD_MS = 200;

const PRESS_MS: Record<DitherPress, number> = {
  burst: 640,
  flash: 420,
  glitch: 380,
  none: 0,
  pulse: 720,
  ripple: 560,
};

const SHIMMER_MS = 1100;
const SHIMMER_EVERY_MS = 3400;
const BREATHE_MS = 2600;
const BURST_SPARKS = 12;

/** A small integer hash in [0, 1), for noise that is stable per cell and step. */
const hash = (x: number, y: number, seed: number) => {
  let h =
    (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

interface Press {
  kind: DitherPress;
  seed: number;
  start: number;
  x: number;
  y: number;
}

export interface DitherFxProps {
  /** Colour of the effect. A palette name or any CSS colour. Default `"ink"`. */
  color?: DitherColor;
  /** Size of one dither cell in CSS pixels. Default 2. */
  cell?: number;
  /** Threshold pattern. Default `"bayer4"`. */
  matrix?: DitherMatrix;
  /** Hover effect. Default `"sweep"`, or the provider's. */
  hover?: DitherHover;
  /** Press effect. Default `"ripple"`, or the provider's. */
  press?: DitherPress;
  /** Effect that plays on its own while on screen. Default `"none"`. */
  idle?: DitherIdle;
  /** Multiplies the speed of every effect. Default 1. */
  speed?: number;
  /** `false` is `hover="none"` when no provider picks a hover. */
  sweep?: boolean;
  /** `false` is `press="none"` when no provider picks a press. */
  ripple?: boolean;
  /** Force motion on or off for this one, whatever the document mode. */
  animated?: boolean;
  /** Peak strength of the effects, 0 to 1. Default 0.7. */
  strength?: number;
  /** Stacking and placement. The layer fills its parent and ignores the pointer. */
  class?: string;
}

/**
 * Hover, press and idle motion for any box: put it inside a positioned
 * element (`relative`) and it listens to that element. Draws nothing and
 * runs nothing in static mode.
 */
export const DitherFx = (props: DitherFxProps) => {
  const style = useContext(MotionStyleContext);
  const lively = createLively(() => props.animated ?? style.animated);
  return (
    <Show when={lively()}>
      <FxLayer {...props} />
    </Show>
  );
};

const FxLayer = (props: DitherFxProps) => {
  const style = useContext(MotionStyleContext);
  const cell = () => props.cell ?? 2;
  const fx = createFxCanvas(cell);
  const colors = createDitherColors(fx.host, () => [props.color ?? "ink"]);
  const visible = createDocumentVisible();
  const inView = createInView(fx.host);

  const hover = (): DitherHover =>
    props.hover ?? style.hover ?? (props.sweep === false ? "none" : "sweep");
  const press = (): DitherPress =>
    props.press ?? style.press ?? (props.ripple === false ? "none" : "ripple");
  const idle = (): DitherIdle => props.idle ?? style.idle ?? "none";
  const speed = () => Math.max(0.1, props.speed ?? style.speed ?? 1);
  const strength = () => clamp01((props.strength ?? 0.7) * (style.intensity ?? 1));
  const map = () => getThresholdMap(props.matrix ?? style.matrix ?? "bayer4");
  const breathing = () => idle() === "breathe" && visible() && inView();

  // One-shot hover effect.
  let enterStart = -1;
  let enterKind: DitherHover = "none";
  // Held hover effects ease `level` towards 1 while hovered.
  let hovering = false;
  let level = 0;
  // Pointer in cells: where it is, and where the spotlight has got to.
  const target = { x: 0, y: 0 };
  const spot = { x: 0, y: 0 };
  let shimmerStart = -1;
  let presses: Press[] = [];
  let seed = 0;
  let last = 0;
  let raf = 0;

  const frame = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(64, now - last) : 16;
    last = now;
    const k = speed();
    const kind = hover();
    const held = HELD.has(kind);
    const goal = hovering && held ? 1 : 0;
    if (level !== goal) {
      const step = (dt * k) / HELD_MS;
      level = goal > level ? Math.min(goal, level + step) : Math.max(goal, level - step);
    }
    const follow = Math.min(1, (dt * k) / 70);
    spot.x += (target.x - spot.x) * follow;
    spot.y += (target.y - spot.y) * follow;

    const color = colors()?.[0];
    const pending =
      enterStart >= 0 ||
      presses.length > 0 ||
      level > 0 ||
      level !== goal ||
      shimmerStart >= 0 ||
      breathing();
    if (!color) {
      // Colours resolve just after mount; keep the effect waiting for them.
      if (pending) raf = requestAnimationFrame(frame);
      else last = 0;
      return;
    }

    const amount = strength();
    const m = map();
    const ink = pack(color);
    let active = false;

    fx.paint((pixels, { columns, rows, cell: step }) => {
      const lit = (x: number, y: number, tone: number) => {
        if (tone > m.thresholds[(y % m.size) * m.size + (x % m.size)]!) {
          pixels[y * columns + x] = ink;
        }
      };
      const set = (x: number, y: number) => {
        if (x >= 0 && y >= 0 && x < columns && y < rows) {
          pixels[y * columns + x] = ink;
        }
      };

      // A soft diagonal band crossing left to right.
      const sweep = (t: number, peak: number) => {
        const width = Math.max(6, columns * 0.18);
        const front = -width + t * (columns + rows + width * 2);
        const fade = Math.sin(Math.PI * t);
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < columns; x++) {
            const d = Math.abs(x + y * 0.6 - front) / width;
            if (d < 1) lit(x, y, (1 - d * d) * peak * fade);
          }
        }
      };

      // Idle: a fainter sweep every few seconds.
      if (shimmerStart >= 0) {
        const t = ((now - shimmerStart) * k) / SHIMMER_MS;
        if (t >= 1) shimmerStart = -1;
        else {
          active = true;
          sweep(t, amount * 0.55);
        }
      }

      // Idle: the edge glows in and out.
      if (breathing()) {
        active = true;
        const period = BREATHE_MS / k;
        const b = 0.5 - 0.5 * Math.cos((2 * Math.PI * (now % period)) / period);
        const depth = Math.min(8, Math.max(3, Math.min(columns, rows) * 0.18));
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < columns; x++) {
            const edge = Math.min(x, y, columns - 1 - x, rows - 1 - y);
            if (edge < depth) lit(x, y, amount * 0.6 * b * (1 - edge / depth));
          }
        }
      }

      // Held hover effects.
      if (level > 0) {
        active = true;
        if (kind === "spotlight") {
          const radius = Math.min(60, Math.max(8, Math.hypot(columns, rows) * 0.3));
          const x0 = Math.max(0, Math.floor(spot.x - radius));
          const x1 = Math.min(columns - 1, Math.ceil(spot.x + radius));
          const y0 = Math.max(0, Math.floor(spot.y - radius));
          const y1 = Math.min(rows - 1, Math.ceil(spot.y + radius));
          for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
              const d = Math.hypot(x - spot.x, y - spot.y) / radius;
              if (d < 1) lit(x, y, level * amount * 0.8 * (1 - d) * (1 + d));
            }
          }
          // Keep following until the spotlight catches up.
          if (Math.abs(target.x - spot.x) + Math.abs(target.y - spot.y) < 0.05) {
            active = level !== goal;
          }
        } else if (kind === "rise") {
          for (let y = 0; y < rows; y++) {
            const u = (y + 1) / rows;
            const tone = level * amount * 0.6 * u * u;
            for (let x = 0; x < columns; x++) lit(x, y, tone);
          }
          active = level !== goal;
        }
      }

      // One-shot hover effects.
      if (enterStart >= 0) {
        const t = ((now - enterStart) * k) / HOVER_MS[enterKind];
        if (!(t < 1)) enterStart = -1;
        else {
          active = true;
          if (enterKind === "sweep") {
            sweep(t, amount);
          } else if (enterKind === "scan") {
            // A bright line drops down the box, leaving a fading trail.
            const front = -2 + easeOut(t) * (rows + 4);
            const trail = Math.max(4, rows * 0.6);
            const fade = 1 - t ** 4;
            for (let y = 0; y < rows; y++) {
              const d = front - y;
              if (d < 0 || d > trail) continue;
              const tone = (d < 1.5 ? 1 : 0.6 * (1 - d / trail)) * amount * fade;
              for (let x = 0; x < columns; x++) lit(x, y, tone);
            }
          } else if (enterKind === "trace") {
            // A comet runs once around the edge.
            const perimeter = 2 * (columns + rows);
            const tail = perimeter * 0.3;
            const head = t * (perimeter + tail);
            const edgeCell = (x: number, y: number) => {
              const top = y;
              const right = columns - 1 - x;
              const bottom = rows - 1 - y;
              const left = x;
              const near = Math.min(top, right, bottom, left);
              if (near >= 3) return;
              const along =
                near === top
                  ? x
                  : near === right
                    ? columns + y
                    : near === bottom
                      ? columns + rows + right
                      : 2 * columns + rows + bottom;
              const behind = head - along;
              if (behind < 0 || behind > tail) return;
              lit(x, y, amount * (1 - behind / tail) * (near === 0 ? 1.2 : near === 1 ? 0.75 : 0.35));
            };
            for (let y = 0; y < rows; y++) {
              if (y < 3 || y >= rows - 3) {
                for (let x = 0; x < columns; x++) edgeCell(x, y);
              } else {
                for (let x = 0; x < 3; x++) {
                  edgeCell(x, y);
                  edgeCell(columns - 1 - x, y);
                }
              }
            }
          } else if (enterKind === "noise") {
            // Static: random cells flicker in and out.
            const frameSeed = Math.floor(((now - enterStart) * k) / 45);
            const density = Math.sin(Math.PI * t) * amount * 0.22;
            for (let y = 0; y < rows; y++) {
              for (let x = 0; x < columns; x++) {
                if (hash(x, y, frameSeed) < density) pixels[y * columns + x] = ink;
              }
            }
          }
        }
      }

      // Press effects.
      presses = presses.filter((p) => (now - p.start) * k < PRESS_MS[p.kind]);
      for (const p of presses) {
        active = true;
        const t = ((now - p.start) * k) / PRESS_MS[p.kind];
        const cx = p.x / step;
        const cy = p.y / step;
        const far = Math.hypot(Math.max(cx, columns - cx), Math.max(cy, rows - cy));
        if (p.kind === "ripple") {
          // A ring that grows from the press point and thins out.
          const radius = far * easeOut(t);
          const band = 2 + 4 * (1 - t);
          const peak = amount * (1 - t);
          const x0 = Math.max(0, Math.floor(cx - radius - band));
          const x1 = Math.min(columns - 1, Math.ceil(cx + radius + band));
          const y0 = Math.max(0, Math.floor(cy - radius - band));
          const y1 = Math.min(rows - 1, Math.ceil(cy + radius + band));
          for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
              const d = Math.abs(Math.hypot(x - cx, y - cy) - radius) / band;
              if (d < 1) lit(x, y, (1 - d) * peak);
            }
          }
        } else if (p.kind === "burst") {
          // Sparks fly out from the press point and blink out.
          const reach = Math.min(48, Math.max(10, Math.min(columns, rows) * 0.8 + 6));
          const blink = Math.floor((now - p.start) / 40);
          for (let i = 0; i < BURST_SPARKS; i++) {
            const angle =
              (i / BURST_SPARKS) * Math.PI * 2 + (hash(i, 0, p.seed) - 0.5) * 0.5;
            const r = reach * (0.55 + hash(i, 1, p.seed) * 0.6) * easeOut(t);
            const x = Math.round(cx + Math.cos(angle) * r);
            const y = Math.round(cy + Math.sin(angle) * r);
            if (hash(i, blink, p.seed) > (1 - t) * 1.4) continue;
            set(x, y);
            if (t < 0.45) {
              set(x + 1, y);
              set(x, y + 1);
              set(x + 1, y + 1);
            }
            const tx = Math.round(cx + Math.cos(angle) * r * 0.7);
            const ty = Math.round(cy + Math.sin(angle) * r * 0.7);
            if (t < 0.7 && hash(i, blink + 1, p.seed) < amount) set(tx, ty);
          }
        } else if (p.kind === "flash") {
          // The whole box lights up, brightest where it was pressed.
          const peak = amount * 0.85 * (1 - t) ** 2;
          const reach = Math.hypot(columns, rows) * 0.6;
          for (let y = 0; y < rows; y++) {
            for (let x = 0; x < columns; x++) {
              const near = Math.max(0, 1 - Math.hypot(x - cx, y - cy) / reach);
              lit(x, y, peak * (0.45 + 0.55 * near));
            }
          }
        } else if (p.kind === "pulse") {
          // Two square rings, one after the other.
          const reach = Math.max(cx, columns - cx, cy, rows - cy);
          for (let ring = 0; ring < 2; ring++) {
            const u = t * 1.3 - ring * 0.3;
            if (u <= 0 || u >= 1) continue;
            const radius = reach * easeOut(u);
            const band = 1.6;
            const peak = amount * (1 - u);
            for (let y = 0; y < rows; y++) {
              for (let x = 0; x < columns; x++) {
                const d =
                  Math.abs(Math.max(Math.abs(x - cx), Math.abs(y - cy)) - radius) / band;
                if (d < 1) lit(x, y, (1 - d) * peak);
              }
            }
          }
        } else if (p.kind === "glitch") {
          // Bars of the box tear sideways for a few frames.
          const tick = Math.floor((now - p.start) / 40);
          for (let bar = 0; bar < 5; bar++) {
            if (hash(bar, tick, p.seed) < 0.3) continue;
            const y0 = Math.floor(hash(bar, tick + 7, p.seed) * rows);
            const height = 1 + Math.floor(hash(bar, tick + 3, p.seed) * 3);
            const x0 = Math.floor(hash(bar, tick + 11, p.seed) * columns * 0.7);
            const length = Math.ceil(columns * (0.2 + hash(bar, tick + 5, p.seed) * 0.6));
            const tone = amount * (1.1 - t * 0.7);
            for (let y = y0; y < Math.min(rows, y0 + height); y++) {
              for (let x = x0; x < Math.min(columns, x0 + length); x++) lit(x, y, tone);
            }
          }
        }
      }
    });

    if (active || breathing()) {
      raf = requestAnimationFrame(frame);
    } else {
      last = 0;
    }
  };

  const kick = () => {
    if (!raf) {
      raf = requestAnimationFrame(frame);
    }
  };

  const startHover = () => {
    const kind = hover();
    if (HELD.has(kind) || kind === "none" || enterStart >= 0) return;
    enterKind = kind;
    enterStart = performance.now();
  };

  const startPress = (x: number, y: number) => {
    const kind = press();
    if (kind === "none") return;
    presses.push({ kind, seed: ++seed, start: performance.now(), x, y });
    kick();
  };

  createEffect(() => {
    const host = fx.host();
    if (!host) {
      return;
    }
    const aim = (event: PointerEvent) => {
      const box = host.getBoundingClientRect();
      const step = fx.grid().cell;
      target.x = (event.clientX - box.left) / step;
      target.y = (event.clientY - box.top) / step;
    };
    const onEnter = (event: PointerEvent) => {
      aim(event);
      if (level === 0) {
        spot.x = target.x;
        spot.y = target.y;
      }
      hovering = true;
      startHover();
      kick();
    };
    const onMove = (event: PointerEvent) => {
      aim(event);
      if (hover() === "spotlight") kick();
    };
    const onLeave = () => {
      hovering = false;
      kick();
    };
    const onDown = (event: PointerEvent) => {
      const box = host.getBoundingClientRect();
      startPress(event.clientX - box.left, event.clientY - box.top);
    };
    // Keyboard presses play from the centre; keyboard focus plays the hover.
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
      startPress(host.clientWidth / 2, host.clientHeight / 2);
    };
    const onFocus = (event: FocusEvent) => {
      const el = event.target as Element | null;
      if (!el?.matches?.(":focus-visible")) return;
      startHover();
      kick();
    };
    host.addEventListener("pointerenter", onEnter);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("keydown", onKey);
    host.addEventListener("focusin", onFocus);
    onCleanup(() => {
      host.removeEventListener("pointerenter", onEnter);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("keydown", onKey);
      host.removeEventListener("focusin", onFocus);
    });
  });

  // Idle effects run only while the box is on screen and the tab is visible.
  createEffect(() => {
    const mode = idle();
    if (!visible() || !inView()) {
      return;
    }
    if (mode === "breathe") {
      kick();
    } else if (mode === "shimmer") {
      const every = SHIMMER_EVERY_MS / speed();
      const start = () => {
        shimmerStart = performance.now();
        kick();
      };
      // Stagger boxes so a page of them doesn't shimmer in lockstep.
      const first = setTimeout(start, 400 + hash(seed++, 9, 3) * every);
      const timer = setInterval(start, every);
      onCleanup(() => {
        clearTimeout(first);
        clearInterval(timer);
      });
    }
  });

  onCleanup(() => cancelAnimationFrame(raf));

  const twinkles = () => {
    const g = fx.grid();
    const area = g.columns * g.rows * g.cell * g.cell;
    return Math.max(3, Math.min(40, Math.round(area / 1400)));
  };

  return (
    <>
      <span
        aria-hidden="true"
        data-dither-fx=""
        class={cn(
          "pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]",
          props.class
        )}
      >
        <canvas ref={fx.setCanvas} class={CANVAS_CLASS} />
      </span>
      <Show when={idle() === "twinkle"}>
        <SparkleLayer
          colors={[props.color ?? "ink"]}
          count={twinkles()}
          cell={cell()}
          class={props.class}
        />
      </Show>
    </>
  );
};

// ---------------------------------------------------------------------------
// Sparkles.

/** One star, in CSS pixels from the top left of the layer's parent. */
export interface DitherStar {
  x: number;
  y: number;
  /** Index into `colors`. Default 0. */
  color?: number;
  /** Where in its wink it starts, any number. */
  phase: number;
}

export interface DitherSparklesProps {
  /** Star colours, picked per star by `color`. Default `["ink"]`. */
  colors?: readonly DitherColor[];
  /** The stars. Default: `count` stars scattered over the box. */
  stars?: readonly DitherStar[];
  /** How many stars to scatter when `stars` is not set. Default 24. */
  count?: number;
  /**
   * Scatter them around a point instead of over the whole box: `x` and `y`
   * as fractions of the box (0 to 1), `reach` in px. Denser near the point.
   */
  around?: { x: number; y: number; reach: number };
  /** Size of one dither cell in CSS pixels. Default 2. */
  cell?: number;
  /** Brighter, faster winks, for hover. Default false. */
  excited?: boolean;
  /** Force motion on or off for this one, whatever the document mode. */
  animated?: boolean;
  class?: string;
}

/** A stable scatter, so stars don't jump between renders. */
const scatter = (
  count: number,
  width: number,
  height: number,
  around?: { x: number; y: number; reach: number }
): DitherStar[] =>
  Array.from({ length: count }, (_, i) => {
    const seed = i * 67 + 13;
    const u = ((seed * 53 + 7) % 997) / 997;
    const v = ((seed * 31 + 3) % 991) / 991;
    const phase = (seed * 41) % 360;
    if (!around) {
      return { phase, x: u * width, y: v * height };
    }
    // Polar, with the radius squared towards the centre: denser near it.
    const angle = u * Math.PI * 2;
    const distance = v * v * around.reach;
    return {
      phase,
      x: Math.min(width - 1, Math.max(0, around.x * width + Math.cos(angle) * distance)),
      y: Math.min(height - 1, Math.max(0, around.y * height + Math.sin(angle) * distance)),
    };
  });

/**
 * Stars that wink in and out, as dither-kit draws them: single cells in
 * the colour, winking through their opacity, with a four-point glint at
 * the peak. Put it inside a positioned element.
 * Ticks at 10 fps, only while on screen, and not at all in static
 * mode.
 */
export const DitherSparkles = (props: DitherSparklesProps) => {
  const lively = createLively(() => props.animated);
  return (
    <Show when={lively()}>
      <SparkleLayer {...props} />
    </Show>
  );
};

const SPARKLE_FPS = 10;

const SparkleLayer = (props: DitherSparklesProps) => {
  const cell = () => props.cell ?? 2;
  const fx = createFxCanvas(cell);
  const colors = createDitherColors(fx.host, () => props.colors ?? ["ink"]);
  const visible = createDocumentVisible();
  const inView = createInView(fx.host);

  const stars = createMemo(() => {
    if (props.stars) {
      return props.stars;
    }
    const g = fx.grid();
    return scatter(props.count ?? 24, g.columns * g.cell, g.rows * g.cell, props.around);
  });

  // dither-kit's stars, as written: a tick every 100ms, each star winking
  // through its opacity on sin((tick + phase) * 0.35), a single cell at
  // `lift` alpha, flaring into a four-point glint at the peak.
  const draw = (tick: number) => {
    const palette = colors();
    if (!palette) {
      return;
    }
    const intensity = props.excited ? 1 : 0;
    fx.paint((pixels, { columns, rows, cell: step }) => {
      const put = (x: number, y: number, value: number) => {
        if (x >= 0 && y >= 0 && x < columns && y < rows) {
          pixels[y * columns + x] = value;
        }
      };
      for (const star of stars()) {
        const wink = (Math.sin((tick + star.phase) * 0.35) + 1) / 2;
        const lift = wink * (0.7 + 0.3 * intensity);
        if (lift < 0.55) continue;
        const color = palette[star.color ?? 0] ?? palette[0]!;
        const x = Math.floor(star.x / step);
        const y = Math.floor(star.y / step);
        put(x, y, pack(color, lift));
        if (wink > 0.9) {
          const glint = pack(color, lift * 0.6 * (wink - 0.9) * 10);
          put(x - 1, y, glint);
          put(x + 1, y, glint);
          put(x, y - 1, glint);
          put(x, y + 1, glint);
        }
      }
    });
  };

  createEffect(() => {
    if (!visible() || !inView()) {
      return;
    }
    let tick = 0;
    draw(tick);
    const timer = setInterval(() => draw(++tick), 1000 / SPARKLE_FPS);
    onCleanup(() => clearInterval(timer));
  });

  return (
    <span
      aria-hidden="true"
      data-dither-sparkles=""
      class={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]",
        props.class
      )}
    >
      <canvas ref={fx.setCanvas} class={CANVAS_CLASS} />
    </span>
  );
};
