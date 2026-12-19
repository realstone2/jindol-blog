import { useEffect } from "react";

/**
 * 본문 피규어 중 재생기(player)만 브라우저에서 움직이게 붙인다.
 *
 * 다른 피규어는 정적 HTML 그대로라 JS가 없다. 재생기가 있는 글에서만
 * 재생기 코드를 동적 import로 불러온다(MermaidDiagrams와 같은 방식).
 */
export function FigurePlayers({ deps }: { deps: string }) {
  useEffect(() => {
    const hosts = Array.from(
      document.querySelectorAll<HTMLElement>("[data-fig-player]"),
    ).filter((host) => host.dataset.state !== "live");
    if (hosts.length === 0) return;

    let cancelled = false;
    const roots: { unmount: () => void }[] = [];

    void import("~/figure/player.client").then(({ mountPlayer }) => {
      if (cancelled) return;
      for (const host of hosts) {
        const root = mountPlayer(host);
        if (root) roots.push(root);
      }
    });

    return () => {
      cancelled = true;
      // 렌더 도중 unmount하면 React가 경고하므로 다음 틱에 정리한다
      queueMicrotask(() => roots.forEach((root) => root.unmount()));
    };
  }, [deps]);

  return null;
}
