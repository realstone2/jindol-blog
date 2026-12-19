import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import { SKIP, visit } from "unist-util-visit";
import { toString as hastToString } from "hast-util-to-string";
import { highlight } from "sugar-high";
import type { Element, Root } from "hast";
import { looksLikeFigure } from "~/figure/schema";
import { renderFigureHtml } from "~/figure/render.server";

/** code 요소의 언어 (```mermaid → "mermaid") */
function codeLanguage(code: Element): string {
  const className = code.properties?.className;
  const list = Array.isArray(className) ? className : [];
  for (const name of list) {
    const match = /^language-(.+)$/.exec(String(name));
    if (match) return match[1];
  }
  return "";
}

/** pre > code 블록을 sugar-high로 하이라이팅 (CSS 변수 --sh-* 는 app.css에서 정의) */
function rehypeSugarHigh() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "pre") return;
      const code = node.children.find(
        (child): child is Element =>
          child.type === "element" && child.tagName === "code",
      );
      if (!code) return;
      // mermaid는 클라이언트에서 다이어그램으로 그리므로 하이라이팅 대상이 아니다
      if (codeLanguage(code) === "mermaid") return;
      // 피규어 JSON은 rehypeFigure가 컴포넌트로 바꾼다
      if (isFigureCode(code)) return;
      code.children = [{ type: "raw", value: highlight(hastToString(code)) }];
    });
  };
}

/**
 * ```mermaid 코드블록을 다이어그램 컨테이너로 변환
 *
 * 원본 소스를 그대로 남겨두고 클라이언트(MermaidDiagrams)가 SVG로 교체한다.
 * 스크립트가 로드되지 않으면 코드블록 그대로 보이는 게 폴백이다.
 */
function rehypeMermaid() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "pre") return;
      const code = node.children.find(
        (child): child is Element =>
          child.type === "element" && child.tagName === "code",
      );
      if (!code || codeLanguage(code) !== "mermaid") return;

      const fallback: Element = {
        type: "element",
        tagName: "pre",
        properties: {},
        children: node.children,
      };

      node.tagName = "div";
      node.properties = {
        className: ["mermaid-block"],
        "data-mermaid": hastToString(code),
      };
      // JS가 없는 환경에서는 원본 소스라도 보이게
      node.children = [
        {
          type: "element",
          tagName: "noscript",
          properties: {},
          children: [fallback],
        },
      ];

      // 새로 만든 자식(pre > code.language-mermaid)을 다시 방문하면 무한 재귀가 된다
      return SKIP;
    });
  };
}

function isFigureCode(code: Element): boolean {
  const lang = codeLanguage(code);
  return (lang === "json" || lang === "figure") && looksLikeFigure(hastToString(code));
}

/**
 * ```json 코드블록 중 최상위가 { "type": "figure" } 인 것을 SDUI 피규어로 변환
 *
 * mermaid와 달리 빌드 시점에 React 컴포넌트를 정적 HTML로 그리므로
 * 클라이언트 JS가 필요 없다. 스키마·컴포넌트는 app/figure/ 참고.
 */
function rehypeFigure({ strict }: { strict?: boolean } = {}) {
  return (tree: Root) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "pre" || !parent || index === undefined) return;
      const code = node.children.find(
        (child): child is Element =>
          child.type === "element" && child.tagName === "code",
      );
      if (!code || !isFigureCode(code)) return;

      parent.children[index] = {
        type: "raw",
        value: renderFigureHtml(hastToString(code), { strict }),
      };
      return SKIP;
    });
  };
}

/** 외부 링크는 새 탭으로 */
function rehypeExternalLinks() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "a") return;
      const href = String(node.properties?.href ?? "");
      if (/^https?:\/\//.test(href)) {
        node.properties = {
          ...node.properties,
          target: "_blank",
          rel: "noopener noreferrer",
        };
      }
    });
  };
}

function createProcessor({ strictFigures }: { strictFigures?: boolean } = {}) {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeSlug)
    .use(rehypeSugarHigh)
    .use(rehypeMermaid)
    .use(rehypeFigure, { strict: strictFigures })
    .use(rehypeExternalLinks)
    .use(rehypeStringify, { allowDangerousHtml: true });
}

const processor = createProcessor();
const previewProcessor = createProcessor({ strictFigures: false });

/**
 * 에디터 미리보기용: 잘못된 그림이 있어도 실패하지 않고 오류 카드로 보여 준다.
 * 블로그 렌더와 같은 파이프라인이라 미리보기가 실제 글과 같다.
 */
export async function renderMarkdownPreview(content: string): Promise<string> {
  return String(await previewProcessor.process(content));
}

/** 콘텐츠는 빌드에 고정되므로 렌더 결과를 메모이즈 (요청마다 재파싱 방지) */
const htmlCache = new Map<string, string>();

export async function renderMarkdown(content: string): Promise<string> {
  const cached = htmlCache.get(content);
  if (cached !== undefined) return cached;

  const file = await processor.process(content);
  const html = String(file);
  htmlCache.set(content, html);
  return html;
}
