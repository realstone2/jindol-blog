import type { FigureNode, ToneName } from "../schema";
import { Inline } from "../inline";

type NodeOf<T extends FigureNode["type"]> = Extract<FigureNode, { type: T }>;

export function LegendRow({ items }: { items: { label: string; tone: ToneName }[] }) {
  return (
    <ul className="fig-legend">
      {items.map((item) => (
        <li key={item.label}>
          <span className={`fig-swatch fig-bg-${item.tone}`} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

export function TextView({ node }: { node: NodeOf<"text"> }) {
  const className = [
    "fig-text",
    `is-${node.size ?? "md"}`,
    node.tone ? `fig-t-${node.tone}` : "",
    node.strong ? "is-strong" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <p className={className}>
      <Inline text={node.text} />
    </p>
  );
}

export function CodeView({ node }: { node: NodeOf<"code"> }) {
  return (
    <div className="fig-codeblock">
      {node.lines.map((line, index) => (
        <div
          key={index}
          className={`fig-codeline${line.dim ? " is-dim" : ""}`}
          style={line.indent ? { paddingLeft: `${line.indent * 2}ch` } : undefined}
        >
          <span className="fig-codeline-text">
            <Inline text={line.text} code />
          </span>
          {line.badge && (
            <span className={`fig-badge fig-bg-${line.badge.tone}`}>{line.badge.label}</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function ChecklistView({ node }: { node: NodeOf<"checklist"> }) {
  return (
    <ul className="fig-checklist">
      {node.items.map((item, index) => (
        <li key={index} className={item.ok ? "is-ok" : "is-no"}>
          <span className="fig-check" aria-label={item.ok ? "필요" : "불필요"}>
            {item.ok ? "✔" : "✘"}
          </span>
          <span>
            <Inline text={item.text} />
          </span>
        </li>
      ))}
    </ul>
  );
}

const CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩";

export function ListView({ node }: { node: NodeOf<"list"> }) {
  let counter = 0;
  return (
    <ol className="fig-list">
      {node.items.map((item, index) => {
        const marker = node.numbered && !item.plain ? CIRCLED[counter++] : null;
        return (
          <li
            key={index}
            className={`${item.plain ? "is-plain" : ""}${item.tone ? ` fig-t-${item.tone} is-toned` : ""}`}
          >
            {marker && <span className="fig-list-marker">{marker}</span>}
            <span className={item.plain ? "" : "fig-list-text"}>
              <Inline text={item.text} />
            </span>
            {item.note && (
              <span className="fig-list-note">
                {" — "}
                <Inline text={item.note} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function CalloutView({ node }: { node: NodeOf<"callout"> }) {
  return (
    <div className={`fig-callout fig-b-${node.tone}${node.dashed ? " is-dashed" : ""}`}>
      {node.title && (
        <strong className={`fig-t-${node.tone}`}>
          <Inline text={node.title} />{" "}
        </strong>
      )}
      <Inline text={node.text} />
    </div>
  );
}
