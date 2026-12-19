/** 에디터가 다루는 레포와 경로. 원본(SSOT)은 이 레포의 main 브랜치다. */
export const REPO = { owner: "realstone2", name: "jindol-blog", branch: "main" } as const;

/** 그림 생성 요청·결과를 주고받는 브랜치 (블로그 배포와 무관) */
export const JOBS_BRANCH = "editor-jobs";
export const FIGURE_WORKFLOW = "editor-figure.yml";

export const PATHS = {
  drafts: "content/drafts",
  published: "content/posts/ko",
  images: "public/images/posts",
} as const;

/** 블로그 이미지 경로(/images/...)를 미리보기에서 보이게 바꿀 주소 */
export const RAW_BASE = `https://raw.githubusercontent.com/${REPO.owner}/${REPO.name}/${REPO.branch}/public`;
