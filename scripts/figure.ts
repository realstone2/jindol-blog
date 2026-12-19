#!/usr/bin/env tsx

/**
 * 피규어(SDUI) 도구
 *
 *   pnpm figure validate [파일...]   JSON 파일 또는 .mdx 안의 피규어 블록 검증
 *                                    (인자 없으면 스킬 예제 + content/posts·drafts 전체)
 *   pnpm figure docs                 schema.ts → 스킬 references/catalog.md 생성
 *
 * 스키마 검증 위에 "보기 좋은 그림" 규칙(lint)을 얹는다. lint는 경고만 낸다.
 */

import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { z } from "zod";
import {
  CATALOG,
  looksLikeFigure,
  parseFigure,
  type FigureNode,
  type FigureSpec,
} from "../app/figure/schema";

const ROOT = process.cwd();
const SKILL_DIR = join(ROOT, ".claude", "skills", "blog-figure");

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === "validate") return validate(args);
  if (command === "docs") return docs();
  console.error("사용법: pnpm figure <validate|docs> [파일...]");
  process.exit(1);
}

/* ───────── validate ───────── */

interface Block {
  file: string;
  label: string;
  source: string;
}

async function collectBlocks(files: string[]): Promise<Block[]> {
  const targets = files.length > 0 ? files : await defaultTargets();
  const blocks: Block[] = [];
  for (const file of targets) {
    const text = await readFile(file, "utf-8");
    const rel = relative(ROOT, file);
    if (file.endsWith(".json")) {
      blocks.push({ file: rel, label: rel, source: text });
      continue;
    }
    // .md/.mdx: ```json 블록 중 피규어만
    const fence = /```(?:json|figure)\n([\s\S]*?)```/g;
    for (const match of text.matchAll(fence)) {
      if (!looksLikeFigure(match[1])) continue;
      const line = text.slice(0, match.index).split("\n").length;
      blocks.push({ file: rel, label: `${rel}:${line}`, source: match[1] });
    }
  }
  return blocks;
}

async function defaultTargets(): Promise<string[]> {
  const out: string[] = [];
  const examples = join(SKILL_DIR, "examples");
  for (const name of await safeReaddir(examples)) {
    if (name.endsWith(".json")) out.push(join(examples, name));
  }
  for (const sub of ["posts/ko", "posts/en", "drafts"]) {
    const dir = join(ROOT, "content", sub);
    for (const name of await safeReaddir(dir)) {
      if (name.endsWith(".mdx")) out.push(join(dir, name));
    }
  }
  return out;
}

async function safeReaddir(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).sort();
  } catch {
    return [];
  }
}

async function validate(files: string[]) {
  const blocks = await collectBlocks(files);
  let errors = 0;
  let warnings = 0;

  for (const block of blocks) {
    const result = parseFigure(block.source);
    if (!result.ok) {
      errors++;
      console.log(`✘ ${block.label}\n${indent(result.error)}\n`);
      continue;
    }
    const issues = lint(result.spec);
    warnings += issues.length;
    console.log(issues.length ? `△ ${block.label}` : `✔ ${block.label}`);
    for (const issue of issues) console.log(indent(`경고: ${issue}`));
  }

  console.log(
    `\n피규어 ${blocks.length}개 · 오류 ${errors} · 경고 ${warnings}`,
  );
  if (errors > 0) process.exit(1);
}

function indent(text: string) {
  return text
    .split("\n")
    .map((line) => `   ${line}`)
    .join("\n");
}

/** 스키마로 못 잡는 "읽기 좋은 그림" 규칙. 고치는 방법까지 적는다. */
function lint(spec: FigureSpec): string[] {
  const issues: string[] = [];
  const nodes = flatten(spec.body);

  const callouts = nodes.filter((node) => node.type === "callout").length;
  if (callouts > 1) issues.push(`callout이 ${callouts}개 — 그림 하나에 경고는 1개만. 나머지는 캡션이나 본문으로 옮기세요.`);

  const dangerLayers = nodes
    .flatMap((node) => (node.type === "layers" || node.type === "steps" ? node.items : []))
    .filter((item) => item.tone).length;
  if (dangerLayers > 2) issues.push(`강조한 층/단계가 ${dangerLayers}개 — 2개 이하로 줄여야 강조가 보입니다.`);

  const depth = panelDepth(spec.body);
  if (depth > 2) issues.push(`panel 중첩 ${depth}단계 — 2단계까지만. 바깥 panel을 빼거나 columns로 나누세요.`);

  if (nodes.length > 40) issues.push(`노드 ${nodes.length}개 — 그림이 너무 큽니다. 두 그림으로 나누세요.`);

  if (!spec.caption) issues.push("caption이 없습니다 — 그림이 말하는 결론을 한두 문장으로 적으세요.");
  if (spec.title.length > 48) issues.push(`title이 ${spec.title.length}자 — 48자 이하로.`);

  for (const node of nodes) {
    if (node.type === "timeline" && node.axis) {
      const over = node.rows.flatMap((row) => row.bars).filter((bar) => bar.to > node.axis!.max);
      if (over.length) issues.push(`timeline 막대 ${over.length}개가 axis.max(${node.axis.max})를 넘습니다 — max를 늘리세요.`);
    }
    if (node.type === "bars") {
      const over = node.groups.flatMap((group) => group.values).filter((item) => item.value > node.max || item.value < node.min);
      if (over.length) issues.push(`bars 값 ${over.length}개가 min~max 범위를 벗어납니다.`);
    }
    if (node.type === "player") {
      const nodeIds = new Set(node.tree?.tiers.flatMap((tier) => tier.nodes.map((item) => item.id)) ?? []);
      for (const scenario of node.scenarios) {
        const late = [
          ...scenario.rows.flatMap((row) => row.bars).filter((bar) => bar.to > node.duration),
          ...scenario.narration.filter((line) => line.at > node.duration),
          ...(scenario.markers ?? []).filter((marker) => marker.at > node.duration),
        ];
        if (late.length) issues.push(`player 상황 "${scenario.id}": ${late.length}개 값이 duration(${node.duration})을 넘습니다.`);
        const ats = scenario.narration.map((line) => line.at);
        if (ats.some((at, i) => i > 0 && at < ats[i - 1])) issues.push(`player 상황 "${scenario.id}": narration은 at 오름차순으로 적으세요.`);
        if (node.tree) {
          const missing = [...Object.keys(scenario.known ?? {}), ...scenario.rows.flatMap((row) => (row.id ? [row.id] : []))].filter((id) => !nodeIds.has(id));
          if (missing.length) issues.push(`player 상황 "${scenario.id}": tree에 없는 id ${missing.join(", ")} — 오타인지 확인하세요.`);
        }
      }
      if (nodes.filter((child) => child.type === "player").length > 1) issues.push("player는 그림 하나에 1개만.");
    }
    if (node.type === "columns" && node.columns.length === 3 && node.columns.some((column) => flatten(column.body).some((child) => child.type === "timeline" || child.type === "bars"))) {
      issues.push("3열 columns 안에 차트가 있습니다 — 모바일에서 좁아지니 2열 이하로.");
    }
  }
  return issues;
}

function flatten(nodes: FigureNode[]): FigureNode[] {
  return nodes.flatMap((node) => {
    if (node.type === "panel") return [node, ...flatten(node.body)];
    if (node.type === "columns") return [node, ...node.columns.flatMap((column) => flatten(column.body))];
    if (node.type === "row") return [node, ...flatten(node.items)];
    return [node];
  });
}

function panelDepth(nodes: FigureNode[], depth = 0): number {
  return nodes.reduce((max, node) => {
    if (node.type === "panel") return Math.max(max, panelDepth(node.body, depth + 1));
    if (node.type === "columns") return Math.max(max, ...node.columns.map((column) => panelDepth(column.body, depth)));
    if (node.type === "row") return Math.max(max, panelDepth(node.items, depth));
    return Math.max(max, depth);
  }, depth);
}

/* ───────── docs ───────── */

async function docs() {
  const lines: string[] = [
    "# 피규어 컴포넌트 카탈로그",
    "",
    "> 자동 생성 파일 — `pnpm figure docs`. 손으로 고치지 말고 `app/figure/schema.ts`의 describe()를 고친다.",
    "",
    "공통: `Inline` 문자열은 `**굵게**`, `` `코드` ``, `{tone|강조}` 문법을 쓴다.",
    "",
  ];

  for (const [name, schema] of Object.entries(CATALOG)) {
    const json = z.toJSONSchema(schema, { unrepresentable: "any", cycles: "ref", reused: "inline" }) as JsonSchema;
    lines.push(`## \`${name}\``, "", json.description ?? "", "");
    lines.push("| 필드 | 타입 | 필수 | 설명 |", "| --- | --- | --- | --- |");
    const required = new Set(json.required ?? []);
    for (const [key, prop] of Object.entries(json.properties ?? {})) {
      if (key === "type") continue;
      lines.push(`| \`${key}\` | ${typeLabel(prop)} | ${required.has(key) ? "✔" : ""} | ${(prop.description ?? describeItems(prop)).replace(/\|/g, "\\|")} |`);
    }
    lines.push("");
  }

  const out = join(SKILL_DIR, "references", "catalog.md");
  await writeFile(out, lines.join("\n"), "utf-8");
  console.log(`✔ ${relative(ROOT, out)}`);
}

interface JsonSchema {
  type?: string | string[];
  description?: string;
  enum?: unknown[];
  const?: unknown;
  items?: JsonSchema;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  anyOf?: JsonSchema[];
  $ref?: string;
}

function typeLabel(schema: JsonSchema): string {
  if (schema.enum) return schema.enum.map((value) => `\`${value}\``).join(" \\| ");
  if (schema.anyOf) return schema.anyOf.map(typeLabel).join(" \\| ");
  if (schema.$ref) return "Node";
  if (schema.type === "array") {
    const item = schema.items ?? {};
    if (item.properties) return `{${Object.keys(item.properties).join(", ")}}[]`;
    return `${typeLabel(item)}[]`;
  }
  if (schema.properties) return `{${Object.keys(schema.properties).join(", ")}}`;
  return String(schema.type ?? "Node");
}

function describeItems(schema: JsonSchema): string {
  const props = schema.items?.properties ?? schema.properties;
  if (!props) return "";
  return Object.entries(props)
    .map(([key, prop]) => `${key}: ${prop.description ?? typeLabel(prop)}`)
    .join(" · ");
}

void main();
