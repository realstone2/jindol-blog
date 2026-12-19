import { REPO } from "./config";

/**
 * GitHub REST/GraphQL 최소 클라이언트.
 * 토큰은 사용자가 만든 fine-grained PAT(이 레포 Contents·Actions 쓰기)이며
 * 이 기기의 localStorage에만 저장된다.
 */

const API = "https://api.github.com";

export class GitHubError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export type FileChange =
  | { path: string; content: string }
  | { path: string; base64: string }
  | { path: string; delete: true };

export class GitHub {
  constructor(private readonly token: string) {}

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API}${path}`, {
      ...init,
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${this.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      throw new GitHubError(body.message ?? response.statusText, response.status);
    }
    return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
  }

  repo(path = "") {
    return `/repos/${REPO.owner}/${REPO.name}${path}`;
  }

  /** 토큰이 이 레포에 쓸 수 있는지 */
  async checkAccess(): Promise<{ login: string; canPush: boolean }> {
    const [user, repo] = await Promise.all([
      this.request<{ login: string }>("/user"),
      this.request<{ permissions?: { push?: boolean } }>(this.repo()),
    ]);
    return { login: user.login, canPush: Boolean(repo.permissions?.push) };
  }

  async graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    const result = await this.request<{ data: T; errors?: { message: string }[] }>("/graphql", {
      method: "POST",
      body: JSON.stringify({ query, variables }),
    });
    if (result.errors?.length) throw new GitHubError(result.errors[0].message, 400);
    return result.data;
  }

  /** 폴더 안 파일들의 이름·내용을 요청 한 번에 */
  async readDir(dir: string, ref: string = REPO.branch): Promise<{ name: string; text: string }[]> {
    const data = await this.graphql<{
      repository: { object: { entries: { name: string; object: { text: string | null } | null }[] } | null };
    }>(
      `query($owner:String!,$name:String!,$expr:String!){repository(owner:$owner,name:$name){object(expression:$expr){... on Tree{entries{name object{... on Blob{text}}}}}}}`,
      { owner: REPO.owner, name: REPO.name, expr: `${ref}:${dir}` },
    );
    return (data.repository.object?.entries ?? [])
      .filter((entry) => entry.object?.text != null)
      .map((entry) => ({ name: entry.name, text: entry.object!.text! }));
  }

  /** 파일 하나 (없으면 null) */
  async readFile(path: string, ref: string = REPO.branch): Promise<string | null> {
    try {
      const file = await this.request<{ content: string }>(
        `${this.repo(`/contents/${encodePath(path)}`)}?ref=${encodeURIComponent(ref)}`,
      );
      return decodeBase64(file.content);
    } catch (error) {
      if (error instanceof GitHubError && error.status === 404) return null;
      throw error;
    }
  }

  async branchHead(branch: string): Promise<string | null> {
    try {
      const ref = await this.request<{ object: { sha: string } }>(this.repo(`/git/ref/heads/${branch}`));
      return ref.object.sha;
    } catch (error) {
      if (error instanceof GitHubError && error.status === 404) return null;
      throw error;
    }
  }

  async ensureBranch(branch: string, from: string = REPO.branch): Promise<void> {
    if (await this.branchHead(branch)) return;
    const base = await this.branchHead(from);
    await this.request(this.repo("/git/refs"), {
      method: "POST",
      body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: base }),
    });
  }

  /**
   * 여러 파일 변경을 커밋 하나로 (Git Data API).
   * 그 사이 브랜치가 앞서 나가면 새 head 위에서 한 번 더 시도한다
   * — 바꾸는 파일만 덮어쓰므로 다른 변경은 지워지지 않는다.
   */
  async commit(changes: FileChange[], message: string, branch: string = REPO.branch): Promise<string> {
    for (let attempt = 0; ; attempt++) {
      const head = await this.branchHead(branch);
      if (!head) throw new GitHubError(`브랜치 ${branch}가 없습니다`, 404);
      const base = await this.request<{ tree: { sha: string } }>(this.repo(`/git/commits/${head}`));

      const tree = await Promise.all(
        changes.map(async (change) => {
          if ("delete" in change) return { path: change.path, mode: "100644", type: "blob", sha: null };
          if ("content" in change) return { path: change.path, mode: "100644", type: "blob", content: change.content };
          const blob = await this.request<{ sha: string }>(this.repo("/git/blobs"), {
            method: "POST",
            body: JSON.stringify({ content: change.base64, encoding: "base64" }),
          });
          return { path: change.path, mode: "100644", type: "blob", sha: blob.sha };
        }),
      );
      const newTree = await this.request<{ sha: string }>(this.repo("/git/trees"), {
        method: "POST",
        body: JSON.stringify({ base_tree: base.tree.sha, tree }),
      });
      const commit = await this.request<{ sha: string }>(this.repo("/git/commits"), {
        method: "POST",
        body: JSON.stringify({ message, tree: newTree.sha, parents: [head] }),
      });
      try {
        await this.request(this.repo(`/git/refs/heads/${branch}`), {
          method: "PATCH",
          body: JSON.stringify({ sha: commit.sha, force: false }),
        });
        return commit.sha;
      } catch (error) {
        if (attempt < 2 && error instanceof GitHubError && error.status === 422) continue;
        throw error;
      }
    }
  }

  async dispatchWorkflow(workflow: string, inputs: Record<string, string>): Promise<void> {
    await this.request(this.repo(`/actions/workflows/${workflow}/dispatches`), {
      method: "POST",
      body: JSON.stringify({ ref: REPO.branch, inputs }),
    });
  }

  async findRun(workflow: string, title: string): Promise<WorkflowRun | null> {
    const runs = await this.request<{ workflow_runs: WorkflowRun[] }>(
      `${this.repo(`/actions/workflows/${workflow}/runs`)}?event=workflow_dispatch&per_page=20`,
    );
    return runs.workflow_runs.find((run) => run.display_title === title) ?? null;
  }
}

export type WorkflowRun = {
  id: number;
  display_title: string;
  status: "queued" | "in_progress" | "completed" | "waiting" | "requested" | "pending";
  conclusion: "success" | "failure" | "cancelled" | "timed_out" | null;
  html_url: string;
};

function encodePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function decodeBase64(base64: string): string {
  const binary = atob(base64.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export async function fileToBase64(file: Blob): Promise<string> {
  const buffer = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < buffer.length; i += 0x8000) {
    binary += String.fromCharCode(...buffer.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
