export type FindingKind = "shift" | "tension" | "open-thread";
export type FindingStatus = "open" | "resolved";

export interface Finding {
  id: string;
  kind: FindingKind;
  line: number;
  excerpt: string;
  text: string;
  status?: FindingStatus;
  resolution?: "applied" | "acknowledged";
}

export interface FindingThreadMessage {
  id: string;
  role: "writer" | "margin";
  text: string;
}

export interface FindingResolutionProposal {
  title: string;
  explanation: string;
  before: string | null;
  after: string | null;
}

export interface FindingThread {
  messages: FindingThreadMessage[];
  proposal: FindingResolutionProposal | null;
  mode: "live" | "demo" | null;
}

export interface FindingDiscussionResult {
  issue: string;
  response: string;
  proposal: FindingResolutionProposal | null;
}

export interface Source {
  id: string;
  title: string;
  detail: string;
  kind: "provided" | "discovered";
  url?: string;
  content?: string;
  documentLinked?: boolean;
}

export interface Directive {
  id: string;
  from: number;
  to: number;
  instruction: string;
  query: string;
  format: DirectiveFormat;
  target?: string;
  targetFrom?: number;
  targetTo?: number;
  status: "ready" | "running" | "live" | "stale" | "frozen";
}

export type ComputedFormat = "table" | "chart" | "diagram" | "image" | "widget";
export type DirectiveFormat = ComputedFormat | "edit";

export interface ResearchSource {
  title: string;
  url: string;
  locator: string | null;
}

export interface ResearchRow {
  label: string;
  values: string[];
}

export interface ResearchResult {
  title: string;
  unit: string;
  columns: string[];
  rows: ResearchRow[];
  note: string;
  sources: ResearchSource[];
}

export interface ChartSeries {
  name: string;
  values: number[];
}

export interface ChartResult {
  kind: "chart";
  title: string;
  chartType: "bar" | "line" | "dot";
  unit: string;
  categories: string[];
  series: ChartSeries[];
  note: string;
  sources: ResearchSource[];
}

export interface DiagramNode {
  id: string;
  label: string;
  detail: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label: string;
}

export interface DiagramResult {
  kind: "diagram";
  title: string;
  direction: "horizontal" | "vertical";
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  note: string;
  sources: ResearchSource[];
}

export interface ImageResult {
  kind: "image";
  title: string;
  alt: string;
  caption: string;
  imageUrl: string;
  sourceType: "retrieved" | "generated";
  prompt: string | null;
  sources: ResearchSource[];
}

export interface WidgetInput {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit: string;
}

export interface WidgetStep {
  id: string;
  operation: "constant" | "add" | "subtract" | "multiply" | "divide" | "power";
  left: string;
  right: string;
  value: number;
}

export interface WidgetResult {
  kind: "widget";
  title: string;
  description: string;
  inputs: WidgetInput[];
  steps: WidgetStep[];
  outputStepId: string;
  outputLabel: string;
  outputUnit: string;
  note: string;
  sources: ResearchSource[];
}

export interface EditorialTaskResult {
  kind: "edit";
  title: string;
  summary: string;
  before: string;
  after: string;
  sources: ResearchSource[];
}

export type ComputedArtifact =
  | ({ kind: "table" } & ResearchResult)
  | ChartResult
  | DiagramResult
  | ImageResult
  | WidgetResult;

export type DirectiveResult = ComputedArtifact | EditorialTaskResult;

export interface DocumentAsset {
  id: string;
  path: string;
  mimeType: "image/svg+xml" | "image/png" | "image/webp" | "text/html" | "application/json" | "text/csv";
  content: string;
  encoding: "utf8" | "base64";
  createdAt: string;
  sourceUrl?: string;
}

export interface ObservationResult {
  finding: string | null;
  anchor: string | null;
}

export interface AmbientFindingResult {
  issueKey: string;
  kind: FindingKind;
  excerpt: string;
  text: string;
}

export interface AmbientResult {
  findings: AmbientFindingResult[];
}

export interface DocumentBrief {
  purpose: string;
  audience: string;
  thesis: string;
  voice: string;
}

export type DocumentReviewCategory = "structure" | "development" | "tension" | "style";

export interface DocumentReviewNote {
  id: string;
  category: DocumentReviewCategory;
  title: string;
  text: string;
}

export type ArgumentClaimRole = "premise" | "development" | "hinge" | "conclusion";
export type ArgumentClaimAssessment = "grounded" | "developing" | "contested" | "open";
export type ArgumentClaimRelationship = "opens" | "supports" | "depends-on" | "complicates" | "resolves";

export interface ArgumentSpineClaim {
  id: string;
  role: ArgumentClaimRole;
  text: string;
  excerpt: string;
  relationship: ArgumentClaimRelationship | null;
  assessment: ArgumentClaimAssessment;
  note: string;
}

export interface ArgumentSpine {
  reading: string;
  claims: ArgumentSpineClaim[];
}

export interface ArgumentCorrection {
  claimId: string;
  original: string;
  revised: string;
}

export interface DocumentReviewResult {
  brief: DocumentBrief;
  argumentSpine: ArgumentSpine;
  notes: DocumentReviewNote[];
}

export type RevisionProposalKind = "structural" | "content" | "style";

export interface RevisionProposal {
  id: string;
  kind: RevisionProposalKind;
  title: string;
  target: string;
  rationale: string;
  suggestion: string;
}

export interface RevisionProposalResult {
  proposals: RevisionProposal[];
}

export interface ApiEnvelope<T> {
  mode: "live" | "demo";
  result: T;
}

export interface WorkspaceState {
  version: 1;
  document: string;
  fileName: string;
  findings: Finding[];
  findingThreads: Record<string, FindingThread>;
  dismissedFindingIds: string[];
  sources: Source[];
  research: ResearchResult | null;
  researchMode: "live" | "demo" | null;
  activeDirective: Directive | null;
  ambientPaused: boolean;
  documentReview: DocumentReviewResult | null;
  documentReviewMode: "live" | "demo" | null;
  documentReviewSignature: string;
  documentBrief: DocumentBrief | null;
  argumentCorrections: ArgumentCorrection[];
  revisionProposals: RevisionProposal[];
  assets: DocumentAsset[];
}

export interface DocumentRecord {
  id: string;
  fileName: string;
  title: string;
  /** Local working snapshot used to restore the editor after a browser reload. */
  content: string;
  contentHash: string;
  fingerprint: string;
  origin: "new" | "file" | "example" | "legacy";
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
}

export interface DocumentCompanionState {
  documentId: string;
  findings: Finding[];
  findingThreads: Record<string, FindingThread>;
  dismissedFindingIds: string[];
  sources: Source[];
  research: ResearchResult | null;
  researchMode: "live" | "demo" | null;
  activeDirective: Directive | null;
  ambientPaused: boolean;
  documentReview: DocumentReviewResult | null;
  documentReviewMode: "live" | "demo" | null;
  documentReviewSignature: string;
  documentBrief: DocumentBrief | null;
  argumentCorrections: ArgumentCorrection[];
  revisionProposals: RevisionProposal[];
  assets: DocumentAsset[];
}

export interface DocumentSession {
  record: DocumentRecord;
  companion: DocumentCompanionState;
}
