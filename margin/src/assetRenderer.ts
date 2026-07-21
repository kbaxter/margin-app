import { StateEffect, StateField, type Range } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, type DecorationSet } from "@codemirror/view";
import { assetDataUrl, widgetValue } from "./artifacts";
import type { ComputedArtifact, DocumentAsset } from "./types";

function formatWidgetInputValue(value: number, unit: string) {
  const formatted = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
  const normalized = unit.trim();
  if (!normalized) return formatted;
  if (normalized === "USD") return `$${formatted}`;
  if (/^[%°]/.test(normalized)) return `${formatted}${normalized}`;
  return `${formatted} ${normalized}`;
}

function isolateEmbeddedControls(element: HTMLElement) {
  for (const eventName of ["pointerdown", "pointermove", "pointerup", "mousedown", "mousemove", "mouseup", "click", "keydown", "keyup", "input", "change"]) {
    element.addEventListener(eventName, (event) => event.stopPropagation());
  }
}

class AssetWidget extends WidgetType {
  constructor(
    readonly asset: DocumentAsset,
    readonly alt: string,
    readonly artifact: ComputedArtifact | null,
    readonly onChange: (path: string, artifact: ComputedArtifact) => void,
  ) { super(); }

  eq(other: AssetWidget) {
    return this.asset.path === other.asset.path && this.asset.content === other.asset.content && this.alt === other.alt && this.artifact === other.artifact && this.onChange === other.onChange;
  }

  toDOM() {
    const figure = document.createElement("figure");
    figure.className = "cm-rendered-asset";
    figure.dataset.assetPath = this.asset.path;
    isolateEmbeddedControls(figure);
    const toolbar = document.createElement("div");
    toolbar.className = "cm-asset-toolbar";
    const label = document.createElement("span");
    label.textContent = this.artifact?.kind === "widget"
      ? "Interactive widget"
      : this.asset.mimeType === "image/svg+xml" ? "Computed graphic" : "Document image";
    const path = document.createElement("code");
    path.textContent = this.asset.path;
    const toolbarEnd = document.createElement("span");
    toolbarEnd.className = "cm-asset-toolbar-end";
    toolbarEnd.append(path);
    const controls = document.createElement("div");
    controls.className = "cm-asset-controls";
    if (this.artifact?.kind === "widget") {
      const widget = this.artifact;
      figure.classList.add("interactive-widget");
      figure.setAttribute("aria-label", `Interactive widget: ${widget.title}`);

      const live = document.createElement("span");
      live.className = "cm-widget-live";
      live.textContent = "Live";
      toolbarEnd.prepend(live);
      toolbar.append(label, toolbarEnd);

      const panel = document.createElement("section");
      panel.className = "cm-inline-widget";
      const heading = document.createElement("div");
      heading.className = "cm-inline-widget-heading";
      const title = document.createElement("strong");
      title.textContent = widget.title;
      const description = document.createElement("p");
      description.textContent = widget.description;
      heading.append(title, description);

      const values = Object.fromEntries(widget.inputs.map((input) => [input.id, input.defaultValue]));
      const outputCard = document.createElement("div");
      outputCard.className = "cm-inline-widget-output";
      const outputLabel = document.createElement("span");
      outputLabel.textContent = widget.outputLabel;
      const output = document.createElement("output");
      output.setAttribute("role", "status");
      const render = () => {
        output.textContent = `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(widgetValue(widget, values))} ${widget.outputUnit}`;
      };
      outputCard.append(outputLabel, output);

      const inputGroup = document.createElement("div");
      inputGroup.className = "cm-inline-widget-inputs";
      for (const input of widget.inputs) {
        const row = document.createElement("label");
        row.className = "cm-inline-widget-input";
        const inputHeading = document.createElement("span");
        inputHeading.className = "cm-inline-widget-input-heading";
        const inputLabel = document.createElement("span");
        inputLabel.textContent = input.label;
        const value = document.createElement("strong");
        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = String(input.min);
        slider.max = String(input.max);
        slider.step = String(input.step);
        slider.value = String(input.defaultValue);
        slider.setAttribute("aria-label", input.label);
        const updateValue = () => {
          values[input.id] = Number(slider.value);
          const formatted = formatWidgetInputValue(values[input.id], input.unit);
          value.textContent = formatted;
          slider.setAttribute("aria-valuetext", formatted);
          render();
        };
        const setValue = (nextValue: number) => {
          const step = Number(input.step) || 1;
          const precision = String(input.step).split(".")[1]?.length ?? 0;
          const snapped = input.min + Math.round((nextValue - input.min) / step) * step;
          slider.value = String(Number(Math.min(input.max, Math.max(input.min, snapped)).toFixed(precision)));
          updateValue();
        };
        const setValueFromPointer = (clientX: number) => {
          const bounds = slider.getBoundingClientRect();
          const ratio = Math.min(1, Math.max(0, (clientX - bounds.left) / Math.max(bounds.width, 1)));
          setValue(input.min + ratio * (input.max - input.min));
        };
        let pointerId: number | null = null;
        slider.addEventListener("pointerdown", (event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          pointerId = event.pointerId;
          slider.focus();
          slider.setPointerCapture(event.pointerId);
          setValueFromPointer(event.clientX);
        });
        slider.addEventListener("pointermove", (event) => {
          if (pointerId !== event.pointerId || !slider.hasPointerCapture(event.pointerId)) return;
          event.preventDefault();
          setValueFromPointer(event.clientX);
        });
        const finishPointer = (event: PointerEvent) => {
          if (pointerId !== event.pointerId) return;
          setValueFromPointer(event.clientX);
          if (slider.hasPointerCapture(event.pointerId)) slider.releasePointerCapture(event.pointerId);
          pointerId = null;
        };
        slider.addEventListener("pointerup", finishPointer);
        slider.addEventListener("pointercancel", finishPointer);
        slider.addEventListener("keydown", (event) => {
          const current = Number(slider.value);
          const step = Number(input.step) || 1;
          const next = event.key === "ArrowLeft" || event.key === "ArrowDown" ? current - step
            : event.key === "ArrowRight" || event.key === "ArrowUp" ? current + step
              : event.key === "Home" ? input.min
                : event.key === "End" ? input.max
                  : null;
          if (next === null) return;
          event.preventDefault();
          setValue(next);
        });
        slider.addEventListener("input", updateValue);
        inputHeading.append(inputLabel, value);
        row.append(inputHeading, slider);
        inputGroup.append(row);
        updateValue();
      }

      const note = document.createElement("p");
      note.className = "cm-inline-widget-note";
      note.textContent = widget.note;
      panel.append(heading, outputCard, inputGroup, note);
      figure.append(toolbar, panel);
      render();
      return figure;
    }
    if (this.artifact && this.artifact.kind !== "table" && this.artifact.kind !== "image") {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Adjust";
      edit.setAttribute("aria-expanded", "false");
      edit.addEventListener("click", () => {
        const open = figure.classList.toggle("editing");
        edit.setAttribute("aria-expanded", String(open));
      });
      toolbarEnd.prepend(edit);
      if (this.artifact.kind === "chart") {
        const chart = this.artifact;
        const select = document.createElement("select");
        select.setAttribute("aria-label", "Chart style");
        for (const value of ["bar", "line", "dot"] as const) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = `${value[0].toUpperCase()}${value.slice(1)} chart`;
          option.selected = chart.chartType === value;
          select.append(option);
        }
        select.addEventListener("change", () => this.onChange(this.asset.path, { ...chart, chartType: select.value as "bar" | "line" | "dot" }));
        controls.append(select);
      } else if (this.artifact.kind === "diagram") {
        const diagram = this.artifact;
        const select = document.createElement("select");
        select.setAttribute("aria-label", "Diagram direction");
        for (const value of ["horizontal", "vertical"] as const) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = `${value[0].toUpperCase()}${value.slice(1)}`;
          option.selected = diagram.direction === value;
          select.append(option);
        }
        select.addEventListener("change", () => this.onChange(this.asset.path, { ...diagram, direction: select.value as "horizontal" | "vertical" }));
        controls.append(select);
      }
    }
    toolbar.append(label, toolbarEnd);
    const image = document.createElement("img");
    image.alt = this.alt;
    image.src = this.asset.sourceUrl ?? assetDataUrl(this.asset);
    figure.append(toolbar, image, controls);
    return figure;
  }

  ignoreEvent() { return true; }
}

interface AssetRendererState {
  assets: DocumentAsset[];
  onChange: (path: string, artifact: ComputedArtifact) => void;
  decorations: DecorationSet;
}

export const setDocumentAssets = StateEffect.define<{ assets: DocumentAsset[]; onChange: (path: string, artifact: ComputedArtifact) => void }>();

function buildAssets(view: { doc: { length: number; lineAt(position: number): { from: number; to: number; text: string } } }, assets: DocumentAsset[], onChange: (path: string, artifact: ComputedArtifact) => void) {
  const byPath = new Map(assets.filter((asset) => asset.mimeType.startsWith("image/")).map((asset) => [asset.path, asset]));
  const dataByPath = new Map(assets.filter((asset) => asset.mimeType === "application/json").map((asset) => [asset.path, asset]));
  const ranges: Range<Decoration>[] = [];
  let position = 0;
  while (position <= view.doc.length) {
    const line = view.doc.lineAt(position);
    const match = line.text.match(/^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/);
    const target = match?.[2] ?? "";
    const asset = match
      ? byPath.get(target) ?? (/^https?:\/\//i.test(target) ? {
        id: target,
        path: target,
        mimeType: "image/webp" as const,
        content: "",
        encoding: "utf8" as const,
        createdAt: "",
        sourceUrl: target,
      } : undefined)
      : undefined;
    if (asset) {
      const dataPath = asset.path.replace(/\.[^.]+$/, ".json");
      let artifact: ComputedArtifact | null = null;
      try { artifact = JSON.parse(dataByPath.get(dataPath)?.content ?? "null") as ComputedArtifact | null; } catch { artifact = null; }
      let to = line.to;
      if (artifact?.kind === "widget" && line.to < view.doc.length) {
        let following = view.doc.lineAt(line.to + 1);
        if (!following.text.trim() && following.to < view.doc.length) following = view.doc.lineAt(following.to + 1);
        const interactive = following.text.match(/^\s*\[Open the interactive version\]\(([^)\s]+)\)\s*$/);
        const expectedPath = asset.path.replace(/\.[^.]+$/, ".html");
        if (interactive?.[1] === expectedPath) to = following.to;
      }
      ranges.push(Decoration.replace({ widget: new AssetWidget(asset, match![1], artifact, onChange), block: true }).range(line.from, to));
    }
    if (line.to >= view.doc.length) break;
    position = line.to + 1;
  }
  return Decoration.set(ranges, true);
}

export const documentAssetRenderer = StateField.define<AssetRendererState>({
  create: (state) => ({ assets: [], onChange: () => undefined, decorations: buildAssets(state, [], () => undefined) }),
  update(value, transaction) {
    let assets = value.assets;
    let onChange = value.onChange;
    for (const effect of transaction.effects) {
      if (effect.is(setDocumentAssets)) {
        assets = effect.value.assets;
        onChange = effect.value.onChange;
      }
    }
    return {
      assets,
      onChange,
      decorations: transaction.docChanged || assets !== value.assets || onChange !== value.onChange
        ? buildAssets(transaction.state, assets, onChange)
        : value.decorations.map(transaction.changes),
    };
  },
  provide: (field) => EditorView.decorations.from(field, (value) => value.decorations),
});
