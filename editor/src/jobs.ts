import { FIGURE_WORKFLOW, JOBS_BRANCH } from "./config";
import type { GitHub, WorkflowRun } from "./github";

/**
 * 그림 생성 요청 = GitHub Actions에서 Claude Code가 blog-figure 스킬로 처리하는 작업.
 *
 *   1. editor-jobs 브랜치에 jobs/<id>/request.json 커밋
 *   2. editor-figure.yml 워크플로를 job_id로 실행
 *   3. 워크플로가 JSON 작성 → pnpm figure validate 통과까지 고침 → zod 재검증
 *      → jobs/<id>/result.json 커밋
 *   4. 에디터는 실행 상태와 result.json을 몇 초마다 확인
 */

export type FigureRequest = {
  /** 무엇을 그릴지/어떻게 고칠지 */
  instruction: string;
  /** 고칠 때: 지금 그림 JSON */
  currentSpec?: string;
  /** 그림이 들어갈 절의 본문 (맥락) */
  context: string;
  postTitle: string;
};

export type FigureResult =
  | { ok: true; spec: string; notes: string }
  | { ok: false; error: string; notes?: string };

export type JobProgress =
  | { phase: "saving" }
  | { phase: "waiting" }
  | { phase: "running"; run: WorkflowRun }
  | { phase: "done"; result: FigureResult; run?: WorkflowRun }
  | { phase: "failed"; message: string; run?: WorkflowRun };

export function newJobId() {
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(2, 14);
  return `${stamp}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function startJob(github: GitHub, id: string, request: FigureRequest) {
  await github.ensureBranch(JOBS_BRANCH);
  await github.commit(
    [{ path: `jobs/${id}/request.json`, content: JSON.stringify(request, null, 2) }],
    `chore(editor): 그림 요청 ${id}`,
    JOBS_BRANCH,
  );
  await github.dispatchWorkflow(FIGURE_WORKFLOW, { job_id: id });
}

/** 결과가 나오거나 실패할 때까지 progress를 알린다. signal로 중단 */
export async function watchJob(
  github: GitHub,
  id: string,
  onProgress: (progress: JobProgress) => void,
  signal: AbortSignal,
): Promise<void> {
  const title = `figure ${id}`;
  let run: WorkflowRun | undefined;
  const started = Date.now();

  while (!signal.aborted) {
    const text = await github.readFile(`jobs/${id}/result.json`, JOBS_BRANCH).catch(() => null);
    if (text) {
      onProgress({ phase: "done", result: JSON.parse(text) as FigureResult, run });
      return;
    }
    run = (await github.findRun(FIGURE_WORKFLOW, title).catch(() => null)) ?? run;
    if (run?.status === "completed") {
      // 결과 커밋이 막 올라가는 중일 수 있어 한 번 더 확인
      const late = await github.readFile(`jobs/${id}/result.json`, JOBS_BRANCH).catch(() => null);
      if (late) {
        onProgress({ phase: "done", result: JSON.parse(late) as FigureResult, run });
      } else {
        onProgress({ phase: "failed", message: `워크플로가 ${run.conclusion ?? "끝났"}지만 결과가 없습니다.`, run });
      }
      return;
    }
    if (!run && Date.now() - started > 120_000) {
      onProgress({
        phase: "failed",
        message: "2분이 지나도 워크플로가 시작되지 않았습니다. 레포 Actions 설정을 확인하세요.",
      });
      return;
    }
    onProgress(run ? { phase: "running", run } : { phase: "waiting" });
    await sleep(4000, signal);
  }
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/* ───────── 본문 속 그림 블록 찾기 ───────── */

export type FigureBlock = { from: number; to: number; json: string; index: number };

const FENCE = /```(?:json|figure)\n(\{\s*"type"\s*:\s*"figure"[\s\S]*?)\n```/g;

export function findFigures(body: string): FigureBlock[] {
  return [...body.matchAll(FENCE)].map((match, index) => ({
    from: match.index!,
    to: match.index! + match[0].length,
    json: match[1],
    index,
  }));
}

export function figureAt(body: string, offset: number): FigureBlock | null {
  return findFigures(body).find((block) => offset >= block.from && offset <= block.to) ?? null;
}

export function fence(json: string) {
  return "```json\n" + json.trim() + "\n```";
}

/** 커서가 있는 절(직전 ## 제목부터 다음 ## 제목까지)의 본문 — 그림 맥락으로 보낸다 */
export function sectionAt(body: string, offset: number): string {
  const headings = [...body.matchAll(/^#{2,3} .*$/gm)].map((match) => match.index!);
  const start = Math.max(0, ...headings.filter((index) => index <= offset));
  const end = Math.min(body.length, ...headings.filter((index) => index > offset));
  return body.slice(start, end).replace(FENCE, "[그림]").slice(0, 6000);
}
