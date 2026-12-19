import { useEffect, useMemo, useRef, useState } from "react";
import { FigureView } from "~/figure/render";
import { parseFigure } from "~/figure/schema";
import type { GitHub } from "./github";
import { newJobId, startJob, watchJob, type FigureBlock, type JobProgress } from "./jobs";

const QUICK_EDITS = [
  "시간 순서가 보이게 애니메이션(player)으로 바꿔줘",
  "모바일에서도 읽기 쉽게 더 단순하게",
  "강조를 하나로 줄이고 캡션을 결론 한 문장으로",
];

/**
 * LLM 그림 요청 창. 요청은 GitHub Actions의 Claude Code(blog-figure 스킬)가 처리하고,
 * 스키마 검증을 통과한 JSON만 돌아온다. [적용]을 눌러야 본문에 들어간다.
 */
export function FigureDialog({
  github,
  postTitle,
  context,
  target,
  onApply,
  onClose,
}: {
  github: GitHub;
  postTitle: string;
  context: string;
  /** 고칠 그림. 없으면 새로 만들기 */
  target: FigureBlock | null;
  onApply: (json: string) => void;
  onClose: () => void;
}) {
  const [instruction, setInstruction] = useState("");
  const [progress, setProgress] = useState<JobProgress | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!progress || progress.phase === "done" || progress.phase === "failed") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [progress]);

  const current = useMemo(() => (target ? parseFigure(target.json) : null), [target]);

  const submit = async () => {
    const id = newJobId();
    const controller = new AbortController();
    abort.current = controller;
    setStartedAt(Date.now());
    setProgress({ phase: "saving" });
    try {
      await startJob(github, id, {
        instruction: instruction.trim(),
        currentSpec: target?.json,
        context,
        postTitle,
      });
      setProgress({ phase: "waiting" });
      await watchJob(github, id, setProgress, controller.signal);
    } catch (error) {
      setProgress({ phase: "failed", message: error instanceof Error ? error.message : String(error) });
    }
  };

  const running = progress && progress.phase !== "done" && progress.phase !== "failed";
  const result = progress?.phase === "done" ? progress.result : null;
  const parsed = result?.ok ? parseFigure(result.spec) : null;
  const elapsed = Math.round((now - startedAt) / 1000);
  const run = progress && "run" in progress ? progress.run : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#33291e]/40 p-4 sm:p-10">
      <div className="w-full max-w-[860px] rounded-3xl bg-page p-6 shadow-2xl sm:p-8">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-[20px] font-extrabold text-ink">
            ✨ {target ? "이 그림 고치기" : "새 그림 만들기"}
          </h2>
          <button type="button" onClick={onClose} className="h-9 rounded-full px-4 text-muted hover:bg-sub">
            닫기
          </button>
        </div>

        {current?.ok && !result && (
          <div className="mb-5 max-h-[360px] overflow-y-auto rounded-2xl border border-line-soft">
            <FigureView spec={current.spec} />
          </div>
        )}

        {!progress && (
          <>
            <textarea
              autoFocus
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && instruction.trim()) submit();
              }}
              rows={4}
              placeholder={
                target
                  ? "어떻게 고칠까요? 예) ③ 상황을 추가해서 CSS가 먼저 받는 모습을 보여줘"
                  : "무엇을 그릴까요? 예) modulepreload가 없을 때와 있을 때 요청이 언제 출발하는지 애니메이션으로"
              }
              className="w-full rounded-2xl border border-line-strong bg-cream p-4 text-[15px] leading-relaxed outline-none focus:border-wood"
            />
            {target && (
              <div className="mt-2 flex flex-wrap gap-2">
                {QUICK_EDITS.map((text) => (
                  <button
                    key={text}
                    type="button"
                    onClick={() => setInstruction(text)}
                    className="rounded-full border border-line-strong px-3 py-1.5 text-[13px] text-chip-text hover:bg-sub"
                  >
                    {text}
                  </button>
                ))}
              </div>
            )}
            <p className="mt-3 text-[13px] text-faint">
              커서가 있는 절의 본문을 맥락으로 함께 보냅니다. 보통 1~3분 걸립니다.
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={!instruction.trim()}
                onClick={submit}
                className="h-11 rounded-full bg-ink px-6 text-[15px] font-bold text-cream disabled:opacity-40"
              >
                요청하기 ⌘↵
              </button>
            </div>
          </>
        )}

        {running && (
          <div className="rounded-2xl bg-sub p-5">
            <Steps phase={progress.phase} />
            <p className="mt-3 text-[14px] text-muted">
              {elapsed}초 경과
              {run && (
                <>
                  {" · "}
                  <a href={run.html_url} target="_blank" rel="noreferrer" className="underline">
                    실행 로그 보기
                  </a>
                </>
              )}
            </p>
          </div>
        )}

        {progress?.phase === "failed" && (
          <div className="rounded-2xl border border-[#c2463b]/40 bg-cream p-5">
            <p className="font-bold text-[#c2463b]">{progress.message}</p>
            {progress.run && (
              <a href={progress.run.html_url} target="_blank" rel="noreferrer" className="text-[14px] underline">
                실행 로그 보기
              </a>
            )}
            <div className="mt-4">
              <button type="button" onClick={() => setProgress(null)} className="h-10 rounded-full bg-ink px-5 font-bold text-cream">
                다시 요청
              </button>
            </div>
          </div>
        )}

        {result && (
          <div>
            {result.notes && <p className="mb-4 text-[15px] leading-relaxed text-body">{result.notes}</p>}
            {parsed?.ok ? (
              <div className="rounded-2xl border border-line-soft">
                <FigureView spec={parsed.spec} />
              </div>
            ) : (
              <pre className="fig-error">{result.ok ? (parsed && !parsed.ok ? parsed.error : "") : result.error}</pre>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setProgress(null)} className="h-11 rounded-full px-5 text-[15px] text-muted hover:bg-sub">
                다시 요청
              </button>
              {result.ok && parsed?.ok && (
                <button
                  type="button"
                  onClick={() => onApply(result.spec)}
                  className="h-11 rounded-full bg-ink px-6 text-[15px] font-bold text-cream"
                >
                  {target ? "이 그림으로 바꾸기" : "본문에 넣기"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const STEPS: { phase: JobProgress["phase"]; label: string }[] = [
  { phase: "saving", label: "요청 저장" },
  { phase: "waiting", label: "작업 대기 (GitHub Actions)" },
  { phase: "running", label: "Claude가 그림 작성·검증 중" },
];

function Steps({ phase }: { phase: JobProgress["phase"] }) {
  const currentIndex = STEPS.findIndex((step) => step.phase === phase);
  return (
    <ol className="space-y-2">
      {STEPS.map((step, index) => (
        <li key={step.phase} className={`flex items-center gap-3 text-[15px] ${index > currentIndex ? "text-faint-3" : "text-ink"}`}>
          <span
            className={`grid size-6 place-items-center rounded-full text-[12px] font-bold ${
              index < currentIndex ? "bg-ink text-cream" : index === currentIndex ? "animate-pulse bg-highlight text-ink" : "bg-line"
            }`}
          >
            {index < currentIndex ? "✓" : index + 1}
          </span>
          {step.label}
        </li>
      ))}
    </ol>
  );
}
