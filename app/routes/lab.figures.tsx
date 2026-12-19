import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { parseFigure } from "~/figure/schema";
import { FigureView } from "~/figure/render";

/**
 * 피규어 갤러리 + 플레이그라운드 (개발 전용, routes.ts에서 dev에만 등록)
 *
 * - 스킬 예제(examples/)와 작업 중 초안(drafts/, gitignore)을 전부 렌더
 * - ?only=<이름> 으로 하나만 (스크린샷 점검용)
 * - 아래 입력창에 JSON을 붙여 넣으면 즉시 검증·미리보기
 */
const EXAMPLES = import.meta.glob<string>(
  [
    "/.claude/skills/blog-figure/examples/*.json",
    "/.claude/skills/blog-figure/drafts/*.json",
  ],
  { eager: true, query: "?raw", import: "default" },
);

const entries = Object.entries(EXAMPLES)
  .map(([path, source]) => ({
    name: (path.includes("/drafts/") ? "draft:" : "") + path.split("/").pop()!.replace(/\.json$/, ""),
    source,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

export function meta() {
  return [{ title: "피규어 갤러리" }, { name: "robots", content: "noindex" }];
}

export default function FigureLab() {
  const [searchParams] = useSearchParams();
  const only = searchParams.get("only");
  const shown = only ? entries.filter((entry) => entry.name === only) : entries;

  return (
    <main className="prose mx-auto max-w-[780px] px-6 py-12 sm:px-11 lg:px-0">
      {!only && (
        <>
          <h1>피규어 갤러리</h1>
          <p>
            예제 {entries.length}개 · <code>?only=이름</code>으로 하나만 볼 수 있습니다.
          </p>
          <Playground />
        </>
      )}
      {shown.map((entry) => (
        <section key={entry.name} id={entry.name} data-figure-name={entry.name}>
          {!only && <h5>{entry.name}</h5>}
          <Preview source={entry.source} />
        </section>
      ))}
    </main>
  );
}

function Preview({ source }: { source: string }) {
  const result = useMemo(() => parseFigure(source), [source]);
  if (!result.ok) {
    return (
      <div className="fig-error" role="alert">
        <strong>피규어 스펙 오류</strong>
        <pre>{result.error}</pre>
      </div>
    );
  }
  return <FigureView spec={result.spec} />;
}

function Playground() {
  const [source, setSource] = useState(entries[0]?.source ?? "");
  return (
    <details>
      <summary>플레이그라운드 (JSON 붙여 넣기)</summary>
      <textarea
        value={source}
        onChange={(event) => setSource(event.target.value)}
        spellCheck={false}
        className="mt-3 h-[320px] w-full rounded-lg border border-line-soft bg-page-alt p-3 font-mono text-[13px] leading-relaxed"
      />
      <Preview source={source} />
    </details>
  );
}
