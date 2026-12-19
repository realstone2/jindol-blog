import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

/**
 * 블로그 글쓰기 에디터 (정적 SPA, GitHub Pages에 배포)
 *
 * 블로그의 app/ 코드(그림 스키마·렌더러·마크다운 파이프라인·스타일)를
 * ~ 별칭으로 그대로 가져다 써서, 미리보기가 실제 글과 같게 보인다.
 */
const app = fileURLToPath(new URL("../app", import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: process.env.EDITOR_BASE ?? "/",
  plugins: [tailwindcss()],
  resolve: {
    alias: { "~": app },
    dedupe: ["react", "react-dom"],
  },
  build: { outDir: "dist", emptyOutDir: true },
  server: { port: 5300 },
});
