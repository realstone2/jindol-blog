import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CodeMirror, { EditorView, type ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { navigate } from "./app";
import { PATHS, REPO } from "./config";
import { FigureDialog } from "./figure-dialog";
import { fileToBase64, type GitHub } from "./github";
import { fence, figureAt, findFigures, sectionAt, type FigureBlock } from "./jobs";
import { loadPost, moveTo, newPost, savePost, serializePost, type Post } from "./posts";
import { Preview } from "./preview";

type SaveState = "idle" | "saving" | "saved" | "error";

const backupKey = (slug: string) => `jindol-editor-backup:${slug}`;

export function EditorPage({ github, slug, status }: { github: GitHub; slug?: string; status?: Post["status"] }) {
  const [post, setPost] = useState<Post | null>(slug ? null : newPost);
  const [saved, setSaved] = useState<string>(() => (slug ? "" : serializePost(newPost())));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [backup, setBackup] = useState<Post | null>(null);
  const [dialog, setDialog] = useState<{ target: FigureBlock | null; context: string; at: number } | null>(null);
  const isMobile = useIsMobile();
  const [view, setView] = useState<"split" | "write" | "preview">(() => (isMobileNow() ? "write" : "split"));
  const editor = useRef<ReactCodeMirrorRef>(null);

  useEffect(() => {
    if (isMobile && view === "split") setView("write");
  }, [isMobile, view]);

  /* 불러오기 + 저장 안 된 변경(백업) 확인 */
  useEffect(() => {
    if (!slug || !status) return;
    loadPost(github, slug, status).then(
      (loaded) => {
        if (!loaded) return setError("글을 찾지 못했습니다.");
        setPost(loaded);
        setSaved(serializePost(loaded));
        const raw = localStorage.getItem(backupKey(slug));
        if (raw) {
          const local = JSON.parse(raw) as Post;
          if (serializePost(local) !== serializePost(loaded)) setBackup(local);
        }
      },
      (cause: Error) => setError(cause.message),
    );
  }, [github, slug, status]);

  const dirty = post !== null && serializePost(post) !== saved;

  /* 입력할 때마다 이 기기에 백업 (저장 전 탭을 닫아도 살아남게) */
  useEffect(() => {
    if (post && dirty) localStorage.setItem(backupKey(post.slug), JSON.stringify(post));
  }, [post, dirty]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = useCallback((patch: Partial<Post>) => setPost((prev) => (prev ? { ...prev, ...patch } : prev)), []);

  const save = useCallback(async () => {
    if (!post) return;
    setSaveState("saving");
    try {
      await savePost(github, post);
      setSaved(serializePost(post));
      localStorage.removeItem(backupKey(post.slug));
      setSaveState("saved");
      if (!slug) navigate(`/edit/${post.status}/${post.slug}`);
    } catch (cause) {
      setSaveState("error");
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [github, post, slug]);

  const togglePublish = async () => {
    if (!post) return;
    const next = post.status === "draft" ? "published" : "draft";
    const message =
      next === "published"
        ? "발행하면 main에 들어가고 몇 분 뒤 블로그에 공개됩니다. 발행할까요?"
        : "블로그에서 내리고 초안으로 돌릴까요?";
    if (!window.confirm(message)) return;
    setSaveState("saving");
    try {
      const moved = await moveTo(github, post, next);
      localStorage.removeItem(backupKey(post.slug));
      setSaved(serializePost(moved));
      setPost(moved);
      setSaveState("saved");
      navigate(`/edit/${moved.status}/${moved.slug}`);
    } catch (cause) {
      setSaveState("error");
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "s") {
        event.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  /* 그림 요청 창 열기: 커서가 그림 안이면 고치기, 아니면 새로 만들기 */
  const openFigureDialog = (target?: FigureBlock | null) => {
    if (!post) return;
    const cursor = editor.current?.view?.state.selection.main.head ?? post.body.length;
    const block = target === undefined ? figureAt(post.body, cursor) : target;
    const at = block ? block.from : cursor;
    setDialog({ target: block, context: sectionAt(post.body, at), at });
  };

  const applyFigure = (json: string) => {
    if (!post || !dialog) return;
    const block = fence(json);
    const body = dialog.target
      ? post.body.slice(0, dialog.target.from) + block + post.body.slice(dialog.target.to)
      : insertBlock(post.body, dialog.at, block);
    update({ body });
    setDialog(null);
  };

  /* 이미지 붙여넣기·끌어 놓기 → 레포 public/images에 커밋하고 링크 삽입 */
  const imageHandlers = useMemo(
    () =>
      EditorView.domEventHandlers({
        paste: (event, editorView) => uploadImages(event.clipboardData?.files, editorView),
        drop: (event, editorView) => uploadImages(event.dataTransfer?.files, editorView),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [post?.slug],
  );

  function uploadImages(files: FileList | undefined, editorView: EditorView): boolean {
    const images = Array.from(files ?? []).filter((file) => file.type.startsWith("image/"));
    if (!images.length || !post) return false;
    const at = editorView.state.selection.main.head;
    void (async () => {
      setSaveState("saving");
      try {
        const links: string[] = [];
        for (const file of images) {
          const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "png";
          const name = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
          const path = `${PATHS.images}/${post.slug}/${name}`;
          await github.commit([{ path, base64: await fileToBase64(file) }], `chore(editor): 이미지 추가 ${name}`);
          links.push(`![](${path.replace(/^public/, "")})`);
        }
        editorView.dispatch({ changes: { from: at, insert: `\n${links.join("\n")}\n` } });
        setSaveState("idle");
      } catch (cause) {
        setSaveState("error");
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    })();
    return true;
  }

  if (error && !post) return <p className="p-10 font-bold text-[#c2463b]">{error}</p>;
  if (!post) return <p className="p-10 text-muted">불러오는 중…</p>;

  const cursorInFigure = (() => {
    const head = editor.current?.view?.state.selection.main.head;
    return head !== undefined && figureAt(post.body, head) !== null;
  })();

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-page-alt px-4 py-2.5">
        <button type="button" onClick={() => navigate("/")} className="h-9 rounded-full px-3 text-[14px] text-muted hover:bg-sub">
          ← 글 목록
        </button>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold ${
            post.status === "draft" ? "bg-highlight/40 text-wood-strong" : "bg-sub text-muted"
          }`}
        >
          {post.status === "draft" ? "초안" : "발행됨"}
        </span>
        <span className="text-[13px] text-faint">
          {saveState === "saving" ? "저장 중…" : dirty ? "저장 안 된 변경 있음" : saveState === "saved" ? "저장됨" : ""}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-sub p-0.5 text-[13px]">
            {(isMobile ? (["write", "preview"] as const) : (["write", "split", "preview"] as const)).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`h-8 rounded-full px-3 ${view === mode ? "bg-cream font-bold text-ink shadow-sm" : "text-muted"}`}
              >
                {{ write: "쓰기", split: "나란히", preview: "미리보기" }[mode]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => openFigureDialog()}
            className="h-9 rounded-full border border-wood-soft px-4 text-[14px] font-bold text-wood-strong hover:bg-sub"
          >
            ✨ {isMobile ? "그림" : cursorInFigure ? "이 그림 고치기" : "그림 만들기"}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saveState === "saving"}
            className="h-9 rounded-full bg-ink px-4 text-[14px] font-bold text-cream disabled:opacity-40"
          >
            {isMobile ? "저장" : "저장 ⌘S"}
          </button>
          {slug && (
            <button
              type="button"
              onClick={togglePublish}
              disabled={saveState === "saving"}
              className="h-9 rounded-full border border-line-strong px-4 text-[14px] text-body hover:bg-sub"
            >
              {post.status === "draft" ? "발행" : "발행 취소"}
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="flex items-center gap-3 bg-[#c2463b] px-4 py-2 text-[14px] text-white">
          {error}
          <button type="button" className="ml-auto underline" onClick={() => setError(null)}>
            닫기
          </button>
        </div>
      )}
      {backup && (
        <div className="flex items-center gap-3 bg-highlight/40 px-4 py-2 text-[14px] text-ink">
          이 기기에 저장하지 않은 변경이 남아 있습니다.
          <button type="button" className="font-bold underline" onClick={() => { setPost(backup); setBackup(null); }}>
            불러오기
          </button>
          <button
            type="button"
            className="underline"
            onClick={() => {
              localStorage.removeItem(backupKey(post.slug));
              setBackup(null);
            }}
          >
            버리기
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {view !== "preview" && (
          <section
            className={`flex min-h-0 flex-col ${view === "split" ? "w-1/2 border-r border-line" : "w-full"} ${
              isMobile ? "overflow-y-auto" : ""
            }`}
          >
            <MetaFields post={post} onChange={update} />
            <div className={`ed-code ${isMobile ? "" : "min-h-0 flex-1 overflow-hidden"}`}>
              <CodeMirror
                ref={editor}
                value={post.body}
                height={isMobile ? "auto" : "100%"}
                minHeight={isMobile ? "60vh" : undefined}
                basicSetup={{ foldGutter: false, highlightActiveLineGutter: true }}
                extensions={[markdown(), EditorView.lineWrapping, imageHandlers]}
                onChange={(body) => update({ body })}
                placeholder="마크다운으로 쓰세요. 그림은 ✨ 버튼으로 요청합니다."
              />
            </div>
          </section>
        )}
        {view !== "write" && (
          <section className={`min-h-0 overflow-y-auto ${view === "split" ? "w-1/2" : "w-full"}`}>
            <Preview
              title={post.title}
              subtitle={post.subtitle}
              body={post.body}
              onFigureClick={(index) => {
                const block = findFigures(post.body)[index];
                if (!block) return;
                editor.current?.view?.dispatch({ selection: { anchor: block.from }, scrollIntoView: true });
                openFigureDialog(block);
              }}
            />
          </section>
        )}
      </div>

      {dialog && (
        <FigureDialog
          github={github}
          postTitle={post.title}
          context={dialog.context}
          target={dialog.target}
          onApply={applyFigure}
          onClose={() => setDialog(null)}
        />
      )}

      <footer className="shrink-0 border-t border-line bg-page-alt px-4 py-1.5 text-[12px] text-faint">
        {REPO.owner}/{REPO.name} · {post.status === "draft" ? PATHS.drafts : PATHS.published}/{post.slug}.mdx
      </footer>
    </div>
  );
}

function MetaFields({ post, onChange }: { post: Post; onChange: (patch: Partial<Post>) => void }) {
  return (
    <div className="shrink-0 space-y-2 border-b border-line px-5 py-4">
      <input
        value={post.title}
        onChange={(event) => onChange({ title: event.target.value })}
        placeholder="제목"
        className="w-full bg-transparent text-[22px] font-extrabold tracking-[-0.02em] text-ink outline-none placeholder:text-faint-3"
      />
      <input
        value={post.subtitle}
        onChange={(event) => onChange({ subtitle: event.target.value })}
        placeholder="부제목 (선택, 제목 아래 한 줄)"
        className="w-full bg-transparent text-[15px] font-semibold text-body outline-none placeholder:text-faint-3"
      />
      <div className="flex flex-wrap gap-2 text-[13px]">
        <input
          type="date"
          value={post.publishedAt}
          onChange={(event) => onChange({ publishedAt: event.target.value })}
          className="h-8 rounded-lg border border-line-soft bg-cream px-2 text-body"
        />
        <input
          value={post.tags.join(", ")}
          onChange={(event) =>
            onChange({ tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) })
          }
          placeholder="태그 (쉼표로 구분)"
          className="h-8 min-w-[180px] flex-1 rounded-lg border border-line-soft bg-cream px-2 text-body"
        />
      </div>
      <input
        value={post.summary}
        onChange={(event) => onChange({ summary: event.target.value })}
        placeholder="요약 (목록·검색에 보이는 한 줄, 비우면 본문 앞부분)"
        className="h-8 w-full rounded-lg border border-line-soft bg-cream px-2 text-[13px] text-body"
      />
    </div>
  );
}

/**
 * 좁은 화면: 나란히 보기 대신 쓰기/미리보기 전환, 에디터는 내용만큼 늘어나고
 * 바깥 영역이 통째로 스크롤된다 (모바일 브라우저는 안쪽 스크롤 상자를 다루기 어렵다).
 */
const MOBILE_QUERY = "(max-width: 767px)";
const isMobileNow = () => window.matchMedia(MOBILE_QUERY).matches;

function useIsMobile() {
  const [mobile, setMobile] = useState(isMobileNow);
  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setMobile(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return mobile;
}

/** 커서가 있는 줄이 끝난 뒤 빈 줄을 두고 블록을 넣는다 */
function insertBlock(body: string, at: number, block: string) {
  const lineEnd = body.indexOf("\n", at);
  const index = lineEnd === -1 ? body.length : lineEnd;
  return `${body.slice(0, index)}\n\n${block}\n${body.slice(index)}`;
}
