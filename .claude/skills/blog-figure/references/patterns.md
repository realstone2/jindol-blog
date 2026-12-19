# 패턴: 말하려는 것 → 컴포넌트

| 말하려는 것 | 컴포넌트 | 예제 |
| --- | --- | --- |
| 코드/HTML의 특정 줄이 핵심 | `code` (줄별 `badge`·`dim`) + `checklist` | rr7-fig-01 |
| 없을 때 vs 있을 때, 방식 A vs B | `columns` (`divider: true`) | rr7-fig-02, 04, 09 |
| 책임이 나뉜 층·계층 구조 | `layers` (강조할 층만 `tone`) | rr7-fig-03 |
| 시간 순 요청·작업의 겹침 (간트) | `timeline` + `markers` | rr7-fig-07 |
| 같은 총량, 순서·회선 점유 개념도 | `timeline` (axis 생략, `lane`으로 겹침) | rr7-fig-06 |
| 조건별 소요 시간 비교 | `timeline` (줄마다 `muted`→`lavender` 구간, `top`/`after` 라벨) | rr7-fig-08, 12 |
| 회선 폭 같은 비율 비교 | `timeline` (lane 2개, `thin`) | rr7-fig-05 |
| 개수·크기 비교 | `bars` (+ `ref` 기준선) | rr7-fig-10 |
| 변화율 (음수 포함) | `bars` (`min` 음수, 값 2개씩) | rr7-fig-11 |
| N개라는 양을 체감 | `grid` (한 칸 = 하나) | rr7-fig-09 |
| 여러 개가 한 줄에 섞여 흐름 | `strip` | rr7-fig-04 |
| 해야 할 순서 + 금지 조합 | `steps` + `callout`(`dashed`) | rr7-fig-13 |
| 순서대로 일어나는 사건, 마지막에 사고 | `list` (`numbered`, 사고 줄만 `tone: danger`, 서술 줄은 `plain`) | rr7-fig-14 |

## 색 (tone)

- `info`(파랑) = CSS·정보, `accent`(테라코타) = JS·주인공, `success`(초록) = 이미지·좋아짐
- `danger`(빨강) = 문제. **그림당 1~2곳만.** 전부 빨가면 아무것도 강조되지 않는다.
- `muted`(회색) = 대기·빈 화면, `lavender`(옅은 보라) = 진행 중 상태, `violet`(보라) = 두 번째 계열(hydration 등)
- 같은 글 안에서는 같은 의미에 같은 tone을 쓴다 (예: 글 전체에서 CSS = info).

## 인라인 문법

- `**굵게**`, `` `코드` ``, `{danger|강조}` — `{tone|...}` 안에서 다시 굵게·코드를 쓸 수 있다.
- `<Scripts />` 같은 꺾쇠는 그대로 써도 안전하다 (텍스트로 이스케이프됨).
- JSON 문자열이므로 큰따옴표는 `\"`로.

## 크기 감각

- `timeline` 줄 6개 이하가 읽기 좋다. 막대 다발(개수 체감)만 `dense: true`로 20개 이상.
- `columns` 안 차트는 2열까지 (모바일에서 세로로 쌓이지만 3열은 데스크톱에서도 좁다).
- `labelWidth`는 라벨 길이에 맞춰 16~30. 라벨이 없으면 0.
- `after` 라벨이 있으면 오른쪽에 여백(7.5em)이 자동으로 생긴다. 막대가 꽉 차 보이면 `axis.max`를 늘린다.

## 노션 주의

- 코드블록 언어는 반드시 **JSON**. 최상위 첫 키가 `"type": "figure"`여야 인식된다(감지 정규식이 앞부분만 본다).
- 노션 API는 텍스트 조각 하나를 2000자로 자르지만, 동기화할 때 다시 이어 붙이므로 그림이 길어도 문제없다.

## 움직이는 그림: `player`

설명이 **시간 순서**일 때만 쓴다 (요청이 언제 출발·도착하는지, 무엇을 언제 알게 되는지). 정적 timeline으로 충분하면 쓰지 않는다 — player가 있는 글만 재생기 JS(약 7KB)를 받는다.

- 상황(scenarios)은 2~3개. 같은 rows·tree id를 공유해 탭을 바꿔도 줄이 그대로 있게 한다.
- tree 노드 상태는 적지 않는다: `known`(알게 되는 시각)과 같은 id 줄의 막대에서 자동 계산된다.
- 막대 패턴: 회선을 나눠 쓰면 `hatch`, 기다리는 중이면 `wait`(tone은 muted).
- narration은 장면이 바뀌는 시각마다 한 줄. 마지막 줄에 결론.
- `start`가 JS 없이 보이는 정적 장면이다. 첫 장면이 비어 보이지 않게 약간 진행된 시각(예: 0.25)을 고른다.
- 결과 비교는 player 아래에 일반 `bars`로 붙인다 (예제: `examples/rr7-fig-02-player.json`).
