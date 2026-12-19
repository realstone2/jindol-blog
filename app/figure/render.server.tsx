import { renderToStaticMarkup } from "react-dom/server";
import { parseFigure } from "./schema";
import { FigureView } from "./render";

/**
 * 피규어 JSON → 정적 HTML (빌드 시점)
 *
 * 검증 실패 시: 프로덕션 빌드는 실패시켜 잘못된 그림이 배포되지 않게 하고,
 * 개발 중이거나 에디터 미리보기(strict: false)에서는 에러 카드를 보여 준다.
 */
export function renderFigureHtml(
  source: string,
  { strict = process.env.NODE_ENV === "production" }: { strict?: boolean } = {},
): string {
  const result = parseFigure(source);
  if (result.ok) {
    return renderToStaticMarkup(<FigureView spec={result.spec} />);
  }

  if (strict) {
    throw new Error(`[figure] 피규어 스펙이 올바르지 않습니다\n${result.error}`);
  }
  return renderToStaticMarkup(
    <div className="fig-error" role="alert">
      <strong>피규어 스펙 오류</strong> — pnpm figure validate 로 확인하세요.
      <pre>{result.error}</pre>
    </div>,
  );
}
