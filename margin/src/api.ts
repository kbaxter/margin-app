import type { AmbientResult, ApiEnvelope, ArgumentCorrection, ArgumentSpine, ComputedArtifact, ComputedFormat, DocumentBrief, DocumentReviewResult, EditorialTaskResult, FindingDiscussionResult, FindingKind, FindingResolutionProposal, FindingThreadMessage, ObservationResult, ResearchResult, RevisionProposalResult, Source } from "./types";

type ProvidedContext = Pick<Source, "title" | "detail" | "url" | "content">;

interface ObservationRequest {
  action: "challenge" | "connect";
  document: string;
  selection: string;
  context: ProvidedContext[];
}

interface ResearchRequest {
  directive: string;
  document: string;
  context: ProvidedContext[];
}

interface ComputeRequest extends ResearchRequest {
  format: Exclude<ComputedFormat, "table">;
}

interface EditorialTaskRequest extends ResearchRequest {
  target: string;
}

interface AmbientRequest {
  document: string;
  existingIssueKeys: string[];
  context: ProvidedContext[];
}

interface DocumentReviewRequest {
  document: string;
  context: ProvidedContext[];
}

interface RevisionProposalRequest {
  document: string;
  brief: DocumentBrief;
  argumentSpine: ArgumentSpine;
  argumentCorrections: ArgumentCorrection[];
  context: ProvidedContext[];
}

interface FindingDiscussionRequest {
  document: string;
  finding: {
    kind: FindingKind;
    excerpt: string;
    text: string;
  };
  proposal: FindingResolutionProposal | null;
  messages: Pick<FindingThreadMessage, "role" | "text">[];
  context: ProvidedContext[];
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.error ?? "Margin could not complete that action.");
  }

  return payload as T;
}

export function requestObservation(body: ObservationRequest) {
  return post<ApiEnvelope<ObservationResult>>("/api/observe", body);
}

export function requestResearch(body: ResearchRequest) {
  return post<ApiEnvelope<ResearchResult>>("/api/research", body);
}

export function requestComputedArtifact(body: ComputeRequest) {
  return post<ApiEnvelope<ComputedArtifact>>("/api/compute", body);
}

export function requestEditorialTask(body: EditorialTaskRequest) {
  return post<ApiEnvelope<EditorialTaskResult>>("/api/editorial-task", body);
}

export function requestAmbient(body: AmbientRequest) {
  return post<ApiEnvelope<AmbientResult>>("/api/ambient", body);
}

export function requestDocumentReview(body: DocumentReviewRequest) {
  return post<ApiEnvelope<DocumentReviewResult>>("/api/document-review", body);
}

export function requestRevisionProposals(body: RevisionProposalRequest) {
  return post<ApiEnvelope<RevisionProposalResult>>("/api/revision-proposals", body);
}

export function requestFindingDiscussion(body: FindingDiscussionRequest) {
  return post<ApiEnvelope<FindingDiscussionResult>>("/api/finding-discussion", body);
}
