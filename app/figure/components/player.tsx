import { useEffect, useRef, useState } from "react";
import type { PlayerNode, PlayerState } from "../schema";
import { Inline } from "../inline";
import { TimelineView } from "./data";

/**
 * 재생기 — 피규어 중 유일하게 상태를 가진 컴포넌트
 *
 * 상태는 세 개뿐이다: 고른 상황(scenario), 지금 시각(t), 재생 중인지(playing).
 * 트리·타임라인·설명은 (데이터, t) → 화면인 순수 컴포넌트라서
 * 빌드 때는 start 시각 한 장면을 정적 HTML로 그리고,
 * 브라우저에서는 같은 컴포넌트를 다시 붙여 움직인다(player.client.tsx).
 *
 * 이 파일과 여기서 읽는 파일은 클라이언트 번들에 들어가므로
 * schema.ts에서는 타입만 가져온다(zod가 번들에 들어가지 않게).
 */

type Scenario = PlayerNode["scenarios"][number];
type Tree = NonNullable<PlayerNode["tree"]>;

const DEFAULT_STATES: Record<PlayerState, string> = {
  unknown: "아직 모름",
  known: "앎, 대기",
  load: "받는 중",
  done: "받음",
};

export function PlayerView({ node }: { node: PlayerNode }) {
  const initial = node.start ?? node.duration;
  const [index, setIndex] = useState(0);
  const [t, setT] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const scenario = node.scenarios[index];

  usePlayback(playing, t, node, setT, () => setPlaying(false));

  const pick = (next: number) => {
    setIndex(next);
    setPlaying(false);
    setT(0);
  };
  const toggle = () => {
    if (playing) return setPlaying(false);
    if (t >= node.duration) {
      setT(0);
      // setT(0)이 반영된 뒤 재생해야 usePlayback이 0부터 시작한다
      requestAnimationFrame(() => setPlaying(true));
      return;
    }
    setPlaying(true);
  };

  return (
    <div className="fig-player">
      <div className="fig-player-ctrl">
        {node.scenarios.length > 1 && (
          <div className="fig-player-tabs" role="group">
            {node.scenarios.map((item, i) => (
              <button
                key={item.id}
                type="button"
                className="fig-player-tab"
                aria-pressed={i === index}
                onClick={() => pick(i)}
              >
                <Inline text={item.label} />
              </button>
            ))}
          </div>
        )}
        <div className="fig-player-time">
          <button
            type="button"
            className="fig-player-play"
            aria-label={playing ? "멈춤" : "재생"}
            onClick={toggle}
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <input
            type="range"
            className="fig-player-range"
            min={0}
            max={node.duration}
            step={node.duration / 200}
            value={t}
            aria-label="시각"
            onChange={(event) => {
              setPlaying(false);
              setT(Number(event.target.value));
            }}
          />
          <span className="fig-player-clock">{`${t.toFixed(2)}${node.unit ?? ""}`}</span>
        </div>
      </div>

      <div className={`fig-player-stage${node.tree ? " has-tree" : ""}`}>
        {node.tree && <TreeView tree={node.tree} scenario={scenario} t={t} />}
        <div className="fig-player-panel">
          {node.timelineTitle && (
            <h4 className="fig-player-title">
              <Inline text={node.timelineTitle} />
            </h4>
          )}
          <TimelineView
            t={t}
            node={{
              type: "timeline",
              axis: { max: node.duration, step: node.step, unit: node.unit },
              labelWidth: node.labelWidth ?? 30,
              rows: scenario.rows,
              markers: scenario.markers,
            }}
          />
        </div>
      </div>

      <p className="fig-player-narration" aria-live="polite">
        <Inline text={narrationAt(scenario, t)} />
      </p>
    </div>
  );
}

/** requestAnimationFrame으로 t를 늘린다. 끝에 닿으면 멈춘다 */
function usePlayback(
  playing: boolean,
  t: number,
  node: PlayerNode,
  setT: (value: number) => void,
  onEnd: () => void,
) {
  const latest = useRef({ t, setT, onEnd });
  latest.current = { t, setT, onEnd };

  useEffect(() => {
    if (!playing) return;
    const rate = node.duration / (node.playSeconds ?? 6);
    let current = latest.current.t;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      current = Math.min(node.duration, current + dt * rate);
      latest.current.setT(current);
      if (current >= node.duration) latest.current.onEnd();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, node.duration, node.playSeconds]);
}

function TreeView({ tree, scenario, t }: { tree: Tree; scenario: Scenario; t: number }) {
  const labels = { ...DEFAULT_STATES, ...tree.states };
  return (
    <div className="fig-player-panel">
      {tree.title && (
        <h4 className="fig-player-title">
          <Inline text={tree.title} />
        </h4>
      )}
      <div className="fig-tree">
        {tree.tiers.map((tier, tierIndex) => (
          <div key={tierIndex} className="fig-tree-tier">
            <div className="fig-tree-label">
              <Inline text={tier.label} />
            </div>
            <div className="fig-tree-nodes">
              {tier.nodes.map((item) => {
                const state = nodeState(scenario, item.id, t);
                return (
                  <div key={item.id} className={`fig-tree-node is-${state}`}>
                    <Inline text={item.label} />
                    <small>
                      {state === "unknown" ? labels.unknown : item.sub && <Inline text={item.sub} />}
                    </small>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="fig-tree-legend">
        {(Object.keys(DEFAULT_STATES) as PlayerState[]).map((state) => (
          <span key={state} className={`is-${state}`}>
            {labels[state]}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * 노드 상태 규칙 (상태를 따로 적지 않아도 되게):
 * known 시각 전이면 모름 → 같은 id 줄의 막대(wait 제외) 안이면 받는 중
 * → 마지막 막대가 끝났으면 받음 → 그 사이는 앎·대기. 줄이 없으면 알자마자 받음.
 */
export function nodeState(scenario: Scenario, id: string, t: number): PlayerState {
  const knownAt = scenario.known?.[id] ?? 0;
  if (t < knownAt) return "unknown";
  const row = scenario.rows.find((item) => item.id === id);
  if (!row) return "done";
  const end = Math.max(...row.bars.map((bar) => bar.to));
  if (t >= end) return "done";
  const loading = row.bars.some(
    (bar) => bar.pattern !== "wait" && t >= bar.from && t < bar.to,
  );
  return loading ? "load" : "known";
}

function narrationAt(scenario: Scenario, t: number): string {
  let text = scenario.narration[0].text;
  for (const line of scenario.narration) {
    if (t + 1e-9 >= line.at) text = line.text;
  }
  return text;
}
