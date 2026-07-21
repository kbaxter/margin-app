import { type EditorState, RangeSetBuilder, StateField, type Extension } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { parseMarkdownTables, serializeMarkdownTable, type MarkdownTable, type TableAlignment } from "./markdownTable";

interface CellPosition {
  row: number;
  column: number;
}

interface PendingTableFocus {
  from: number;
  position: CellPosition;
}

const pendingTableFocus = new WeakMap<EditorView, PendingTableFocus>();

function copyRows(rows: string[][]) {
  return rows.map((row) => [...row]);
}

class MarkdownTableWidget extends WidgetType {
  constructor(readonly table: MarkdownTable) {
    super();
  }

  eq(other: MarkdownTableWidget) {
    return this.table.from === other.table.from && this.table.source === other.table.source;
  }

  toDOM(view: EditorView) {
    const section = document.createElement("section");
    section.className = "cm-rendered-table";
    section.dataset.tableFrom = String(this.table.from);
    section.setAttribute("aria-label", "Markdown table");

    const draftRows = copyRows(this.table.rows);
    const draftAlignments = [...this.table.alignments];
    const pending = pendingTableFocus.get(view);
    let active: CellPosition = pending?.from === this.table.from ? { ...pending.position } : { row: 0, column: 0 };
    let dirty = false;
    let committing = false;

    const commit = (nextFocus?: CellPosition, editSource = false) => {
      committing = true;
      const markdown = serializeMarkdownTable(draftRows, draftAlignments);
      if (nextFocus) pendingTableFocus.set(view, { from: this.table.from, position: nextFocus });
      else pendingTableFocus.delete(view);
      view.dispatch({
        changes: { from: this.table.from, to: this.table.to, insert: markdown },
        ...(editSource ? { selection: { anchor: this.table.from } } : {}),
      });
      if (editSource) {
        requestAnimationFrame(() => view.focus());
      }
    };

    const toolbar = document.createElement("div");
    toolbar.className = "cm-table-toolbar";
    const label = document.createElement("span");
    label.className = "cm-table-label";
    label.textContent = "Table";
    const actions = document.createElement("div");
    actions.className = "cm-table-actions";

    const makeButton = (text: string, accessibleLabel: string, action: () => void) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.setAttribute("aria-label", accessibleLabel);
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", action);
      actions.append(button);
      return button;
    };

    const addRow = () => {
      const row = Math.max(1, active.row + 1);
      draftRows.splice(row, 0, Array(draftRows[0]?.length ?? 1).fill(""));
      dirty = true;
      commit({ row, column: Math.min(active.column, (draftRows[0]?.length ?? 1) - 1) });
    };

    const addColumn = () => {
      const column = active.column + 1;
      draftRows.forEach((row) => row.splice(column, 0, ""));
      draftAlignments.splice(column, 0, null);
      dirty = true;
      commit({ row: active.row, column });
    };

    const removeRowButton = makeButton("− Row", "Remove selected table row", () => {
      if (active.row === 0 || draftRows.length <= 1) return;
      draftRows.splice(active.row, 1);
      dirty = true;
      commit({ row: Math.min(active.row, draftRows.length - 1), column: active.column });
    });
    const removeColumnButton = makeButton("− Column", "Remove selected table column", () => {
      if ((draftRows[0]?.length ?? 1) <= 1) return;
      draftRows.forEach((row) => row.splice(active.column, 1));
      draftAlignments.splice(active.column, 1);
      dirty = true;
      commit({ row: active.row, column: Math.min(active.column, (draftRows[0]?.length ?? 1) - 1) });
    });
    const alignButton = makeButton("Align", "Change selected column alignment", () => {
      const current = draftAlignments[active.column] ?? null;
      const next: Record<string, TableAlignment> = { left: "center", center: "right", right: "left", none: "left" };
      draftAlignments[active.column] = next[current ?? "none"];
      dirty = true;
      commit({ ...active });
    });
    makeButton("+ Row", "Add table row", addRow);
    makeButton("+ Column", "Add table column", addColumn);
    makeButton("Markdown", "Edit table as Markdown", () => commit(undefined, true));

    const updateActionState = () => {
      removeRowButton.disabled = active.row === 0 || draftRows.length <= 1;
      removeColumnButton.disabled = (draftRows[0]?.length ?? 1) <= 1;
      const alignment = draftAlignments[active.column] ?? "left";
      alignButton.title = `Current alignment: ${alignment}`;
    };
    updateActionState();
    toolbar.append(label, actions);

    const scroll = document.createElement("div");
    scroll.className = "cm-rendered-table-scroll";
    const element = document.createElement("table");
    const head = document.createElement("thead");
    const body = document.createElement("tbody");

    const focusRelativeCell = (row: number, column: number, direction: 1 | -1) => {
      const columnCount = draftRows[0]?.length ?? 1;
      const index = row * columnCount + column + direction;
      if (index < 0) return false;
      if (index >= draftRows.length * columnCount) {
        if (direction === 1) addRow();
        return true;
      }
      const next = { row: Math.floor(index / columnCount), column: index % columnCount };
      section.querySelector<HTMLInputElement>(`input[data-row="${next.row}"][data-column="${next.column}"]`)?.focus();
      return true;
    };

    draftRows.forEach((row, rowIndex) => {
      const tableRow = document.createElement("tr");
      row.forEach((value, columnIndex) => {
        const cell = document.createElement(rowIndex === 0 ? "th" : "td");
        const input = document.createElement("input");
        input.value = value;
        input.dataset.row = String(rowIndex);
        input.dataset.column = String(columnIndex);
        input.setAttribute("aria-label", `${rowIndex === 0 ? "Heading" : `Row ${rowIndex}`}, column ${columnIndex + 1}`);
        input.style.textAlign = draftAlignments[columnIndex] ?? "left";
        const activateCell = () => {
          active = { row: rowIndex, column: columnIndex };
          updateActionState();
        };
        input.addEventListener("focus", activateCell);
        input.addEventListener("pointerdown", activateCell);
        input.addEventListener("click", activateCell);
        input.addEventListener("input", () => {
          draftRows[rowIndex][columnIndex] = input.value;
          dirty = true;
        });
        input.addEventListener("keydown", (event) => {
          if (event.key === "Tab") {
            if (focusRelativeCell(rowIndex, columnIndex, event.shiftKey ? -1 : 1)) event.preventDefault();
          } else if (event.key === "Enter") {
            event.preventDefault();
            const nextRow = rowIndex + 1;
            if (nextRow < draftRows.length) {
              section.querySelector<HTMLInputElement>(`input[data-row="${nextRow}"][data-column="${columnIndex}"]`)?.focus();
            } else {
              addRow();
            }
          } else if (event.key === "Escape") {
            event.preventDefault();
            committing = true;
            view.dispatch({ selection: { anchor: Math.min(view.state.doc.length, this.table.to + 1) } });
            requestAnimationFrame(() => view.focus());
          }
        });
        cell.append(input);
        tableRow.append(cell);
      });
      (rowIndex === 0 ? head : body).append(tableRow);
    });

    element.append(head, body);
    scroll.append(element);
    section.append(toolbar, scroll);
    section.addEventListener("focusout", () => {
      queueMicrotask(() => {
        if (!committing && dirty && !section.contains(document.activeElement)) commit();
      });
    });
    if (pending?.from === this.table.from) {
      requestAnimationFrame(() => {
        const input = section.querySelector<HTMLInputElement>(
          `input[data-row="${pending.position.row}"][data-column="${pending.position.column}"]`,
        );
        input?.focus();
        input?.select();
        if (pendingTableFocus.get(view) === pending) pendingTableFocus.delete(view);
      });
    }
    return section;
  }
}

function selectionTouchesTable(state: EditorState, table: MarkdownTable) {
  return state.selection.ranges.some((range) => range.from <= table.to && range.to >= table.from && range.from !== range.to);
}

function buildTableDecorations(state: EditorState) {
  const builder = new RangeSetBuilder<Decoration>();
  const tables = parseMarkdownTables(state.doc.toString());
  for (const table of tables) {
    const cursor = state.selection.main.head;
    const editingSource = cursor >= table.from && cursor <= table.to;
    if (editingSource || selectionTouchesTable(state, table)) continue;
    builder.add(table.from, table.to, Decoration.replace({ widget: new MarkdownTableWidget(table), block: true }));
  }
  return builder.finish();
}

const tableField = StateField.define<DecorationSet>({
  create: buildTableDecorations,
  update(decorations, transaction) {
    if (transaction.docChanged || transaction.selection) return buildTableDecorations(transaction.state);
    return decorations;
  },
  provide: (field) => [
    EditorView.decorations.from(field),
    EditorView.atomicRanges.of((view) => view.state.field(field)),
  ],
});

export const markdownTableRenderer: Extension = tableField;
