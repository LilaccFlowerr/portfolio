import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  createUniqueId,
  For,
  mergeProps,
  onCleanup,
  Show,
  splitProps,
  type ComponentProps,
} from "solid-js";

import {
  BloomGroup,
  cssColor,
  MOTION,
  readDitherCell,
  createFrameLoop,
} from "@/lib/dither";
import type { Bloom, DitherColor } from "@/lib/dither";
import { cn } from "@/lib/utils";

export interface HeatmapDatum {
  /** The day, as `"YYYY-MM-DD"` or a `Date` (read in UTC). */
  date: string | Date;
  /** The day's value. Several entries for one day add up. */
  value: number;
}

interface HeatmapShared {
  /**
   * How many densities values map to, above empty, 2 to 6. With 4 the
   * squares step through dots, a checkerboard, a hollow frame and solid.
   * Default 4.
   */
  steps?: number;
  /** The value drawn solid; larger values draw solid too. Default: the largest value. */
  max?: number;
  /** What a value counts, for the readout: `"deploy"` or `{ one: "deploy", other: "deploys" }`. */
  unit?: string | { one: string; other: string };
  /** Ink colour: a palette name or any CSS colour. Default `ink`. */
  color?: DitherColor;
  /** Soft glow in the ink colour behind the densest squares: `off`, `low` or `high`. Default `off`. */
  bloom?: Bloom;
  /** Largest dither cell in CSS px; each square is 4×4 cells. Shrinks to 2 to fit. Default `--dither-cell`. */
  cell?: number;
  /** Show the Less/More scale. Default true. */
  legend?: boolean;
  /** Hover and keyboard readout, and the legend spotlight. `false` for decoration. Default true. */
  interactive?: boolean;
  /** Squares ripple in from the left on first view. Default true; off under reduced motion. */
  animate?: boolean;
}

/** One square per day, one column per week. */
export interface CalendarHeatmapProps extends HeatmapShared {
  mode?: "calendar";
  /** Values by day. Days without an entry count as 0. */
  data: readonly HeatmapDatum[];
  /** Weeks shown, ending with the latest day in `data`. On narrow screens the oldest drop off. Default 53. */
  weeks?: number;
  /** First row: 0 Sunday, 1 Monday. Default 0. */
  weekStart?: 0 | 1;
  rows?: never;
  columns?: never;
}

/** A grid of values, such as weekday by hour. */
export interface MatrixHeatmapProps extends HeatmapShared {
  mode: "matrix";
  /** Values by row, then column: `data[row][column]`. Missing values draw nothing. */
  data: readonly (readonly number[])[];
  /** Row labels, top to bottom. */
  rows: readonly string[];
  /** Column labels, left to right. Only as many as fit are shown. */
  columns: readonly string[];
  weeks?: never;
  weekStart?: never;
}

export type HeatmapProps = Omit<ComponentProps<"div">, "children"> &
  (CalendarHeatmapProps | MatrixHeatmapProps);

const DAY_MS = 86_400_000;
/** A square is 4×4 cells with one cell of gap: exactly one Bayer tile. */
const SQUARE = 4;
const PITCH = 5;
const TOP = 20;
const MIN_CELL = 2;
const DIMMED = 0.18;
const REVEAL_SECONDS = (MOTION.slow + MOTION.base * 2) / 1000;
const REVEAL_STEPS = 30;
const GLIDE =
  "transition-[transform,opacity] duration-200 ease-(--ease-out) motion-reduce:transition-none data-[glide=false]:transition-[opacity]";

const count = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const longDate = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  weekday: "short",
  year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});
const monthName = new Intl.DateTimeFormat("en", {
  month: "short",
  timeZone: "UTC",
});
const weekdayName = new Intl.DateTimeFormat("en", {
  timeZone: "UTC",
  weekday: "short",
});

const withUnit = (value: number, unit: HeatmapShared["unit"]) => {
  const text = count.format(value);
  if (unit === undefined) {
    return text;
  }
  if (typeof unit === "string") {
    return `${text} ${unit}`;
  }
  return `${text} ${value === 1 ? unit.one : unit.other}`;
};

/** Days since the epoch, in UTC, so time zones never shift a square. */
const dayNumber = (date: string | Date) => {
  if (typeof date !== "string") {
    return Math.floor(date.getTime() / DAY_MS);
  }
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return Math.floor(
    Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1) / DAY_MS
  );
};
const dateOf = (day: number) => new Date(day * DAY_MS);

interface Square {
  column: number;
  row: number;
  value: number;
  /** 0 for empty, else 1 to `steps`. */
  bucket: number;
  /** Readout heading: the date, or "Mon · 14:00". */
  label: string;
}

interface GridModel {
  columns: number;
  rows: number;
  /** In-range squares, column by column. */
  squares: readonly Square[];
  /** Square at `column * rows + row`, or undefined outside the range. */
  at: (column: number, row: number) => Square | undefined;
  columnLabels: readonly { column: number; text: string }[];
  rowLabels: readonly { row: number; text: string }[];
  summary: string;
}

const bucketOf = (value: number, max: number, steps: number) =>
  value <= 0
    ? 0
    : Math.min(steps, Math.max(1, Math.ceil((value / max) * steps)));

const indexSquares = (squares: readonly Square[], rows: number) => {
  const lookup = new Map<number, Square>();
  for (const square of squares) {
    lookup.set(square.column * rows + square.row, square);
  }
  return (column: number, row: number) =>
    row < 0 || row >= rows || column < 0
      ? undefined
      : lookup.get(column * rows + row);
};

/** Month labels where a month starts, skipping ones too close to fit. */
const monthLabels = (firstDay: number, columns: number) => {
  const labels: { column: number; text: string }[] = [];
  let previousMonth = dateOf(firstDay).getUTCMonth();
  let previousColumn = -10;
  for (let column = 0; column < columns; column += 1) {
    const date = dateOf(firstDay + column * 7 + 6);
    const month = date.getUTCMonth();
    const starts =
      column === 0 ? date.getUTCDate() <= 7 : month !== previousMonth;
    if (starts && column - previousColumn >= 3 && column <= columns - 2) {
      labels.push({ column, text: monthName.format(date) });
      previousColumn = column;
    }
    previousMonth = month;
  }
  return labels;
};

const buildCalendar = ({
  data,
  weeks,
  weekStart,
  steps,
  max,
  unit,
}: {
  data: readonly HeatmapDatum[];
  weeks: number;
  weekStart: 0 | 1;
  steps: number;
  max: number | undefined;
  unit: HeatmapShared["unit"];
}): GridModel => {
  const totals = new Map<number, number>();
  for (const datum of data) {
    const day = dayNumber(datum.date);
    const value = Number.isFinite(datum.value) ? datum.value : 0;
    totals.set(day, (totals.get(day) ?? 0) + value);
  }
  const lastDay = totals.size > 0 ? Math.max(...totals.keys()) : 0;
  const lastRow = (((lastDay + 4 - weekStart) % 7) + 7) % 7;
  const columns = Math.max(1, weeks);
  const firstDay = lastDay - lastRow - (columns - 1) * 7;
  const peak = max ?? Math.max(1, ...totals.values());
  const squares: Square[] = [];
  let total = 0;
  let busiest: Square | undefined;
  for (let day = firstDay; day <= lastDay; day += 1) {
    const value = Math.max(0, totals.get(day) ?? 0);
    const offset = day - firstDay;
    const square = {
      bucket: bucketOf(value, peak, steps),
      column: Math.floor(offset / 7),
      label: longDate.format(dateOf(day)),
      row: offset % 7,
      value,
    };
    total += value;
    if (busiest === undefined || value > busiest.value) {
      busiest = square;
    }
    squares.push(square);
  }
  const rowLabels = [1, 3, 5].map((weekday) => {
    const row = (weekday - weekStart + 7) % 7;
    return { row, text: weekdayName.format(dateOf(firstDay + row)) };
  });
  const busy =
    busiest === undefined || busiest.value <= 0
      ? ""
      : `, busiest ${busiest.label} with ${withUnit(busiest.value, unit)}`;
  return {
    at: indexSquares(squares, 7),
    columnLabels: monthLabels(firstDay, columns),
    columns,
    rowLabels,
    rows: 7,
    squares,
    summary: `Calendar heatmap, ${shortDate.format(dateOf(firstDay))} to ${shortDate.format(dateOf(lastDay))}: ${withUnit(total, unit)} in total${busy}.`,
  };
};

const buildMatrix = ({
  data,
  rows,
  columns,
  steps,
  max,
  unit,
}: {
  data: readonly (readonly number[])[];
  rows: readonly string[];
  columns: readonly string[];
  steps: number;
  max: number | undefined;
  unit: HeatmapShared["unit"];
}): GridModel => {
  const values = data.flatMap((row) =>
    row.filter((value) => Number.isFinite(value))
  );
  const peak = max ?? Math.max(1, ...values);
  const squares: Square[] = [];
  let busiest: Square | undefined;
  for (let column = 0; column < columns.length; column += 1) {
    for (let row = 0; row < rows.length; row += 1) {
      const raw = data[row]?.[column];
      if (raw !== undefined && Number.isFinite(raw)) {
        const value = Math.max(0, raw);
        const square = {
          bucket: bucketOf(value, peak, steps),
          column,
          label: `${rows[row] ?? ""} · ${columns[column] ?? ""}`,
          row,
          value,
        };
        if (busiest === undefined || value > busiest.value) {
          busiest = square;
        }
        squares.push(square);
      }
    }
  }
  const total = values.reduce((sum, value) => sum + Math.max(0, value), 0);
  return {
    at: indexSquares(squares, rows.length),
    columnLabels: columns.map((text, column) => ({ column, text })),
    columns: columns.length,
    rowLabels: rows.map((text, row) => ({ row, text })),
    rows: rows.length,
    squares,
    summary: `Heatmap of ${String(rows.length)} rows by ${String(columns.length)} columns: ${withUnit(total, unit)} in total${busiest === undefined ? "" : `, highest at ${busiest.label} with ${withUnit(busiest.value, unit)}`}.`,
  };
};

const MASKS = {
  checker: ["#.#.", ".#.#", "#.#.", ".#.#"],
  dots: ["#.#.", "....", "#.#.", "...."],
  frame: ["####", "#..#", "#..#", "####"],
  pinhole: ["####", "#.##", "##.#", "####"],
  solid: ["####", "####", "####", "####"],
  sparse: ["....", ".#..", "..#.", "...."],
} as const satisfies Record<string, readonly [string, string, string, string]>;

type MaskName = keyof typeof MASKS;

const STEP_MASKS: Readonly<Record<number, readonly MaskName[]>> = {
  2: ["checker", "solid"],
  3: ["dots", "checker", "solid"],
  4: ["dots", "checker", "frame", "solid"],
  5: ["sparse", "dots", "checker", "frame", "solid"],
  6: ["sparse", "dots", "checker", "frame", "pinhole", "solid"],
};

const squareInked = (x: number, y: number, bucket: number, steps: number) => {
  const name = STEP_MASKS[steps]?.[bucket - 1];
  return name !== undefined && MASKS[name][y]?.[x] === "#";
};

const gridPaths = ({
  squares,
  columns,
  rows,
  steps,
  reveal,
}: {
  squares: readonly Square[];
  columns: number;
  rows: number;
  steps: number;
  reveal: number;
}) => {
  const ink = Array.from({ length: steps + 1 }, () => "");
  let backing = "";
  const span = columns + rows * 0.8;
  for (const square of squares) {
    if ((square.column + square.row * 0.8) / span <= reveal) {
      const left = square.column * PITCH;
      const top = square.row * PITCH;
      backing += `M${left} ${top}h${SQUARE}v${SQUARE}h${-SQUARE}z`;
      for (let y = 0; y < SQUARE && square.bucket > 0; y += 1) {
        for (let x = 0; x < SQUARE; x += 1) {
          if (squareInked(x, y, square.bucket, steps)) {
            ink[square.bucket] += `M${left + x} ${top + y}h1v1h-1z`;
          }
        }
      }
    }
  }
  return { backing, ink };
};

const snapDown = (px: number) => {
  const dpr = window.devicePixelRatio || 1;
  return Math.max(1, Math.floor(px * dpr)) / dpr;
};

const createFit = (
  target: () => HTMLDivElement | null,
  cell?: () => number | undefined
) => {
  const [box, setBox] = createSignal({ base: cell ? (cell() ?? 3) : 3, width: 0 });

  createEffect(() => {
    const el = target();
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      const c = cell ? cell() : undefined;
      setBox({
        base: c ?? readDitherCell(el),
        width: Math.floor(entry?.contentRect.width ?? 0),
      });
    });
    observer.observe(el);
    onCleanup(() => observer.disconnect());
  });

  return box;
};

const createReveal = (target: () => Element | null, enabled: () => boolean) => {
  const [progress, setProgress] = createSignal(enabled() ? 0 : 1);
  createFrameLoop(
    (time) => {
      const linear = Math.min(1, time / REVEAL_SECONDS);
      setProgress(
        Math.round((1 - (1 - linear) ** 2) * REVEAL_STEPS) / REVEAL_STEPS
      );
    },
    {
      enabled: () => enabled() && progress() < 1,
      stillTime: REVEAL_SECONDS,
      target,
    }
  );
  return progress;
};

interface Layout {
  cell: number;
  columns: number;
  left: number;
  labelEvery: number;
}

const AXIS_CHAR = 6.1;

const fitLayout = ({
  width,
  base,
  columns,
  rowLabels,
  columnLabels,
}: {
  width: number;
  base: number;
  columns: number;
  rowLabels: readonly string[];
  columnLabels: readonly string[];
}): Layout => {
  const left =
    Math.ceil(
      Math.max(0, ...rowLabels.map((text) => text.length)) * AXIS_CHAR
    ) + 8;
  const room = Math.max(0, width - left);
  const ideal = room / (columns * PITCH - 1);
  const cell = Math.max(MIN_CELL, Math.min(base, snapDown(ideal)));
  const fits = Math.max(1, Math.floor((room / cell + 1) / PITCH));
  const widest = Math.max(0, ...columnLabels.map((text) => text.length));
  return {
    cell,
    columns: Math.min(columns, fits),
    labelEvery:
      widest === 0
        ? 1
        : Math.max(1, Math.ceil((widest * AXIS_CHAR + 6) / (cell * PITCH))),
    left,
  };
};

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
};

interface Active {
  column: number;
  row: number;
  glide: boolean;
  visible: boolean;
}

const createActiveSquare = ({
  model,
  layout,
  onEscape,
}: {
  model: () => GridModel;
  layout: () => Layout;
  onEscape: () => void;
}) => {
  const [active, setActive] = createSignal<Active | null>(null);
  let frame = 0;
  let pointer: { x: number; y: number } | null = null;
  onCleanup(() => {
    if (frame !== 0) cancelAnimationFrame(frame);
  });

  const point = (x: number, y: number) => {
    const l = layout();
    const m = model();
    const pitch = l.cell * PITCH;
    const column = Math.floor((x - l.left) / pitch);
    const row = Math.floor((y - TOP) / pitch);
    if (m.at(column, row) === undefined) {
      setActive((current) =>
        current === null ? null : { ...current, glide: false, visible: false }
      );
      return;
    }
    setActive((current) =>
      current?.column === column && current.row === row && current.visible
        ? current
        : { column, glide: current?.visible === true, row, visible: true }
    );
  };

  const onPointerMove = (event: PointerEvent & { currentTarget: SVGSVGElement }) => {
    const box = event.currentTarget.getBoundingClientRect();
    pointer = {
      x: event.clientX - box.left,
      y: event.clientY - box.top,
    };
    if (frame !== 0) {
      return;
    }
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (pointer !== null) {
        point(pointer.x, pointer.y);
      }
    });
  };

  const hide = () =>
    setActive((current) =>
      current === null ? null : { ...current, glide: false, visible: false }
    );

  const onPointerLeave = () => {
    pointer = null;
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
    hide();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      hide();
      onEscape();
      return;
    }
    const m = model();
    const last = m.squares[m.squares.length - 1];
    const from = active() ?? { column: last?.column ?? 0, row: last?.row ?? 0 };
    const step = ARROWS[event.key];
    let target: Square | undefined;
    if (step !== undefined) {
      target = m.at(from.column + step[0], from.row + step[1]);
    } else if (event.key === "Home") {
      target = m.squares[0];
    } else if (event.key === "End") {
      target = last;
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (target !== undefined) {
      setActive({
        column: target.column,
        glide: false,
        row: target.row,
        visible: true,
      });
    }
  };

  const onFocus = () =>
    setActive((current) => {
      const m = model();
      const last = m.squares[m.squares.length - 1];
      return current?.visible === true
        ? current
        : {
            column: current?.column ?? last?.column ?? 0,
            glide: false,
            row: current?.row ?? last?.row ?? 0,
            visible: true,
          };
    });

  return {
    active,
    handlers: { onBlur: hide, onFocus, onKeyDown },
    pointerHandlers: { onPointerLeave, onPointerMove },
  };
};

/** The readout card, placed over the active square by transform. */
const Readout = (props: {
  square: Square | undefined;
  anchor: { x: number; y: number };
  width: number;
  visible: boolean;
  glide: boolean;
  unit: HeatmapShared["unit"];
}) => {
  const [el, setEl] = createSignal<HTMLDivElement | null>(null);

  createEffect(() => {
    const node = el();
    if (!node) {
      return;
    }
    props.square;
    const left = Math.min(
      Math.max(0, props.anchor.x - node.offsetWidth / 2),
      Math.max(0, props.width - node.offsetWidth)
    );
    const above = props.anchor.y - node.offsetHeight - 8;
    node.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(above)}px, 0)`;
  });

  return (
    <div
      ref={setEl}
      aria-hidden="true"
      data-glide={String(props.glide)}
      class={cn(
        "bg-popover/95 text-popover-foreground border-border pointer-events-none absolute top-0 left-0 z-10 rounded-lg border px-2.5 py-2 whitespace-nowrap shadow-[0_8px_24px_-12px_rgb(0_0_0/0.6)] backdrop-blur-sm",
        GLIDE
      )}
      style={{ opacity: props.visible ? 1 : 0 }}
    >
      <Show when={props.square}>
        {(sq) => (
          <>
            <div class="text-muted-foreground mb-1 font-mono text-[10px] tracking-wide uppercase">
              {sq().label}
            </div>
            <div class="font-mono text-xs font-medium tabular-nums">
              {sq().value > 0 ? withUnit(sq().value, props.unit) : "None"}
            </div>
          </>
        )}
      </Show>
    </div>
  );
};

/** A 4×4 swatch of one bucket, drawn exactly like a square in the grid. */
const Swatch = (props: {
  bucket: number;
  steps: number;
  cell: number;
  color: DitherColor;
}) => {
  const path = () => {
    let p = "";
    for (let y = 0; y < SQUARE; y += 1) {
      for (let x = 0; x < SQUARE; x += 1) {
        if (squareInked(x, y, props.bucket, props.steps)) {
          p += `M${x} ${y}h1v1h-1z`;
        }
      }
    }
    return p;
  };
  const side = () => SQUARE * props.cell;
  return (
    <svg aria-hidden="true" width={side()} height={side()} class="block">
      <g transform={`scale(${props.cell})`} shape-rendering="crispEdges">
        <rect
          width={SQUARE}
          height={SQUARE}
          class="fill-foreground/[0.07]"
        />
        <path d={path()} fill={cssColor(props.color)} />
      </g>
    </svg>
  );
};

/** Upper bound of each bucket, for the legend's labels. */
const bucketText = ({
  bucket,
  steps,
  max,
  unit,
}: {
  bucket: number;
  steps: number;
  max: number;
  unit: HeatmapShared["unit"];
}) => {
  if (bucket === 0) {
    return "None";
  }
  const low = (max * (bucket - 1)) / steps;
  if (bucket === steps) {
    return `More than ${withUnit(low, unit)}`;
  }
  return `Up to ${withUnit((max * bucket) / steps, unit)}`;
};

/** Less … More: one toggle per density that spotlights its squares. */
const Legend = (props: {
  steps: number;
  cell: number;
  color: DitherColor;
  focus: number | null;
  locked: number | null;
  interactive: boolean;
  max: number;
  unit: HeatmapShared["unit"];
  onHover: (bucket: number | null) => void;
  onLock: (bucket: number | null) => void;
}) => (
  <div class="text-muted-foreground mt-3 flex items-center justify-end gap-1.5 font-mono text-[10px]">
    <span class="mr-0.5">Less</span>
    <div
      class="flex items-center gap-0.5"
      {...(props.interactive
        ? { "aria-label": "Levels", role: "group" as const }
        : { "aria-hidden": "true" })}
    >
      <For each={Array.from({ length: props.steps + 1 }, (_, bucket) => bucket)}>
        {(bucket) => {
          const swatch = () => (
            <Swatch bucket={bucket} steps={props.steps} cell={props.cell} color={props.color} />
          );
          const dim = () => props.focus !== null && props.focus !== bucket && "opacity-35";
          return (
            <Show
              when={props.interactive}
              fallback={
                <span class={cn("p-1", dim())}>
                  {swatch()}
                </span>
              }
            >
              <button
                type="button"
                aria-pressed={props.locked === bucket}
                aria-label={bucketText({ bucket, max: props.max, steps: props.steps, unit: props.unit })}
                title={bucketText({ bucket, max: props.max, steps: props.steps, unit: props.unit })}
                onPointerEnter={() => props.onHover(bucket)}
                onPointerLeave={() => props.onHover(null)}
                onFocus={() => props.onHover(bucket)}
                onBlur={() => props.onHover(null)}
                onClick={() => props.onLock(props.locked === bucket ? null : bucket)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    props.onLock(null);
                  }
                }}
                class={cn(
                  "focus-visible:ring-ring/60 aria-pressed:ring-foreground/40 cursor-pointer rounded-[3px] p-1 transition-opacity duration-150 ease-out outline-none focus-visible:ring-2 aria-pressed:ring-1",
                  dim()
                )}
              >
                {swatch()}
              </button>
            </Show>
          );
        }}
      </For>
    </div>
    <span class="ml-0.5">More</span>
  </div>
);

/** Month or column labels above the grid, and row labels to its left. */
const AxisLabels = (props: {
  model: GridModel;
  layout: Layout;
  offset: number;
}) => {
  const pitch = () => props.layout.cell * PITCH;
  return (
    <g
      aria-hidden="true"
      class="fill-muted-foreground font-mono text-[10px]"
    >
      <For each={props.model.columnLabels}>
        {({ column, text }) => {
          const shown = () => column - props.offset;
          return (
            <Show
              when={
                shown() >= 0 &&
                shown() < props.layout.columns &&
                shown() % props.layout.labelEvery === 0
              }
            >
              <text x={props.layout.left + shown() * pitch()} y={TOP - 7}>
                {text}
              </text>
            </Show>
          );
        }}
      </For>
      <For each={props.model.rowLabels}>
        {({ row, text }) => (
          <text
            x={0}
            y={TOP + row * pitch() + (SQUARE * props.layout.cell) / 2}
            dy="0.34em"
          >
            {text}
          </text>
        )}
      </For>
    </g>
  );
};

const buildModel = (props: HeatmapProps, steps: number) =>
  props.mode === "matrix"
    ? buildMatrix({
        columns: props.columns,
        data: props.data,
        max: props.max,
        rows: props.rows,
        steps,
        unit: props.unit,
      })
    : buildCalendar({
        data: props.data,
        max: props.max,
        steps,
        unit: props.unit,
        weekStart: props.weekStart ?? 0,
        weeks: props.weeks ?? 53,
      });

const shiftModel = (model: GridModel, offset: number): GridModel => {
  if (offset <= 0) {
    return model;
  }
  const squares = model.squares
    .filter((square) => square.column >= offset)
    .map((square) => ({ ...square, column: square.column - offset }));
  return {
    ...model,
    at: indexSquares(squares, model.rows),
    columns: model.columns - offset,
    squares,
  };
};

const groupProps = (uid: string, label: string) => ({
  "aria-describedby": `${uid}-keys`,
  "aria-label": label,
  "aria-roledescription": "heatmap",
  role: "group" as const,
  tabIndex: 0,
});

const ScreenReaderStatus = (props: { id: string; text: string }) => (
  <>
    <p id={props.id} class="sr-only">
      Use the arrow keys to move between squares, Home and End to jump to the
      first and last, Escape to clear.
    </p>
    <div aria-live="polite" aria-atomic="true" class="sr-only">
      {props.text}
    </div>
  </>
);

/** The grid itself: labels, squares, the hover outline and the readout. */
const Grid = (props: {
  model: GridModel;
  layout: Layout;
  offset: number;
  paths: { backing: string; ink: readonly string[] };
  steps: number;
  color: DitherColor;
  bloom: Bloom;
  focusBucket: number | null;
  interactive: boolean;
  scrub: ReturnType<typeof createActiveSquare>;
  unit: HeatmapShared["unit"];
  label: string;
  uid: string;
}) => {
  const pitch = () => props.layout.cell * PITCH;
  const width = () => props.layout.left + props.model.columns * pitch() - props.layout.cell;
  const height = () => TOP + props.model.rows * pitch() - props.layout.cell;
  const activeState = () =>
    props.scrub.active() ?? { column: 0, glide: false, row: 0, visible: false };
  const square = () => props.model.at(activeState().column, activeState().row);
  const visible = () => props.interactive && activeState().visible && square() !== undefined;
  const ink = () => cssColor(props.color);

  return (
    <div
      {...(props.interactive
        ? {
            ...props.scrub.handlers,
            ...groupProps(props.uid, props.label),
          }
        : { "aria-label": props.label, role: "img" as const })}
      class="focus-visible:ring-ring/60 relative rounded-sm outline-none focus-visible:ring-2"
      style={{ height: `${height()}px`, width: `${width()}px` }}
    >
      <svg
        aria-hidden="true"
        width={width()}
        height={height()}
        viewBox={`0 0 ${width()} ${height()}`}
        class="block overflow-visible select-none"
        {...(props.interactive ? props.scrub.pointerHandlers : {})}
      >
        <AxisLabels model={props.model} layout={props.layout} offset={props.offset} />
        <g transform={`translate(${props.layout.left} ${TOP})`}>
          <g transform={`scale(${props.layout.cell})`} shape-rendering="crispEdges">
            <path d={props.paths.backing} class="fill-foreground/[0.07]" />
            <BloomGroup bloom={props.bloom}>
              <path
                d={`${props.paths.ink[props.steps] ?? ""}${props.paths.ink[props.steps - 1] ?? ""}`}
                fill={ink()}
              />
            </BloomGroup>
            <For each={props.paths.ink}>
              {(path, bucket) => (
                <Show when={bucket() > 0}>
                  <path
                    d={path}
                    fill={ink()}
                    class="transition-opacity duration-150 ease-out motion-reduce:transition-none"
                    style={{
                      opacity:
                        props.focusBucket === null || props.focusBucket === bucket()
                          ? 1
                          : DIMMED,
                    }}
                  />
                </Show>
              )}
            </For>
          </g>
          <Show when={props.interactive}>
            <rect
              data-glide={String(activeState().glide)}
              x={-1.5}
              y={-1.5}
              width={SQUARE * props.layout.cell + 3}
              height={SQUARE * props.layout.cell + 3}
              rx={1}
              fill="none"
              class={cn("stroke-foreground", GLIDE)}
              stroke-width={1}
              style={{
                opacity: visible() ? 1 : 0,
                transform: `translate(${activeState().column * pitch()}px, ${activeState().row * pitch()}px)`,
              }}
            />
          </Show>
        </g>
      </svg>
      <Show when={props.interactive}>
        <Readout
          square={square()}
          anchor={{
            x: props.layout.left + activeState().column * pitch() + (SQUARE * props.layout.cell) / 2,
            y: TOP + activeState().row * pitch() - 2,
          }}
          width={width()}
          visible={visible()}
          glide={activeState().glide}
          unit={props.unit}
        />
        <ScreenReaderStatus
          id={`${props.uid}-keys`}
          text={
            visible() && square() !== undefined
              ? `${square()!.label}: ${square()!.value > 0 ? withUnit(square()!.value, props.unit) : "none"}`
              : ""
          }
        />
      </Show>
    </div>
  );
};

/**
 * A heatmap built from dither cells. Every square is a 4×4 block of
 * cells, so its density steps cleanly from dots to solid.
 */
export const Heatmap = (props: HeatmapProps) => {
  const merged = mergeProps(
    {
      steps: 4,
      color: "ink" as DitherColor,
      bloom: "off" as Bloom,
      legend: true,
      interactive: true,
      animate: true,
    },
    props
  );

  const [local, others] = splitProps(merged, [
    "steps",
    "max",
    "unit",
    "color",
    "bloom",
    "cell",
    "legend",
    "interactive",
    "animate",
    "class",
    "aria-label",
  ]);

  const steps = () => Math.min(6, Math.max(2, Math.round(local.steps)));
  let ref: HTMLDivElement | null = null;
  const uid = createUniqueId().replaceAll(":", "");
  const box = createFit(() => ref, () => local.cell);
  const reveal = createReveal(() => ref, () => local.animate);
  const [hoveredBucket, setHoveredBucket] = createSignal<number | null>(null);
  const [lockedBucket, setLockedBucket] = createSignal<number | null>(null);
  const focusBucket = () => (local.interactive ? (hoveredBucket() ?? lockedBucket()) : null);

  const full = createMemo(() => buildModel(props, steps()));

  const layout = createMemo(() => {
    const f = full();
    const b = box();
    return fitLayout({
      base: b.base,
      columnLabels:
        props.mode === "matrix"
          ? f.columnLabels.map(({ text }) => text)
          : [],
      columns: f.columns,
      rowLabels: f.rowLabels.map(({ text }) => text),
      width: b.width,
    });
  });

  const offset = () => full().columns - layout().columns;
  const model = createMemo(() => shiftModel(full(), offset()));

  const paths = createMemo(() => {
    const m = model();
    return gridPaths({
      columns: m.columns,
      reveal: reveal(),
      rows: m.rows,
      squares: m.squares,
      steps: steps(),
    });
  });

  const scrub = createActiveSquare({
    layout,
    model,
    onEscape: () => setLockedBucket(null),
  });

  return (
    <div
      {...others}
      class={cn("relative w-full", local.class)}
    >
      <div ref={(el) => (ref = el)} class="relative w-full">
        <Show
          when={box().width > 0}
          fallback={<div style={{ height: `${TOP + model().rows * PITCH * layout().cell}px` }} />}
        >
          <Grid
            model={model()}
            layout={layout()}
            offset={offset()}
            paths={paths()}
            steps={steps()}
            color={local.color}
            bloom={local.bloom}
            focusBucket={focusBucket()}
            interactive={local.interactive}
            scrub={scrub}
            unit={local.unit}
            label={(local["aria-label"] as string) ?? model().summary}
            uid={uid}
          />
        </Show>
      </div>
      <Show when={local.legend}>
        <Legend
          steps={steps()}
          cell={layout().cell}
          color={local.color}
          focus={focusBucket()}
          locked={lockedBucket()}
          interactive={local.interactive}
          max={local.max ?? Math.max(1, ...model().squares.map(({ value }) => value))}
          unit={local.unit}
          onHover={setHoveredBucket}
          onLock={setLockedBucket}
        />
      </Show>
    </div>
  );
};
