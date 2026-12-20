import { PATHS } from "./config";
import type { GitHub } from "./github";

/**
 * 글 = 레포의 .mdx 파일 하나. 원본은 레포 main 브랜치뿐이다.
 *   초안   content/drafts/<slug>.mdx    (블로그가 읽지 않음)
 *   발행   content/posts/ko/<slug>.mdx  (main에 들어가면 Vercel이 배포)
 * frontmatter 형식은 기존 노션 동기화가 만들던 것과 같다.
 */

export type PostStatus = "draft" | "published";

export type PostMeta = {
  title: string;
  subtitle: string;
  publishedAt: string;
  summary: string;
  /** 목록 대표 이미지 (선택). 비우면 본문 첫 이미지 */
  image: string;
  tags: string[];
};

export type Post = PostMeta & {
  slug: string;
  status: PostStatus;
  body: string;
};

export function postPath(slug: string, status: PostStatus) {
  return `${status === "draft" ? PATHS.drafts : PATHS.published}/${slug}.mdx`;
}

export function parsePost(slug: string, status: PostStatus, text: string): Post {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const raw: Record<string, string> = {};
  for (const line of (match?.[1] ?? "").split("\n")) {
    const index = line.indexOf(": ");
    if (index < 0) continue;
    raw[line.slice(0, index).trim()] = line.slice(index + 2).trim();
  }
  const unquote = (value = "") => {
    try {
      return value.startsWith('"') ? (JSON.parse(value) as string) : value;
    } catch {
      return value.replace(/^"|"$/g, "");
    }
  };
  let tags: string[] = [];
  try {
    tags = raw.tags ? (JSON.parse(raw.tags) as string[]) : [];
  } catch {
    tags = [];
  }
  return {
    slug,
    status,
    title: unquote(raw.title),
    subtitle: unquote(raw.subtitle),
    publishedAt: unquote(raw.publishedAt),
    summary: unquote(raw.summary),
    image: unquote(raw.image),
    tags,
    // 본문은 frontmatter 뒤 빈 줄까지 그대로 둔다 (저장해도 diff가 생기지 않게)
    body: match ? text.slice(match[0].length) : text,
  };
}

export function serializePost(post: Post): string {
  return [
    "---",
    `title: ${JSON.stringify(post.title)}`,
    // 부제목은 있을 때만 적는다 (다른 글을 저장해도 diff가 생기지 않게)
    ...(post.subtitle ? [`subtitle: ${JSON.stringify(post.subtitle)}`] : []),
    `publishedAt: ${JSON.stringify(post.publishedAt)}`,
    `summary: ${JSON.stringify(post.summary)}`,
    ...(post.image ? [`image: ${JSON.stringify(post.image)}`] : []),
    `language: "ko"`,
    `tags: [${post.tags.map((tag) => JSON.stringify(tag)).join(", ")}]`,
    "---",
    "",
  ].join("\n") + post.body;
}

export async function listPosts(github: GitHub): Promise<Post[]> {
  const [drafts, published] = await Promise.all([
    github.readDir(PATHS.drafts),
    github.readDir(PATHS.published),
  ]);
  const toPosts = (files: { name: string; text: string }[], status: PostStatus) =>
    files
      .filter((file) => file.name.endsWith(".mdx"))
      .map((file) => parsePost(file.name.replace(/\.mdx$/, ""), status, file.text));
  return [...toPosts(drafts, "draft"), ...toPosts(published, "published")].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt),
  );
}

export async function loadPost(github: GitHub, slug: string, status: PostStatus): Promise<Post | null> {
  const text = await github.readFile(postPath(slug, status));
  return text === null ? null : parsePost(slug, status, text);
}

export async function savePost(github: GitHub, post: Post): Promise<void> {
  await github.commit(
    [{ path: postPath(post.slug, post.status), content: serializePost(post) }],
    `docs(${post.status === "draft" ? "draft" : "post"}): 에디터에서 "${post.title || post.slug}" 저장`,
  );
}

/** 초안 ↔ 발행: 파일을 옮기는 커밋 하나 (내용도 함께 저장) */
export async function moveTo(github: GitHub, post: Post, status: PostStatus): Promise<Post> {
  const next = { ...post, status };
  await github.commit(
    [
      { path: postPath(post.slug, status), content: serializePost(next) },
      { path: postPath(post.slug, post.status), delete: true },
    ],
    status === "published"
      ? `docs(post): "${post.title}" 발행`
      : `docs(draft): "${post.title}" 발행 취소`,
  );
  return next;
}

export function newPost(): Post {
  const today = new Date();
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    slug: crypto.randomUUID().replace(/-/g, ""),
    status: "draft",
    title: "",
    subtitle: "",
    publishedAt: date,
    summary: "",
    image: "",
    tags: [],
    body: "\n",
  };
}
