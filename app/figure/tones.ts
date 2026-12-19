/**
 * tone 이름 목록. zod 없이 쓰이도록 schema.ts에서 분리했다
 * (클라이언트 번들에 들어가는 inline.tsx·재생기가 이 파일만 읽는다).
 */
export const TONES = [
  "neutral",
  "accent",
  "danger",
  "info",
  "success",
  "violet",
  "muted",
  "lavender",
] as const;
