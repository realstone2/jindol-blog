import { z } from "zod";

/**
 * 블로그 피규어(SDUI) 스키마 — 유일한 기준
 *
 * 글 본문의 ```json 코드블록 중 최상위가 { "type": "figure" } 인 것을
 * 이 스키마로 검증한 뒤 React 컴포넌트로 그린다(빌드 시점 정적 HTML).
 * 스킬 문서(references/catalog.md)도 이 파일의 describe()에서 생성한다.
 *
 * 원칙
 * - 좌표·색 코드를 쓰지 않는다. 의미(tone)와 데이터만 적는다.
 * - Inline 문자열은 짧은 인라인 문법을 쓴다: **굵게** `코드` {tone|강조}
 */

import { TONES } from "./tones";

export { TONES };

export const Tone = z
  .enum(TONES)
  .describe(
    "의미 색. accent=주인공(테라코타), danger=문제·경고, info=정보·CSS(파랑), success=좋아짐, violet=대비 계열(보라), lavender=옅은 보라(진행 상태), muted=대기·비활성(회색), neutral=기본",
  );

const Inline = z
  .string()
  .describe("인라인 문법 허용: **굵게** `코드` {danger|강조 텍스트}");

/* ───────── 콘텐츠 ───────── */

const Text = z
  .object({
    type: z.literal("text"),
    text: Inline,
    size: z.enum(["sm", "md", "lg"]).optional(),
    tone: Tone.optional(),
    strong: z.boolean().optional(),
  })
  .describe("문단 한 줄~몇 줄. 패널 안 설명, 소제목 아래 부연에 쓴다.");

const CodeLine = z.object({
  text: z.string().describe("코드 한 줄. **굵게**, {tone|강조}만 해석한다"),
  indent: z.number().int().min(0).max(6).optional(),
  dim: z.boolean().optional().describe("주석처럼 흐리게"),
  badge: z
    .object({ label: z.string(), tone: Tone })
    .optional()
    .describe("줄 끝 배지 (예: High/Highest)"),
});

const Code = z
  .object({
    type: z.literal("code"),
    lines: z.array(CodeLine).min(1).max(24),
  })
  .describe("밝은 배경의 코드 조각. 줄마다 배지·흐림을 붙여 '이 줄이 핵심'을 보여 줄 때.");

const Checklist = z
  .object({
    type: z.literal("checklist"),
    items: z
      .array(z.object({ ok: z.boolean(), text: Inline }))
      .min(1)
      .max(8),
  })
  .describe("✔/✘ 목록. 필요한 것과 필요 없는 것을 가를 때.");

const List = z
  .object({
    type: z.literal("list"),
    numbered: z.boolean().optional().describe("①②③ 번호"),
    items: z
      .array(
        z.object({
          text: Inline,
          note: Inline.optional().describe("본문 뒤 흐린 부연"),
          tone: Tone.optional().describe("줄 전체 강조색 (보통 danger 하나만)"),
          plain: z.boolean().optional().describe("번호 없이 흐린 설명 줄 (흐름 서술)"),
        }),
      )
      .min(1)
      .max(10),
  })
  .describe("점선으로 구분한 줄 목록. 순서대로 일어나는 일, 파일 목록.");

const Callout = z
  .object({
    type: z.literal("callout"),
    tone: Tone.default("danger"),
    dashed: z.boolean().optional(),
    title: Inline.optional().describe("앞에 붙는 굵은 머리말"),
    text: Inline,
  })
  .describe("경고·주의 박스. 그림 하나에 최대 1개.");

const Legend = z
  .object({
    type: z.literal("legend"),
    items: z
      .array(z.object({ label: z.string(), tone: Tone }))
      .min(1)
      .max(5),
  })
  .describe("색 범례. 보통 figure.legend로 쓰고, 패널마다 다를 때만 노드로 쓴다.");

/* ───────── 흐름 ───────── */

const StepItem = z.object({
  eyebrow: z.string().optional().describe("작은 머리표 (A, B, 1단계)"),
  title: Inline,
  desc: Inline.optional(),
  full: z.boolean().optional().describe("한 줄 전체 폭 (마무리 단계 등)"),
  tone: Tone.optional(),
});

const Steps = z
  .object({
    type: z.literal("steps"),
    items: z.array(StepItem).min(2).max(6),
  })
  .describe("가로로 이어지는 단계 카드(→). 반영 순서, 파이프라인.");

const LayerItem = z.object({
  eyebrow: z.string().optional().describe("예: 층 1 · 발견"),
  title: Inline,
  desc: Inline.optional(),
  side: z.array(Inline).max(3).optional().describe("오른쪽 열: 관련 API, 한 줄 결론"),
  tone: Tone.optional().describe("강조할 층만 (테두리 강조)"),
});

const Layers = z
  .object({
    type: z.literal("layers"),
    items: z.array(LayerItem).min(2).max(6),
  })
  .describe("위→아래로 쌓인 층 카드(▼). 계층 구조, 처리 단계의 책임 분리.");

/* ───────── 데이터 ───────── */

const Bar = z.object({
  from: z.number(),
  to: z.number(),
  tone: Tone,
  text: Inline.optional().describe("막대 안 글자"),
  top: Inline.optional().describe("막대 시작점 위 라벨 (예: FCP 4.51)"),
  after: Inline.optional().describe("막대 끝 오른쪽 라벨 (예: 9.20)"),
  lane: z.number().int().min(0).max(3).optional().describe("한 줄 안 세로 칸 (겹치는 막대)"),
  thin: z.boolean().optional(),
  pattern: z
    .enum(["solid", "hatch", "wait"])
    .optional()
    .describe("hatch=빗금(회선을 나눠 씀), wait=점선 테두리(대기). 기본 solid"),
});

const Timeline = z
  .object({
    type: z.literal("timeline"),
    axis: z
      .object({
        max: z.number().positive(),
        step: z.number().positive().optional(),
        unit: z.string().optional().describe("마지막 눈금 뒤에 붙는 단위 (s)"),
      })
      .optional()
      .describe("생략하면 눈금 없음 (개념도). 이때 max는 막대 최댓값"),
    labelWidth: z.number().min(0).max(40).optional().describe("라벨 열 폭 %. 0이면 라벨 없음"),
    dense: z.boolean().optional().describe("줄 간격을 좁게 (막대 다발)"),
    rows: z
      .array(
        z.object({
          label: Inline.optional(),
          sub: Inline.optional(),
          strong: z.boolean().optional(),
          bars: z.array(Bar).min(1).max(8),
        }),
      )
      .min(1)
      .max(32),
    markers: z
      .array(z.object({ at: z.number(), label: z.string(), tone: Tone }))
      .max(4)
      .optional()
      .describe("전체를 가로지르는 세로 점선 (FCP, LCP)"),
  })
  .describe("시간축 막대(간트). 요청 워터폴, 단계별 소요 시간, 회선 점유.");

const BarChart = z
  .object({
    type: z.literal("bars"),
    min: z.number().default(0),
    max: z.number(),
    ticks: z.array(z.number()).max(8).optional(),
    unit: z.string().optional().describe("마지막 눈금 뒤 단위 (%, s)"),
    ref: z
      .object({ at: z.number(), label: z.string().optional() })
      .optional()
      .describe("기준 세로선 (점선)"),
    groups: z
      .array(
        z.object({
          label: Inline,
          sub: Inline.optional(),
          strong: z.boolean().optional(),
          values: z
            .array(
              z.object({
                value: z.number(),
                tone: Tone,
                text: Inline.optional().describe("값 라벨. 생략하면 숫자"),
              }),
            )
            .min(1)
            .max(4),
        }),
      )
      .min(1)
      .max(10),
  })
  .describe("가로 막대 차트. 개수·크기 비교, 변화율(음수 허용).");

const Grid = z
  .object({
    type: z.literal("grid"),
    count: z.number().int().min(1).max(200),
    columns: z.number().int().min(1).max(30),
    tone: Tone,
    size: z.enum(["sm", "md"]).optional(),
  })
  .describe("같은 칸 N개 격자. 한 칸 = 요청 하나처럼 개수를 체감시킬 때.");

const Strip = z
  .object({
    type: z.literal("strip"),
    pattern: z.array(Tone).min(1).max(4),
    repeat: z.number().int().min(1).max(60),
  })
  .describe("줄무늬 막대. 여러 응답이 한 연결에 섞여 흐르는 모습(멀티플렉싱).");

/* ───────── 재생기 (시간 축 애니메이션) ───────── */

const TimelineMarker = z.object({ at: z.number(), label: z.string(), tone: Tone });

const PlayerRow = z.object({
  id: z
    .string()
    .optional()
    .describe("tree 노드 id와 같으면 그 노드의 상태(받는 중·받음)가 이 줄의 막대에서 계산된다"),
  label: Inline.optional(),
  sub: Inline.optional(),
  strong: z.boolean().optional(),
  bars: z.array(Bar).min(1).max(8),
});

const Scenario = z.object({
  id: z.string(),
  label: Inline.describe("상황 탭 글자 (예: ① modulepreload 없음)"),
  known: z
    .record(z.string(), z.number().min(0))
    .optional()
    .describe("tree 노드 id → 그 노드를 알게 되는 시각. 적지 않은 노드는 0(처음부터 앎)"),
  rows: z.array(PlayerRow).min(1).max(16),
  markers: z.array(TimelineMarker).max(4).optional().describe("그 시각이 지나면 나타나는 세로 점선"),
  narration: z
    .array(z.object({ at: z.number().min(0), text: Inline }))
    .min(1)
    .max(12)
    .describe("at 시각부터 보여 줄 설명 한 줄. at 오름차순"),
});

export const PLAYER_STATES = ["unknown", "known", "load", "done"] as const;

const Player = z
  .object({
    type: z.literal("player"),
    duration: z.number().positive().describe("시간 축 끝 (예: 2.2)"),
    unit: z.string().optional().describe("시각 뒤에 붙는 단위 (초, s)"),
    step: z.number().positive().optional().describe("눈금 간격"),
    start: z
      .number()
      .min(0)
      .optional()
      .describe("처음 보여 줄 시각. JS 없이 보이는 정적 화면도 이 시각. 생략하면 duration(끝)"),
    playSeconds: z
      .number()
      .min(2)
      .max(30)
      .optional()
      .describe("처음부터 끝까지 재생하는 데 걸리는 실제 초. 기본 6"),
    tree: z
      .object({
        title: Inline.optional(),
        tiers: z
          .array(
            z.object({
              label: Inline,
              nodes: z
                .array(z.object({ id: z.string(), label: Inline, sub: Inline.optional() }))
                .min(1)
                .max(6),
            }),
          )
          .min(1)
          .max(6),
        states: z
          .object({
            unknown: z.string(),
            known: z.string(),
            load: z.string(),
            done: z.string(),
          })
          .partial()
          .optional()
          .describe("노드 상태 이름(범례). 기본: 아직 모름 / 앎, 대기 / 받는 중 / 받음"),
      })
      .optional()
      .describe("왼쪽 노드 트리. 노드 상태는 known 시각과 같은 id 줄의 막대로 자동 계산"),
    timelineTitle: Inline.optional(),
    labelWidth: z.number().min(0).max(40).optional(),
    scenarios: z.array(Scenario).min(1).max(4),
  })
  .describe(
    "시간에 따라 움직이는 비교 그림. 상황 탭 + 재생 + 시간 슬라이더. 정적 HTML은 start 시각 한 장면이고, 브라우저에서만 움직인다.",
  );

/* ───────── 레이아웃 (재귀) ───────── */

export type FigureNode =
  | z.infer<typeof Text>
  | z.infer<typeof Code>
  | z.infer<typeof Checklist>
  | z.infer<typeof List>
  | z.infer<typeof Callout>
  | z.infer<typeof Legend>
  | z.infer<typeof Steps>
  | z.infer<typeof Layers>
  | z.infer<typeof Timeline>
  | z.infer<typeof BarChart>
  | z.infer<typeof Grid>
  | z.infer<typeof Strip>
  | z.infer<typeof Player>
  | PanelNode
  | ColumnsNode
  | RowNode;

export interface PanelNode {
  type: "panel";
  title?: string;
  tone?: (typeof TONES)[number];
  dashed?: boolean;
  body: FigureNode[];
}
export interface ColumnsNode {
  type: "columns";
  divider?: boolean;
  columns: { title?: string; sub?: string; body: FigureNode[] }[];
}
export interface RowNode {
  type: "row";
  connector?: "arrow" | "none";
  align?: "start" | "center";
  items: FigureNode[];
}

const Panel: z.ZodType<PanelNode> = z
  .object({
    type: z.literal("panel"),
    title: Inline.optional(),
    tone: Tone.optional(),
    dashed: z.boolean().optional(),
    get body() {
      return z.array(Node).min(1);
    },
  })
  .describe("회색 상자. 관련 요소를 묶을 때. 중첩은 2단계까지.");

const Columns: z.ZodType<ColumnsNode> = z
  .object({
    type: z.literal("columns"),
    divider: z.boolean().optional().describe("열 사이 세로선"),
    columns: z
      .array(
        z.object({
          title: Inline.optional(),
          sub: Inline.optional(),
          get body() {
            return z.array(Node).min(1);
          },
        }),
      )
      .min(2)
      .max(3),
  })
  .describe("좌우 비교 (없을 때 vs 있을 때). 모바일에서는 세로로 쌓인다.");

const Row: z.ZodType<RowNode> = z
  .object({
    type: z.literal("row"),
    connector: z.enum(["arrow", "none"]).optional(),
    align: z.enum(["start", "center"]).optional(),
    get items() {
      return z.array(Node).min(2).max(4);
    },
  })
  .describe("가로로 나란히 (예: 대기열 → 연결). 모바일에서도 가로 유지하므로 작은 것만.");

export const Node: z.ZodType<FigureNode> = z.lazy(() =>
  z.discriminatedUnion("type", [
    Text,
    Code,
    Checklist,
    List,
    Callout,
    Legend,
    Steps,
    Layers,
    Timeline,
    BarChart,
    Grid,
    Strip,
    Player,
    Panel as never,
    Columns as never,
    Row as never,
  ]),
);

export const Figure = z
  .object({
    type: z.literal("figure"),
    number: z.union([z.number(), z.string()]).optional().describe("그림 번호"),
    title: Inline,
    legend: z
      .array(z.object({ label: z.string(), tone: Tone }))
      .max(5)
      .optional(),
    body: z.array(Node).min(1),
    caption: Inline.optional().describe("그림이 말하는 결론 한두 문장"),
  })
  .describe("루트. 모든 피규어는 이것으로 시작한다.");

export type FigureSpec = z.infer<typeof Figure>;
export type PlayerNode = z.infer<typeof Player>;
export type PlayerState = (typeof PLAYER_STATES)[number];
export type ToneName = (typeof TONES)[number];

/** 문서 생성용: 노드 이름 → 스키마 */
export const CATALOG = {
  figure: Figure,
  panel: Panel,
  columns: Columns,
  row: Row,
  text: Text,
  code: Code,
  checklist: Checklist,
  list: List,
  callout: Callout,
  legend: Legend,
  steps: Steps,
  layers: Layers,
  timeline: Timeline,
  bars: BarChart,
  grid: Grid,
  strip: Strip,
  player: Player,
} as const;

/** JSON 문자열이 피규어 스펙인지 (최상위 type === "figure") */
export function looksLikeFigure(source: string): boolean {
  return /^\s*\{\s*"type"\s*:\s*"figure"/.test(source);
}

export type ParseResult =
  | { ok: true; spec: FigureSpec }
  | { ok: false; error: string };

export function parseFigure(source: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(source);
  } catch (error) {
    return { ok: false, error: `JSON 파싱 실패: ${(error as Error).message}` };
  }
  const result = Figure.safeParse(json);
  if (!result.success) {
    return { ok: false, error: z.prettifyError(result.error) };
  }
  return { ok: true, spec: result.data };
}
