---
name: blog-figure
description: 진돌 블로그 글에 들어갈 그림(아키텍처·흐름·비교·타임라인·막대 차트·층 구조)을 이미지가 아니라 SDUI JSON 피규어로 만든다. 정해진 컴포넌트 목록(catalog) 안에서 JSON을 쓰고, 검증하고, 갤러리에서 스크린샷으로 확인한 뒤, 노션 글에 JSON 코드블록으로 넣는다. "그림 만들어줘", "다이어그램 그려줘", "아키텍처 그림", "피규어", "노션 그림을 SDUI로 바꿔줘", "이 PNG를 돔으로", "글에 도식 넣어줘" 같은 요청이면 이 스킬을 쓴다. mermaid로 충분한 단순 순서도가 아니라면 이 스킬이 기본이다.
---

# 블로그 피규어 (SDUI)

글의 그림을 **JSON 스펙 → React 컴포넌트 → 빌드 시점 정적 HTML**로 그린다.
렌더러는 코드(`app/figure/`)이고, 이 스킬은 **그 렌더러가 받는 JSON을 잘 쓰는 법**이다.

```
노션 코드블록 (언어: JSON, 최상위 "type": "figure")
  → pnpm sync-one → .mdx의 ```json 블록
  → app/lib/markdown.server.ts의 rehypeFigure → zod 검증 → renderToStaticMarkup
  → 정적 HTML (클라이언트 JS 0KB, 잘못된 스펙이면 프로덕션 빌드 실패)
```

## 언제 무엇을

- 레퍼런스는 필요한 것만 읽는다.
  - `references/patterns.md` — **먼저 읽기.** "말하려는 것 → 컴포넌트" 고르기, 그림 규칙
  - `references/catalog.md` — 컴포넌트별 필드 (자동 생성, `pnpm figure docs`)
  - `examples/rr7-fig-*.json` — 실제 글의 그림 14개. 가장 비슷한 것을 복사해서 시작한다
- 노드-엣지 그래프(서비스 간 호출 관계 등)가 꼭 필요하면 아직 컴포넌트가 없다. `layers`/`steps`/`columns`로 표현이 안 되면 사용자에게 `graph` 컴포넌트 추가를 제안한다(빌드 시 ELK 레이아웃 계획). 억지로 끼워 맞추지 않는다.

## 작업 순서

1. **결론 한 줄부터.** 이 그림이 독자에게 남길 한 문장을 정한다 → 그대로 `caption`이 된다.
2. **패턴 고르기.** `patterns.md`의 표에서 컴포넌트를 고르고, 가까운 예제를 연다.
3. **JSON 쓰기.** `drafts/<이름>.json`에 저장한다 (gitignore됨).
   - 색은 의미(`tone`)로만. 좌표·hex 색 금지. 강조(`danger` 등)는 그림당 1~2곳.
   - 수치 차트는 글 본문의 숫자와 정확히 맞춘다.
4. **검증.** `pnpm figure validate .claude/skills/blog-figure/drafts/<이름>.json`
   - `✘`는 스키마 오류(경로와 이유가 나온다), `△`는 lint 경고(고치는 방법이 적혀 있다). 둘 다 0이 될 때까지.
5. **눈으로 확인 (최대 2회 반복).**
   - `pnpm dev` 후 `http://localhost:5173/lab/figures?only=draft:<이름>`
   - Orca 브라우저로 데스크톱 스크린샷 + `orca viewport --width 390 --height 844 --mobile` 스크린샷을 보고 겹침·잘림·빈 공간을 고친다.
   - 뷰포트를 바꾼 뒤에는 `goto`로 새로 불러야 CSS가 반영된다.
6. **글에 넣기.**
   - 노션: 해당 이미지 블록 자리에 **코드블록(언어 JSON)** 으로 붙인다. 노션 MCP로 쓸 때는 ```json 펜스 그대로 넣으면 된다. 기존 이미지를 지울지는 사용자에게 확인한다.
   - 그다음 `pnpm sync-one <노션 페이지 ID>` → `pnpm figure validate content/posts/ko/<slug>.mdx`
   - 영어 번역은 자동이다: `scripts/figure-translate.ts`가 JSON 구조는 지키고 한글 텍스트 필드만 번역한다.
7. **완성본 승격(선택).** 다른 글에도 참고될 만한 그림이면 `examples/`로 옮긴다.

## 렌더러를 고칠 때 (컴포넌트 추가·변경)

- 기준은 `app/figure/schema.ts` 하나다. 필드를 추가하면 `.describe()`를 꼭 쓰고 `pnpm figure docs`로 catalog를 다시 만든다.
- 컴포넌트는 `app/figure/components/`(content·flow·data), 디스패치는 `render.tsx`의 switch(`assertNever`로 누락 방지), 색·간격은 `figure.css`에서만.
- 상태·이펙트 없는 순수 컴포넌트여야 한다(서버에서 정적 HTML로만 그려짐).
- 고친 뒤: `pnpm typecheck` → `pnpm figure validate`(예제 14개가 회귀 테스트) → 갤러리 스크린샷.

## 하지 말 것

- 그림 안에 긴 문단 넣기 — 설명은 본문으로, 그림에는 결론 캡션 한두 문장만.
- 한 그림에 세 가지 이야기 — 나눈다(lint: 노드 40개 초과 경고).
- 노션 그림을 PNG로 다시 만들기 — 이 스킬의 목적은 PNG를 없애는 것이다.
