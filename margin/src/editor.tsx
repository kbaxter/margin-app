import { useEffect, useRef } from "react";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { markdown } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { searchKeymap } from "@codemirror/search";
import { EditorState, RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  keymap,
  placeholder,
  WidgetType,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { markdownTableRenderer } from "./tableRenderer";
import { documentAssetRenderer, setDocumentAssets } from "./assetRenderer";
import { chartToSvg, diagramToSvg, widgetValue } from "./artifacts";
import type { ComputedArtifact, ComputedFormat, Directive, DirectiveResult, DocumentAsset, EditorialTaskResult, Finding } from "./types";

export type DirectiveControlPhase = "waiting" | "preparing" | "ready" | "error";

export interface DirectiveControl {
  directive: Directive;
  phase: DirectiveControlPhase;
  result?: DirectiveResult;
  mode?: "live" | "demo";
}

export interface FindingPosition {
  id: string;
  top: number | null;
}

export interface AppliedChangeHighlight {
  findingId: string;
  excerpt: string;
  fromOffset: number;
  toOffset: number;
}

export interface ArgumentFocus {
  id: string;
  excerpt: string;
}

type DirectiveControlState = DirectiveControl & {
  onRun: (directive: Directive) => void;
  onDismiss: (directive: Directive) => void;
  onFormatChange: (directive: Directive, format: ComputedFormat) => void;
  onArtifactChange: (directive: Directive, result: ComputedArtifact) => void;
};

function formatComputedInputValue(value: number, unit: string) {
  const formatted = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
  const normalized = unit.trim();
  if (!normalized) return formatted;
  if (normalized === "USD") return `$${formatted}`;
  if (/^[%°]/.test(normalized)) return `${formatted}${normalized}`;
  return `${formatted} ${normalized}`;
}

interface EditorProps {
  value: string;
  onChange: (value: string) => void;
  onSelectionChange: (selection: { from: number; to: number; text: string }) => void;
  directiveControls: DirectiveControl[];
  onRunDirective: (directive: Directive) => void;
  onDismissDirective: (directive: Directive) => void;
  onDirectiveFormatChange: (directive: Directive, format: ComputedFormat) => void;
  onDirectiveArtifactChange: (directive: Directive, result: ComputedArtifact) => void;
  onAssetArtifactChange: (path: string, result: ComputedArtifact) => void;
  assets: DocumentAsset[];
  findings: Finding[];
  appliedChangeHighlight: AppliedChangeHighlight | null;
  argumentFocus: ArgumentFocus | null;
  onFindingPositionsChange: (positions: FindingPosition[]) => void;
}

function isolateEmbeddedControls(element: HTMLElement) {
  for (const eventName of ["pointerdown", "pointermove", "pointerup", "mousedown", "mousemove", "mouseup", "click", "keydown", "keyup", "input", "change"]) {
    element.addEventListener(eventName, (event) => event.stopPropagation());
  }
}

class DirectiveControlWidget extends WidgetType {
  constructor(
    readonly directive: Directive,
    readonly phase: DirectiveControlPhase,
    readonly onRun: (directive: Directive) => void,
    readonly onFormatChange: (directive: Directive, format: ComputedFormat) => void,
  ) {
    super();
  }

  eq(other: DirectiveControlWidget) {
    return this.directive.id === other.directive.id && this.directive.format === other.directive.format && this.phase === other.phase && this.onRun === other.onRun && this.onFormatChange === other.onFormatChange;
  }

  toDOM() {
    const wrap = document.createElement("span");
    wrap.className = "cm-directive-control-wrap";
    isolateEmbeddedControls(wrap);

    const button = document.createElement("button");
    button.type = "button";
    button.className = `cm-directive-control ${this.phase}`;
    button.dataset.directiveId = this.directive.id;

    const task = this.directive.format === "edit";
    const formatLabel = task ? "Task" : this.directive.format[0].toLocaleUpperCase() + this.directive.format.slice(1);
    const labels: Record<DirectiveControlPhase, string> = {
      waiting: formatLabel,
      preparing: task ? "Working…" : `Preparing ${this.directive.format}…`,
      ready: task ? "Review edit" : `Insert ${this.directive.format}`,
      error: "Retry",
    };
    const accessibleLabels: Record<DirectiveControlPhase, string> = {
      waiting: task ? "Start this in-draft task now" : `Prepare this ${this.directive.format} now`,
      preparing: task ? "In-draft task in progress" : `${formatLabel} preparation in progress`,
      ready: task ? "Review completed in-draft task" : `Insert completed ${this.directive.format}`,
      error: task ? "Retry this in-draft task" : `Retry this ${this.directive.format} directive`,
    };

    const status = document.createElement("span");
    status.className = "cm-directive-control-status";
    status.setAttribute("aria-hidden", "true");
    button.append(status, labels[this.phase]);
    button.setAttribute("aria-label", accessibleLabels[this.phase]);
    button.disabled = this.phase === "preparing";
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => this.onRun(this.directive));
    if (task) {
      wrap.append(button);
      return wrap;
    }
    const select = document.createElement("select");
    select.className = "cm-directive-format";
    select.setAttribute("aria-label", "Computed block format");
    for (const format of ["table", "chart", "diagram", "image", "widget"] as ComputedFormat[]) {
      const option = document.createElement("option");
      option.value = format;
      option.textContent = format[0].toLocaleUpperCase() + format.slice(1);
      option.selected = format === this.directive.format;
      select.append(option);
    }
    select.addEventListener("mousedown", (event) => event.stopPropagation());
    select.addEventListener("change", () => this.onFormatChange(this.directive, select.value as ComputedFormat));
    wrap.append(button, select);
    return wrap;
  }

  ignoreEvent() { return true; }
}

function svgDataUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function appendArtifactPreview(host: HTMLElement, result: ComputedArtifact, onChange?: (result: ComputedArtifact) => void) {
  if (result.kind === "table") {
    const tableWrap = document.createElement("div");
    tableWrap.className = "cm-research-preview-table-wrap";
    const table = document.createElement("table");
    const head = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const label of [result.unit, ...result.columns]) {
      const cell = document.createElement("th");
      cell.textContent = label;
      headRow.append(cell);
    }
    head.append(headRow);
    table.append(head);
    const body = document.createElement("tbody");
    for (const row of result.rows) {
      const tableRow = document.createElement("tr");
      for (const value of [row.label, ...row.values]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        tableRow.append(cell);
      }
      body.append(tableRow);
    }
    table.append(body);
    tableWrap.append(table);
    host.append(tableWrap);
    return;
  }
  if (result.kind === "widget") {
    const widget = document.createElement("div");
    widget.className = "cm-widget-preview";
    const output = document.createElement("output");
    const values = Object.fromEntries(result.inputs.map((input) => [input.id, input.defaultValue]));
    const render = () => {
      output.textContent = `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(widgetValue(result, values))} ${result.outputUnit}`;
    };
    const outputLabel = document.createElement("span");
    outputLabel.textContent = result.outputLabel;
    const outputWrap = document.createElement("div");
    outputWrap.className = "cm-widget-output";
    outputWrap.append(outputLabel, output);
    widget.append(outputWrap);
    for (const input of result.inputs) {
      const row = document.createElement("label");
      row.className = "cm-widget-control";
      const label = document.createElement("span");
      label.textContent = input.label;
      const value = document.createElement("strong");
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = String(input.min);
      slider.max = String(input.max);
      slider.step = String(input.step);
      slider.value = String(input.defaultValue);
      slider.setAttribute("aria-label", input.label);
      const precision = Math.max(0, String(input.step).split(".")[1]?.length ?? 0);
      const update = () => {
        values[input.id] = Number(slider.value);
        const formatted = formatComputedInputValue(values[input.id], input.unit);
        value.textContent = formatted;
        slider.setAttribute("aria-valuetext", formatted);
        render();
      };
      const persist = () => onChange?.({
        ...result,
        inputs: result.inputs.map((candidate) => candidate.id === input.id ? { ...candidate, defaultValue: Number(slider.value) } : candidate),
      });
      const setValue = (next: number) => {
        const clamped = Math.min(input.max, Math.max(input.min, next));
        const stepped = input.min + Math.round((clamped - input.min) / input.step) * input.step;
        slider.value = Math.min(input.max, Math.max(input.min, Number(stepped.toFixed(precision)))).toFixed(precision);
        update();
      };
      const setFromPointer = (clientX: number) => {
        const bounds = slider.getBoundingClientRect();
        if (bounds.width <= 0) return;
        const ratio = Math.min(1, Math.max(0, (clientX - bounds.left) / bounds.width));
        setValue(input.min + ratio * (input.max - input.min));
      };
      let dragging = false;
      slider.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        dragging = true;
        slider.focus();
        slider.setPointerCapture?.(event.pointerId);
        setFromPointer(event.clientX);
      });
      slider.addEventListener("pointermove", (event) => {
        if (dragging) setFromPointer(event.clientX);
      });
      slider.addEventListener("pointerup", (event) => {
        if (!dragging) return;
        setFromPointer(event.clientX);
        dragging = false;
        if (slider.hasPointerCapture?.(event.pointerId)) slider.releasePointerCapture(event.pointerId);
        persist();
      });
      slider.addEventListener("pointercancel", (event) => {
        dragging = false;
        if (slider.hasPointerCapture?.(event.pointerId)) slider.releasePointerCapture(event.pointerId);
      });
      slider.addEventListener("keydown", (event) => {
        const directions: Partial<Record<string, number>> = {
          ArrowLeft: -input.step,
          ArrowDown: -input.step,
          ArrowRight: input.step,
          ArrowUp: input.step,
          PageDown: -input.step * 10,
          PageUp: input.step * 10,
        };
        let next = directions[event.key] === undefined ? null : Number(slider.value) + directions[event.key]!;
        if (event.key === "Home") next = input.min;
        if (event.key === "End") next = input.max;
        if (next === null) return;
        event.preventDefault();
        setValue(next);
        persist();
      });
      slider.addEventListener("input", update);
      slider.addEventListener("change", persist);
      const labels = document.createElement("span");
      labels.className = "cm-widget-control-label";
      labels.append(label, value);
      row.append(labels, slider);
      widget.append(row);
      update();
    }
    render();
    host.append(widget);
    return;
  }
  const image = document.createElement("img");
  image.className = "cm-artifact-visual";
  image.alt = result.kind === "image" ? result.alt : result.title;
  image.src = result.kind === "image"
    ? result.imageUrl
    : svgDataUrl(result.kind === "chart" ? chartToSvg(result) : diagramToSvg(result));
  host.append(image);
}

function appendInlineDiff(host: HTMLElement, before: string, after: string) {
  let prefixLength = 0;
  while (prefixLength < before.length && prefixLength < after.length && before[prefixLength] === after[prefixLength]) prefixLength += 1;
  let beforeEnd = before.length;
  let afterEnd = after.length;
  while (beforeEnd > prefixLength && afterEnd > prefixLength && before[beforeEnd - 1] === after[afterEnd - 1]) {
    beforeEnd -= 1;
    afterEnd -= 1;
  }
  host.append(document.createTextNode(after.slice(0, prefixLength)));
  const removed = before.slice(prefixLength, beforeEnd);
  if (removed) {
    const deletion = document.createElement("del");
    deletion.textContent = removed;
    host.append(deletion);
  }
  const added = after.slice(prefixLength, afterEnd);
  if (added) {
    const insertion = document.createElement("ins");
    insertion.textContent = added;
    host.append(insertion);
  }
  host.append(document.createTextNode(after.slice(afterEnd)));
}

class EditorialTaskPreviewWidget extends WidgetType {
  constructor(
    readonly directive: Directive,
    readonly result: EditorialTaskResult,
    readonly mode: "live" | "demo",
    readonly onApply: (directive: Directive) => void,
    readonly onDismiss: (directive: Directive) => void,
  ) {
    super();
  }

  eq(other: EditorialTaskPreviewWidget) {
    return this.directive.id === other.directive.id
      && this.result === other.result
      && this.mode === other.mode
      && this.onApply === other.onApply
      && this.onDismiss === other.onDismiss;
  }

  toDOM() {
    const section = document.createElement("section");
    section.className = "cm-editorial-task-preview";
    section.setAttribute("aria-label", "In-draft edit ready for review");

    const header = document.createElement("div");
    header.className = "cm-editorial-task-header";
    const kicker = document.createElement("span");
    kicker.className = `cm-research-preview-kicker ${this.mode}`;
    kicker.textContent = this.mode === "demo" ? "Demo edit ready" : "Edit ready";
    const actions = document.createElement("div");
    actions.className = "cm-editorial-task-actions";
    const discard = document.createElement("button");
    discard.type = "button";
    discard.className = "cm-editorial-task-discard";
    discard.textContent = "Discard";
    discard.addEventListener("mousedown", (event) => event.preventDefault());
    discard.addEventListener("click", () => this.onDismiss(this.directive));
    const apply = document.createElement("button");
    apply.type = "button";
    apply.className = "cm-editorial-task-apply";
    apply.textContent = "Apply edit";
    apply.addEventListener("mousedown", (event) => event.preventDefault());
    apply.addEventListener("click", () => this.onApply(this.directive));
    actions.append(discard, apply);
    header.append(kicker, actions);

    const title = document.createElement("h3");
    title.textContent = this.result.title;
    const summary = document.createElement("p");
    summary.className = "cm-editorial-task-summary";
    summary.textContent = this.result.summary;

    const diff = document.createElement("div");
    diff.className = "cm-editorial-task-diff";
    const diffLabel = document.createElement("span");
    diffLabel.textContent = "Proposed change";
    const diffText = document.createElement("p");
    appendInlineDiff(diffText, this.result.before, this.result.after);
    diff.append(diffLabel, diffText);

    section.append(header, title, summary, diff);
    if (this.result.sources.length > 0) {
      const sources = document.createElement("p");
      sources.className = "cm-editorial-task-sources";
      sources.append("Sources: ");
      this.result.sources.forEach((source, index) => {
        if (index > 0) sources.append(index === this.result.sources.length - 1 ? " and " : ", ");
        const link = document.createElement("a");
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noreferrer";
        link.textContent = source.title;
        sources.append(link);
      });
      section.append(sources);
    }
    return section;
  }

  ignoreEvent() { return true; }
}

class ComputedPreviewWidget extends WidgetType {
  constructor(
    readonly directive: Directive,
    readonly result: ComputedArtifact,
    readonly mode: "live" | "demo",
    readonly onRun: (directive: Directive) => void,
    readonly onFormatChange: (directive: Directive, format: ComputedFormat) => void,
    readonly onArtifactChange: (directive: Directive, result: ComputedArtifact) => void,
  ) {
    super();
  }

  eq(other: ComputedPreviewWidget) {
    return this.directive.id === other.directive.id && this.result === other.result && this.mode === other.mode && this.onRun === other.onRun && this.onFormatChange === other.onFormatChange && this.onArtifactChange === other.onArtifactChange;
  }

  toDOM() {
    const section = document.createElement("section");
    section.className = `cm-research-preview cm-computed-preview ${this.result.kind}`;
    section.setAttribute("aria-label", `${this.result.kind} ready to insert`);

    const header = document.createElement("div");
    header.className = "cm-research-preview-header";

    const status = document.createElement("span");
    status.className = `cm-research-preview-kicker ${this.mode}`;
    status.textContent = this.mode === "demo" ? `Demo ${this.result.kind} ready` : `${this.result.kind} ready`;

    const format = document.createElement("select");
    format.className = "cm-preview-format";
    format.setAttribute("aria-label", "Change computed block format");
    for (const value of ["table", "chart", "diagram", "image", "widget"] as ComputedFormat[]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value[0].toUpperCase() + value.slice(1);
      option.selected = value === this.directive.format;
      format.append(option);
    }
    format.addEventListener("change", () => this.onFormatChange(this.directive, format.value as ComputedFormat));
    const actionsAppendLater: HTMLSelectElement[] = [];

    if (this.result.kind === "chart") {
      const chart = this.result;
      const style = document.createElement("select");
      style.className = "cm-preview-format";
      style.setAttribute("aria-label", "Chart style");
      for (const value of ["bar", "line", "dot"] as const) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value[0].toUpperCase() + value.slice(1);
        option.selected = value === chart.chartType;
        style.append(option);
      }
      style.addEventListener("change", () => this.onArtifactChange(this.directive, { ...chart, chartType: style.value as "bar" | "line" | "dot" }));
      actionsAppendLater.push(style);
    }
    if (this.result.kind === "diagram") {
      const diagram = this.result;
      const direction = document.createElement("select");
      direction.className = "cm-preview-format";
      direction.setAttribute("aria-label", "Diagram direction");
      for (const value of ["horizontal", "vertical"] as const) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value[0].toUpperCase() + value.slice(1);
        option.selected = value === diagram.direction;
        direction.append(option);
      }
      direction.addEventListener("change", () => this.onArtifactChange(this.directive, { ...diagram, direction: direction.value as "horizontal" | "vertical" }));
      actionsAppendLater.push(direction);
    }

    const insert = document.createElement("button");
    insert.type = "button";
    insert.className = "cm-research-preview-insert";
    insert.textContent = "Insert";
    insert.setAttribute("aria-label", `Insert completed ${this.result.kind}`);
    insert.addEventListener("mousedown", (event) => event.preventDefault());
    insert.addEventListener("click", () => this.onRun(this.directive));
    const actions = document.createElement("div");
    actions.className = "cm-research-preview-actions";
    actions.append(format, ...actionsAppendLater, insert);
    header.append(status, actions);

    const title = document.createElement("h3");
    title.textContent = this.result.title;

    const content = document.createElement("div");
    content.className = "cm-computed-preview-content";
    appendArtifactPreview(content, this.result, (result) => this.onArtifactChange(this.directive, result));

    const note = document.createElement("p");
    note.className = "cm-research-preview-note";
    const noteText = this.result.kind === "image" ? this.result.caption : this.result.note;
    note.textContent = `${noteText} · ${this.result.sources.length} ${this.result.sources.length === 1 ? "source" : "sources"}`;

    section.append(header, title, content, note);
    return section;
  }

  ignoreEvent() { return true; }
}

const setDirectiveControls = StateEffect.define<DirectiveControlState[]>();

function buildDirectiveDecorations(docLength: number, controls: DirectiveControlState[]): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const control of controls) {
    const { directive, phase } = control;
    if (directive.from < 0 || directive.to > docLength || directive.from >= directive.to) continue;
    builder.add(
      directive.from,
      directive.to,
      Decoration.mark({
        class: `cm-directive ${phase}`,
        attributes: { "data-directive": "true", "data-state": phase },
      }),
    );
    if (phase === "ready" && control.result && control.mode) {
      if (control.result.kind === "edit") {
        builder.add(
          directive.to,
          directive.to,
          Decoration.widget({
            widget: new EditorialTaskPreviewWidget(directive, control.result, control.mode, control.onRun, control.onDismiss),
            block: true,
            side: 1,
          }),
        );
        continue;
      }
      builder.add(
        directive.to,
        directive.to,
        Decoration.widget({
          widget: new ComputedPreviewWidget(directive, control.result, control.mode, control.onRun, control.onFormatChange, control.onArtifactChange),
          block: true,
          side: 1,
        }),
      );
      continue;
    }
    builder.add(
      directive.to,
      directive.to,
      Decoration.widget({
        widget: new DirectiveControlWidget(directive, phase, control.onRun, control.onFormatChange),
        side: 1,
      }),
    );
  }
  return builder.finish();
}

const directiveControlField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    let next = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(setDirectiveControls)) {
        next = buildDirectiveDecorations(transaction.state.doc.length, effect.value);
      }
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const setAppliedChangeHighlight = StateEffect.define<{ from: number; to: number } | null>();

const appliedChangeHighlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    let next = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (!effect.is(setAppliedChangeHighlight)) continue;
      next = effect.value
        ? Decoration.set([
            Decoration.mark({
              class: "cm-applied-change",
              attributes: { "data-applied-change": "true" },
            }).range(effect.value.from, effect.value.to),
          ])
        : Decoration.none;
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const setArgumentFocus = StateEffect.define<{ from: number; to: number } | null>();

const argumentFocusField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    let next = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (!effect.is(setArgumentFocus)) continue;
      next = effect.value
        ? Decoration.set([
            Decoration.mark({
              class: "cm-argument-focus",
              attributes: { "data-argument-focus": "true" },
            }).range(effect.value.from, effect.value.to),
          ])
        : Decoration.none;
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const highlightStyle = HighlightStyle.define([
  { tag: tags.heading, color: "#1f2f3a", fontWeight: "650" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strong, fontWeight: "650" },
  { tag: tags.link, color: "#55717b", textDecoration: "underline" },
  { tag: tags.monospace, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" },
  { tag: tags.meta, color: "#829096" },
]);

export default function Editor({
  value,
  onChange,
  onSelectionChange,
  directiveControls,
  onRunDirective,
  onDismissDirective,
  onDirectiveFormatChange,
  onDirectiveArtifactChange,
  onAssetArtifactChange,
  assets,
  findings,
  appliedChangeHighlight,
  argumentFocus,
  onFindingPositionsChange,
}: EditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSelectionRef = useRef(onSelectionChange);
  const onRunDirectiveRef = useRef(onRunDirective);
  const onDismissDirectiveRef = useRef(onDismissDirective);
  const onDirectiveFormatChangeRef = useRef(onDirectiveFormatChange);
  const onDirectiveArtifactChangeRef = useRef(onDirectiveArtifactChange);
  const onAssetArtifactChangeRef = useRef(onAssetArtifactChange);
  const findingsRef = useRef(findings);
  const onFindingPositionsRef = useRef(onFindingPositionsChange);
  const scheduleFindingLayoutRef = useRef<() => void>(() => undefined);
  const syncingValueRef = useRef(false);

  onChangeRef.current = onChange;
  onSelectionRef.current = onSelectionChange;
  onRunDirectiveRef.current = onRunDirective;
  onDismissDirectiveRef.current = onDismissDirective;
  onDirectiveFormatChangeRef.current = onDirectiveFormatChange;
  onDirectiveArtifactChangeRef.current = onDirectiveArtifactChange;
  onAssetArtifactChangeRef.current = onAssetArtifactChange;
  findingsRef.current = findings;
  onFindingPositionsRef.current = onFindingPositionsChange;

  useEffect(() => {
    if (!host.current) return;

    let layoutFrame: number | undefined;
    let scrollContainer: HTMLElement | null = null;
    const publishFindingPositions = () => {
      const view = viewRef.current;
      if (!view || !scrollContainer) return;
      const source = view.state.doc.toString();
      const scrollBounds = scrollContainer.getBoundingClientRect();
      const positions = findingsRef.current.map((finding) => {
        const position = source.indexOf(finding.excerpt);
        if (position < 0) return { id: finding.id, top: null };
        const coordinates = view.coordsAtPos(position);
        const visible = coordinates
          && coordinates.bottom >= scrollBounds.top + 6
          && coordinates.top <= scrollBounds.bottom - 6;
        return {
          id: finding.id,
          top: visible && coordinates ? Math.round(coordinates.top - scrollBounds.top) : null,
        };
      });
      onFindingPositionsRef.current(positions);
    };
    const scheduleFindingLayout = () => {
      if (layoutFrame !== undefined) window.cancelAnimationFrame(layoutFrame);
      layoutFrame = window.requestAnimationFrame(() => {
        layoutFrame = undefined;
        publishFindingPositions();
      });
    };
    scheduleFindingLayoutRef.current = scheduleFindingLayout;

    const state = EditorState.create({
      doc: value,
      extensions: [
        history(),
        drawSelection(),
        dropCursor(),
        highlightActiveLine(),
        markdown(),
        syntaxHighlighting(highlightStyle),
        directiveControlField,
        appliedChangeHighlightField,
        argumentFocusField,
        markdownTableRenderer,
        documentAssetRenderer,
        placeholder("Start writing…"),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !syncingValueRef.current) onChangeRef.current(update.state.doc.toString());
          if (update.selectionSet || update.docChanged) {
            const { from, to } = update.state.selection.main;
            onSelectionRef.current({ from, to, text: update.state.doc.sliceString(from, to) });
          }
          if (update.docChanged || update.viewportChanged || update.geometryChanged) scheduleFindingLayout();
        }),
        EditorView.theme({
          "&": { height: "100%" },
          ".cm-scroller": { overflow: "auto", fontFamily: "inherit" },
          ".cm-content": { caretColor: "#1f2f3a" },
          ".cm-cursor": { borderLeftColor: "#1f2f3a", borderLeftWidth: "1.5px" },
          ".cm-activeLine": { backgroundColor: "transparent" },
          "&.cm-focused": { outline: "none" },
        }),
      ],
    });

    const view = new EditorView({ state, parent: host.current });
    viewRef.current = view;
    scrollContainer = view.dom.closest<HTMLElement>(".paper") ?? view.scrollDOM;
    scrollContainer.addEventListener("scroll", scheduleFindingLayout, { passive: true });
    window.addEventListener("resize", scheduleFindingLayout);
    const resizeObserver = new ResizeObserver(scheduleFindingLayout);
    resizeObserver.observe(view.dom);
    scheduleFindingLayout();
    requestAnimationFrame(() => view.focus());

    return () => {
      if (layoutFrame !== undefined) window.cancelAnimationFrame(layoutFrame);
      scrollContainer?.removeEventListener("scroll", scheduleFindingLayout);
      window.removeEventListener("resize", scheduleFindingLayout);
      resizeObserver.disconnect();
      scheduleFindingLayoutRef.current = () => undefined;
      view.destroy();
      viewRef.current = null;
    };
    // The editor owns subsequent document updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current === value) return;
    syncingValueRef.current = true;
    try {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    } finally {
      syncingValueRef.current = false;
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const controls = directiveControls.map((control) => ({
      ...control,
      onRun: (directive: Directive) => onRunDirectiveRef.current(directive),
      onDismiss: (directive: Directive) => onDismissDirectiveRef.current(directive),
      onFormatChange: (directive: Directive, format: ComputedFormat) => onDirectiveFormatChangeRef.current(directive, format),
      onArtifactChange: (directive: Directive, result: ComputedArtifact) => onDirectiveArtifactChangeRef.current(directive, result),
    }));
    view.dispatch({ effects: setDirectiveControls.of(controls) });
  }, [directiveControls]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: setDocumentAssets.of({
      assets,
      onChange: (path, result) => onAssetArtifactChangeRef.current(path, result),
    }) });
  }, [assets]);

  useEffect(() => {
    scheduleFindingLayoutRef.current();
  }, [findings]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (!appliedChangeHighlight) {
      view.dispatch({ effects: setAppliedChangeHighlight.of(null) });
      return;
    }
    const source = view.state.doc.toString();
    const excerptFrom = source.indexOf(appliedChangeHighlight.excerpt);
    if (excerptFrom < 0) {
      view.dispatch({ effects: setAppliedChangeHighlight.of(null) });
      return;
    }
    const changedFrom = excerptFrom + appliedChangeHighlight.fromOffset;
    const changedTo = excerptFrom + appliedChangeHighlight.toOffset;
    const from = changedTo > changedFrom ? changedFrom : excerptFrom;
    const to = changedTo > changedFrom ? changedTo : excerptFrom + appliedChangeHighlight.excerpt.length;
    view.dispatch({
      effects: [
        setAppliedChangeHighlight.of({ from, to }),
        EditorView.scrollIntoView(from, { y: "center", yMargin: 96 }),
      ],
    });
  }, [appliedChangeHighlight, value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (!argumentFocus) {
      view.dispatch({ effects: setArgumentFocus.of(null) });
      return;
    }
    const source = view.state.doc.toString();
    const from = source.indexOf(argumentFocus.excerpt);
    if (from < 0) {
      view.dispatch({ effects: setArgumentFocus.of(null) });
      return;
    }
    view.dispatch({
      effects: [
        setArgumentFocus.of({ from, to: from + argumentFocus.excerpt.length }),
        EditorView.scrollIntoView(from, { y: "center", yMargin: 96 }),
      ],
    });
  }, [argumentFocus, value]);

  return <div className="editor-host" ref={host} />;
}
