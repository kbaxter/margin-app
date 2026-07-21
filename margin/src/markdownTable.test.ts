import assert from "node:assert/strict";
import test from "node:test";
import { parseMarkdownTableRow, parseMarkdownTables, serializeMarkdownTable } from "./markdownTable";

test("parses a GFM table with alignment and source offsets", () => {
  const document = "Before\n\n| Name | Value | Note |\n| :--- | ---: | :---: |\n| A | 42 | yes |\n\nAfter";
  const [table] = parseMarkdownTables(document);
  assert.equal(document.slice(table.from, table.to), table.source);
  assert.deepEqual(table.alignments, ["left", "right", "center"]);
  assert.deepEqual(table.rows, [["Name", "Value", "Note"], ["A", "42", "yes"]]);
});

test("ignores tables inside fenced code blocks", () => {
  const document = "```md\n| A | B |\n| --- | --- |\n| 1 | 2 |\n```";
  assert.deepEqual(parseMarkdownTables(document), []);
});

test("preserves escaped pipes inside cells", () => {
  assert.deepEqual(parseMarkdownTableRow("| A \\| B | 42 |"), ["A | B", "42"]);
  assert.match(serializeMarkdownTable([["A | B", "42"]], [null, "right"]), /A \\\| B/);
});

test("serializes edited tables as portable Markdown", () => {
  const markdown = serializeMarkdownTable(
    [["Product", "Revenue"], ["Services", "109,158"]],
    ["left", "right"],
  );
  assert.equal(markdown, "| Product | Revenue |\n| :--- | ---: |\n| Services | 109,158 |");
});
