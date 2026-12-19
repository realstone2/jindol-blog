import { createRoot, type Root } from "react-dom/client";
import type { PlayerNode } from "./schema";
import { PlayerView } from "./components/player";

/**
 * 정적 HTML 속 재생기를 브라우저에서 움직이게 붙인다.
 *
 * 스펙은 빌드 때 zod로 검증을 마쳤으므로 여기서는 다시 검증하지 않는다
 * (zod를 클라이언트 번들에 넣지 않기 위해). 정적 HTML은 hydration 표식 없이
 * renderToStaticMarkup으로 만들었기 때문에 hydrateRoot 대신 같은 화면을
 * createRoot로 새로 그린다 — 첫 상태가 같아 화면이 바뀌어 보이지 않는다.
 */
export function mountPlayer(host: HTMLElement): Root | undefined {
  const source = host.querySelector('script[type="application/json"]')?.textContent;
  const container = host.querySelector<HTMLElement>(".fig-player-root");
  if (!source || !container) return undefined;

  const root = createRoot(container);
  root.render(<PlayerView node={JSON.parse(source) as PlayerNode} />);
  host.dataset.state = "live";
  return root;
}
