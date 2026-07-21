import type { WorkspaceState } from "./types";

const WORKSPACE_KEY = "margin.workspace.v1";

export function loadWorkspace(fallbackDocument: string): WorkspaceState {
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (!raw) throw new Error("No saved workspace");
    const value = JSON.parse(raw) as Partial<WorkspaceState>;
    if (value.version !== 1 || typeof value.document !== "string") throw new Error("Unsupported workspace");
    const findingThreads = value.findingThreads && typeof value.findingThreads === "object" ? value.findingThreads : {};
    const findings = (Array.isArray(value.findings) ? value.findings : []).map((finding) => {
      if (finding.status !== "resolved" || finding.resolution) return finding;
      const proposal = findingThreads[finding.id]?.proposal;
      const looksApplied = Boolean(
        proposal?.after
        && value.document?.includes(proposal.after)
        && (!proposal.before || !value.document?.includes(proposal.before)),
      );
      return { ...finding, resolution: looksApplied ? "applied" as const : "acknowledged" as const };
    });
    const documentReview = value.documentReview?.argumentSpine ? value.documentReview : null;
    return {
      version: 1,
      document: value.document,
      fileName: typeof value.fileName === "string" ? value.fileName : "untitled.md",
      findings,
      findingThreads,
      dismissedFindingIds: Array.isArray(value.dismissedFindingIds) ? value.dismissedFindingIds : [],
      sources: Array.isArray(value.sources) ? value.sources : [],
      research: value.research ?? null,
      researchMode: value.researchMode ?? null,
      activeDirective: value.activeDirective ?? null,
      ambientPaused: Boolean(value.ambientPaused),
      documentReview,
      documentReviewMode: documentReview ? value.documentReviewMode ?? null : null,
      documentReviewSignature: documentReview && typeof value.documentReviewSignature === "string" ? value.documentReviewSignature : "",
      documentBrief: value.documentBrief ?? documentReview?.brief ?? null,
      argumentCorrections: Array.isArray(value.argumentCorrections) ? value.argumentCorrections : [],
      revisionProposals: Array.isArray(value.revisionProposals) ? value.revisionProposals : [],
      assets: Array.isArray(value.assets) ? value.assets : [],
    };
  } catch {
    return {
      version: 1,
      document: localStorage.getItem("margin.document") ?? fallbackDocument,
      fileName: "the-shape-of-services.md",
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
}

export function saveWorkspace(state: WorkspaceState) {
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(state));
}
