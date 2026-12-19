import { useState } from "react";
import { GitHub } from "./github";
import { REPO } from "./config";

const TOKEN_URL =
  "https://github.com/settings/personal-access-tokens/new?" +
  new URLSearchParams({
    name: "jindol-editor",
    description: "진돌 블로그 에디터 (글 저장·그림 생성)",
    target_name: REPO.owner,
    expires_in: "90",
    contents: "write",
    actions: "write",
  }).toString();

/** 로그인 = 이 레포에 쓸 수 있는 GitHub 토큰. 서버가 없으니 토큰은 이 기기에만 저장된다. */
export function LoginPage({ onLogin }: { onLogin: (token: string) => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const submit = async () => {
    setChecking(true);
    setError(null);
    try {
      const access = await new GitHub(value.trim()).checkAccess();
      if (!access.canPush) throw new Error(`${access.login} 계정은 ${REPO.owner}/${REPO.name}에 쓸 수 없습니다.`);
      onLogin(value.trim());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setChecking(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-full max-w-[460px] flex-col justify-center px-6 py-16">
      <div className="mb-2 text-[13px] font-bold tracking-[0.18em] text-wood-soft">JINDOL EDITOR</div>
      <h1 className="mb-3 text-[28px] font-extrabold tracking-[-0.03em] text-ink">블로그 에디터</h1>
      <p className="mb-8 text-[15px] leading-relaxed text-muted">
        글은 <b>{REPO.owner}/{REPO.name}</b> 레포에 바로 저장됩니다. 이 레포에 쓸 수 있는 GitHub 토큰으로 로그인하세요.
        토큰은 이 기기 브라우저에만 저장됩니다.
      </p>
      <ol className="mb-6 list-decimal space-y-1.5 pl-5 text-[14px] text-body">
        <li>
          <a className="font-bold text-wood-strong underline" href={TOKEN_URL} target="_blank" rel="noreferrer">
            토큰 만들기 페이지
          </a>
          에서 저장소를 <b>{REPO.name}</b>로 고릅니다.
        </li>
        <li>
          권한에서 <b>Contents</b>와 <b>Actions</b>를 <b>Read and write</b>로 둡니다.
        </li>
        <li>만든 토큰을 아래에 붙여 넣습니다.</li>
      </ol>
      <input
        type="password"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && value && submit()}
        placeholder="github_pat_…"
        className="mb-3 h-12 rounded-xl border border-line-strong bg-cream px-4 font-mono text-[14px] outline-none focus:border-wood"
      />
      <button
        type="button"
        disabled={!value || checking}
        onClick={submit}
        className="h-12 rounded-xl bg-ink text-[15px] font-bold text-cream disabled:opacity-40"
      >
        {checking ? "확인 중…" : "로그인"}
      </button>
      {error && <p className="mt-3 text-[14px] font-bold text-[#c2463b]">{error}</p>}
    </main>
  );
}
