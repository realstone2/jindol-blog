import type { CSSProperties } from "react";
import type { FigureNode } from "../schema";
import { Inline } from "../inline";

type NodeOf<T extends FigureNode["type"]> = Extract<FigureNode, { type: T }>;

const pct = (value: number) => `${Math.max(0, Math.min(100, value)).toFixed(3)}%`;

/** 0..max 를 step 간격 눈금으로 (step 없으면 4~5칸이 되게) */
function makeTicks(max: number, step?: number): number[] {
  const size = step ?? niceStep(max / 5);
  const ticks: number[] = [];
  for (let value = 0; value <= max + 1e-9; value += size) {
    ticks.push(Number(value.toFixed(6)));
  }
  return ticks;
}

function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

function Axis({
  ticks,
  position,
  unit,
  format = (value) => String(value),
}: {
  ticks: number[];
  position: (value: number) => number;
  unit?: string;
  format?: (value: number) => string;
}) {
  return (
    <div className="fig-axis">
      {ticks.map((tick, index) => (
        <span
          key={tick}
          className="fig-axis-tick"
          style={{ left: pct(position(tick)) }}
        >
          {format(tick)}
          {index === ticks.length - 1 && unit ? unit : ""}
        </span>
      ))}
    </div>
  );
}

/* ───────── timeline ───────── */

/**
 * t를 넘기면 그 시각의 모습만 그린다(재생기용): 막대는 t까지만 차고,
 * after 라벨·마커는 그 시각이 지나야 나타나며, 현재 위치에 세로선을 긋는다.
 * t가 없으면 정적 그림 — 지금까지와 똑같다.
 */
export function TimelineView({ node, t }: { node: NodeOf<"timeline">; t?: number }) {
  const max =
    node.axis?.max ?? Math.max(...node.rows.flatMap((row) => row.bars.map((bar) => bar.to)));
  const position = (value: number) => (value / max) * 100;
  const hasLabels = node.labelWidth !== 0 && node.rows.some((row) => row.label);
  const labelWidth = hasLabels ? (node.labelWidth ?? 24) : 0;
  const hasAfter = node.rows.some((row) => row.bars.some((bar) => bar.after));
  const ticks = node.axis ? makeTicks(node.axis.max, node.axis.step) : [];

  const style = {
    "--fig-label": `${labelWidth}%`,
    "--fig-tail": hasAfter ? "7.5em" : "0px",
  } as CSSProperties;

  return (
    <div className={`fig-tl${node.dense ? " is-dense" : ""}`} style={style}>
      {node.rows.map((row, rowIndex) => {
        const lanes = Math.max(...row.bars.map((bar) => bar.lane ?? 0)) + 1;
        const hasTop = row.bars.some((bar) => bar.top);
        return (
          <div
            key={rowIndex}
            className={`fig-tl-row${hasTop ? " has-top" : ""}`}
            style={{ gridRow: rowIndex + 1 }}
          >
            {labelWidth > 0 && (
              <div className={`fig-tl-label${row.strong ? " is-strong" : ""}`}>
                {row.label && <Inline text={row.label} />}
                {row.sub && (
                  <div className="fig-tl-sub">
                    <Inline text={row.sub} />
                  </div>
                )}
              </div>
            )}
            <div className="fig-tl-track">
              {Array.from({ length: lanes }, (_, lane) => (
                <div key={lane} className="fig-tl-lane">
                  {row.bars
                    .filter((bar) => (bar.lane ?? 0) === lane)
                    .map((bar, barIndex) => (
                      <TimelineBar key={barIndex} bar={bar} position={position} t={t} />
                    ))}
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {(node.markers || t !== undefined) && (
        <div className="fig-tl-overlay" style={{ gridRow: `1 / ${node.rows.length + 1}` }}>
          {staggerMarkers(node.markers ?? [], max).map(({ marker, level }) => (
            (t === undefined || t >= marker.at) && (
            <div
              key={marker.label}
              className={`fig-tl-marker fig-b-${marker.tone}`}
              style={{ left: pct(position(marker.at)) }}
            >
              <span
                className={`fig-tl-marker-label fig-t-${marker.tone}`}
                style={level ? { marginTop: `${level * 18}px` } : undefined}
              >
                {marker.label}
              </span>
            </div>
            )
          ))}
          {t !== undefined && (
            <div className="fig-tl-playhead" style={{ left: pct(position(t)) }} />
          )}
        </div>
      )}

      {node.axis && (
        <div className="fig-tl-axis" style={{ gridRow: node.rows.length + 1 }}>
          <Axis ticks={ticks} position={position} unit={node.axis.unit} />
        </div>
      )}
    </div>
  );
}

type Marker = NonNullable<NodeOf<"timeline">["markers"]>[number];

/** 가까운 마커끼리 라벨이 겹치지 않게 단(level)을 나눈다 (라벨 폭 ≈ 범위의 14%로 가정) */
function staggerMarkers(markers: Marker[], max: number) {
  const gap = max * 0.14;
  const lastAtLevel: number[] = [];
  return [...markers]
    .sort((a, b) => a.at - b.at)
    .map((marker) => {
      let level = 0;
      while (lastAtLevel[level] !== undefined && marker.at - lastAtLevel[level] < gap) level++;
      lastAtLevel[level] = marker.at;
      return { marker, level };
    });
}

function TimelineBar({
  bar,
  position,
  t,
}: {
  bar: NodeOf<"timeline">["rows"][number]["bars"][number];
  position: (value: number) => number;
  t?: number;
}) {
  if (t !== undefined && t <= bar.from) return null;
  const end = t === undefined ? bar.to : Math.min(bar.to, t);
  const growing = end < bar.to;
  const left = position(bar.from);
  const width = Math.max(position(end) - left, 0.4);
  const pattern = bar.pattern && bar.pattern !== "solid" ? ` is-${bar.pattern}` : "";
  return (
    <>
      <div
        className={`fig-tl-bar fig-bg-${bar.tone} fig-b-${bar.tone}${pattern}${bar.thin ? " is-thin" : ""}${growing ? " is-growing" : ""}`}
        style={{ left: pct(left), width: pct(width) }}
      >
        {bar.text && (
          <span className="fig-tl-bar-text">
            <Inline text={bar.text} />
          </span>
        )}
      </div>
      {bar.top && (
        <span className="fig-tl-top" style={{ left: pct(left) }}>
          <Inline text={bar.top} />
        </span>
      )}
      {bar.after && !growing && (
        <span className="fig-tl-after" style={{ left: pct(left + width) }}>
          <Inline text={bar.after} />
        </span>
      )}
    </>
  );
}

/* ───────── bars ───────── */

export function BarsView({ node }: { node: NodeOf<"bars"> }) {
  const min = node.min;
  const span = node.max - min;
  const position = (value: number) => ((value - min) / span) * 100;
  const baseline = min < 0 ? 0 : min;
  const ticks = node.ticks ?? makeTicks(node.max, undefined).filter((tick) => tick >= min);
  const signed = min < 0;
  const format = (value: number) => (signed && value > 0 ? `+${value}` : String(value));

  return (
    <div className="fig-bars">
      <div className="fig-bars-plot">
        {node.groups.map((group, groupIndex) => (
          <div key={groupIndex} className="fig-bars-group">
            <div className={`fig-bars-label${group.strong ? " is-strong" : ""}`}>
              <Inline text={group.label} />
              {group.sub && (
                <div className="fig-tl-sub">
                  <Inline text={group.sub} />
                </div>
              )}
            </div>
            <div className="fig-bars-track">
              {group.values.map((item, index) => {
                const from = position(Math.min(item.value, baseline));
                const to = position(Math.max(item.value, baseline));
                const negative = item.value < baseline;
                return (
                  <div key={index} className="fig-bars-lane">
                    <div
                      className={`fig-bars-bar fig-bg-${item.tone}`}
                      style={{ left: pct(from), width: pct(Math.max(to - from, 0.4)) }}
                    />
                    <span
                      className={`fig-bars-value${negative ? " is-neg" : ""}${group.strong ? " is-strong" : ""}`}
                      style={negative ? { right: pct(100 - from) } : { left: pct(to) }}
                    >
                      {item.text ? <Inline text={item.text} /> : format(item.value)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <div className="fig-bars-guides" aria-hidden>
          {ticks.map((tick) => (
            <span
              key={tick}
              className={`fig-bars-guide${signed && tick === 0 ? " is-zero" : ""}`}
              style={{ left: pct(position(tick)) }}
            />
          ))}
          {node.ref && (
            <span className="fig-bars-ref" style={{ left: pct(position(node.ref.at)) }} />
          )}
        </div>
      </div>
      {ticks.length > 0 && (
        <div className="fig-bars-axisrow">
          <Axis ticks={ticks} position={position} unit={node.unit} format={format} />
        </div>
      )}
      {node.ref?.label && <p className="fig-bars-reflabel">{node.ref.label}</p>}
    </div>
  );
}

/* ───────── grid / strip ───────── */

export function GridView({ node }: { node: NodeOf<"grid"> }) {
  return (
    <div
      className={`fig-grid is-${node.size ?? "md"}`}
      style={{ gridTemplateColumns: `repeat(${node.columns}, minmax(0, 1fr))` }}
      role="img"
      aria-label={`${node.count}칸`}
    >
      {Array.from({ length: node.count }, (_, index) => (
        <span key={index} className={`fig-grid-cell fig-bg-${node.tone}`} />
      ))}
    </div>
  );
}

export function StripView({ node }: { node: NodeOf<"strip"> }) {
  const cells = Array.from({ length: node.repeat }, () => node.pattern).flat();
  return (
    <div className="fig-strip" aria-hidden>
      {cells.map((tone, index) => (
        <span key={index} className={`fig-bg-${tone}`} />
      ))}
    </div>
  );
}
