import type { ReactNode } from "react";
import { TONES } from "./tones";

/**
 * 인라인 문법 → React 노드
 *
 *   **굵게**   `코드`   {danger|강조 텍스트}
 *
 * {tone|...} 안에서는 다시 **·`를 해석한다. 그 밖의 문자는 그대로 텍스트다
 * (React가 이스케이프하므로 <Scripts /> 같은 글자도 안전하다).
 */
const TOKEN = /\*\*(.+?)\*\*|`([^`]+)`|\{([a-z]+)\|([^}]+)\}/g;

export function Inline({ text, code = false }: { text: string; code?: boolean }) {
  return <>{parse(text, code)}</>;
}

function parse(text: string, code: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [whole, bold, inlineCode, tone, toned] = match;
    const index = match.index ?? 0;
    if (index > last) out.push(text.slice(last, index));

    if (bold !== undefined) {
      out.push(<strong key={key++}>{parse(bold, code)}</strong>);
    } else if (inlineCode !== undefined && !code) {
      out.push(
        <code key={key++} className="fig-code-inline">
          {inlineCode}
        </code>,
      );
    } else if (tone !== undefined && (TONES as readonly string[]).includes(tone)) {
      out.push(
        <span key={key++} className={`fig-t-${tone}`}>
          {parse(toned, code)}
        </span>,
      );
    } else {
      out.push(whole);
    }
    last = index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
