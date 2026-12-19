import type { FigureNode } from "../schema";
import { Inline } from "../inline";

type NodeOf<T extends FigureNode["type"]> = Extract<FigureNode, { type: T }>;

export function StepsView({ node }: { node: NodeOf<"steps"> }) {
  return (
    <ol className="fig-steps">
      {node.items.map((item, index) => {
        const next = node.items[index + 1];
        const showArrow = !item.full && next !== undefined && !next.full;
        return (
          <li
            key={index}
            className={`fig-step${item.full ? " is-full" : ""}${item.tone ? ` fig-b-${item.tone}` : ""}`}
          >
            <div className="fig-step-card">
              {item.eyebrow && <div className="fig-eyebrow">{item.eyebrow}</div>}
              <div className="fig-step-title">
                <Inline text={item.title} />
              </div>
              {item.desc && (
                <div className="fig-step-desc">
                  <Inline text={item.desc} />
                </div>
              )}
            </div>
            {showArrow && (
              <span className="fig-arrow fig-step-arrow" aria-hidden>
                →
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function LayersView({ node }: { node: NodeOf<"layers"> }) {
  return (
    <ol className="fig-layers">
      {node.items.map((item, index) => (
        <li key={index} className="fig-layer-wrap">
          {index > 0 && (
            <span className="fig-layer-arrow" aria-hidden>
              ▼
            </span>
          )}
          <div className={`fig-layer${item.tone ? ` is-toned fig-b-${item.tone}` : ""}`}>
            <div className="fig-layer-head">
              {item.eyebrow && <div className="fig-eyebrow">{item.eyebrow}</div>}
              <div className="fig-layer-title">
                <Inline text={item.title} />
              </div>
            </div>
            {item.desc && (
              <div className="fig-layer-desc">
                <Inline text={item.desc} />
              </div>
            )}
            {item.side && (
              <div className="fig-layer-side">
                {item.side.map((line, lineIndex) => (
                  <div key={lineIndex}>
                    <Inline text={line} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
