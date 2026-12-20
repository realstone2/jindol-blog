import { useEffect, useMemo, useState } from "react";
import { renderMarkdownPreview } from "~/lib/markdown.server";
import { MermaidDiagrams } from "~/components/mermaid-diagrams";
import { FigurePlayers } from "~/components/figure-players";
import { RAW_BASE } from "./config";

/**
 * 블로그와 같은 마크다운 파이프라인으로 그린 미리보기.
 * 그림을 누르면 몇 번째 그림인지 onFigureClick으로 알린다.
 */
export function Preview({
  title,
  subtitle,
  body,
  onFigureClick,
}: {
  title: string;
  subtitle?: string;
  body: string;
  onFigureClick: (index: number) => void;
}) {
  const [html, setHtml] = useState("");
  // 매 렌더마다 새 객체를 넘기면 React가 innerHTML을 다시 써서,
  // 그려 둔 다이어그램·재생기가 원래 HTML로 덮인다. html이 바뀔 때만 새로 만든다.
  const content = useMemo(() => ({ __html: html }), [html]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      renderMarkdownPreview(body)
        .then((result) => {
          if (!cancelled) setHtml(result.replaceAll('src="/images/', `src="${RAW_BASE}/images/`));
        })
        .catch((error: Error) => {
          if (!cancelled) setHtml(`<pre class="fig-error">${escapeHtml(error.message)}</pre>`);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [body]);

  return (
    <div className="ed-preview mx-auto max-w-[720px] px-6 py-10">
      <h1 className="mb-8 text-[30px] leading-tight font-extrabold tracking-[-0.03em] text-ink">
        {title || "제목 없음"}
      </h1>
      {subtitle && <p className="-mt-5 mb-8 text-[18px] font-semibold text-faint">{subtitle}</p>}
      <article
        className="prose"
        onClick={(event) => {
          const target = event.target as HTMLElement;
          // 재생기 조작(탭·재생·슬라이더)은 그림 고치기로 넘기지 않는다
          if (target.closest(".fig-player-ctrl")) return;
          const figure = target.closest(".fig");
          if (!figure) return;
          const all = Array.from(event.currentTarget.querySelectorAll(".fig"));
          onFigureClick(all.indexOf(figure));
        }}
        dangerouslySetInnerHTML={content}
      />
      <MermaidDiagrams deps={html} />
      <FigurePlayers deps={html} />
    </div>
  );
}

function escapeHtml(text: string) {
  return text.replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]!);
}
