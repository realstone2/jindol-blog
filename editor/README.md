# 진돌 블로그 에디터

글을 쓰고 LLM으로 그림(SDUI 피규어)을 만드는 웹 에디터. 서버 없이 GitHub만으로 돈다.

- 주소: https://realstone2.github.io/jindol-blog/ (main에 push하면 `editor-pages.yml`이 배포)
- 로그인: 이 레포 Contents·Actions 쓰기 권한이 있는 fine-grained PAT (기기 브라우저에만 저장)

## 원본(SSOT)

레포 main 브랜치의 파일이 유일한 원본이다. 에디터는 그 파일을 고치는 화면일 뿐이다.

| 상태 | 위치 | 블로그 |
| --- | --- | --- |
| 초안 | `content/drafts/<slug>.mdx` | 읽지 않음 (Vercel도 빌드 생략) |
| 발행 | `content/posts/ko/<slug>.mdx` | main에 들어가면 Vercel이 배포 |

저장 = 커밋 하나. 발행/발행 취소 = 파일을 옮기는 커밋 하나.

## ✨ 그림 요청

1. 에디터가 `editor-jobs` 브랜치에 `jobs/<id>/request.json` 커밋 (요청, 지금 그림, 절 본문)
2. `editor-figure.yml` 실행 → Claude Code가 `blog-figure` 스킬로 JSON 작성,
   `pnpm figure validate` 통과까지 고침
3. `scripts/editor-figure-job.ts`가 zod로 다시 검증해 `jobs/<id>/result.json` 커밋
4. 에디터가 결과를 미리보기로 보여 주고, [적용]을 눌러야 본문에 들어간다

필요한 레포 시크릿: `CLAUDE_CODE_OAUTH_TOKEN`(`claude setup-token`) 또는 `ANTHROPIC_API_KEY`.

## 개발

```sh
pnpm editor:dev     # http://localhost:5300
pnpm editor:build   # editor/dist
```

미리보기는 블로그와 같은 `app/lib/markdown.server.ts`·`app/figure`를 쓴다.
