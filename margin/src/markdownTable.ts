export type TableAlignment = "left" | "center" | "right" | null;

export interface MarkdownTable {
  from: number;
  to: number;
  rows: string[][];
  alignments: TableAlignment[];
  source: string;
}

interface SourceLine {
  from: number;
  to: number;
  text: string;
}

function sourceLines(source: string) {
  const lines: SourceLine[] = [];
  let from = 0;
  while (from <= source.length) {
    const newline = source.indexOf("\n", from);
    const to = newline === -1 ? source.length : newline;
    lines.push({ from, to, text: source.slice(from, to) });
    if (newline === -1) break;
    from = newline + 1;
  }
  return lines;
}

function isEscaped(value: string, index: number) {
  let slashes = 0;
  for (let cursor = index - 1; cursor >= 0 && value[cursor] === "\\"; cursor -= 1) slashes += 1;
  return slashes % 2 === 1;
}

function hasUnescapedPipe(value: string) {
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] === "|" && !isEscaped(value, index)) return true;
  }
  return false;
}

export function parseMarkdownTableRow(line: string) {
  let value = line.trim();
  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|") && !isEscaped(value, value.length - 1)) value = value.slice(0, -1);

  const cells: string[] = [];
  let cell = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === "|" && !isEscaped(value, index)) {
      cells.push(cell.trim().replaceAll("\\|", "|"));
      cell = "";
      continue;
    }
    cell += character;
  }
  cells.push(cell.trim().replaceAll("\\|", "|"));
  return cells;
}

function parseAlignment(cell: string): TableAlignment | undefined {
  const marker = cell.replaceAll(" ", "");
  if (!/^:?-{3,}:?$/.test(marker)) return undefined;
  if (marker.startsWith(":") && marker.endsWith(":")) return "center";
  if (marker.endsWith(":")) return "right";
  if (marker.startsWith(":")) return "left";
  return null;
}

function normalizeRows(rows: string[][], columnCount: number) {
  return rows.map((row) => Array.from({ length: columnCount }, (_, index) => row[index] ?? ""));
}

export function parseMarkdownTables(source: string) {
  const lines = sourceLines(source);
  const tables: MarkdownTable[] = [];
  let fence: "```" | "~~~" | null = null;

  for (let index = 0; index < lines.length - 1; index += 1) {
    const line = lines[index];
    const fenceMatch = line.text.match(/^\s*(```|~~~)/);
    if (fenceMatch) {
      const marker = fenceMatch[1] as "```" | "~~~";
      fence = fence === marker ? null : fence ?? marker;
      continue;
    }
    if (fence || !hasUnescapedPipe(line.text)) continue;

    const header = parseMarkdownTableRow(line.text);
    const separator = parseMarkdownTableRow(lines[index + 1].text);
    if (header.length === 0 || separator.length !== header.length) continue;
    const alignments = separator.map(parseAlignment);
    if (alignments.some((alignment) => alignment === undefined)) continue;

    const rows = [header];
    let lastLine = lines[index + 1];
    let cursor = index + 2;
    while (cursor < lines.length && lines[cursor].text.trim() && hasUnescapedPipe(lines[cursor].text)) {
      rows.push(parseMarkdownTableRow(lines[cursor].text));
      lastLine = lines[cursor];
      cursor += 1;
    }

    const from = line.from;
    const to = lastLine.to;
    tables.push({
      from,
      to,
      rows: normalizeRows(rows, header.length),
      alignments: alignments as TableAlignment[],
      source: source.slice(from, to),
    });
    index = cursor - 1;
  }

  return tables;
}

function escapeCell(value: string) {
  return value.replaceAll("\n", " ").replaceAll("|", "\\|").trim();
}

function alignmentMarker(alignment: TableAlignment) {
  if (alignment === "left") return ":---";
  if (alignment === "center") return ":---:";
  if (alignment === "right") return "---:";
  return "---";
}

export function serializeMarkdownTable(rows: string[][], alignments: TableAlignment[]) {
  const columnCount = Math.max(1, rows[0]?.length ?? alignments.length);
  const normalized = normalizeRows(rows.length > 0 ? rows : [[""]], columnCount);
  const row = (cells: string[]) => `| ${cells.map(escapeCell).join(" | ")} |`;
  const separator = row(Array.from({ length: columnCount }, (_, index) => alignmentMarker(alignments[index] ?? null)));
  return [row(normalized[0]), separator, ...normalized.slice(1).map(row)].join("\n");
}
