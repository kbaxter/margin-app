import assert from "node:assert/strict";
import test from "node:test";
import { applyEditorialTask, artifactToMarkdown, documentFileName, extractDocumentSources, parseDirectives, removeDirective, renameMarkdownDocument, replaceDirectiveWithResearch, researchToMarkdown } from "./document";
import { chartToSvg, diagramToSvg, materializeArtifact, widgetToHtml, widgetValue } from "./artifacts";
import type { ChartResult, DiagramResult, WidgetResult } from "./types";

const compactResearch = {
  title: "A compact result",
  unit: "USD millions",
  columns: ["FY2025"],
  rows: [{ label: "A | B", values: ["42"] }],
  note: "Primary-source values.",
  sources: [{ title: "Annual report", url: "https://example.com/report", locator: "page 4" }],
};

test("parses complete directives and preserves source offsets", () => {
  const document = "Lead\n\n#[research the claim]\nTail";
  const [directive] = parseDirectives(document);
  assert.equal(directive.instruction, "research the claim");
  assert.equal(directive.format, "table");
  assert.equal(directive.query, "the claim");
  assert.equal(document.slice(directive.from, directive.to), "#[research the claim]");
});

test("parses explicit computed formats without changing the writer's request", () => {
  const directives = parseDirectives("#[chart revenue by year]\n#[diagram product flywheel]\n#[image Generate a quiet illustration]\n#[widget compare costs]");
  assert.deepEqual(directives.map(({ format, query }) => ({ format, query })), [
    { format: "chart", query: "revenue by year" },
    { format: "diagram", query: "product flywheel" },
    { format: "image", query: "Generate a quiet illustration" },
    { format: "widget", query: "compare costs" },
  ]);
});

test("treats an untyped directive as an editorial task anchored to its paragraph", () => {
  const document = "Lead\n\nThis claim needs support. #[for this paragraph, add a citation]\n\nTail";
  const [directive] = parseDirectives(document);
  assert.equal(directive.format, "edit");
  assert.equal(directive.query, "for this paragraph, add a citation");
  assert.equal(directive.target, "This claim needs support.");
});

test("anchors a standalone editorial directive to the preceding paragraph", () => {
  const document = "Lead\n\nThis paragraph is too long.\n\n#[tighten the preceding paragraph]\n\nTail";
  const [directive] = parseDirectives(document);
  assert.equal(directive.target, "This paragraph is too long.");
});

test("applies or discards an editorial task without leaving its directive behind", () => {
  const document = "Lead\n\nThis claim needs support. #[add a citation]\n\nTail";
  const [directive] = parseDirectives(document);
  const applied = applyEditorialTask(document, directive, {
    kind: "edit",
    title: "Add the source",
    summary: "Adds an inline citation.",
    before: "This claim needs support.",
    after: "This claim needs support ([Source](https://example.com)).",
    sources: [{ title: "Source", url: "https://example.com", locator: null }],
  });
  assert.match(applied, /support \(\[Source\]/);
  assert.doesNotMatch(applied, /#\[/);
  assert.equal(removeDirective(document, directive), "Lead\n\nThis claim needs support.\n\nTail");
});

test("applies a standalone task to the preceding paragraph and removes the task block", () => {
  const document = "Lead\n\nThis claim needs support.\n\n#[add a citation]\n\nTail";
  const [directive] = parseDirectives(document);
  const applied = applyEditorialTask(document, directive, {
    kind: "edit",
    title: "Add the source",
    summary: "Adds an inline citation.",
    before: "This claim needs support.",
    after: "This claim needs support ([Source](https://example.com)).",
    sources: [{ title: "Source", url: "https://example.com", locator: null }],
  });
  assert.equal(applied, "Lead\n\nThis claim needs support ([Source](https://example.com)).\n\nTail");
  assert.equal(removeDirective(document, directive), "Lead\n\nThis claim needs support.\n\nTail");
});

test("ignores escaped, incomplete, and fenced directives", () => {
  const document = [
    "\\#[escaped]",
    "#[incomplete",
    "```md",
    "#[inside code]",
    "```",
    "#[connect this]",
  ].join("\n");
  const directives = parseDirectives(document);
  assert.deepEqual(directives.map((directive) => directive.instruction), ["connect this"]);
});

test("discovers unique external Markdown links already present in a draft", () => {
  const sources = extractDocumentSources([
    "A [primary source](https://example.com/report) supports the claim.",
    "The [same source](https://example.com/report) appears twice.",
    "![An image](https://example.com/image.png)",
    "[Local asset](assets/chart.svg)",
    "```md",
    "[Code sample](https://example.com/not-a-source)",
    "```",
  ].join("\n"));
  assert.deepEqual(sources.map(({ title, url, documentLinked }) => ({ title, url, documentLinked })), [{
    title: "primary source",
    url: "https://example.com/report",
    documentLinked: true,
  }]);
});

test("freezes research into portable Markdown", () => {
  const markdown = researchToMarkdown(compactResearch);
  assert.match(markdown, /\| A \\\| B \| 42 \|/);
  assert.match(markdown, /\*Primary-source values — \[Annual report\]\(https:\/\/example\.com\/report\)\.\*/);
  assert.doesNotMatch(markdown, /\nSources:/);
});

test("writes multiple research sources as an intentional linked caption", () => {
  const markdown = researchToMarkdown({
    ...compactResearch,
    sources: [
      { title: "2025 report", url: "https://example.com/2025", locator: "page 4" },
      { title: "2024 report", url: "https://example.com/2024", locator: "page 4" },
      { title: "2023 report", url: "https://example.com/2023", locator: "page 4" },
    ],
  });
  assert.match(markdown, /\[2025 report\].*, \[2024 report\].*, and \[2023 report\]/);
  assert.doesNotMatch(markdown, /\n\d+\. \[/);
});

test("replaces a directive in place with durable research", () => {
  const document = "Lead\n\n#[research the claim]\n\nTail";
  const [directive] = parseDirectives(document);
  const next = replaceDirectiveWithResearch(document, directive, compactResearch);
  assert.doesNotMatch(next, /#\[/);
  assert.match(next, /Lead\n\n### A compact result/);
  assert.match(next, /\*Primary-source values — \[Annual report\]\(https:\/\/example\.com\/report\)\.\*\n\nTail$/);
});

test("serializes computed media as portable Markdown references", () => {
  const markdown = artifactToMarkdown({
    kind: "chart",
    title: "A measured rise",
    chartType: "line",
    unit: "millions",
    categories: ["2024", "2025"],
    series: [{ name: "Revenue", values: [10, 12] }],
    note: "Reported revenue.",
    sources: compactResearch.sources,
  }, "assets/a-measured-rise.svg");
  assert.match(markdown, /!\[A measured rise\]\(assets\/a-measured-rise\.svg\)/);
  assert.match(markdown, /\[Annual report\]\(https:\/\/example\.com\/report\)/);
});

test("materializes charts with a visual and editable data", () => {
  const artifact = {
    kind: "chart" as const,
    title: "A measured rise",
    chartType: "line" as const,
    unit: "millions",
    categories: ["2024", "2025"],
    series: [{ name: "Revenue", values: [10, 12] }],
    note: "Reported revenue.",
    sources: compactResearch.sources,
  };
  const materialized = materializeArtifact(artifact);
  assert.match(materialized.primaryPath ?? "", /^assets\/a-measured-rise-.+\.svg$/);
  assert.equal(materialized.assets.length, 2);
  assert.match(materialized.assets[0].content, /<svg/);
  assert.match(materialized.assets[1].content, /"categories"/);
});

test("keeps chart legends clear of long titles and wraps long footers", () => {
  const chart: ChartResult = {
    kind: "chart",
    title: "Apple annual net sales by category, fiscal 2023–2025",
    chartType: "line",
    unit: "USD billions",
    categories: ["Fiscal 2023", "Fiscal 2024", "Fiscal 2025"],
    series: [
      { name: "iPhone", values: [200, 201, 209] },
      { name: "Mac", values: [29, 30, 34] },
      { name: "iPad", values: [28, 27, 28] },
      { name: "Wearables, Home and Accessories", values: [40, 37, 36] },
      { name: "Services", values: [85, 96, 109] },
    ],
    note: "Annual net sales converted from reported USD millions, with the complete source detail preserved in the surrounding Markdown caption.",
    sources: [],
  };
  const svg = chartToSvg(chart);
  assert.match(svg, /cy="88"/);
  assert.match(svg, /cy="112"/);
  assert.match(svg, /y="478"/);
  assert.match(svg, /y="495"/);
});

test("routes a diagram return edge around its nodes", () => {
  const diagram: DiagramResult = {
    kind: "diagram",
    title: "The product–services loop",
    direction: "horizontal",
    nodes: [
      { id: "product", label: "Desirable products", detail: "A product worth buying" },
      { id: "base", label: "Installed base", detail: "More customers and devices" },
      { id: "services", label: "Useful services", detail: "Scale supports utility" },
      { id: "value", label: "Greater product value", detail: "Ownership becomes more valuable" },
    ],
    edges: [
      { from: "product", to: "base", label: "grow" },
      { from: "base", to: "services", label: "support" },
      { from: "services", to: "value", label: "deepen" },
      { from: "value", to: "product", label: "reinforce" },
    ],
    note: "The sequence begins again with a product worth buying.",
    sources: [],
  };
  const svg = diagramToSvg(diagram);
  assert.match(svg, /C[^\"]+362,[^\"]+362/);
  assert.match(svg, /y="382"/);
  assert.match(svg, /foreignObject/);
});

test("widgets export as a self-contained interactive document", () => {
  const widget: WidgetResult = {
    kind: "widget",
    title: "Cost sketch",
    description: "Explore a simple cost assumption.",
    inputs: [{ id: "users", label: "Users", min: 0, max: 100, step: 1, defaultValue: 10, unit: "" }],
    steps: [
      { id: "two", operation: "constant", left: "", right: "", value: 2 },
      { id: "usage", operation: "multiply", left: "users", right: "two", value: 0 },
      { id: "five", operation: "constant", left: "", right: "", value: 5 },
      { id: "result", operation: "add", left: "usage", right: "five", value: 0 },
    ],
    outputStepId: "result",
    outputLabel: "Cost",
    outputUnit: "USD",
    note: "Illustrative only.",
    sources: [],
  };
  const html = widgetToHtml(widget);
  assert.equal(widgetValue(widget, { users: 10 }), 25);
  assert.match(html, /type="range"/);
  assert.match(html, /spec\.steps/);
  assert.doesNotMatch(html, /eval\(/);
});

test("widget operation graphs support safe compound calculations", () => {
  const result = widgetValue({
    kind: "widget",
    title: "Growth",
    description: "Compound growth",
    inputs: [
      { id: "rate", label: "Rate", min: 0, max: 1, step: .01, defaultValue: .1, unit: "" },
      { id: "years", label: "Years", min: 1, max: 10, step: 1, defaultValue: 2, unit: "" },
    ],
    steps: [
      { id: "one", operation: "constant", left: "", right: "", value: 1 },
      { id: "factor", operation: "add", left: "one", right: "rate", value: 0 },
      { id: "result", operation: "power", left: "factor", right: "years", value: 0 },
    ],
    outputStepId: "result",
    outputLabel: "Growth",
    outputUnit: "×",
    note: "Illustrative.",
    sources: [],
  }, { rate: .1, years: 2 });
  assert.ok(Math.abs(result - 1.21) < 1e-9);
});

test("generated images become portable package assets", () => {
  const materialized = materializeArtifact({
    kind: "image",
    title: "Quiet illustration",
    alt: "A line on a pale field",
    caption: "Generated for the draft.",
    imageUrl: `data:image/webp;base64,${Buffer.from("image").toString("base64")}`,
    sourceType: "generated",
    prompt: "A quiet line",
    sources: [],
  });
  assert.match(materialized.primaryPath ?? "", /^assets\/quiet-illustration-.+\.webp$/);
  assert.equal(materialized.assets[0].encoding, "base64");
});

test("renames the first level-one heading without disturbing the draft", () => {
  assert.equal(
    renameMarkdownDocument("Preface\n\n# Old title\n\nThe draft.", "A better title"),
    "Preface\n\n# A better title\n\nThe draft.",
  );
});

test("adds a title when a document has no level-one heading", () => {
  assert.equal(renameMarkdownDocument("The draft.", "New title"), "# New title\n\nThe draft.");
});

test("turns a document title into a portable Markdown filename", () => {
  assert.equal(documentFileName("  Déjà Vu: Notes & Links  "), "deja-vu-notes-links.md");
  assert.equal(documentFileName("!?"), "untitled.md");
});
