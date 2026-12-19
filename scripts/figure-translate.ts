/**
 * 번역 중 피규어(SDUI) JSON 보호
 *
 * 본문 번역 프롬프트는 코드블록을 번역하지 않으므로, 피규어를 그대로 두면
 * 영어 글에 한국어 그림이 남는다. 그렇다고 JSON째 LLM에 맡기면 키·구조가 깨질 수 있다.
 *
 * 1. extractFigures: 피규어 블록을 자리표시(<!--FIGURE:n-->)로 바꿔 본문에서 뺀다
 * 2. 본문은 기존대로 번역
 * 3. translateFigures: 한글이 든 "텍스트 필드" 값만 모아 배열로 번역 → 같은 자리에 넣는다
 * 4. restoreFigures: 자리표시를 번역된 블록으로 되돌린다
 *
 * 문자열 개수가 다르거나 실패하면 원문(한국어) 그림을 그대로 쓴다.
 */

const FENCE = /```(json|figure)\n(\{\s*"type"\s*:\s*"figure"[\s\S]*?)```/g;
const PLACEHOLDER = (index: number) => `<!--FIGURE:${index}-->`;

/** 번역 대상 키. code.lines(코드)·tone·type 등 식별자는 건드리지 않는다 */
const TEXT_KEYS = new Set([
  "title",
  "caption",
  "text",
  "desc",
  "eyebrow",
  "label",
  "sub",
  "note",
  "top",
  "after",
]);
const HANGUL = /[가-힣]/;

export interface ExtractedFigures {
  body: string;
  figures: { lang: string; json: unknown }[];
}

export function extractFigures(markdown: string): ExtractedFigures {
  const figures: ExtractedFigures["figures"] = [];
  const body = markdown.replace(FENCE, (whole, lang: string, source: string) => {
    try {
      figures.push({ lang, json: JSON.parse(source) });
      return PLACEHOLDER(figures.length - 1);
    } catch {
      return whole; // 깨진 JSON은 그대로 둔다 (검증은 pnpm figure validate)
    }
  });
  return { body, figures };
}

export function restoreFigures(translated: string, figures: ExtractedFigures["figures"]): string {
  return figures.reduce(
    (text, figure, index) =>
      text.replace(
        PLACEHOLDER(index),
        "```" + figure.lang + "\n" + JSON.stringify(figure.json, null, 2) + "\n```",
      ),
    translated,
  );
}

type Slot = { holder: Record<string, unknown> | unknown[]; key: string | number };

function collectSlots(node: unknown, slots: Slot[], parentKey = ""): void {
  if (Array.isArray(node)) {
    if (parentKey === "lines") return; // 코드 줄
    node.forEach((child, index) => {
      if (typeof child === "string" && parentKey === "side" && HANGUL.test(child)) {
        slots.push({ holder: node, key: index });
      } else {
        collectSlots(child, slots, parentKey);
      }
    });
    return;
  }
  if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "string") {
        if (TEXT_KEYS.has(key) && HANGUL.test(value)) {
          slots.push({ holder: node as Record<string, unknown>, key });
        }
      } else {
        collectSlots(value, slots, key);
      }
    }
  }
}

/**
 * @param translateStrings 문자열 배열을 같은 길이의 번역 배열로 돌려주는 함수 (LLM 호출)
 */
export async function translateFigures(
  figures: ExtractedFigures["figures"],
  translateStrings: (strings: string[]) => Promise<string[] | null>,
): Promise<ExtractedFigures["figures"]> {
  const cloned = figures.map((figure) => ({
    lang: figure.lang,
    json: structuredClone(figure.json),
  }));
  const slots: Slot[] = [];
  for (const figure of cloned) collectSlots(figure.json, slots);
  if (slots.length === 0) return cloned;

  const originals = slots.map(({ holder, key }) => (holder as never)[key] as string);
  const translated = await translateStrings(originals);
  if (!translated || translated.length !== originals.length) {
    console.warn("  ⚠️ 피규어 텍스트 번역 실패 — 그림은 한국어로 둡니다");
    return figures;
  }
  slots.forEach(({ holder, key }, index) => {
    (holder as Record<string | number, unknown>)[key] = translated[index];
  });
  return cloned;
}

export function figureStringsPrompt(strings: string[]): string {
  return `Translate each Korean string in this JSON array into natural, concise technical English.
Rules:
- Return ONLY a JSON array of the same length and order. No commentary.
- Keep inline markup exactly: **bold**, \`code\`, {tone|text} (translate only the text after "|", keep the tone word).
- Keep numbers, units, code identifiers, and HTML tags unchanged.

${JSON.stringify(strings, null, 2)}`;
}
