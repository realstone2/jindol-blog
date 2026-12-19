import type { FigureNode, FigureSpec } from "./schema";
import { Inline } from "./inline";
import { LegendRow } from "./components/content";
import {
  CalloutView,
  ChecklistView,
  CodeView,
  ListView,
  TextView,
} from "./components/content";
import { LayersView, StepsView } from "./components/flow";
import { BarsView, GridView, StripView, TimelineView } from "./components/data";
import { PlayerView } from "./components/player";

/**
 * 피규어 렌더러 — type → 컴포넌트 레지스트리 + 재귀
 *
 * 서버(빌드)에서 renderToStaticMarkup으로 정적 HTML이 되므로
 * 여기 컴포넌트는 상태·이펙트 없이 순수해야 한다.
 * 예외는 player 하나: 정적 HTML에는 start 시각 한 장면이 들어가고,
 * 스펙 JSON을 옆에 심어 두면 브라우저에서 player.client.tsx가 다시 붙인다.
 */
export function FigureView({ spec }: { spec: FigureSpec }) {
  return (
    <figure className="fig">
      <figcaption className="fig-head">
        {spec.number !== undefined && (
          <span className="fig-num">그림 {spec.number}</span>
        )}
        <span className="fig-title">
          <Inline text={spec.title} />
        </span>
      </figcaption>
      {spec.legend && <LegendRow items={spec.legend} />}
      <div className="fig-body">
        <Nodes nodes={spec.body} />
      </div>
      {spec.caption && (
        <p className="fig-caption">
          <Inline text={spec.caption} />
        </p>
      )}
    </figure>
  );
}

export function Nodes({ nodes }: { nodes: FigureNode[] }) {
  return (
    <>
      {nodes.map((node, index) => (
        <NodeView key={index} node={node} />
      ))}
    </>
  );
}

function NodeView({ node }: { node: FigureNode }) {
  switch (node.type) {
    case "panel":
      return (
        <section
          className={`fig-panel${node.dashed ? " is-dashed" : ""}${
            node.tone ? ` fig-b-${node.tone}` : ""
          }`}
        >
          {node.title && (
            <h4 className="fig-panel-title">
              <Inline text={node.title} />
            </h4>
          )}
          <Nodes nodes={node.body} />
        </section>
      );
    case "columns":
      return (
        <div
          className={`fig-columns${node.divider ? " has-divider" : ""}`}
          style={{ ["--fig-cols" as string]: node.columns.length }}
        >
          {node.columns.map((column, index) => (
            <div key={index} className="fig-column">
              {column.title && (
                <h4 className="fig-column-title">
                  <Inline text={column.title} />
                </h4>
              )}
              {column.sub && (
                <p className="fig-column-sub">
                  <Inline text={column.sub} />
                </p>
              )}
              <Nodes nodes={column.body} />
            </div>
          ))}
        </div>
      );
    case "row":
      return (
        <div className={`fig-row${node.align === "center" ? " is-center" : ""}`}>
          {node.items.map((item, index) => (
            <div key={index} className="fig-row-cell">
              {index > 0 && node.connector === "arrow" && (
                <span className="fig-arrow" aria-hidden>
                  →
                </span>
              )}
              <div className="fig-row-item">
                <NodeView node={item} />
              </div>
            </div>
          ))}
        </div>
      );
    case "text":
      return <TextView node={node} />;
    case "code":
      return <CodeView node={node} />;
    case "checklist":
      return <ChecklistView node={node} />;
    case "list":
      return <ListView node={node} />;
    case "callout":
      return <CalloutView node={node} />;
    case "legend":
      return <LegendRow items={node.items} />;
    case "steps":
      return <StepsView node={node} />;
    case "layers":
      return <LayersView node={node} />;
    case "timeline":
      return <TimelineView node={node} />;
    case "bars":
      return <BarsView node={node} />;
    case "grid":
      return <GridView node={node} />;
    case "strip":
      return <StripView node={node} />;
    case "player":
      return (
        <div className="fig-player-host" data-fig-player="">
          <script
            type="application/json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(node).replace(/</g, "\\u003c") }}
          />
          <div className="fig-player-root">
            <PlayerView node={node} />
          </div>
        </div>
      );
    default:
      return assertNever(node);
  }
}

function assertNever(value: never): never {
  throw new Error(`알 수 없는 피규어 노드: ${JSON.stringify(value)}`);
}
