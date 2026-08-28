import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Archive, BookOpen, Check, ChevronDown, ChevronRight, CircleDot, Eye, FilePlus2, FileSearch, FileText, FolderOpen, GitBranch, Globe2, Link2, LoaderCircle, LocateFixed, MessageCircle, Pause, Pencil, Pin, Play, RotateCcw, Save, Search, Send, X } from "lucide-react";
import { requestAmbient, requestComputedArtifact, requestDocumentReview, requestEditorialTask, requestFindingDiscussion, requestObservation, requestResearch, requestRevisionProposals } from "./api";
import { applyEditorialTask, documentFileName, extractDocumentSources, parseDirectives, removeDirective, renameMarkdownDocument, replaceDirectiveWithArtifact, researchToMarkdown } from "./document";
import Editor, { type DirectiveControlPhase, type FindingPosition } from "./editor";
import { exportDocumentPackage, openDocumentPackage, openMarkdown, saveMarkdown, type WritableFileHandle } from "./files";
import { createDocumentPersistence, updateDocumentRecord, type DocumentPersistence } from "./persistence/index";
import { materializeArtifact, reviseArtifactAssets } from "./artifacts";
import type { ArgumentCorrection, ArgumentSpineClaim, ComputedArtifact, ComputedFormat, Directive, DirectiveResult, DocumentBrief, DocumentCompanionState, DocumentRecord, DocumentReviewResult, DocumentSession, EditorialTaskResult, Finding, FindingKind, FindingThread, FindingThreadMessage, ResearchResult, RevisionProposal, Source } from "./types";
import marginMark from "./assets/margin-mark-v2.svg";
import ternusExample from "../examples/apples-next-ceo-is-a-hardware-engineer.md?raw";
import modelsExample from "../examples/three-models-three-product-philosophies.md?raw";

const STARTER = `# The shape of services

Apple increasingly describes itself through the installed base rather than the device sale. That shift matters: the customer relationship now outlives any one piece of hardware.

Services revenue has grown into the clearest expression of that relationship. But treating Services as a single business conceals the different economics—and the different kinds of trust—inside it.

#[research Apple’s revenue by product segment for the last 3 fiscal years; use annual reports and format it as a table]

The interesting question is not whether Apple can sell more services. It is whether the services make the devices more valuable without making the relationship feel extractive.
`;

const EXAMPLE_DOCUMENTS = {
  "example-ternus": {
    title: "Apple’s Next CEO Is a Hardware Engineer",
    fileName: "apples-next-ceo-is-a-hardware-engineer.md",
    document: ternusExample,
  },
  "example-models": {
    title: "Three Models, Three Product Philosophies",
    fileName: "three-models-three-product-philosophies.md",
    document: modelsExample,
  },
} as const;

const FINDING_LABELS: Record<FindingKind, string> = {
  shift: "Shift",
  tension: "Tension",
  "open-thread": "Open thread",
};

function tokenizeDiff(value: string) {
  return value.match(/\s+|[A-Za-z0-9À-ž]+(?:[’'-][A-Za-z0-9À-ž]+)*|[^\s]/g) ?? [];
}

function wordDiff(before: string, after: string) {
  const beforeTokens = tokenizeDiff(before);
  const afterTokens = tokenizeDiff(after);
  let prefix = 0;
  while (prefix < beforeTokens.length && prefix < afterTokens.length && beforeTokens[prefix] === afterTokens[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < beforeTokens.length - prefix
    && suffix < afterTokens.length - prefix
    && beforeTokens[beforeTokens.length - 1 - suffix] === afterTokens[afterTokens.length - 1 - suffix]
  ) suffix += 1;
  return {
    prefix: beforeTokens.slice(0, prefix).join(""),
    before: beforeTokens.slice(prefix, beforeTokens.length - suffix).join(""),
    after: afterTokens.slice(prefix, afterTokens.length - suffix).join(""),
    suffix: suffix > 0 ? beforeTokens.slice(beforeTokens.length - suffix).join("") : "",
  };
}

function FindingDiff({ before, after }: { before: string; after: string }) {
  const diff = wordDiff(before, after);
  return (
    <div className="finding-diff">
      <div><span>Before</span><p>{diff.prefix}{diff.before && <del>{diff.before}</del>}{diff.suffix}</p></div>
      <div><span>After</span><p>{diff.prefix}{diff.after && <ins>{diff.after}</ins>}{diff.suffix}</p></div>
    </div>
  );
}

interface PrefetchedDirectiveResearch {
  result: DirectiveResult;
  mode: "live" | "demo";
}

interface DirectiveResearchState {
  phase: DirectiveControlPhase;
  result?: DirectiveResult;
  mode?: "live" | "demo";
  error?: string;
}

type ExampleDocumentId = keyof typeof EXAMPLE_DOCUMENTS;
type PendingDocumentAction = { kind: "new" | "open" | ExampleDocumentId | "recent"; documentId?: string };
type AmbientStatus = "idle" | "waiting" | "analyzing" | "quiet";
type DocumentReviewStatus = "idle" | "waiting" | "analyzing" | "ready" | "error";
type ActiveShelf = "context" | "review" | null;

function directiveKey(directive: Directive) {
  return `${directive.format}:${directive.query.trim()}:${directive.target?.trim() ?? ""}`;
}

function briefsMatch(left: DocumentBrief | null, right: DocumentBrief | null) {
  return Boolean(left && right
    && left.purpose === right.purpose
    && left.audience === right.audience
    && left.thesis === right.thesis
    && left.voice === right.voice);
}

function documentSignature(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${value.length}-${(hash >>> 0).toString(36)}`;
}

function fileSizeLabel(bytes: number) {
  return bytes < 1_000 ? `${bytes} B` : `${Math.round(bytes / 1_000)} KB`;
}

function ActionButton({ icon, label, onClick, disabled = false }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="action-button" onClick={onClick} disabled={disabled} type="button">
      {icon}
      <span>{label}</span>
    </button>
  );
}

interface MarginDocumentProps {
  initialSession: DocumentSession;
  initialFileHandle: WritableFileHandle | null;
  persistence: DocumentPersistence;
  recentDocuments: DocumentRecord[];
  onActivate: (session: DocumentSession, handle?: WritableFileHandle | null) => Promise<void>;
  onRefreshDocuments: () => Promise<void>;
}

export default function App() {
  const persistence = useMemo(() => createDocumentPersistence(), []);
  const [activeSession, setActiveSession] = useState<DocumentSession | null>(null);
  const [activeFileHandle, setActiveFileHandle] = useState<WritableFileHandle | null>(null);
  const [recentDocuments, setRecentDocuments] = useState<DocumentRecord[]>([]);
  const [initializationError, setInitializationError] = useState<string | null>(null);

  const refreshDocuments = useCallback(async () => {
    setRecentDocuments(await persistence.listDocuments());
  }, [persistence]);

  useEffect(() => {
    let cancelled = false;
    void persistence.initialize(STARTER).then(async (session) => {
      if (cancelled) return;
      setActiveSession(session);
      await refreshDocuments();
    }).catch((error: unknown) => {
      if (!cancelled) setInitializationError(error instanceof Error ? error.message : "Margin could not open its local document library.");
    });
    return () => { cancelled = true; };
  }, [persistence, refreshDocuments]);

  const activate = useCallback(async (session: DocumentSession, handle: WritableFileHandle | null = null) => {
    setActiveSession(session);
    setActiveFileHandle(handle);
    await refreshDocuments();
  }, [refreshDocuments]);

  if (initializationError) {
    return <main className="app initialization-boundary"><span className="eyebrow">Local library unavailable</span><p>{initializationError}</p></main>;
  }
  if (!activeSession) {
    return <main className="app initialization-boundary"><LoaderCircle className="spin" size={17} /><span>Opening your draft…</span></main>;
  }

  return (
    <MarginDocument
      key={activeSession.record.id}
      initialSession={activeSession}
      initialFileHandle={activeFileHandle}
      persistence={persistence}
      recentDocuments={recentDocuments}
      onActivate={activate}
      onRefreshDocuments={refreshDocuments}
    />
  );
}

function MarginDocument({ initialSession, initialFileHandle, persistence, recentDocuments, onActivate, onRefreshDocuments }: MarginDocumentProps) {
  const initialWorkspace = initialSession.companion;
  const recordRef = useRef(initialSession.record);
  const [document, setDocument] = useState(initialSession.record.content);
  const [fileName, setFileName] = useState(initialSession.record.fileName);
  const [fileHandle, setFileHandle] = useState<WritableFileHandle | null>(initialFileHandle);
  const [fileDirty, setFileDirty] = useState(false);
  const [findings, setFindings] = useState<Finding[]>(initialWorkspace.findings);
  const [findingThreads, setFindingThreads] = useState<Record<string, FindingThread>>(initialWorkspace.findingThreads);
  const [findingPositions, setFindingPositions] = useState<Record<string, number | null>>({});
  const [dismissedFindingIds, setDismissedFindingIds] = useState<string[]>(initialWorkspace.dismissedFindingIds);
  const [ambientPaused, setAmbientPaused] = useState(initialWorkspace.ambientPaused);
  const [ambientStatus, setAmbientStatus] = useState<AmbientStatus>("idle");
  const [activeFinding, setActiveFinding] = useState<string | null>(null);
  const [hoveredAppliedChange, setHoveredAppliedChange] = useState<string | null>(null);
  const [pinnedAppliedChange, setPinnedAppliedChange] = useState<string | null>(null);
  const [discussionFinding, setDiscussionFinding] = useState<string | null>(null);
  const [findingDrafts, setFindingDrafts] = useState<Record<string, string>>({});
  const [findingDiscussionStatus, setFindingDiscussionStatus] = useState<Record<string, "idle" | "running" | "error">>({});
  const [activeShelf, setActiveShelf] = useState<ActiveShelf>(null);
  const [selection, setSelection] = useState({ from: 0, to: 0, text: "" });
  const [observation, setObservation] = useState<string | null>(null);
  const [observationLabel, setObservationLabel] = useState("Observation");
  const [observationMode, setObservationMode] = useState<"live" | "demo" | null>(null);
  const [runningAction, setRunningAction] = useState<"challenge" | "connect" | "research" | null>(null);
  const [activeDirective, setActiveDirective] = useState<Directive | null>(initialWorkspace.activeDirective);
  const [research, setResearch] = useState<ResearchResult | null>(initialWorkspace.research);
  const [researchMode, setResearchMode] = useState<"live" | "demo" | null>(initialWorkspace.researchMode);
  const [sources, setSources] = useState<Source[]>(initialWorkspace.sources);
  const [contextUrlOpen, setContextUrlOpen] = useState(false);
  const [contextUrl, setContextUrl] = useState("");
  const [contextError, setContextError] = useState<string | null>(null);
  const [documentReview, setDocumentReview] = useState<DocumentReviewResult | null>(initialWorkspace.documentReview);
  const [documentReviewMode, setDocumentReviewMode] = useState<"live" | "demo" | null>(initialWorkspace.documentReviewMode);
  const [documentReviewStatus, setDocumentReviewStatus] = useState<DocumentReviewStatus>(initialWorkspace.documentReview ? "ready" : "idle");
  const [documentReviewNonce, setDocumentReviewNonce] = useState(0);
  const [documentBrief, setDocumentBrief] = useState<DocumentBrief | null>(initialWorkspace.documentBrief);
  const [argumentCorrections, setArgumentCorrections] = useState<ArgumentCorrection[]>(initialWorkspace.argumentCorrections);
  const [selectedArgumentId, setSelectedArgumentId] = useState<string | null>(null);
  const [editingArgumentId, setEditingArgumentId] = useState<string | null>(null);
  const [argumentCorrectionDraft, setArgumentCorrectionDraft] = useState("");
  const [revisionProposals, setRevisionProposals] = useState<RevisionProposal[]>(initialWorkspace.revisionProposals);
  const [assets, setAssets] = useState(initialWorkspace.assets);
  const [revisionStatus, setRevisionStatus] = useState<"idle" | "running" | "error">("idle");
  const [directiveResearch, setDirectiveResearch] = useState<Record<string, DirectiveResearchState>>({});
  const [documentMenuOpen, setDocumentMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [pendingDocumentAction, setPendingDocumentAction] = useState<PendingDocumentAction | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const ambientTimer = useRef<number | undefined>(undefined);
  const documentReviewTimer = useRef<number | undefined>(undefined);
  const documentRef = useRef(document);
  const reviewedDocumentRef = useRef(
    initialWorkspace.documentReview && initialWorkspace.documentReviewSignature === documentSignature(initialSession.record.content)
      ? initialSession.record.content
      : "",
  );
  const briefCustomizedRef = useRef(!briefsMatch(initialWorkspace.documentBrief, initialWorkspace.documentReview?.brief ?? null));
  const directiveResearchRef = useRef<Record<string, DirectiveResearchState>>({});
  const directivePromisesRef = useRef(new Map<string, Promise<PrefetchedDirectiveResearch>>());
  const documentMenuRef = useRef<HTMLDivElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const contextFileInputRef = useRef<HTMLInputElement | null>(null);
  const directives = useMemo(() => parseDirectives(document), [document]);
  const documentTitle = useMemo(() => document.match(/^#\s+(.+)$/m)?.[1]?.trim() || fileName.replace(/\.(md|markdown|txt)$/i, "") || "Untitled", [document, fileName]);
  const documentLinkedSources = useMemo(() => extractDocumentSources(document), [document]);
  const providedSources = useMemo(() => sources.filter((source) => source.kind === "provided"), [sources]);
  const discoveredSources = useMemo(() => {
    const providedUrls = new Set(providedSources.flatMap((source) => source.url ? [source.url] : []));
    const rememberedByUrl = new Map(sources.filter((source) => source.kind === "discovered" && source.url).map((source) => [source.url!, source]));
    const byUrl = new Map<string, Source>();
    documentLinkedSources.forEach((linked) => {
      if (!linked.url || providedUrls.has(linked.url)) return;
      const remembered = rememberedByUrl.get(linked.url);
      byUrl.set(linked.url, {
        ...linked,
        ...(remembered ?? {}),
        documentLinked: true,
        detail: remembered?.detail ?? linked.detail,
      });
    });
    rememberedByUrl.forEach((source, url) => {
      if (!providedUrls.has(url) && !byUrl.has(url) && !source.documentLinked) byUrl.set(url, source);
    });
    return [...byUrl.values()];
  }, [documentLinkedSources, providedSources, sources]);
  const sourceCount = providedSources.length + discoveredSources.length;
  const providedContext = useMemo(() => providedSources.map(({ title, detail, url, content }) => ({ title, detail, url, content })), [providedSources]);
  const providedContextSignature = JSON.stringify(providedContext);
  const openFindingCount = findings.filter((finding) => finding.status !== "resolved").length;
  const highlightedFindingId = hoveredAppliedChange ?? pinnedAppliedChange;
  const appliedChangeHighlight = useMemo(() => {
    if (!highlightedFindingId) return null;
    const finding = findings.find((item) => item.id === highlightedFindingId && item.resolution === "applied");
    const proposal = finding ? findingThreads[finding.id]?.proposal : null;
    if (!finding || !proposal?.before || !proposal.after) return null;
    const diff = wordDiff(proposal.before, proposal.after);
    return {
      findingId: finding.id,
      excerpt: finding.excerpt,
      fromOffset: diff.prefix.length,
      toOffset: proposal.after.length - diff.suffix.length,
    };
  }, [findingThreads, findings, highlightedFindingId]);

  useEffect(() => {
    documentRef.current = document;
  }, [document]);

  useEffect(() => {
    setAssets((current) => {
      const next = current.filter((asset) => {
        const family = asset.id.replace(/-(data|interactive)$/, "");
        return document.includes(family);
      });
      return next.length === current.length ? current : next;
    });
  }, [document]);

  const briefCustomized = !briefsMatch(documentBrief, documentReview?.brief ?? null);
  const argumentCorrectionsById = useMemo(() => new Map(argumentCorrections.map((correction) => [correction.claimId, correction])), [argumentCorrections]);
  const argumentImpactStart = useMemo(() => {
    if (!documentReview || argumentCorrections.length === 0) return -1;
    const correctedIds = new Set(argumentCorrections.map((correction) => correction.claimId));
    return documentReview.argumentSpine.claims.findIndex((claim) => correctedIds.has(claim.id));
  }, [argumentCorrections, documentReview]);
  const selectedArgumentClaim = useMemo(
    () => documentReview?.argumentSpine.claims.find((claim) => claim.id === selectedArgumentId) ?? null,
    [documentReview, selectedArgumentId],
  );

  useEffect(() => {
    briefCustomizedRef.current = briefCustomized;
  }, [briefCustomized]);

  useEffect(() => {
    if (renaming) renameInputRef.current?.select();
  }, [renaming]);

  useEffect(() => {
    if (!documentMenuOpen) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!documentMenuRef.current?.contains(event.target as Node)) setDocumentMenuOpen(false);
    };
    window.addEventListener("pointerdown", closeOnOutsidePress);
    return () => window.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [documentMenuOpen]);

  const companionState = useMemo<DocumentCompanionState>(() => ({
    documentId: recordRef.current.id,
    findings,
    findingThreads,
    dismissedFindingIds,
    sources,
    research,
    researchMode,
    activeDirective,
    ambientPaused,
    documentReview,
    documentReviewMode,
    documentReviewSignature: reviewedDocumentRef.current ? documentSignature(reviewedDocumentRef.current) : "",
    documentBrief,
    argumentCorrections,
    revisionProposals,
    assets,
  }), [activeDirective, ambientPaused, argumentCorrections, assets, dismissedFindingIds, documentBrief, documentReview, documentReviewMode, findingThreads, findings, research, researchMode, revisionProposals, sources]);

  const persistCurrentSession = useCallback(async (lastOpened = false) => {
    const record = updateDocumentRecord(recordRef.current, {
      fileName,
      content: document,
      now: new Date().toISOString(),
      lastOpened,
    });
    recordRef.current = record;
    await persistence.saveSession(record, { ...companionState, documentId: record.id });
    return record;
  }, [companionState, document, fileName, persistence]);

  useEffect(() => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void persistCurrentSession().catch(() => {
        // A later save retries. Markdown editing must remain available if IndexedDB is temporarily unavailable.
      });
    }, 350);
    return () => window.clearTimeout(saveTimer.current);
  }, [persistCurrentSession]);

  useEffect(() => {
    window.clearTimeout(ambientTimer.current);
    let cancelled = false;
    if (ambientPaused || document.length < 200 || openFindingCount >= 3) {
      setAmbientStatus("idle");
      return;
    }

    const snapshot = document;
    setAmbientStatus("waiting");
    ambientTimer.current = window.setTimeout(async () => {
      if (cancelled) return;
      setAmbientStatus("analyzing");
      try {
        const existingIssueKeys = [...findings.map((finding) => finding.id), ...dismissedFindingIds];
        const response = await requestAmbient({ document: snapshot, existingIssueKeys, context: providedContext });
        if (cancelled || documentRef.current !== snapshot) return;
        const next = response.result.findings.map((finding) => {
          const position = snapshot.indexOf(finding.excerpt);
          return {
            id: finding.issueKey,
            kind: finding.kind,
            line: position < 0 ? 1 : snapshot.slice(0, position).split("\n").length,
            excerpt: finding.excerpt,
            text: finding.text,
            status: "open" as const,
          } satisfies Finding;
        });
        setAmbientStatus(next.length === 0 ? "quiet" : "idle");
        if (next.length === 0) return;
        setFindings((current) => {
          const known = new Set(current.map((finding) => finding.id));
          const capacity = Math.max(0, 3 - current.filter((finding) => finding.status !== "resolved").length);
          return [...current, ...next.filter((finding) => !known.has(finding.id)).slice(0, capacity)];
        });
      } catch {
        if (!cancelled && documentRef.current === snapshot) setAmbientStatus("idle");
        // Ambient intelligence should never interrupt writing with an error.
      }
    }, 2200);

    return () => {
      cancelled = true;
      window.clearTimeout(ambientTimer.current);
    };
  }, [ambientPaused, dismissedFindingIds, document, findings, openFindingCount, providedContextSignature]);

  useEffect(() => {
    window.clearTimeout(documentReviewTimer.current);
    let cancelled = false;
    if (document.length < 400) {
      setDocumentReviewStatus("idle");
      return;
    }
    if (reviewedDocumentRef.current === document && documentReview) {
      setDocumentReviewStatus("ready");
      return;
    }

    const snapshot = document;
    setDocumentReviewStatus("waiting");
    documentReviewTimer.current = window.setTimeout(async () => {
      if (cancelled) return;
      setDocumentReviewStatus("analyzing");
      try {
        const response = await requestDocumentReview({ document: snapshot, context: providedContext });
        if (cancelled || documentRef.current !== snapshot) return;
        reviewedDocumentRef.current = snapshot;
        setDocumentReview(response.result);
        setDocumentReviewMode(response.mode);
        setDocumentBrief((current) => briefCustomizedRef.current && current ? current : response.result.brief);
        setArgumentCorrections([]);
        setSelectedArgumentId(null);
        setEditingArgumentId(null);
        setRevisionProposals([]);
        setDocumentReviewStatus("ready");
      } catch {
        if (!cancelled && documentRef.current === snapshot) setDocumentReviewStatus("error");
      }
    }, 4200);

    return () => {
      cancelled = true;
      window.clearTimeout(documentReviewTimer.current);
    };
  }, [document, documentReview, documentReviewNonce, providedContextSignature]);

  const handleFindingPositions = useCallback((positions: FindingPosition[]) => {
    const next = Object.fromEntries(positions.map(({ id, top }) => [id, top]));
    setFindingPositions((current) => {
      const currentKeys = Object.keys(current);
      const nextKeys = Object.keys(next);
      const unchanged = currentKeys.length === nextKeys.length
        && nextKeys.every((key) => current[key] === next[key]);
      return unchanged ? current : next;
    });
  }, []);

  const collectSources = useCallback((result: Pick<ComputedArtifact, "sources">, documentLinked = false) => {
    setSources((current) => {
      const byUrl = new Map(current.map((source) => [source.url ?? source.id, source]));
      result.sources.forEach((source, index) => {
        const existing = byUrl.get(source.url);
        if (existing?.kind === "provided") return;
        byUrl.set(source.url, {
          id: existing?.id ?? `source-${index}-${source.url}`,
          title: source.title,
          detail: source.locator ?? "Web source",
          kind: "discovered",
          url: source.url,
          documentLinked: documentLinked || existing?.documentLinked,
        });
      });
      return [...byUrl.values()];
    });
  }, []);

  const invalidateContextAnalysis = useCallback(() => {
    reviewedDocumentRef.current = "";
    setDocumentReviewNonce((value) => value + 1);
    setArgumentCorrections([]);
    setSelectedArgumentId(null);
    setEditingArgumentId(null);
    setRevisionProposals([]);
    setRevisionStatus("idle");
    directivePromisesRef.current.clear();
    directiveResearchRef.current = {};
    setDirectiveResearch({});
  }, []);

  const addContextFiles = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (files.length === 0) return;
    setContextError(null);

    const supported = /\.(md|markdown|txt|csv|json|html?)$/i;
    const accepted: Source[] = [];
    let remainingContextBytes = 750_000 - providedSources.reduce((total, source) => total + (source.content?.length ?? 0), 0);
    for (const file of files) {
      if (!supported.test(file.name)) {
        setContextError("Margin currently accepts Markdown, text, CSV, JSON, and HTML context files.");
        continue;
      }
      if (file.size > 250_000) {
        setContextError(`${file.name} is larger than the 250 KB context limit.`);
        continue;
      }
      if (file.size > remainingContextBytes) {
        setContextError("This document has reached its 750 KB provided-context limit.");
        continue;
      }
      accepted.push({
        id: `provided-file-${file.name}-${file.lastModified}`,
        title: file.name,
        detail: `Provided file · ${fileSizeLabel(file.size)}`,
        kind: "provided",
        content: await file.text(),
      });
      remainingContextBytes -= file.size;
    }

    if (accepted.length === 0) return;
    setSources((current) => {
      const known = new Set(current.map((source) => source.id));
      return [...current, ...accepted.filter((source) => !known.has(source.id))].slice(0, 20);
    });
    invalidateContextAnalysis();
  }, [invalidateContextAnalysis, providedSources]);

  const addContextUrl = useCallback(() => {
    setContextError(null);
    try {
      const parsed = new URL(contextUrl.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("Unsupported URL");
      const normalized = parsed.href;
      if ([...providedSources, ...discoveredSources].some((source) => source.url === normalized)) {
        setContextError("That URL is already in this document’s context.");
        return;
      }
      const source: Source = {
        id: `provided-url-${normalized}`,
        title: parsed.hostname.replace(/^www\./, ""),
        detail: normalized,
        kind: "provided",
        url: normalized,
      };
      setSources((current) => [...current, source].slice(0, 20));
      setContextUrl("");
      setContextUrlOpen(false);
      invalidateContextAnalysis();
    } catch {
      setContextError("Enter a complete http or https URL.");
    }
  }, [contextUrl, discoveredSources, invalidateContextAnalysis, providedSources]);

  const removeSource = useCallback((id: string) => {
    const removed = sources.find((source) => source.id === id);
    setSources((current) => current.filter((source) => source.id !== id));
    if (removed?.kind === "provided") invalidateContextAnalysis();
  }, [invalidateContextAnalysis, sources]);

  const acceptResearch = useCallback((result: ResearchResult, mode: "live" | "demo") => {
    setResearch(result);
    setResearchMode(mode);
    collectSources(result);
    setActiveShelf("context");
  }, [collectSources]);

  const updateDirectiveResearch = useCallback((key: string, state: DirectiveResearchState) => {
    const next = { ...directiveResearchRef.current, [key]: state };
    directiveResearchRef.current = next;
    setDirectiveResearch(next);
  }, []);

  const ensureDirectiveResearch = useCallback((directive: Directive) => {
    const key = directiveKey(directive);
    const cached = directiveResearchRef.current[key];
    if (cached?.phase === "ready" && cached.result && cached.mode) {
      return Promise.resolve({ result: cached.result, mode: cached.mode });
    }

    const pending = directivePromisesRef.current.get(key);
    if (pending) return pending;

    updateDirectiveResearch(key, { phase: "preparing" });
    const snapshot = documentRef.current;
    const request = (directive.format === "edit"
      ? requestEditorialTask({ directive: directive.query, target: directive.target ?? "", document: snapshot, context: providedContext })
      : directive.format === "table"
        ? requestResearch({ directive: directive.query, document: snapshot, context: providedContext }).then((response) => ({ ...response, result: { kind: "table" as const, ...response.result } }))
        : requestComputedArtifact({ format: directive.format, directive: directive.query, document: snapshot, context: providedContext }))
      .then((response) => {
        const completed = { result: response.result, mode: response.mode } satisfies PrefetchedDirectiveResearch;
        updateDirectiveResearch(key, { phase: "ready", ...completed });
        return completed;
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Margin could not complete that in-draft request.";
        updateDirectiveResearch(key, { phase: "error", error: message });
        throw error;
      })
      .finally(() => directivePromisesRef.current.delete(key));

    directivePromisesRef.current.set(key, request);
    return request;
  }, [providedContextSignature, updateDirectiveResearch]);

  useEffect(() => {
    const candidate = directives.find((directive) => !directiveResearch[directiveKey(directive)]);
    if (!candidate) return;
    const timer = window.setTimeout(() => {
      void ensureDirectiveResearch(candidate).catch(() => {
        // Prefetch failures stay quiet until the writer explicitly retries.
      });
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [directiveResearch, directives, ensureDirectiveResearch]);

  const insertDirectiveResearch = useCallback((directive: Directive, prefetched: PrefetchedDirectiveResearch) => {
    const result = prefetched.result;
    if (result.kind === "edit") {
      setDocument((current) => applyEditorialTask(current, directive, result));
      collectSources(result, true);
      setActiveDirective(null);
      setFileDirty(true);
      return;
    }
    const materialized = materializeArtifact(result);
    setDocument((current) => replaceDirectiveWithArtifact(current, directive, result, materialized.primaryPath, materialized.interactivePath));
    if (materialized.assets.length > 0) {
      setAssets((current) => {
        const next = new Map(current.map((asset) => [asset.path, asset]));
        materialized.assets.forEach((asset) => next.set(asset.path, asset));
        return [...next.values()];
      });
    }
    collectSources(prefetched.result, true);
    setActiveDirective(null);
    setFileDirty(true);
  }, [collectSources]);

  const dismissDirectiveTask = useCallback((directive: Directive) => {
    setDocument((current) => removeDirective(current, directive));
    setActiveDirective(null);
    setFileDirty(true);
  }, []);

  const changeDirectiveFormat = useCallback((directive: Directive, format: ComputedFormat) => {
    if (format === directive.format) return;
    const token = `#[${directive.instruction}]`;
    const prefix = format === "table" ? "research" : format;
    const replacement = `#[${prefix} ${directive.query}]`;
    setDocument((current) => {
      const expected = current.slice(directive.from, directive.to);
      const start = expected === token ? directive.from : current.indexOf(token);
      if (start < 0) return current;
      return `${current.slice(0, start)}${replacement}${current.slice(start + token.length)}`;
    });
    setActiveDirective(null);
    setFileDirty(true);
  }, []);

  const changeDirectiveArtifact = useCallback((directive: Directive, result: ComputedArtifact) => {
    const key = directiveKey(directive);
    const current = directiveResearchRef.current[key];
    if (!current?.mode) return;
    updateDirectiveResearch(key, { ...current, phase: "ready", result });
  }, [updateDirectiveResearch]);

  const changeAssetArtifact = useCallback((path: string, result: ComputedArtifact) => {
    setAssets((current) => reviseArtifactAssets(current, path, result));
    setFileDirty(true);
  }, []);

  const runDirective = useCallback(async (directive: Directive) => {
    setActiveDirective(directive);
    setObservation(null);
    try {
      const wasReady = directiveResearchRef.current[directiveKey(directive)]?.phase === "ready";
      const prefetched = await ensureDirectiveResearch(directive);
      if (directive.format === "edit" && !wasReady) return;
      insertDirectiveResearch(directive, prefetched);
    } catch (error) {
      setObservationLabel(directive.format === "edit" ? "Task unavailable" : "Research unavailable");
      setObservationMode(null);
      setObservation(error instanceof Error ? error.message : "Margin could not complete that request.");
    }
  }, [ensureDirectiveResearch, insertDirectiveResearch]);

  const directiveControls = useMemo(() => directives.map((directive) => ({
    directive,
    phase: directiveResearch[directiveKey(directive)]?.phase ?? "waiting",
    result: directiveResearch[directiveKey(directive)]?.result,
    mode: directiveResearch[directiveKey(directive)]?.mode,
  })), [directiveResearch, directives]);

  const selectionAction = async (kind: "challenge" | "connect" | "research") => {
    if (!selection.text.trim()) return;
    setRunningAction(kind);
    setObservation(null);
    try {
      if (kind === "research") {
        const response = await requestResearch({
          directive: `Research the selected passage using primary sources and format the most relevant evidence as a compact table: ${selection.text}`,
          document,
          context: providedContext,
        });
        setActiveDirective(null);
        acceptResearch(response.result, response.mode);
        return;
      }

      const response = await requestObservation({ action: kind, selection: selection.text, document, context: providedContext });
      setObservationLabel(kind === "challenge" ? "Challenge" : "Connection");
      setObservationMode(response.mode);
      setObservation(response.result.finding ?? "No strong observation. Keep writing.");
    } catch (error) {
      setObservationLabel("Action unavailable");
      setObservationMode(null);
      setObservation(error instanceof Error ? error.message : "Margin could not complete that action.");
    } finally {
      setRunningAction(null);
    }
  };

  const freezeResearch = () => {
    if (!research) return;
    const markdown = researchToMarkdown(research);
    collectSources(research, true);
    if (activeDirective) {
      const token = `#[${activeDirective.instruction}]`;
      setDocument((current) => {
        const expected = current.slice(activeDirective.from, activeDirective.to);
        const start = expected === token ? activeDirective.from : current.indexOf(token);
        if (start === -1) return `${current}\n\n${markdown}`;
        return `${current.slice(0, start)}${markdown}${current.slice(start + token.length)}`;
      });
    } else {
      const insertion = selection.to || document.length;
      setDocument((current) => `${current.slice(0, insertion)}\n\n${markdown}\n\n${current.slice(insertion)}`);
    }
    setResearch(null);
    setResearchMode(null);
    setActiveDirective(null);
    setActiveShelf(null);
    setFileDirty(true);
  };

  const discardResearch = () => {
    setResearch(null);
    setResearchMode(null);
    setActiveDirective(null);
  };

  const handleDocumentChange = useCallback((value: string) => {
    setDocument(value);
    setFindings((current) => {
      const anchored = current.filter((finding) => value.includes(finding.excerpt));
      return anchored.length === current.length ? current : anchored;
    });
    setRevisionProposals([]);
    setFileDirty(true);
  }, []);

  useEffect(() => {
    if (activeFinding && !findings.some((finding) => finding.id === activeFinding)) setActiveFinding(null);
  }, [activeFinding, findings]);

  const continueFindingDiscussion = useCallback(async (finding: Finding, writerText?: string, options: { openDiscussion?: boolean } = {}) => {
    if (findingDiscussionStatus[finding.id] === "running") return;
    const trimmed = writerText?.trim();
    const existing = findingThreads[finding.id] ?? { messages: [], proposal: null, mode: null };
    const writerMessage: FindingThreadMessage | null = trimmed
      ? { id: crypto.randomUUID(), role: "writer", text: trimmed }
      : null;
    const messages = writerMessage
      ? [...existing.messages.slice(-15), writerMessage]
      : existing.messages.slice(-16);

    if (options.openDiscussion ?? Boolean(trimmed)) setDiscussionFinding(finding.id);
    setFindingDrafts((current) => ({ ...current, [finding.id]: "" }));
    setFindingThreads((current) => ({
      ...current,
      [finding.id]: { ...existing, messages },
    }));
    setFindingDiscussionStatus((current) => ({ ...current, [finding.id]: "running" }));

    try {
      const response = await requestFindingDiscussion({
        document: documentRef.current,
        finding: { kind: finding.kind, excerpt: finding.excerpt, text: finding.text },
        proposal: existing.proposal,
        messages: messages.map(({ role, text }) => ({ role, text })),
        context: providedContext,
      });
      const marginMessage: FindingThreadMessage = {
        id: crypto.randomUUID(),
        role: "margin",
        text: response.result.response,
      };
      setFindings((current) => current.map((item) => item.id === finding.id ? { ...item, text: response.result.issue } : item));
      setFindingThreads((current) => ({
        ...current,
        [finding.id]: {
          messages: [...messages, marginMessage],
          proposal: response.result.proposal,
          mode: response.mode,
        },
      }));
      setFindingDiscussionStatus((current) => ({ ...current, [finding.id]: "idle" }));
    } catch {
      setFindingDiscussionStatus((current) => ({ ...current, [finding.id]: "error" }));
    }
  }, [findingDiscussionStatus, findingThreads, providedContextSignature]);

  const applyFindingProposal = useCallback((finding: Finding) => {
    const proposal = findingThreads[finding.id]?.proposal;
    if (!proposal?.before || !proposal.after || !document.includes(proposal.before)) {
      setFindingDiscussionStatus((current) => ({ ...current, [finding.id]: "error" }));
      return;
    }
    const before = proposal.before;
    const after = proposal.after;
    const nextDocument = document.replace(before, after);
    const position = nextDocument.indexOf(after);
    setDocument(nextDocument);
    setFindings((current) => current.map((item) => item.id === finding.id ? {
      ...item,
      status: "resolved",
      resolution: "applied",
      excerpt: after,
      line: position < 0 ? item.line : nextDocument.slice(0, position).split("\n").length,
    } : item));
    setFileDirty(true);
    setPinnedAppliedChange(finding.id);
    setHoveredAppliedChange(null);
    setFindingDiscussionStatus((current) => ({ ...current, [finding.id]: "idle" }));
  }, [document, findingThreads]);

  const updateBriefField = useCallback((field: keyof DocumentBrief, value: string) => {
    setDocumentBrief((current) => ({
      purpose: current?.purpose ?? "",
      audience: current?.audience ?? "",
      thesis: current?.thesis ?? "",
      voice: current?.voice ?? "",
      [field]: value,
    }));
    setRevisionProposals([]);
    setRevisionStatus("idle");
  }, []);

  const restoreInferredBrief = useCallback(() => {
    if (!documentReview) return;
    setDocumentBrief(documentReview.brief);
    setRevisionProposals([]);
    setRevisionStatus("idle");
  }, [documentReview]);

  const beginArgumentCorrection = useCallback((claim: ArgumentSpineClaim) => {
    setSelectedArgumentId(claim.id);
    setEditingArgumentId(claim.id);
    setArgumentCorrectionDraft(argumentCorrectionsById.get(claim.id)?.revised ?? claim.text);
  }, [argumentCorrectionsById]);

  const saveArgumentCorrection = useCallback((claim: ArgumentSpineClaim) => {
    const revised = argumentCorrectionDraft.trim();
    if (!revised || revised === claim.text.trim()) {
      setEditingArgumentId(null);
      return;
    }
    const existing = argumentCorrectionsById.get(claim.id);
    if (existing && revised === existing.original.trim()) {
      setArgumentCorrections((current) => current.filter((item) => item.claimId !== claim.id));
      setDocumentReview((current) => current ? {
        ...current,
        argumentSpine: {
          ...current.argumentSpine,
          claims: current.argumentSpine.claims.map((item) => item.id === claim.id ? { ...item, text: existing.original } : item),
        },
      } : current);
      setEditingArgumentId(null);
      setRevisionProposals([]);
      setRevisionStatus("idle");
      return;
    }
    const original = existing?.original ?? claim.text;
    setArgumentCorrections((current) => [
      ...current.filter((correction) => correction.claimId !== claim.id),
      { claimId: claim.id, original, revised },
    ]);
    setDocumentReview((current) => current ? {
      ...current,
      argumentSpine: {
        ...current.argumentSpine,
        claims: current.argumentSpine.claims.map((item) => item.id === claim.id ? { ...item, text: revised } : item),
      },
    } : current);
    setEditingArgumentId(null);
    setRevisionProposals([]);
    setRevisionStatus("idle");
  }, [argumentCorrectionDraft, argumentCorrectionsById]);

  const resetArgumentCorrection = useCallback((claimId: string) => {
    const correction = argumentCorrectionsById.get(claimId);
    if (!correction) return;
    setArgumentCorrections((current) => current.filter((item) => item.claimId !== claimId));
    setDocumentReview((current) => current ? {
      ...current,
      argumentSpine: {
        ...current.argumentSpine,
        claims: current.argumentSpine.claims.map((item) => item.id === claimId ? { ...item, text: correction.original } : item),
      },
    } : current);
    setEditingArgumentId(null);
    setRevisionProposals([]);
    setRevisionStatus("idle");
  }, [argumentCorrectionsById]);

  const prepareRevisionProposals = useCallback(async () => {
    if (!documentBrief || !documentReview || revisionStatus === "running") return;
    setRevisionStatus("running");
    try {
      const response = await requestRevisionProposals({
        document,
        brief: documentBrief,
        argumentSpine: documentReview.argumentSpine,
        argumentCorrections,
        context: providedContext,
      });
      if (documentRef.current !== document) return;
      setRevisionProposals(response.result.proposals);
      setRevisionStatus("idle");
    } catch {
      if (documentRef.current === document) setRevisionStatus("error");
    }
  }, [argumentCorrections, document, documentBrief, documentReview, providedContextSignature, revisionStatus]);

  const activatePersistedSession = useCallback(async (next: () => Promise<DocumentSession>) => {
    window.clearTimeout(saveTimer.current);
    await persistCurrentSession();
    await onActivate(await next());
  }, [onActivate, persistCurrentSession]);

  const createNewDocument = useCallback(() => {
    setDocumentMenuOpen(false);
    void activatePersistedSession(() => persistence.createDocument({ fileName: "untitled.md", content: "", origin: "new" }));
  }, [activatePersistedSession, persistence]);

  const performOpenDocument = useCallback(async () => {
    try {
      const opened = await openMarkdown();
      if (!opened) return;
      await persistCurrentSession();
      const session = await persistence.openDocument({ fileName: opened.name, content: opened.text, handle: opened.handle });
      if (opened.handle) persistence.associateHandle(opened.handle, session.record.id);
      await onActivate(session, opened.handle);
    } catch (error) {
      setObservationLabel("Couldn’t open document");
      setObservationMode(null);
      setObservation(error instanceof Error ? error.message : "Margin could not open that file.");
    }
  }, [onActivate, persistCurrentSession, persistence]);

  const performOpenPackage = useCallback(async () => {
    try {
      const opened = await openDocumentPackage();
      if (!opened) return;
      await persistCurrentSession();
      const session = await persistence.openDocument({ fileName: opened.name, content: opened.text, handle: opened.handle });
      const companion = { ...session.companion, assets: opened.assets };
      await persistence.saveSession(session.record, companion);
      if (opened.handle) persistence.associateHandle(opened.handle, session.record.id);
      await onActivate({ record: session.record, companion }, opened.handle);
    } catch (error) {
      setObservationLabel("Couldn’t open package");
      setObservationMode(null);
      setObservation(error instanceof Error ? error.message : "Margin could not open that document package.");
    }
  }, [onActivate, persistCurrentSession, persistence]);

  const loadExampleDocument = useCallback((id: ExampleDocumentId) => {
    const example = EXAMPLE_DOCUMENTS[id];
    setDocumentMenuOpen(false);
    void activatePersistedSession(() => persistence.openExample({
      preferredId: id,
      fileName: example.fileName,
      content: example.document,
      origin: "example",
    }));
  }, [activatePersistedSession, persistence]);

  const loadRecentDocument = useCallback((documentId: string) => {
    setDocumentMenuOpen(false);
    void (async () => {
      await persistCurrentSession();
      const session = await persistence.loadSession(documentId);
      if (session) {
        const record = updateDocumentRecord(session.record, {
          fileName: session.record.fileName,
          content: session.record.content,
          now: new Date().toISOString(),
          lastOpened: true,
        });
        await persistence.saveSession(record, session.companion);
        await onActivate({ record, companion: session.companion });
      }
    })();
  }, [onActivate, persistCurrentSession, persistence]);

  const newDocument = useCallback(() => {
    setDocumentMenuOpen(false);
    if (fileDirty) {
      setPendingDocumentAction({ kind: "new" });
      return;
    }
    createNewDocument();
  }, [createNewDocument, fileDirty]);

  const openDocument = useCallback(() => {
    setDocumentMenuOpen(false);
    if (fileDirty) {
      setPendingDocumentAction({ kind: "open" });
      return;
    }
    void performOpenDocument();
  }, [fileDirty, performOpenDocument]);

  const openExampleDocument = useCallback((id: ExampleDocumentId) => {
    setDocumentMenuOpen(false);
    if (fileDirty) {
      setPendingDocumentAction({ kind: id });
      return;
    }
    loadExampleDocument(id);
  }, [fileDirty, loadExampleDocument]);

  const openRecentDocument = useCallback((documentId: string) => {
    setDocumentMenuOpen(false);
    if (fileDirty) {
      setPendingDocumentAction({ kind: "recent", documentId });
      return;
    }
    loadRecentDocument(documentId);
  }, [fileDirty, loadRecentDocument]);

  const continueDocumentAction = useCallback(() => {
    const action = pendingDocumentAction;
    setPendingDocumentAction(null);
    if (action?.kind === "new") createNewDocument();
    if (action?.kind === "open") void performOpenDocument();
    if (action?.kind === "example-ternus" || action?.kind === "example-models") loadExampleDocument(action.kind);
    if (action?.kind === "recent" && action.documentId) loadRecentDocument(action.documentId);
  }, [createNewDocument, loadExampleDocument, loadRecentDocument, pendingDocumentAction, performOpenDocument]);

  const beginRename = useCallback(() => {
    setRenameValue(documentTitle);
    setDocumentMenuOpen(false);
    setRenaming(true);
  }, [documentTitle]);

  const applyRename = useCallback(() => {
    const title = renameValue.trim() || "Untitled";
    setDocument((current) => renameMarkdownDocument(current, title));
    setFileName(documentFileName(title));
    setFileHandle(null);
    setFileDirty(true);
    setRenaming(false);
  }, [renameValue]);

  const saveDocument = useCallback(async () => {
    try {
      const handle = await saveMarkdown(document, fileName, fileHandle);
      if (handle) {
        setFileHandle(handle);
        setFileName(handle.name);
        persistence.associateHandle(handle, recordRef.current.id);
      }
      const nextFileName = handle?.name ?? fileName;
      const record = updateDocumentRecord(recordRef.current, {
        fileName: nextFileName,
        content: document,
        now: new Date().toISOString(),
      });
      recordRef.current = record;
      await persistence.saveSession(record, { ...companionState, documentId: record.id });
      await onRefreshDocuments();
      setFileDirty(false);
    } catch (error) {
      setObservationLabel("Couldn’t save document");
      setObservationMode(null);
      setObservation(error instanceof Error ? error.message : "Margin could not save that file.");
    }
  }, [companionState, document, fileHandle, fileName, onRefreshDocuments, persistence]);

  const exportPackage = useCallback(async () => {
    try {
      await exportDocumentPackage(document, fileName, assets);
      setObservationLabel("Document package exported");
      setObservationMode(null);
      setObservation(assets.length > 0 ? `Markdown and ${assets.length} portable asset${assets.length === 1 ? "" : "s"} were written together.` : "The Markdown document was exported.");
    } catch (error) {
      setObservationLabel("Couldn’t export package");
      setObservationMode(null);
      setObservation(error instanceof Error ? error.message : "Margin could not export that document package.");
    }
  }, [assets, document, fileName]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (modifier && key === "s") {
        event.preventDefault();
        void saveDocument();
      } else if (modifier && key === "n") {
        event.preventDefault();
        newDocument();
      } else if (modifier && key === "o") {
        event.preventDefault();
        void openDocument();
      } else if (event.key === "Escape") {
        setDocumentMenuOpen(false);
        setRenaming(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [newDocument, openDocument, saveDocument]);

  const markFindingResolved = (finding: Finding) => {
    setFindings((items) => items.map((item) => item.id === finding.id ? { ...item, status: "resolved", resolution: "acknowledged" } : item));
    setHoveredAppliedChange((current) => current === finding.id ? null : current);
    setPinnedAppliedChange((current) => current === finding.id ? null : current);
  };

  const reopenFinding = (finding: Finding) => {
    setFindings((items) => items.map((item) => item.id === finding.id ? { ...item, status: "open", resolution: undefined } : item));
    if (finding.resolution === "applied") {
      setFindingThreads((current) => ({
        ...current,
        [finding.id]: { ...(current[finding.id] ?? { messages: [], mode: null }), proposal: null },
      }));
    }
    setHoveredAppliedChange((current) => current === finding.id ? null : current);
    setPinnedAppliedChange((current) => current === finding.id ? null : current);
  };

  const dismissFinding = (finding: Finding) => {
    setDismissedFindingIds((current) => current.includes(finding.id) ? current : [...current, finding.id]);
    setFindings((items) => items.filter((item) => item.id !== finding.id));
    setFindingThreads((current) => {
      const next = { ...current };
      delete next[finding.id];
      return next;
    });
    setActiveFinding(null);
    setHoveredAppliedChange((current) => current === finding.id ? null : current);
    setPinnedAppliedChange((current) => current === finding.id ? null : current);
    if (discussionFinding === finding.id) setDiscussionFinding(null);
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="wordmark">
          <img src={marginMark} alt="" aria-hidden="true" />
          <span>Margin</span>
        </div>
        <div className="document-menu-wrap" ref={documentMenuRef}>
          {renaming ? (
            <form
              className="rename-form"
              onSubmit={(event) => { event.preventDefault(); applyRename(); }}
            >
              <input
                ref={renameInputRef}
                className="rename-input"
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                aria-label="Document name"
              />
              <button className="rename-action confirm" aria-label="Apply rename" title="Apply rename" type="submit"><Check size={13} /></button>
              <button className="rename-action cancel" onClick={() => setRenaming(false)} aria-label="Cancel rename" title="Cancel rename" type="button"><X size={13} /></button>
            </form>
          ) : (
            <button
              className="document-title-button"
              onClick={() => setDocumentMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={documentMenuOpen}
              title="Document menu"
              type="button"
            >
              <span>{documentTitle}</span>
              <ChevronDown size={13} />
            </button>
          )}
          {documentMenuOpen && (
            <div className="document-menu" role="menu" aria-label="Document">
              <button onClick={newDocument} role="menuitem" type="button">
                <span><FilePlus2 size={15} />New document</span><kbd>⌘N</kbd>
              </button>
              <button onClick={() => void openDocument()} role="menuitem" type="button">
                <span><FolderOpen size={15} />Open…</span><kbd>⌘O</kbd>
              </button>
              <button onClick={() => void performOpenPackage()} role="menuitem" type="button">
                <span><Archive size={14} />Open package…</span>
              </button>
              <div className="document-menu-section-label">Examples</div>
              {(Object.entries(EXAMPLE_DOCUMENTS) as Array<[ExampleDocumentId, typeof EXAMPLE_DOCUMENTS[ExampleDocumentId]]>).map(([id, example]) => (
                <button className="document-example" key={id} onClick={() => openExampleDocument(id)} role="menuitem" type="button">
                  <span><FileText size={14} />{example.title}</span>
                </button>
              ))}
              {recentDocuments.some((record) => record.id !== recordRef.current.id) && (
                <>
                  <div className="document-menu-section-label">Recent</div>
                  {recentDocuments.filter((record) => record.id !== recordRef.current.id).slice(0, 6).map((record) => (
                    <button className="document-example" key={record.id} onClick={() => openRecentDocument(record.id)} role="menuitem" type="button">
                      <span><FileText size={14} />{record.title}</span>
                      <small>{record.fileName}</small>
                    </button>
                  ))}
                </>
              )}
              <div className="document-menu-section-label">Document</div>
              <button onClick={beginRename} role="menuitem" type="button">
                <span><Pencil size={14} />Rename…</span>
              </button>
              <button onClick={() => { setDocumentMenuOpen(false); void exportPackage(); }} role="menuitem" type="button">
                <span><Archive size={14} />Export package…</span>
                {assets.length > 0 && <small>{assets.length} assets</small>}
              </button>
              <div className="document-file-name">{fileName}</div>
            </div>
          )}
        </div>
        <div className="topbar-actions">
          <span className={`saved-state ${fileDirty ? "dirty" : ""}`}><span className="save-dot" />{fileDirty ? "Edited" : "Saved"}</span>
          <button className="icon-button" onClick={saveDocument} aria-label="Save Markdown" title="Save Markdown · ⌘S">
            <Save size={17} />
          </button>
          <button
            className={`shelf-button review-trigger ${activeShelf === "review" ? "active" : ""}`}
            onClick={() => { setActiveFinding(null); setActiveShelf((current) => current === "review" ? null : "review"); }}
            aria-pressed={activeShelf === "review"}
            type="button"
          >
            {documentReviewStatus === "waiting" || documentReviewStatus === "analyzing"
              ? <LoaderCircle className="spin" size={16} />
              : <FileSearch size={16} />}
            <span aria-live="polite">{documentReviewStatus === "waiting" || documentReviewStatus === "analyzing" ? "Reviewing" : "Review"}</span>
            {documentReviewStatus === "ready" && <span className="review-count">{documentReview?.notes.length ?? 0}</span>}
            {documentReviewStatus === "error" && <span className="review-error-mark">!</span>}
          </button>
          <button
            className={`shelf-button ${activeShelf === "context" ? "active" : ""}`}
            onClick={() => { setActiveFinding(null); setActiveShelf((current) => current === "context" ? null : "context"); }}
            aria-pressed={activeShelf === "context"}
            type="button"
          >
            <BookOpen size={16} />
            Context
            <span className="source-count">{sourceCount}</span>
          </button>
        </div>
      </header>

      <section className={`workspace ${activeShelf || activeFinding ? "shelf-is-open" : ""}`}>
        <div className="paper">
          <Editor
            value={document}
            onChange={handleDocumentChange}
            onSelectionChange={setSelection}
            directiveControls={directiveControls}
            onRunDirective={runDirective}
            onDismissDirective={dismissDirectiveTask}
            onDirectiveFormatChange={changeDirectiveFormat}
            onDirectiveArtifactChange={changeDirectiveArtifact}
            onAssetArtifactChange={changeAssetArtifact}
            assets={assets}
            findings={findings}
            appliedChangeHighlight={appliedChangeHighlight}
            argumentFocus={selectedArgumentClaim ? { id: selectedArgumentClaim.id, excerpt: selectedArgumentClaim.excerpt } : null}
            onFindingPositionsChange={handleFindingPositions}
          />

          {selection.text.trim() && (
            <div className="selection-actions" role="toolbar" aria-label="Selection actions">
              <ActionButton icon={runningAction === "challenge" ? <LoaderCircle className="spin" size={14} /> : <CircleDot size={14} />} label="Challenge" onClick={() => selectionAction("challenge")} disabled={runningAction !== null} />
              <ActionButton icon={runningAction === "connect" ? <LoaderCircle className="spin" size={14} /> : <Link2 size={14} />} label="Connect" onClick={() => selectionAction("connect")} disabled={runningAction !== null} />
              <ActionButton icon={runningAction === "research" ? <LoaderCircle className="spin" size={14} /> : <Search size={14} />} label="Research" onClick={() => selectionAction("research")} disabled={runningAction !== null} />
            </div>
          )}

          {research && (
            <section className="computed-block" aria-label="Computed research result">
              <div className="computed-header">
                <div><span className={`live-dot ${researchMode === "demo" ? "demo" : ""}`} /> {researchMode === "demo" ? "Demo research" : "Live research"}</div>
                <div className="computed-actions">
                  <button onClick={freezeResearch} type="button">Freeze</button>
                  <button onClick={discardResearch} type="button">Discard</button>
                </div>
              </div>
              <h2>{research.title}</h2>
              <table>
                <thead><tr><th>{research.unit}</th>{research.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                <tbody>
                  {research.rows.map((row) => (
                    <tr className={/services/i.test(row.label) ? "emphasis-row" : ""} key={row.label}>
                      <td>{row.label}</td>
                      {row.values.map((value, index) => <td key={`${row.label}-${research.columns[index] ?? index}`}>{value}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="source-note">{research.note} · {research.sources.length} {research.sources.length === 1 ? "source" : "sources"}</p>
            </section>
          )}
        </div>

        <aside className="margin-rail" aria-label="Margin observations">
          {ambientStatus !== "idle" && (
            <div className={`ambient-status ${ambientStatus}`} role="status" aria-live="polite">
              {ambientStatus === "quiet" ? <Check size={11} /> : <LoaderCircle className="spin" size={11} />}
              <span>{ambientStatus === "waiting" ? "Reading draft" : ambientStatus === "analyzing" ? "Finding threads" : openFindingCount > 0 ? "Margin caught up" : "No strong notes"}</span>
            </div>
          )}
          {findings.map((finding) => {
            const top = findingPositions[finding.id];
            if (top === null || top === undefined) return null;
            const thread = findingThreads[finding.id];
            const discussionStatus = findingDiscussionStatus[finding.id] ?? "idle";
            const resolved = finding.status === "resolved";
            const applied = finding.resolution === "applied";
            const discussionOpen = discussionFinding === finding.id;
            return (
              <div className="finding-wrap" key={finding.id} style={{ top }}>
                <button
                  className={`finding-mark ${finding.kind} ${resolved ? "resolved" : ""} ${activeFinding === finding.id ? "active" : ""}`}
                  onClick={() => {
                    const opening = activeFinding !== finding.id;
                    setActiveShelf(null);
                    setActiveFinding(opening ? finding.id : null);
                    if (!opening) {
                      setHoveredAppliedChange(null);
                      setPinnedAppliedChange((current) => current === finding.id ? null : current);
                    }
                    if (opening && !resolved && !thread?.proposal && discussionStatus !== "running") {
                      void continueFindingDiscussion(finding, undefined, { openDiscussion: false });
                    }
                  }}
                  aria-label={`${applied ? "Applied " : resolved ? "Resolved " : ""}${FINDING_LABELS[finding.kind]} near line ${finding.line}`}
                  type="button"
                >{resolved && <Check size={8} />}</button>
                {activeFinding === finding.id && (
                  <div className={`finding-card ${resolved ? "resolved" : ""} ${top > 360 ? "above" : ""}`}>
                    <div className="finding-card-header">
                      <div className="finding-kicker">{applied ? "Applied" : resolved ? "Resolved" : FINDING_LABELS[finding.kind]}</div>
                      <button className="finding-card-close" onClick={() => { setActiveFinding(null); setHoveredAppliedChange(null); setPinnedAppliedChange((current) => current === finding.id ? null : current); }} aria-label="Close finding" type="button"><X size={13} /></button>
                    </div>
                    <p>{finding.text}</p>
                    <div className="finding-excerpt">“{finding.excerpt}”</div>

                    {thread?.proposal && (
                      <section
                        className={`finding-proposal ${applied ? "applied" : ""} ${highlightedFindingId === finding.id ? "showing-change" : ""}`}
                        aria-label={applied ? "Applied change" : "Proposed resolution"}
                        role={applied ? "button" : undefined}
                        tabIndex={applied ? 0 : undefined}
                        aria-pressed={applied ? pinnedAppliedChange === finding.id : undefined}
                        title={applied ? "Highlight this change in the draft" : undefined}
                        onPointerEnter={applied ? () => setHoveredAppliedChange(finding.id) : undefined}
                        onPointerLeave={applied ? () => setHoveredAppliedChange(null) : undefined}
                        onClick={applied ? () => setPinnedAppliedChange((current) => current === finding.id ? null : finding.id) : undefined}
                        onKeyDown={applied ? (event) => {
                          if (event.key !== "Enter" && event.key !== " ") return;
                          event.preventDefault();
                          setPinnedAppliedChange((current) => current === finding.id ? null : finding.id);
                        } : undefined}
                      >
                        <div className="finding-proposal-label-row">
                          <div className="finding-proposal-label">{applied ? "Applied change" : "Proposed resolution"}</div>
                          {applied && <span className="finding-show-change">{pinnedAppliedChange === finding.id ? <Pin size={10} /> : <Eye size={10} />}{pinnedAppliedChange === finding.id ? "Pinned in draft" : "Show in draft"}</span>}
                        </div>
                        <h3>{thread.proposal.title}</h3>
                        <p>{thread.proposal.explanation}</p>
                        {thread.proposal.before && thread.proposal.after && (
                          <FindingDiff before={thread.proposal.before} after={thread.proposal.after} />
                        )}
                        {!resolved && (
                          <div className="finding-proposal-actions">
                            {thread.proposal.before && thread.proposal.after && (
                              <button className="primary" onClick={() => applyFindingProposal(finding)} type="button">Apply change</button>
                            )}
                            <button onClick={() => markFindingResolved(finding)} type="button">Mark resolved</button>
                          </div>
                        )}
                      </section>
                    )}

                    {!thread?.proposal && !resolved && (
                      <section className={`finding-proposal finding-proposal-empty ${discussionStatus}`} aria-label="Proposed resolution">
                        <div className="finding-proposal-label">Proposed resolution</div>
                        {discussionStatus === "running" ? (
                          <div className="finding-proposal-preparing"><LoaderCircle className="spin" size={13} /><span>Preparing a concrete way forward…</span></div>
                        ) : (
                          <>
                            <p>No resolution is ready yet. Discuss the finding or try preparing it again.</p>
                            <button onClick={() => void continueFindingDiscussion(finding, undefined, { openDiscussion: false })} type="button">Try again</button>
                          </>
                        )}
                      </section>
                    )}

                    {discussionOpen && thread?.messages.length > 0 && (
                      <div className="finding-thread" aria-label="Issue discussion">
                        <div className="finding-thread-label">Discussion</div>
                        {thread.messages.map((message) => (
                          <div className={`finding-message ${message.role}`} key={message.id}>
                            <span>{message.role === "writer" ? "You" : "Margin"}{message.role === "margin" && thread.mode === "demo" ? " · Demo" : ""}</span>
                            <p>{message.text}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {discussionOpen && !resolved && (
                      <form
                        className="finding-discussion-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const draft = findingDrafts[finding.id] ?? "";
                          if (draft.trim()) void continueFindingDiscussion(finding, draft, { openDiscussion: true });
                        }}
                      >
                        <textarea
                          value={findingDrafts[finding.id] ?? ""}
                          onChange={(event) => setFindingDrafts((current) => ({ ...current, [finding.id]: event.target.value }))}
                          placeholder="Push back, add context, or narrow the issue…"
                          aria-label="Discuss this finding"
                          rows={2}
                        />
                        <button disabled={discussionStatus === "running" || !(findingDrafts[finding.id] ?? "").trim()} aria-label="Send note" title="Send note" type="submit">
                          {discussionStatus === "running" ? <LoaderCircle className="spin" size={13} /> : <Send size={13} />}
                        </button>
                      </form>
                    )}

                    {discussionStatus === "error" && <p className="finding-error">Margin couldn’t prepare a current proposal. Try again.</p>}

                    <div className="finding-actions">
                      {resolved ? (
                        <>
                          <button onClick={() => setDiscussionFinding(discussionOpen ? null : finding.id)} type="button" aria-expanded={discussionOpen}><MessageCircle size={11} />{discussionOpen ? "Hide discussion" : "Discuss"}{thread?.messages.length ? <span className="finding-discussion-count">{thread.messages.length}</span> : null}</button>
                          <button onClick={() => reopenFinding(finding)} type="button"><RotateCcw size={11} />Reopen</button>
                          <button className="dismiss" onClick={() => dismissFinding(finding)} type="button">Dismiss</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => setDiscussionFinding(discussionOpen ? null : finding.id)} type="button" aria-expanded={discussionOpen}><MessageCircle size={11} />{discussionOpen ? "Hide discussion" : "Discuss"}{thread?.messages.length ? <span className="finding-discussion-count">{thread.messages.length}</span> : null}</button>
                          <button className="dismiss" onClick={() => dismissFinding(finding)} type="button">Dismiss</button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <button
            className={`ambient-toggle ${ambientPaused ? "paused" : ""}`}
            onClick={() => setAmbientPaused((paused) => !paused)}
            aria-label={ambientPaused ? "Resume ambient margin" : "Pause ambient margin"}
            title={ambientPaused ? "Resume ambient margin" : "Pause ambient margin"}
            type="button"
          >
            {ambientPaused ? <Play size={12} /> : <Pause size={12} />}
          </button>
        </aside>

        {activeShelf === "context" && (
          <aside className="context-shelf open" aria-label="Document context">
            <div className="shelf-header">
              <div><span className="eyebrow">Context</span><h2>Sources in this draft</h2></div>
              <button className="icon-button" onClick={() => setActiveShelf(null)} aria-label="Close context shelf"><X size={17} /></button>
            </div>
            <p className="shelf-intro context-intro">Material Margin can draw on as the piece develops.</p>

            <div className="context-add-actions" aria-label="Add context">
              <input
                ref={contextFileInputRef}
                className="context-file-input"
                type="file"
                accept=".md,.markdown,.txt,.csv,.json,.html,.htm,text/plain,text/markdown,text/csv,application/json,text/html"
                multiple
                onChange={(event) => void addContextFiles(event)}
              />
              <button onClick={() => contextFileInputRef.current?.click()} type="button"><FileText size={13} /> File</button>
              <button
                className={contextUrlOpen ? "active" : ""}
                onClick={() => { setContextUrlOpen((open) => !open); setContextError(null); }}
                type="button"
              >
                <Globe2 size={13} /> URL
              </button>
            </div>

            {contextUrlOpen && (
              <form className="context-url-form" onSubmit={(event) => { event.preventDefault(); addContextUrl(); }}>
                <input
                  value={contextUrl}
                  onChange={(event) => setContextUrl(event.target.value)}
                  placeholder="https://…"
                  aria-label="Context URL"
                  autoFocus
                />
                <button disabled={!contextUrl.trim()} type="submit">Add</button>
              </form>
            )}
            {contextError && <p className="context-error" role="status">{contextError}</p>}

            <div className="source-group-heading"><span className="source-group-label">Provided</span><span>{providedSources.length}</span></div>
            <div className="source-list provided-list">
              {providedSources.length === 0 && <p className="empty-shelf">Add a text file or URL to guide Margin’s research and review.</p>}
              {providedSources.map((source) => (
                <div className="source-item" key={source.id}>
                  {source.url ? (
                    <a className="source-row" href={source.url} target="_blank" rel="noreferrer">
                      <Globe2 size={15} />
                      <span><strong>{source.title}</strong><small>{source.detail}</small></span>
                      <ChevronRight size={14} />
                    </a>
                  ) : (
                    <div className="source-row context-file-row">
                      <FileText size={15} />
                      <span><strong>{source.title}</strong><small>{source.detail}</small></span>
                    </div>
                  )}
                  <button
                    className="source-remove"
                    onClick={() => removeSource(source.id)}
                    aria-label={`Remove ${source.title} from context`}
                    title="Remove from context"
                    type="button"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>

            <div className="source-group-heading discovered-heading"><span className="source-group-label">Discovered</span><span>{discoveredSources.length}</span></div>
            <div className="source-list">
              {discoveredSources.length === 0 && <p className="empty-shelf">Sources Margin finds during research will collect here.</p>}
              {discoveredSources.map((source) => (
                <div className="source-item" key={source.id}>
                  <a className="source-row" href={source.url} target="_blank" rel="noreferrer">
                    <Archive size={15} />
                    <span><strong>{source.title}</strong><small>{source.detail}</small></span>
                    <ChevronRight size={14} />
                  </a>
                  {!source.documentLinked && (
                    <button
                      className="source-remove"
                      onClick={() => removeSource(source.id)}
                      aria-label={`Remove ${source.title} from context`}
                      title="Remove from context"
                      type="button"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </aside>
        )}

        {activeShelf === "review" && (
          <aside className="review-shelf open" aria-label="Document review">
            <div className="shelf-header">
              <div><span className="eyebrow">Document</span><h2>Editorial review</h2></div>
              <button className="icon-button" onClick={() => setActiveShelf(null)} aria-label="Close document review"><X size={17} /></button>
            </div>

            {(documentReviewStatus === "waiting" || documentReviewStatus === "analyzing") && !documentReview && (
              <div className="review-reading" role="status">
                <LoaderCircle className="spin" size={15} />
                <div><strong>Reading the whole draft</strong><span>Inferring its intent, shape, and unresolved questions.</span></div>
              </div>
            )}

            {documentReviewStatus === "error" && !documentReview && (
              <div className="review-reading error" role="status">
                <div><strong>Review unavailable</strong><span>The draft is still fully editable.</span></div>
                <button onClick={() => setDocumentReviewNonce((value) => value + 1)} type="button">Try again</button>
              </div>
            )}

            {documentReview && documentBrief && (
              <>
                <p className="shelf-intro review-intro">
                  Margin’s current reading of the draft is inspectable. Correct the model before asking it to change the work.
                  {documentReviewMode === "demo" && <span className="demo-label"> Demo</span>}
                </p>

                <section className="argument-spine" aria-labelledby="argument-spine-title">
                  <div className="review-section-heading argument-spine-heading">
                    <span className="source-group-label" id="argument-spine-title">Argument spine</span>
                    <small>{documentReview.argumentSpine.claims.length} steps</small>
                  </div>
                  <p className="argument-spine-reading"><GitBranch size={13} />{documentReview.argumentSpine.reading}</p>

                  <div className="argument-spine-list">
                    {documentReview.argumentSpine.claims.map((claim, index) => {
                      const correction = argumentCorrectionsById.get(claim.id);
                      const affected = argumentImpactStart >= 0 && index >= argumentImpactStart;
                      const editing = editingArgumentId === claim.id;
                      const selected = selectedArgumentId === claim.id;
                      const assessmentLabel = {
                        grounded: "Grounded",
                        developing: "Developing",
                        contested: "In tension",
                        open: "Open",
                      }[claim.assessment];
                      return (
                        <div className="argument-spine-step" key={claim.id}>
                          {index > 0 && (
                            <div className="argument-relationship" aria-label={`Relationship: ${claim.relationship?.replace("-", " ") ?? "continues"}`}>
                              <span>{claim.relationship?.replace("-", " ") ?? "continues"}</span>
                            </div>
                          )}
                          <article className={`argument-claim ${selected ? "selected" : ""} ${correction ? "corrected" : ""} ${affected && !correction ? "affected" : ""}`}>
                            <button
                              className="argument-claim-jump"
                              onClick={() => setSelectedArgumentId(selected ? null : claim.id)}
                              aria-pressed={selected}
                              aria-label={`Locate ${claim.role} in the draft: ${claim.text}`}
                              type="button"
                            >
                              <span className="argument-step-number">{String(index + 1).padStart(2, "0")}</span>
                              <span className="argument-claim-copy">
                                <span className="argument-claim-meta">
                                  <span>{claim.role}</span>
                                  <span className={`argument-assessment ${claim.assessment}`}>{assessmentLabel}</span>
                                  {correction && <span className="writer-corrected">Writer corrected</span>}
                                  {!correction && affected && <span className="argument-affected">Reconsider</span>}
                                </span>
                                <strong>{claim.text}</strong>
                                <small>{claim.note}</small>
                              </span>
                              <LocateFixed size={12} />
                            </button>

                            {correction && !editing && (
                              <p className="argument-original"><span>Margin first read</span>{correction.original}</p>
                            )}

                            {editing ? (
                              <form className="argument-correction" onSubmit={(event) => { event.preventDefault(); saveArgumentCorrection(claim); }}>
                                <label htmlFor={`argument-correction-${claim.id}`}>Correct Margin’s reading</label>
                                <textarea
                                  id={`argument-correction-${claim.id}`}
                                  value={argumentCorrectionDraft}
                                  onChange={(event) => setArgumentCorrectionDraft(event.target.value)}
                                  rows={4}
                                  autoFocus
                                />
                                <div>
                                  <button onClick={() => setEditingArgumentId(null)} type="button">Cancel</button>
                                  <button className="primary" disabled={!argumentCorrectionDraft.trim()} type="submit">Keep this reading</button>
                                </div>
                              </form>
                            ) : (
                              <div className="argument-claim-actions">
                                <button onClick={() => beginArgumentCorrection(claim)} type="button"><Pencil size={10} /> Correct</button>
                                {correction && <button onClick={() => resetArgumentCorrection(claim.id)} type="button"><RotateCcw size={10} /> Restore</button>}
                              </div>
                            )}
                          </article>
                        </div>
                      );
                    })}
                  </div>

                  {argumentCorrections.length > 0 && (
                    <div className="argument-impact" role="status">
                      <GitBranch size={13} />
                      <p><strong>{argumentCorrections.length === 1 ? "One correction changes the reading from this point forward." : `${argumentCorrections.length} corrections now shape Margin’s reading.`}</strong><span>Downstream claims are marked for reconsideration. Trace implications to prepare a document-level response.</span></p>
                    </div>
                  )}
                </section>

                <div className="brief-heading">
                  <span className="source-group-label">Working brief</span>
                  {briefCustomized && (
                    <button onClick={restoreInferredBrief} title="Restore Margin’s inference" type="button"><RotateCcw size={11} /> Reset</button>
                  )}
                </div>
                <div className="brief-fields">
                  {(["purpose", "audience", "thesis", "voice"] as const).map((field) => (
                    <label className="brief-field" key={field}>
                      <span>{field === "audience" ? "Reader" : field[0].toUpperCase() + field.slice(1)}</span>
                      <textarea
                        value={documentBrief[field]}
                        onChange={(event) => updateBriefField(field, event.target.value)}
                        rows={field === "thesis" ? 3 : 2}
                      />
                    </label>
                  ))}
                </div>

                <button
                  className="proposal-button"
                  onClick={() => void prepareRevisionProposals()}
                  disabled={revisionStatus === "running" || Object.values(documentBrief).some((value) => !value.trim())}
                  type="button"
                >
                  {revisionStatus === "running" ? <LoaderCircle className="spin" size={13} /> : <FileSearch size={13} />}
                  {revisionStatus === "running" ? "Tracing implications" : argumentCorrections.length > 0 ? "Trace implications" : briefCustomized ? "Review changed brief" : "Propose document changes"}
                </button>
                {revisionStatus === "error" && <p className="review-error">Margin couldn’t prepare a revision plan. Your draft was not changed.</p>}

                <section className="whole-review" aria-labelledby="whole-review-title">
                  <div className="review-section-heading">
                    <span className="source-group-label" id="whole-review-title">Whole-draft notes</span>
                    {(documentReviewStatus === "waiting" || documentReviewStatus === "analyzing") && <LoaderCircle className="spin" size={12} aria-label="Refreshing review" />}
                  </div>
                  {documentReview.notes.length === 0 && <p className="empty-review">No strong document-level notes yet.</p>}
                  {documentReview.notes.map((note) => (
                    <article className="review-note" key={note.id}>
                      <span>{note.category}</span>
                      <h3>{note.title}</h3>
                      <p>{note.text}</p>
                    </article>
                  ))}
                </section>

                {revisionProposals.length > 0 && (
                  <section className="revision-plan" aria-labelledby="revision-plan-title">
                    <div className="review-section-heading">
                      <span className="source-group-label" id="revision-plan-title">Revision plan</span>
                      <small>{revisionProposals.length} proposals</small>
                    </div>
                    <p className="plan-intro">Nothing changes until you choose to edit the draft.</p>
                    {revisionProposals.map((proposal) => (
                      <article className="proposal-card" key={proposal.id}>
                        <span>{proposal.kind}</span>
                        <h3>{proposal.title}</h3>
                        <div className="proposal-target">{proposal.target}</div>
                        <p>{proposal.suggestion}</p>
                        <small>{proposal.rationale}</small>
                      </article>
                    ))}
                  </section>
                )}
              </>
            )}

            {documentReviewStatus === "idle" && !documentReview && (
              <p className="empty-shelf">Keep writing. Margin will prepare a whole-draft review once there is enough to read.</p>
            )}
          </aside>
        )}
      </section>

      {observation && (
        <div className="observation-popover">
          <button className="icon-button" onClick={() => setObservation(null)} aria-label="Dismiss"><X size={15} /></button>
          <span className="eyebrow">{observationLabel}{observationMode === "demo" ? " · Demo" : ""}</span>
          <p>{observation}</p>
        </div>
      )}

      {pendingDocumentAction && (
        <div className="document-confirm-backdrop">
          <section className="document-confirm" role="alertdialog" aria-modal="true" aria-labelledby="document-confirm-title">
            <span className="eyebrow">Unsaved edits</span>
            <h2 id="document-confirm-title">{pendingDocumentAction.kind === "new" ? "Start a new document?" : pendingDocumentAction.kind === "open" ? "Open another document?" : pendingDocumentAction.kind === "recent" ? "Return to another document?" : "Open the example document?"}</h2>
            <p>Your latest edits haven’t been saved to a Markdown file.</p>
            <div className="document-confirm-actions">
              <button onClick={() => setPendingDocumentAction(null)} type="button">Keep writing</button>
              <button className="primary" onClick={continueDocumentAction} type="button">Continue</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
