# 피규어 컴포넌트 카탈로그

> 자동 생성 파일 — `pnpm figure docs`. 손으로 고치지 말고 `app/figure/schema.ts`의 describe()를 고친다.

공통: `Inline` 문자열은 `**굵게**`, `` `코드` ``, `{tone|강조}` 문법을 쓴다.

## `figure`

루트. 모든 피규어는 이것으로 시작한다.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `number` | number,string |  | 그림 번호 |
| `title` | string | ✔ | 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} |
| `legend` | {label, tone}[] |  | label: string · tone: 의미 색. accent=주인공(테라코타), danger=문제·경고, info=정보·CSS(파랑), success=좋아짐, violet=대비 계열(보라), lavender=옅은 보라(진행 상태), muted=대기·비활성(회색), neutral=기본 |
| `body` | Node[] | ✔ |  |
| `caption` | string |  | 그림이 말하는 결론 한두 문장 |

## `panel`

회색 상자. 관련 요소를 묶을 때. 중첩은 2단계까지.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `title` | string |  | 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} |
| `tone` | `neutral` \| `accent` \| `danger` \| `info` \| `success` \| `violet` \| `muted` \| `lavender` |  | 의미 색. accent=주인공(테라코타), danger=문제·경고, info=정보·CSS(파랑), success=좋아짐, violet=대비 계열(보라), lavender=옅은 보라(진행 상태), muted=대기·비활성(회색), neutral=기본 |
| `dashed` | boolean |  |  |
| `body` | Node[] | ✔ |  |

## `columns`

좌우 비교 (없을 때 vs 있을 때). 모바일에서는 세로로 쌓인다.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `divider` | boolean |  | 열 사이 세로선 |
| `columns` | {title, sub, body}[] | ✔ | title: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · sub: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · body: Node[] |

## `row`

가로로 나란히 (예: 대기열 → 연결). 모바일에서도 가로 유지하므로 작은 것만.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `connector` | `arrow` \| `none` |  |  |
| `align` | `start` \| `center` |  |  |
| `items` | Node[] | ✔ |  |

## `text`

문단 한 줄~몇 줄. 패널 안 설명, 소제목 아래 부연에 쓴다.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `text` | string | ✔ | 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} |
| `size` | `sm` \| `md` \| `lg` |  |  |
| `tone` | `neutral` \| `accent` \| `danger` \| `info` \| `success` \| `violet` \| `muted` \| `lavender` |  | 의미 색. accent=주인공(테라코타), danger=문제·경고, info=정보·CSS(파랑), success=좋아짐, violet=대비 계열(보라), lavender=옅은 보라(진행 상태), muted=대기·비활성(회색), neutral=기본 |
| `strong` | boolean |  |  |

## `code`

밝은 배경의 코드 조각. 줄마다 배지·흐림을 붙여 '이 줄이 핵심'을 보여 줄 때.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `lines` | {text, indent, dim, badge}[] | ✔ | text: 코드 한 줄. **굵게**, {tone\|강조}만 해석한다 · indent: integer · dim: 주석처럼 흐리게 · badge: 줄 끝 배지 (예: High/Highest) |

## `checklist`

✔/✘ 목록. 필요한 것과 필요 없는 것을 가를 때.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `items` | {ok, text}[] | ✔ | ok: boolean · text: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} |

## `list`

점선으로 구분한 줄 목록. 순서대로 일어나는 일, 파일 목록.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `numbered` | boolean |  | ①②③ 번호 |
| `items` | {text, note, tone, plain}[] | ✔ | text: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · note: 본문 뒤 흐린 부연 · tone: 줄 전체 강조색 (보통 danger 하나만) · plain: 번호 없이 흐린 설명 줄 (흐름 서술) |

## `callout`

경고·주의 박스. 그림 하나에 최대 1개.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `tone` | `neutral` \| `accent` \| `danger` \| `info` \| `success` \| `violet` \| `muted` \| `lavender` | ✔ | 의미 색. accent=주인공(테라코타), danger=문제·경고, info=정보·CSS(파랑), success=좋아짐, violet=대비 계열(보라), lavender=옅은 보라(진행 상태), muted=대기·비활성(회색), neutral=기본 |
| `dashed` | boolean |  |  |
| `title` | string |  | 앞에 붙는 굵은 머리말 |
| `text` | string | ✔ | 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} |

## `legend`

색 범례. 보통 figure.legend로 쓰고, 패널마다 다를 때만 노드로 쓴다.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `items` | {label, tone}[] | ✔ | label: string · tone: 의미 색. accent=주인공(테라코타), danger=문제·경고, info=정보·CSS(파랑), success=좋아짐, violet=대비 계열(보라), lavender=옅은 보라(진행 상태), muted=대기·비활성(회색), neutral=기본 |

## `steps`

가로로 이어지는 단계 카드(→). 반영 순서, 파이프라인.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `items` | {eyebrow, title, desc, full, tone}[] | ✔ | eyebrow: 작은 머리표 (A, B, 1단계) · title: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · desc: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · full: 한 줄 전체 폭 (마무리 단계 등) · tone: 의미 색. accent=주인공(테라코타), danger=문제·경고, info=정보·CSS(파랑), success=좋아짐, violet=대비 계열(보라), lavender=옅은 보라(진행 상태), muted=대기·비활성(회색), neutral=기본 |

## `layers`

위→아래로 쌓인 층 카드(▼). 계층 구조, 처리 단계의 책임 분리.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `items` | {eyebrow, title, desc, side, tone}[] | ✔ | eyebrow: 예: 층 1 · 발견 · title: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · desc: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · side: 오른쪽 열: 관련 API, 한 줄 결론 · tone: 강조할 층만 (테두리 강조) |

## `timeline`

시간축 막대(간트). 요청 워터폴, 단계별 소요 시간, 회선 점유.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `axis` | {max, step, unit} |  | 생략하면 눈금 없음 (개념도). 이때 max는 막대 최댓값 |
| `labelWidth` | number |  | 라벨 열 폭 %. 0이면 라벨 없음 |
| `dense` | boolean |  | 줄 간격을 좁게 (막대 다발) |
| `rows` | {label, sub, strong, bars}[] | ✔ | label: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · sub: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · strong: boolean · bars: {from, to, tone, text, top, after, lane, thin, pattern}[] |
| `markers` | {at, label, tone}[] |  | 전체를 가로지르는 세로 점선 (FCP, LCP) |

## `bars`

가로 막대 차트. 개수·크기 비교, 변화율(음수 허용).

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `min` | number | ✔ |  |
| `max` | number | ✔ |  |
| `ticks` | number[] |  |  |
| `unit` | string |  | 마지막 눈금 뒤 단위 (%, s) |
| `ref` | {at, label} |  | 기준 세로선 (점선) |
| `groups` | {label, sub, strong, values}[] | ✔ | label: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · sub: 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} · strong: boolean · values: {value, tone, text}[] |

## `grid`

같은 칸 N개 격자. 한 칸 = 요청 하나처럼 개수를 체감시킬 때.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `count` | integer | ✔ |  |
| `columns` | integer | ✔ |  |
| `tone` | `neutral` \| `accent` \| `danger` \| `info` \| `success` \| `violet` \| `muted` \| `lavender` | ✔ | 의미 색. accent=주인공(테라코타), danger=문제·경고, info=정보·CSS(파랑), success=좋아짐, violet=대비 계열(보라), lavender=옅은 보라(진행 상태), muted=대기·비활성(회색), neutral=기본 |
| `size` | `sm` \| `md` |  |  |

## `strip`

줄무늬 막대. 여러 응답이 한 연결에 섞여 흐르는 모습(멀티플렉싱).

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `pattern` | `neutral` \| `accent` \| `danger` \| `info` \| `success` \| `violet` \| `muted` \| `lavender`[] | ✔ |  |
| `repeat` | integer | ✔ |  |

## `player`

시간에 따라 움직이는 비교 그림. 상황 탭 + 재생 + 시간 슬라이더. 정적 HTML은 start 시각 한 장면이고, 브라우저에서만 움직인다.

| 필드 | 타입 | 필수 | 설명 |
| --- | --- | --- | --- |
| `duration` | number | ✔ | 시간 축 끝 (예: 2.2) |
| `unit` | string |  | 시각 뒤에 붙는 단위 (초, s) |
| `step` | number |  | 눈금 간격 |
| `start` | number |  | 처음 보여 줄 시각. JS 없이 보이는 정적 화면도 이 시각. 생략하면 duration(끝) |
| `playSeconds` | number |  | 처음부터 끝까지 재생하는 데 걸리는 실제 초. 기본 6 |
| `tree` | {title, tiers, states} |  | 왼쪽 노드 트리. 노드 상태는 known 시각과 같은 id 줄의 막대로 자동 계산 |
| `timelineTitle` | string |  | 인라인 문법 허용: **굵게** `코드` {danger\|강조 텍스트} |
| `labelWidth` | number |  |  |
| `scenarios` | {id, label, known, rows, markers, narration}[] | ✔ | id: string · label: 상황 탭 글자 (예: ① modulepreload 없음) · known: tree 노드 id → 그 노드를 알게 되는 시각. 적지 않은 노드는 0(처음부터 앎) · rows: {id, label, sub, strong, bars}[] · markers: 그 시각이 지나면 나타나는 세로 점선 · narration: at 시각부터 보여 줄 설명 한 줄. at 오름차순 |
