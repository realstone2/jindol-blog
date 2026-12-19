import { useEffect, useState } from "react";
import { navigate } from "./app";
import type { GitHub } from "./github";
import { listPosts, type Post } from "./posts";

export function PostListPage({ github, onLogout }: { github: GitHub; onLogout: () => void }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listPosts(github).then(setPosts, (cause: Error) => setError(cause.message));
  }, [github]);

  return (
    <main className="mx-auto max-w-[760px] px-6 py-12">
      <header className="mb-8 flex items-center justify-between gap-4">
        <div>
          <div className="text-[13px] font-bold tracking-[0.18em] text-wood-soft">JINDOL EDITOR</div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-ink">글</h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onLogout} className="h-10 rounded-full px-4 text-[14px] text-muted hover:bg-sub">
            로그아웃
          </button>
          <button
            type="button"
            onClick={() => navigate("/new")}
            className="h-10 rounded-full bg-ink px-5 text-[14px] font-bold text-cream"
          >
            + 새 글
          </button>
        </div>
      </header>

      {error && <p className="font-bold text-[#c2463b]">{error}</p>}
      {!posts && !error && <p className="text-muted">불러오는 중…</p>}

      <ul className="space-y-2">
        {posts?.map((post) => (
          <li key={`${post.status}/${post.slug}`}>
            <button
              type="button"
              onClick={() => navigate(`/edit/${post.status}/${post.slug}`)}
              className="flex w-full items-center gap-3 rounded-2xl border border-line-soft bg-cream px-5 py-4 text-left hover:border-wood-soft"
            >
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
                  post.status === "draft" ? "bg-highlight/40 text-wood-strong" : "bg-sub text-muted"
                }`}
              >
                {post.status === "draft" ? "초안" : "발행"}
              </span>
              <span className="min-w-0 flex-1 truncate text-[16px] font-bold text-ink">
                {post.title || "(제목 없음)"}
              </span>
              <span className="shrink-0 font-mono text-[13px] text-faint">{post.publishedAt}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
