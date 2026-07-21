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
      documentReview: value.documentReview ?? null,
      documentReviewMode: value.documentReviewMode ?? null,
      documentReviewSignature: typeof value.documentReviewSignature === "string" ? value.documentReviewSignature : "",
      documentBrief: value.documentBrief ?? value.documentReview?.brief ?? null,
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
      revisionProposals: [],
      assets: [],
    };
  }
}

export function saveWorkspace(state: WorkspaceState) {
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(state));
}
