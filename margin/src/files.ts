import type { DocumentAsset } from "./types";

export interface WritableFileHandle {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(data: Blob | string): Promise<void>;
    close(): Promise<void>;
  }>;
}

interface WritableDirectoryHandle {
  name: string;
  values(): AsyncIterableIterator<(WritableFileHandle & { kind: "file" }) | (WritableDirectoryHandle & { kind: "directory" })>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<WritableDirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<WritableFileHandle>;
}

interface PickerWindow extends Window {
  showOpenFilePicker?: (options?: unknown) => Promise<WritableFileHandle[]>;
  showSaveFilePicker?: (options?: unknown) => Promise<WritableFileHandle>;
  showDirectoryPicker?: (options?: unknown) => Promise<WritableDirectoryHandle>;
}

export interface OpenedMarkdown {
  name: string;
  text: string;
  handle: WritableFileHandle | null;
}

export interface OpenedDocumentPackage extends OpenedMarkdown {
  assets: DocumentAsset[];
}

const markdownTypes = [{
  description: "Markdown document",
  accept: { "text/markdown": [".md", ".markdown", ".txt"] },
}];

function fallbackOpen(): Promise<OpenedMarkdown | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".md,.markdown,.txt,text/markdown,text/plain";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      resolve({ name: file.name, text: await file.text(), handle: null });
    }, { once: true });
    input.click();
  });
}

export async function openMarkdown(): Promise<OpenedMarkdown | null> {
  const pickerWindow = window as PickerWindow;
  if (!pickerWindow.showOpenFilePicker) return fallbackOpen();

  try {
    const [handle] = await pickerWindow.showOpenFilePicker({
      multiple: false,
      types: markdownTypes,
      excludeAcceptAllOption: false,
    });
    if (!handle) return null;
    const file = await handle.getFile();
    return { name: file.name, text: await file.text(), handle };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    throw error;
  }
}

function mimeForAsset(name: string): DocumentAsset["mimeType"] | null {
  if (/\.svg$/i.test(name)) return "image/svg+xml";
  if (/\.png$/i.test(name)) return "image/png";
  if (/\.webp$/i.test(name)) return "image/webp";
  if (/\.html?$/i.test(name)) return "text/html";
  if (/\.json$/i.test(name)) return "application/json";
  if (/\.csv$/i.test(name)) return "text/csv";
  return null;
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunk = 32_768;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

export async function openDocumentPackage(): Promise<OpenedDocumentPackage | null> {
  const pickerWindow = window as PickerWindow;
  if (!pickerWindow.showDirectoryPicker) throw new Error("Opening a document package requires a browser with folder access.");
  let directory: WritableDirectoryHandle;
  try {
    directory = await pickerWindow.showDirectoryPicker({ mode: "readwrite" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    throw error;
  }
  let markdownHandle: WritableFileHandle | null = null;
  let assetsDirectory: WritableDirectoryHandle | null = null;
  for await (const entry of directory.values()) {
    if (entry.kind === "file" && /\.(md|markdown|txt)$/i.test(entry.name) && !markdownHandle) markdownHandle = entry;
    if (entry.kind === "directory" && entry.name === "assets") assetsDirectory = entry;
  }
  if (!markdownHandle) throw new Error("That folder does not contain a Markdown document.");
  const markdown = await markdownHandle.getFile();
  const assets: DocumentAsset[] = [];
  if (assetsDirectory) {
    for await (const entry of assetsDirectory.values()) {
      if (entry.kind !== "file") continue;
      const mimeType = mimeForAsset(entry.name);
      if (!mimeType) continue;
      const file = await entry.getFile();
      const binary = mimeType.startsWith("image/") && mimeType !== "image/svg+xml";
      assets.push({
        id: entry.name.replace(/\.[^.]+$/, ""),
        path: `assets/${entry.name}`,
        mimeType,
        content: binary ? bytesToBase64(new Uint8Array(await file.arrayBuffer())) : await file.text(),
        encoding: binary ? "base64" : "utf8",
        createdAt: new Date(file.lastModified).toISOString(),
      });
    }
  }
  return { name: markdown.name, text: await markdown.text(), handle: markdownHandle, assets };
}

function downloadMarkdown(text: string, suggestedName: string) {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = suggestedName;
  link.click();
  URL.revokeObjectURL(url);
}

export async function saveMarkdown(text: string, suggestedName: string, handle: WritableFileHandle | null) {
  const pickerWindow = window as PickerWindow;
  let target = handle;

  if (!target && pickerWindow.showSaveFilePicker) {
    try {
      target = await pickerWindow.showSaveFilePicker({ suggestedName, types: markdownTypes });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return handle;
      throw error;
    }
  }

  if (!target) {
    downloadMarkdown(text, suggestedName);
    return null;
  }

  const writable = await target.createWritable();
  await writable.write(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  await writable.close();
  return target;
}

async function writeHandle(handle: WritableFileHandle, data: Blob | string) {
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}

function assetBlob(asset: DocumentAsset) {
  if (asset.encoding === "utf8") return new Blob([asset.content], { type: asset.mimeType });
  const binary = atob(asset.content);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: asset.mimeType });
}

function downloadAsset(asset: DocumentAsset) {
  const url = URL.createObjectURL(assetBlob(asset));
  const link = document.createElement("a");
  link.href = url;
  link.download = asset.path.replace(/^assets\//, "");
  link.click();
  URL.revokeObjectURL(url);
}

export async function exportDocumentPackage(text: string, fileName: string, assets: DocumentAsset[]) {
  const pickerWindow = window as PickerWindow;
  if (!pickerWindow.showDirectoryPicker) {
    downloadMarkdown(text, fileName);
    assets.forEach(downloadAsset);
    return;
  }
  let directory: WritableDirectoryHandle;
  try {
    directory = await pickerWindow.showDirectoryPicker({ mode: "readwrite" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    throw error;
  }
  await writeHandle(await directory.getFileHandle(fileName, { create: true }), new Blob([text], { type: "text/markdown;charset=utf-8" }));
  if (assets.length === 0) return;
  const assetDirectory = await directory.getDirectoryHandle("assets", { create: true });
  for (const asset of assets) {
    const name = asset.path.replace(/^assets\//, "");
    await writeHandle(await assetDirectory.getFileHandle(name, { create: true }), assetBlob(asset));
  }
}
