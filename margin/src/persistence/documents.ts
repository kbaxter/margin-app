import type { DocumentCompanionState, DocumentRecord, WorkspaceState } from "../types";

export function normalizeDocumentContent(content: string) {
  return content.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trimEnd();
}

export function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${value.length}-${(hash >>> 0).toString(36)}`;
}

export function contentHash(content: string) {
  return stableHash(normalizeDocumentContent(content));
}

export function documentFingerprint(fileName: string, content: string) {
  return stableHash(`${fileName.trim().toLocaleLowerCase()}\n${normalizeDocumentContent(content)}`);
}

export function titleFromDocument(content: string, fileName: string) {
  return content.match(/^#\s+(.+)$/m)?.[1]?.trim()
    || fileName.replace(/\.(md|markdown|txt)$/i, "").trim()
    || "Untitled";
}

export function emptyCompanionState(documentId: string): DocumentCompanionState {
  return {
    documentId,
    findings: [],
    findingThreads: {},
    dismissedFindingIds: [],
    sources: [],
    research: null,
    researchMode: null,
    activeDirective: null,
    ambientPaused: false,
    documentReview: null,
    documentReviewMode: null,
    documentReviewSignature: "",
    documentBrief: null,
    argumentCorrections: [],
    revisionProposals: [],
    assets: [],
  };
}

export function companionFromLegacy(documentId: string, workspace: WorkspaceState): DocumentCompanionState {
  return {
    documentId,
    findings: workspace.findings,
    findingThreads: workspace.findingThreads,
    dismissedFindingIds: workspace.dismissedFindingIds,
    sources: workspace.sources,
    research: workspace.research,
    researchMode: workspace.researchMode,
    activeDirective: workspace.activeDirective,
    ambientPaused: workspace.ambientPaused,
    documentReview: workspace.documentReview,
    documentReviewMode: workspace.documentReviewMode,
    documentReviewSignature: workspace.documentReviewSignature,
    documentBrief: workspace.documentBrief,
    argumentCorrections: workspace.argumentCorrections,
    revisionProposals: workspace.revisionProposals,
    assets: workspace.assets,
  };
}

export function sanitizeCompanionState(documentId: string, value: unknown): DocumentCompanionState {
  const empty = emptyCompanionState(documentId);
  if (!value || typeof value !== "object") return empty;
  const candidate = value as Partial<DocumentCompanionState>;
  const documentReview = candidate.documentReview?.argumentSpine ? candidate.documentReview : null;
  return {
    documentId,
    findings: Array.isArray(candidate.findings) ? candidate.findings : [],
    findingThreads: candidate.findingThreads && typeof candidate.findingThreads === "object" ? candidate.findingThreads : {},
    dismissedFindingIds: Array.isArray(candidate.dismissedFindingIds) ? candidate.dismissedFindingIds : [],
    sources: Array.isArray(candidate.sources) ? candidate.sources : [],
    research: candidate.research ?? null,
    researchMode: candidate.researchMode === "live" || candidate.researchMode === "demo" ? candidate.researchMode : null,
    activeDirective: candidate.activeDirective ?? null,
    ambientPaused: Boolean(candidate.ambientPaused),
    documentReview,
    documentReviewMode: documentReview && (candidate.documentReviewMode === "live" || candidate.documentReviewMode === "demo") ? candidate.documentReviewMode : null,
    documentReviewSignature: documentReview && typeof candidate.documentReviewSignature === "string" ? candidate.documentReviewSignature : "",
    documentBrief: candidate.documentBrief ?? documentReview?.brief ?? null,
    argumentCorrections: Array.isArray(candidate.argumentCorrections) ? candidate.argumentCorrections : [],
    revisionProposals: Array.isArray(candidate.revisionProposals) ? candidate.revisionProposals : [],
    assets: Array.isArray(candidate.assets) ? candidate.assets : [],
  };
}

export function sanitizeDocumentRecord(value: unknown): DocumentRecord | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<DocumentRecord>;
  if (typeof candidate.id !== "string" || typeof candidate.fileName !== "string" || typeof candidate.content !== "string") return null;
  const now = new Date(0).toISOString();
  return {
    id: candidate.id,
    fileName: candidate.fileName,
    title: typeof candidate.title === "string" ? candidate.title : titleFromDocument(candidate.content, candidate.fileName),
    content: candidate.content,
    contentHash: typeof candidate.contentHash === "string" ? candidate.contentHash : contentHash(candidate.content),
    fingerprint: typeof candidate.fingerprint === "string" ? candidate.fingerprint : documentFingerprint(candidate.fileName, candidate.content),
    origin: candidate.origin === "file" || candidate.origin === "example" || candidate.origin === "legacy" ? candidate.origin : "new",
    createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : now,
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : now,
    lastOpenedAt: typeof candidate.lastOpenedAt === "string" ? candidate.lastOpenedAt : now,
  };
}

export function updateDocumentRecord(record: DocumentRecord, input: { fileName: string; content: string; now: string; lastOpened?: boolean }): DocumentRecord {
  return {
    ...record,
    fileName: input.fileName,
    title: titleFromDocument(input.content, input.fileName),
    content: input.content,
    contentHash: contentHash(input.content),
    fingerprint: documentFingerprint(input.fileName, input.content),
    updatedAt: input.now,
    lastOpenedAt: input.lastOpened ? input.now : record.lastOpenedAt,
  };
}
