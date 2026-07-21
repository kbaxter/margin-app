import type { ComputedArtifact, ComputedFormat, Directive, ResearchResult } from "./types";

const FORMAT_ALIASES: Record<string, ComputedFormat> = {
  research: "table",
  table: "table",
  chart: "chart",
  graph: "chart",
  diagram: "diagram",
  image: "image",
  graphic: "image",
  widget: "widget",
  interactive: "widget",
};

function directiveIntent(instruction: string) {
  const trimmed = instruction.trim();
  const [head = "", ...rest] = trimmed.split(/\s+/);
  const format = FORMAT_ALIASES[head.toLocaleLowerCase()] ?? "table";
  return {
    format,
    query: FORMAT_ALIASES[head.toLocaleLowerCase()] ? rest.join(" ").trim() || trimmed : trimmed,
  };
}

export function documentFileName(title: string) {
  const stem = title
    .trim()
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return `${stem || "untitled"}.md`;
}

export function renameMarkdownDocument(document: string, title: string) {
  const nextTitle = title.trim() || "Untitled";
  if (/^#\s+.+$/m.test(document)) {
    return document.replace(/^#\s+.+$/m, `# ${nextTitle}`);
  }
  return `# ${nextTitle}${document.length > 0 ? `\n\n${document}` : "\n\n"}`;
}

export function parseDirectives(document: string): Directive[] {
  const directives: Directive[] = [];
  let inFence = false;
  let offset = 0;

  for (const line of document.match(/.*(?:\n|$)/g) ?? []) {
    const content = line.endsWith("\n") ? line.slice(0, -1) : line;
    if (/^\s*```/.test(content)) {
      inFence = !inFence;
      offset += line.length;
      continue;
    }

    if (!inFence) {
      for (const match of content.matchAll(/(?<!\\)#\[([^\]\n]+)\]/g)) {
        const from = offset + (match.index ?? 0);
        directives.push({
          id: `directive-${from}-${match[1].slice(0, 24)}`,
          from,
          to: from + match[0].length,
          instruction: match[1],
          ...directiveIntent(match[1]),
          status: "ready",
        });
      }
    }

    offset += line.length;
  }

  return directives;
}

function sourceCaption(note: string, sources: ResearchResult["sources"]) {
  const escapeLinkLabel = (value: string) => value.replaceAll("\\", "\\\\").replaceAll("[", "\\[").replaceAll("]", "\\]").replaceAll("*", "\\*").replaceAll("_", "\\_");
  const joinAsProse = (items: string[]) => {
    if (items.length < 2) return items[0] ?? "";
    if (items.length === 2) return `${items[0]} and ${items[1]}`;
    return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
  };
  const sourceLinks = sources.map((source) => `[${escapeLinkLabel(source.title)}](${source.url})`);
  const cleanNote = note.trim().replace(/[.!]+$/, "");
  const attribution = joinAsProse(sourceLinks);
  return attribution ? `${cleanNote} — ${attribution}.` : `${cleanNote}.`;
}

export function researchToMarkdown(result: ResearchResult) {
  const escape = (value: string) => value.replaceAll("|", "\\|").replaceAll("\n", " ");
  const header = [result.unit, ...result.columns].map(escape);
  const separator = header.map((_, index) => index === 0 ? "---" : "---:");
  const rows = result.rows.map((row) => [row.label, ...row.values].map(escape));
  const table = [header, separator, ...rows].map((row) => `| ${row.join(" | ")} |`).join("\n");
  const caption = sourceCaption(result.note, result.sources);
  return `### ${result.title}\n\n${table}\n\n*${caption}*`;
}

export function artifactToMarkdown(result: ComputedArtifact, assetPath?: string, fallbackPath?: string) {
  if (result.kind === "table") return researchToMarkdown(result);
  const caption = sourceCaption(result.kind === "image" ? result.caption : result.note, result.sources);
  if (result.kind === "image") {
    const target = assetPath || result.imageUrl;
    return `### ${result.title}\n\n![${result.alt.replaceAll("]", "\\]")}](${target})\n\n*${caption}*`;
  }
  const target = assetPath ?? `assets/${result.title.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.svg`;
  const interactive = result.kind === "widget" && fallbackPath
    ? `\n\n[Open the interactive version](${fallbackPath})`
    : "";
  return `### ${result.title}\n\n![${result.title.replaceAll("]", "\\]")}](${target})${interactive}\n\n*${caption}*`;
}

export function replaceDirectiveWithArtifact(document: string, directive: Directive, result: ComputedArtifact, assetPath?: string, fallbackPath?: string) {
  const token = `#[${directive.instruction}]`;
  const expected = document.slice(directive.from, directive.to);
  const start = expected === token ? directive.from : document.indexOf(token);
  if (start === -1) return document;
  const before = document.slice(0, start);
  const after = document.slice(start + token.length);
  const leading = before.length > 0 && !before.endsWith("\n") ? "\n\n" : "";
  const trailing = after.length > 0 && !after.startsWith("\n") ? "\n\n" : "";
  return `${before}${leading}${artifactToMarkdown(result, assetPath, fallbackPath)}${trailing}${after}`;
}

export function replaceDirectiveWithResearch(document: string, directive: Directive, result: ResearchResult) {
  return replaceDirectiveWithArtifact(document, directive, { kind: "table", ...result });
}
