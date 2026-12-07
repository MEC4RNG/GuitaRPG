"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { QuestComponentRail } from "./quest-component-rail";
import { QuestJourneyFooter } from "./quest-journey-footer";
import { QuestWorkspaceInformation } from "./quest-workspace-information";
import { QuestComponentSave } from "./quest-component-save";
import { useLearningObjectiveLocation } from "./learning-objective-location";
import { componentExplorePages } from "@/lib/workbook/quest-component";
import { WorkbookDisplay } from "./workbook-display";
import {
  WorkbookReferenceReader,
  referenceOpeningPosition,
  type ReferenceOpeningPosition,
} from "./workbook-reference-reader";
import type { WorkbookNoteTarget } from "./workbook-editor-prototype";
import { GuidedQuestReference } from "@/components/guided-quest-reference";
import { GuidedQuestNotes } from "@/components/guided-quest-notes";
import { LearningPreparationContent } from "@/components/learning-preparation";
import { LearningSupportContent } from "@/components/learning-support";
import { getLearningPreparation } from "@/lib/learning-paths/preparation";
import { stopMusicalPlayback } from "@/lib/music/playback-owner";
import guidedStyles from "./guided-quest-workspace.module.css";
import { GuidedQuestActivity } from "@/components/guided-quest-activity";
import { GuidedQuestBrief } from "@/components/guided-quest-brief";
import {
  GuidedObjectivePractice,
  ObjectivePathNavigation,
  useObjectivePathProgress,
} from "@/components/guided-objective-progress";
import { getObjectiveCompletionStage, resolvePathQuest } from "@/lib/learning-paths/catalog";
import { learningObjectiveHref, learningPathHref } from "@/lib/learning-paths/href";
import { canOpenLearningObjective } from "@/lib/learning-paths/repository";
import { questCriterionLabel } from "@/lib/quest/criterion-presentation";
import { useCodexPeek } from "@/components/codex-peek";
import { CodexPeekLearning } from "@/components/codex-peek-learning";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CodexReferenceLink, CodexReferenceList } from "@/components/quest-codex-reference";
import { CodexV2Reference } from "@/components/codex-v2-reference";
import type { CodexV2ReferenceBlock, LearningLevel } from "@/lib/codex/v2/content";
import { WorkbookPagePicker } from "./workbook-page-picker";
import { WorkbookPersistenceSurface } from "@/components/workbook-persistence-surface";
import { AtlasStageArtwork, AtlasStageMarker } from "@/components/studio-atlas-primitives";
import { AtlasQuestIdentity } from "@/components/studio-atlas-quest-elements";
import { AtlasLessonActivity } from "@/components/studio-atlas-lesson-activity";
import {
  activityLevels,
  linkedLessonPage,
  readActivitySelection,
  rememberActivitySelection,
} from "@/lib/ux/mec-activity";
import {
  buildLessonWorkbookDocument,
  type CodexLessonWorkbookSource,
} from "@/lib/workbook/lesson-template";
import type { WorkbookDocumentV1 } from "@/lib/workbook/document-v1";
import type { WorkbookRouteContext } from "@/lib/workbook/context";
import { questCodexReferences, type QuestCodexReference } from "@/lib/quest/codex-references";
import {
  questJourneyTopics,
  topicWorkbookDocument,
  type JourneyTopic,
} from "@/lib/quest/journey-topics";
import {
  ensureQuestJourney,
  setQuestJourneyStage,
  transitionQuestJourney,
  type JourneyRpcClient,
} from "@/lib/quest/journey-repository";
import {
  humanizeQuestValue,
  journeyStageContent,
  journeyStatusLabel,
  questConstraintText,
} from "@/lib/quest/journey-presentation";
import type { QuestJourneyAction, QuestJourneyStage } from "@/lib/quest/journey-runtime";
import {
  defaultWorkspaceView,
  emptyWorkspacePreferences,
  readWorkspacePreferences,
  writeWorkspacePreferences,
  type WorkspaceStagePreference,
  type WorkspaceView,
} from "@/lib/quest/workspace-preferences";
import { readQuestJourneyDetail, type QuestLibraryClient } from "@/lib/quest/library-repository";
import {
  sessionAction,
  type QuestSessionSummary,
  type SavedQuestSummary,
} from "@/lib/quest/library-runtime";
import {
  startJourneyPractice,
  type JourneyPracticeClient,
} from "@/lib/quest/start-journey-practice";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { codexQuestPreviewHref, workbookContextHref } from "@/lib/workbook/context";
import {
  assignExploreModulePage,
  attachExploreModulePage,
  attachWorkbookContext,
  createWorkbook,
  createQuickNote,
  createPage,
  readExploreModuleOrder,
  readQuestWorkbookLinks,
  readWorkbookSnapshot,
  saveExploreModuleOrder,
  savePage,
  type WorkbookClient,
  type WorkbookContextLinkRow,
  type WorkbookPageRow,
  type WorkbookRow,
} from "@/lib/workbook/repository";

type Detail = SavedQuestSummary & { recentSessions: QuestSessionSummary[] };
type JourneyClient = QuestLibraryClient & JourneyRpcClient & JourneyPracticeClient & WorkbookClient;
type ExplorePage = { pageId: string; moduleKey: string | null; topic?: JourneyTopic };
const client = () => createBrowserSupabaseClient() as unknown as JourneyClient;
const stages = ["MAP", "EXPLORE", "CRAFT"] as const;
const learningLevels = activityLevels;
export type MapCodexLearning = {
  blocks: CodexV2ReferenceBlock[];
  modules: Array<{
    id: string;
    title: string;
    level: LearningLevel;
    application: string;
    source?: CodexLessonWorkbookSource;
  }>;
};
const emptyMapCodexLearning: Record<string, MapCodexLearning> = {};
const dateTime = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );

export function QuestJourneySurface({
  questId,
  mapCodexLearning = emptyMapCodexLearning,
  atlas = false,
  fromWorkshop = false,
  initialSkill,
  initialLessonId,
}: {
  questId: string;
  mapCodexLearning?: Record<string, MapCodexLearning>;
  atlas?: boolean;
  fromWorkshop?: boolean;
  initialSkill?: string;
  initialLessonId?: string;
}) {
  const router = useRouter();
  const lessonSources = useMemo(
    () =>
      Object.values(mapCodexLearning).flatMap(({ modules }) =>
        modules.flatMap(({ source }) => (source ? [source] : [])),
      ),
    [mapCodexLearning],
  );
  const { activeReference, learningSlot, completePeek } = useCodexPeek();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressRevision, setProgressRevision] = useState(0);
  const [practiceBusy, setPracticeBusy] = useState(false);
  const guided = detail ? resolvePathQuest(detail.quest) : null;
  const pathProgress = useObjectivePathProgress(
    guided?.path,
    detail?.journey.playerId,
    progressRevision,
  );
  useLearningObjectiveLocation(guided && detail ? detail.quest.identity.id : null);
  const learningMap = Boolean(guided && detail?.journey.currentStage === "MAP");
  const currentStage = detail?.journey.currentStage;
  useEffect(() => stopMusicalPlayback(), [currentStage]);
  const [selectedTopicKey, setSelectedTopicKey] = useState<string | null>(null);
  const [preferences, setPreferences] = useState(emptyWorkspacePreferences);
  const preferenceStage = currentStage ? preferences.stages[currentStage] : undefined;
  const [preparationStage, setPreparationStage] = useState<QuestJourneyStage | null>(null);
  const [roomForReference, setRoomForReference] = useState(false);
  const referenceOpen = preferenceStage?.panelOpen ?? roomForReference;
  const observeReferenceWidth = useCallback((shell: HTMLElement | null) => {
    if (!shell) return;
    const observer = new ResizeObserver(([entry]) => {
      // Match the 56rem container query that puts the reference beside the editor.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      setRoomForReference(entry.contentRect.width >= 56 * rem);
    });
    observer.observe(shell);
    return () => observer.disconnect();
  }, []);
  const [expandedReference, setExpandedReference] = useState<{
    id: string;
    position: ReferenceOpeningPosition;
  } | null>(null);
  const [selectedRecordingId, setSelectedRecordingId] = useState<string>();
  const preparationTrigger = useRef<HTMLButtonElement>(null);
  const preparationPanel = useRef<HTMLElement>(null);
  const referenceTrigger = useRef<HTMLButtonElement>(null);
  const expandReferenceTrigger = useRef<HTMLButtonElement>(null);
  const loadedOwner = useRef<string | null>(null);
  const [mapLevel, setMapLevel] = useState<LearningLevel>("foundational");
  const [learningFocus, setLearningFocus] = useState<{
    title: string;
    lessonId: string;
    level: LearningLevel;
    moduleKey: string | null;
  } | null>(null);
  const [workbookLinks, setWorkbookLinks] = useState<WorkbookContextLinkRow[]>([]);
  const [workbookPages, setWorkbookPages] = useState<WorkbookPageRow[]>([]);
  const [workbooks, setWorkbooks] = useState<WorkbookRow[]>([]);
  const acceptEmbeddedPage = useCallback((page: WorkbookPageRow) => {
    setWorkbookPages((items) => [...items.filter((item) => item.id !== page.id), page]);
  }, []);
  const acceptEmbeddedLink = useCallback((link: WorkbookContextLinkRow) => {
    setWorkbookLinks((items) => [...items.filter((item) => item.id !== link.id), link]);
  }, []);
  const removeEmbeddedPage = useCallback((pageId: string) => {
    setWorkbookPages((items) => items.filter((item) => item.id !== pageId));
    setWorkbookLinks((items) => items.filter((item) => item.page_id !== pageId));
  }, []);
  const [moduleOrder, setModuleOrder] = useState<string[] | null>(null);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [incomingDismissed, setIncomingDismissed] = useState(false);
  const [moduleMessage, setModuleMessage] = useState("");
  const [exploreSelection, setExploreSelection] = useState<ExplorePage | null>(null);
  const openExplorePage =
    exploreSelection &&
    workbookLinks.some(
      (link) =>
        link.quest_id === questId &&
        link.stage === "EXPLORE" &&
        link.page_id === exploreSelection.pageId,
    ) &&
    workbookPages.some(
      (page) =>
        page.id === exploreSelection.pageId &&
        workbooks.some((book) => book.id === page.workbook_id && !book.archived_at),
    )
      ? exploreSelection
      : null;
  const [activeExplorePageId, setActiveExplorePageId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLElement>(null);
  const compactPageOpen = atlas && detail?.journey.currentStage === "EXPLORE" && !!openExplorePage;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!compactPageOpen || !canvas) return;
    canvas.focus({ preventScroll: true });
    const top = canvas.getBoundingClientRect().top;
    const inset = parseFloat(getComputedStyle(canvas).scrollMarginTop) || 0;
    if (top < inset || top > window.innerHeight / 2) canvas.scrollIntoView({ block: "start" });
  }, [compactPageOpen, openExplorePage]);

  const [editorPending, setEditorPending] = useState(false);
  const [noteTarget, setNoteTarget] = useState<{
    stage: QuestJourneyStage;
    page: WorkbookNoteTarget;
  }>();
  const [craftPageId, setCraftPageId] = useState<string | undefined>();
  const lessonReceipts = useRef(
    new Map<
      string,
      {
        requestId: string;
        document: WorkbookDocumentV1;
        workbookId: string;
        page?: WorkbookPageRow;
      }
    >(),
  );
  const [savedLessonPages, setSavedLessonPages] = useState<Record<string, string>>({});
  const [lessonTargets, setLessonTargets] = useState<Record<string, string>>({});
  const [lessonTargetLocks, setLessonTargetLocks] = useState<Record<string, boolean>>({});
  const exploreContext = useMemo<WorkbookRouteContext>(
    () => ({
      questId,
      stage: "EXPLORE",
      relationship: "APPLIES_TO",
      pageId: openExplorePage?.pageId,
    }),
    [questId, openExplorePage?.pageId],
  );
  const craftContext = useMemo<WorkbookRouteContext>(
    () => ({
      questId,
      stage: "CRAFT",
      relationship: craftPageId ? "APPLIES_TO" : "CREATED_DURING",
      pageId: craftPageId,
    }),
    [questId, craftPageId],
  );
  const mapCreateRequest = useRef<{ topicKey: string; requestId: string } | null>(null);

  const playerId = detail?.questId === questId ? detail.journey.playerId : undefined;
  useEffect(() => {
    if (!playerId || !atlas) return;
    try {
      writeWorkspacePreferences(window.localStorage, playerId, questId, preferences);
    } catch {
      // Some browsers block access to localStorage itself.
    }
  }, [atlas, playerId, preferences, questId]);

  const rememberStage = useCallback(
    (stage: QuestJourneyStage, change: WorkspaceStagePreference) => {
      setPreferences((previous) => {
        const saved = previous.stages[stage];
        if (
          Object.entries(change).every(
            ([key, value]) => saved?.[key as keyof WorkspaceStagePreference] === value,
          )
        )
          return previous;
        return { ...previous, stages: { ...previous.stages, [stage]: { ...saved, ...change } } };
      });
    },
    [],
  );
  function setOpenExplorePage(selection: ExplorePage | null) {
    setExploreSelection(selection);
    if (atlas) rememberStage("EXPLORE", { pageId: selection?.pageId ?? null });
  }
  const onExploreNoteTarget = useCallback(
    (page: WorkbookNoteTarget | null) => {
      setNoteTarget((current) =>
        page ? { stage: "EXPLORE", page } : current?.stage === "EXPLORE" ? undefined : current,
      );
      if (page?.pageId) rememberStage("EXPLORE", { pageId: page.pageId });
    },
    [rememberStage],
  );
  const onCraftNoteTarget = useCallback(
    (page: WorkbookNoteTarget | null) => {
      setNoteTarget((current) =>
        page ? { stage: "CRAFT", page } : current?.stage === "CRAFT" ? undefined : current,
      );
      if (page?.pageId) rememberStage("CRAFT", { pageId: page.pageId });
    },
    [rememberStage],
  );

  useEffect(() => {
    const api = client();
    let active = true;
    let sessionPlayer: string | undefined;
    const {
      data: { subscription },
    } = createBrowserSupabaseClient().auth.onAuthStateChange((event, session) => {
      const nextPlayer = session?.user.id;
      const previousPlayer = loadedOwner.current ?? sessionPlayer;
      sessionPlayer = nextPlayer;
      if (
        event === "INITIAL_SESSION" ||
        (event !== "SIGNED_OUT" && (!previousPlayer || nextPlayer === previousPlayer))
      )
        return;
      active = false;
      loadedOwner.current = null;
      stopMusicalPlayback();
      setDetail(null);
      setError("Your Player session changed. Reopen this workspace as its owner.");
    });
    void ensureQuestJourney(api, questId)
      .then(async () => {
        const [next, links, snapshot, savedOrder] = await Promise.all([
          readQuestJourneyDetail(api, questId),
          readQuestWorkbookLinks(api, questId),
          readWorkbookSnapshot(api),
          readExploreModuleOrder(api, questId),
        ]);
        if (!active) return null;
        setModuleOrder(savedOrder);
        return { next, snapshot, links };
      })
      .then((loaded) => {
        if (!active || !loaded) return;
        const { next, snapshot, links } = loaded;
        if (!next) throw new Error("Quest unavailable");
        const loadedPlayer = next.journey.playerId;
        if (sessionPlayer && sessionPlayer !== loadedPlayer) throw new Error("Player changed");
        loadedOwner.current = loadedPlayer;
        const ownedBooks = snapshot.workbooks.filter((book) => book.player_id === loadedPlayer);
        const ownedBookIds = new Set(ownedBooks.map((book) => book.id));
        const ownedPages = snapshot.pages.filter((page) => ownedBookIds.has(page.workbook_id));
        setWorkbookLinks(links.filter((link) => link.player_id === loadedPlayer));
        setWorkbookPages(ownedPages);
        setWorkbooks(ownedBooks);
        if (atlas) {
          const topics = questJourneyTopics(next.quest);
          let saved = emptyWorkspacePreferences();
          try {
            saved = readWorkspacePreferences(window.localStorage, loadedPlayer, questId);
          } catch {
            // Access to browser storage can be blocked by the browser.
          }
          const activeBooks = new Set(
            ownedBooks.filter((book) => !book.archived_at).map((book) => book.id),
          );
          const available = ownedPages.filter((page) => activeBooks.has(page.workbook_id));
          const explorePage = available.find((page) => page.id === saved.stages.EXPLORE?.pageId);
          const exploreLink = links.find(
            (link) => link.stage === "EXPLORE" && link.page_id === explorePage?.id,
          );
          const matchingTopics = explorePage
            ? topics.filter((topic) =>
                componentExplorePages(questId, topic, available, links).some(
                  (page) => page.id === explorePage.id,
                ),
              )
            : [];
          const savedTopic =
            matchingTopics.find((topic) => topic.key === saved.stages.EXPLORE?.skillKey) ??
            matchingTopics[0];
          setExploreSelection(
            explorePage && exploreLink
              ? { pageId: explorePage.id, moduleKey: exploreLink.module_key, topic: savedTopic }
              : null,
          );
          const craftPage = available.find((page) => page.id === saved.stages.CRAFT?.pageId);
          setCraftPageId(
            links.some((link) => link.stage === "CRAFT" && link.page_id === craftPage?.id)
              ? craftPage?.id
              : undefined,
          );
          const requestedTopic = initialSkill
            ? topics.find((item) => item.moduleKey === initialSkill)
            : undefined;
          const requestedLesson = initialSkill
            ? mapCodexLearning[initialSkill]?.modules.find((item) => item.id === initialLessonId)
            : undefined;
          const loadedStage = next.journey.currentStage;
          setPreferences(
            requestedTopic
              ? {
                  ...saved,
                  stages: {
                    ...saved.stages,
                    [loadedStage]: { ...saved.stages[loadedStage], skillKey: requestedTopic.key },
                  },
                }
              : saved,
          );
          if (initialSkill && !requestedTopic) {
            setModuleMessage(
              "This skill is outside the current Quest. You can explore it in the standalone Workshop.",
            );
          }
          const restored = requestedTopic
            ? {
                topicKey: requestedTopic.key,
                level: requestedLesson?.level ?? ("foundational" as const),
                lessonId: requestedLesson?.id ?? null,
              }
            : (() => {
                try {
                  return readActivitySelection(
                    window.sessionStorage,
                    next.journey.playerId,
                    questId,
                    topics,
                    mapCodexLearning,
                  );
                } catch {
                  return null;
                }
              })();
          if (restored) {
            setSelectedTopicKey(restored.topicKey);
            setMapLevel(restored.level);
            const topic = questJourneyTopics(next.quest).find(
              (item) => item.key === restored.topicKey,
            );
            const moduleKey = topic?.moduleKey;
            const lesson = moduleKey
              ? mapCodexLearning[moduleKey]?.modules.find((item) => item.id === restored.lessonId)
              : undefined;
            if (lesson && moduleKey)
              setLearningFocus({
                title: lesson.title,
                lessonId: lesson.id,
                level: lesson.level,
                moduleKey,
              });
            if (moduleKey && next.journey.currentStage === "EXPLORE")
              setExpandedModules((current) => new Set(current).add(moduleKey));
          }
        }
        setDetail(next);
      })
      .catch(() => {
        if (active) setError("This Quest is unavailable. Return to Saved Quests and try again.");
      });
    return () => {
      active = false;
      loadedOwner.current = null;
      subscription.unsubscribe();
    };
  }, [questId, atlas, mapCodexLearning, initialLessonId, initialSkill]);

  // A Workbook may be created in another tab. Re-read only owner-scoped
  // library metadata and links when the Journey becomes active again.
  useEffect(() => {
    if (!playerId) return;
    let disposed = false;
    let refreshing = false;
    async function refreshLinks() {
      if (disposed || refreshing || document.visibilityState !== "visible") return;
      refreshing = true;
      try {
        const api = client();
        const [links, snapshot] = await Promise.all([
          readQuestWorkbookLinks(api, questId),
          readWorkbookSnapshot(api),
        ]);
        if (!disposed && snapshot.authenticated) {
          const ownedBooks = snapshot.workbooks.filter((book) => book.player_id === playerId);
          const ownedIds = new Set(ownedBooks.map((book) => book.id));
          setWorkbookLinks(links.filter((link) => link.player_id === playerId));
          setWorkbookPages(snapshot.pages.filter((page) => ownedIds.has(page.workbook_id)));
          setWorkbooks(ownedBooks);
        }
      } catch {
        // Preserve the last loaded snapshot if another-tab refresh fails.
      } finally {
        refreshing = false;
      }
    }
    const refresh = () => void refreshLinks();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [playerId, questId]);

  async function chooseStage(stage: QuestJourneyStage) {
    if (
      pending ||
      editorPending ||
      practiceBusy ||
      !detail ||
      detail.journey.lifecycleStatus === "ARCHIVED"
    )
      return false;
    if (detail.journey.currentStage === stage) return true;
    setPending(true);
    setError(null);
    try {
      const updated = await setQuestJourneyStage(client(), detail.questId, stage);
      if (loadedOwner.current !== updated.playerId) return false;
      if (stage === "CRAFT") {
        const preferredPage = preferences.stages.CRAFT?.pageId;
        setCraftPageId(
          preferredPage &&
            workbookLinks.some((link) => link.stage === "CRAFT" && link.page_id === preferredPage)
            ? preferredPage
            : undefined,
        );
      }
      setDetail((current) => (current ? { ...current, journey: updated } : current));
      setPreparationStage(null);
      return true;
    } catch {
      setError("The Journey stage could not be updated. Your previous stage is unchanged.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function lifecycle(action: QuestJourneyAction) {
    if (pending || editorPending || practiceBusy || !detail) return;
    setPending(true);
    setError(null);
    try {
      const updated = await transitionQuestJourney(client(), detail.questId, action);
      if (loadedOwner.current === updated.playerId)
        setDetail((current) => (current ? { ...current, journey: updated } : current));
    } catch {
      setError("The Journey could not be updated. Please retry.");
    } finally {
      setPending(false);
    }
  }

  async function practice() {
    if (pending || editorPending || !detail || detail.journey.lifecycleStatus === "ARCHIVED")
      return;
    setPending(true);
    setError(null);
    try {
      const started = await startJourneyPractice(client(), detail.journey);
      if (loadedOwner.current === detail.journey.playerId)
        router.push(`/session/${started.session.id}`);
    } catch {
      setError("Your Quest is saved, but Practice could not start. Please retry.");
      setPending(false);
    }
  }

  if (!detail || detail.questId !== questId)
    return (
      <p className="session-notice" role={error ? "alert" : "status"}>
        {error ?? "Loading Quest…"}
      </p>
    );
  const { quest, journey } = detail;
  const completionStage = guided ? getObjectiveCompletionStage(guided.step) : undefined;
  const guidedReference = guided && {
    pathSlug: guided.path.slug,
    version: guided.path.version,
    stepSlug: guided.step.slug,
    selectedRecordingId,
    onSelectRecording: setSelectedRecordingId,
  };
  const notesPanel = atlas && journey.currentStage !== "MAP";
  const preparation = atlas && guided && getLearningPreparation(guided.path.slug, guided.step.slug);
  const workspaceReferenceOpen =
    (referenceOpen || preparationStage === journey.currentStage) && !activeReference;
  const showingPreparation = Boolean(
    workspaceReferenceOpen && preparationStage === journey.currentStage && preparation,
  );
  const showingReferences = workspaceReferenceOpen && !showingPreparation;
  function closeReference() {
    stopMusicalPlayback();
    rememberStage(journey.currentStage, { panelOpen: false });
    referenceTrigger.current?.focus({ preventScroll: true });
  }
  function toggleReferences() {
    if (showingReferences) {
      closeReference();
      return;
    }
    stopMusicalPlayback();
    if (activeReference) completePeek(activeReference);
    setPreparationStage(null);
    rememberStage(journey.currentStage, { panelOpen: true });
  }
  function closePreparation() {
    stopMusicalPlayback();
    setPreparationStage(null);
    preparationTrigger.current?.focus({ preventScroll: true });
  }
  function openPreparation() {
    if (showingPreparation) {
      closePreparation();
      return;
    }
    stopMusicalPlayback();
    if (activeReference) completePeek(activeReference);
    setPreparationStage(journey.currentStage);
    requestAnimationFrame(() => {
      const panel = preparationPanel.current;
      panel?.focus({ preventScroll: true });
      if (panel && !roomForReference) panel.scrollIntoView({ block: "start" });
    });
  }
  const references = questCodexReferences(quest);
  const constraints = questConstraintText(quest);
  const archived = journey.lifecycleStatus === "ARCHIVED";
  const navigationBlocked = pending || editorPending || practiceBusy;
  const objectiveIndex = guided?.path.steps.findIndex((step) => step.slug === guided.step.slug);
  const previousStep =
    guided && objectiveIndex !== undefined ? guided.path.steps[objectiveIndex - 1] : undefined;
  const nextStep =
    guided && objectiveIndex !== undefined ? guided.path.steps[objectiveIndex + 1] : undefined;
  const finishedPath = Boolean(
    guided && !nextStep && guided.path.steps.every((step) => pathProgress?.[step.slug]?.cleared),
  );
  const objectiveNavigation = guided && (
    <>
      {!navigationBlocked &&
        !archived &&
        previousStep &&
        canOpenLearningObjective(previousStep, pathProgress ?? {}) && (
          <Link href={learningObjectiveHref(guided.path.slug, previousStep.slug)} prefetch={false}>
            Previous Objective
          </Link>
        )}
      {!navigationBlocked &&
        !archived &&
        nextStep &&
        canOpenLearningObjective(nextStep, pathProgress ?? {}) && (
          <Link href={learningObjectiveHref(guided.path.slug, nextStep.slug)} prefetch={false}>
            Next Objective
          </Link>
        )}
      <Link href={learningPathHref(guided.path.slug)} prefetch={false}>
        {finishedPath && !archived ? "Finish Learning Path" : "View Learning Path"}
      </Link>
      {finishedPath && !archived && !navigationBlocked && (
        <>
          <a href="#objective-practice">Revisit Objective</a>
          <Link href="/training">Continue in Training</Link>
        </>
      )}
    </>
  );
  const practiceLabel = detail.sessionCount ? "Practice Again" : "Start Practice";
  const topics = questJourneyTopics(quest);
  const objectivePractice =
    guided &&
    !archived &&
    (journey.currentStage === completionStage ? (
      <GuidedObjectivePractice
        journey={journey}
        recentSessions={detail.recentSessions}
        blocked={pending || editorPending}
        minimumSeconds={quest.completion_contract.minimum_attempt_seconds}
        onBusyChange={setPracticeBusy}
        onRecorded={() => {
          setProgressRevision((value) => value + 1);
          void readQuestJourneyDetail(client(), questId)
            .then((latest) => {
              if (latest && loadedOwner.current === latest.journey.playerId) setDetail(latest);
            })
            .catch(() => {});
        }}
      />
    ) : (
      <p id="objective-practice" tabIndex={-1}>
        <button
          className="text-link"
          type="button"
          disabled={navigationBlocked}
          onClick={() => completionStage && void chooseStage(completionStage)}
        >
          Complete this Objective in {completionStage && journeyStageContent[completionStage].label}
        </button>
      </p>
    ));
  const selectedTopic =
    topics.find(
      (topic) =>
        topic.key ===
        (journey.currentStage === "CRAFT"
          ? (preferences.stages.EXPLORE?.skillKey ?? selectedTopicKey)
          : (preferenceStage?.skillKey ?? selectedTopicKey)),
    ) ?? topics[0];
  const toolkitTopic =
    topics.find((topic) => topic.key === preferences.stages.CRAFT?.skillKey) ?? selectedTopic;
  const toolkitCodex = toolkitTopic?.moduleKey
    ? mapCodexLearning[toolkitTopic.moduleKey]
    : undefined;
  const selectedMapCodex =
    selectedTopic?.kind === "SKILL" ? mapCodexLearning[selectedTopic.slug] : undefined;
  const mapLevelLessons = selectedMapCodex?.modules.filter((item) => item.level === mapLevel) ?? [];
  const incomingLesson =
    initialSkill && initialLessonId && selectedTopic?.moduleKey === initialSkill
      ? mapCodexLearning[initialSkill]?.modules.find((item) => item.id === initialLessonId)
      : undefined;
  const fullCodexHref = (slug: string) =>
    mapCodexLearning[slug] ? codexQuestPreviewHref(questId, slug) : undefined;
  const withLearning = (reference: QuestCodexReference): QuestCodexReference => {
    if (
      !atlas ||
      reference.kind !== "SKILL" ||
      !topics.some((topic) => topic.moduleKey === reference.slug) ||
      !mapCodexLearning[reference.slug]?.modules.some((module) => module.source)
    )
      return reference;
    return {
      ...reference,
      fullHref: fullCodexHref(reference.slug),
      learningQuestId: questId,
    };
  };
  const peekTopic =
    activeReference?.learningQuestId === questId && activeReference.kind === "SKILL"
      ? topics.find((topic) => topic.moduleKey === activeReference.slug)
      : undefined;
  const peekLearning = atlas && peekTopic ? mapCodexLearning[peekTopic.slug] : undefined;
  const focusedLesson = learningFocus?.moduleKey
    ? mapCodexLearning[learningFocus.moduleKey]?.modules.find(
        (item) => item.id === learningFocus.lessonId,
      )?.source
    : undefined;
  const matchingPageFor = (lesson: CodexLessonWorkbookSource) =>
    linkedLessonPage({
      questId,
      playerId: journey.playerId,
      skillSlug: lesson.skillSlug,
      moduleId: lesson.moduleId,
      preferredPageId: savedLessonPages[lesson.moduleId],
      links: workbookLinks,
      pages: workbookPages,
      workbooks,
    });
  const matchingLessonPage = focusedLesson ? matchingPageFor(focusedLesson) : null;
  const activeLessonWorkbooks = workbooks.filter(
    (book) => !book.archived_at && book.kind === "WORKBOOK" && book.player_id === journey.playerId,
  );
  const stageLinks = workbookLinks.filter((link) => link.stage === journey.currentStage);
  const suggestedModules = [
    { ...quest.execution.primary_skill, roles: ["Primary"] },
    ...quest.execution.secondary_skills.map((item) => ({ ...item, roles: ["Supporting"] })),
    ...quest.execution.required_techniques.map((item) => ({
      ...item,
      roles: ["Required Technique"],
    })),
  ].reduce<Array<typeof quest.execution.primary_skill & { roles: string[] }>>((items, item) => {
    const existing = items.find((candidate) => candidate.slug === item.slug);
    if (existing) existing.roles = [...new Set([...existing.roles, ...item.roles])];
    else items.push(item);
    return items;
  }, []);
  const moduleByKey = new Map(suggestedModules.map((item) => [item.slug, item]));
  const orderedModuleKeys = [
    ...(moduleOrder ?? []).filter((key) => moduleByKey.has(key)),
    ...suggestedModules
      .map((item) => item.slug)
      .filter((key) => !(moduleOrder ?? []).includes(key)),
  ];
  const exploreModules = orderedModuleKeys.map((key) => moduleByKey.get(key)!);

  async function persistModuleOrder(next: string[]) {
    if (pending || editorPending || archived) return;
    setModuleMessage("");
    try {
      setModuleOrder(await saveExploreModuleOrder(client(), questId, next));
    } catch {
      setModuleMessage("The Explore module order could not be saved. Your Quest is unchanged.");
    }
  }

  async function newModulePage(moduleKey: string) {
    if (editorPending || pending || archived) return;
    setModuleMessage("");
    try {
      const created = await createQuickNote(client());
      setWorkbookPages((current) => [...current, created.page]);
      try {
        const link = await attachExploreModulePage(client(), created.page.id, questId, moduleKey);
        setWorkbookLinks((current) => [...current, link]);
      } catch {
        setModuleMessage(
          "The page is safe in Quick Notes, but its module link was not accepted. Link it later from Explore.",
        );
      }
      router.push(
        workbookContextHref(questId, "EXPLORE", "APPLIES_TO", { pageId: created.page.id }),
      );
    } catch {
      setModuleMessage("The module page could not be created. No Quest or progress data changed.");
    }
  }

  async function linkModulePage(moduleKey: string, pageId: string) {
    if (!pageId || editorPending || pending || archived) return;
    setPending(true);
    setModuleMessage("");
    try {
      const link = await attachExploreModulePage(client(), pageId, questId, moduleKey);
      setWorkbookLinks((current) => [...current.filter((item) => item.id !== link.id), link]);
      setExpandedModules((current) => new Set(current).add(moduleKey));
      setOpenExplorePage({ pageId, moduleKey });
      setModuleMessage("Existing Workbook page linked and opened in Explore.");
    } catch {
      setModuleMessage("That page could not be linked to this Explore module.");
    } finally {
      setPending(false);
    }
  }

  async function createTopicWorkbook() {
    if (!selectedTopic || pending || archived || editorPending) return;
    setPending(true);
    setError(null);
    const receipt =
      mapCreateRequest.current?.topicKey === selectedTopic.key
        ? mapCreateRequest.current
        : { topicKey: selectedTopic.key, requestId: crypto.randomUUID() };
    mapCreateRequest.current = receipt;
    try {
      const created = await createWorkbook(
        client(),
        `${selectedTopic.name} — ${quest.identity.title}`,
        {
          document: topicWorkbookDocument(selectedTopic, quest.identity.title),
          requestId: receipt.requestId,
        },
      );
      setWorkbooks((current) => [
        created.workbook,
        ...current.filter((item) => item.id !== created.workbook.id),
      ]);
      setWorkbookPages((current) => [
        ...current.filter((item) => item.id !== created.page.id),
        created.page,
      ]);
      const mapLink = await attachWorkbookContext(client(), {
        pageId: created.page.id,
        questId,
        stage: "MAP",
        relationship: "REFERENCE",
      });
      const exploreLink = selectedTopic.moduleKey
        ? await attachExploreModulePage(client(), created.page.id, questId, selectedTopic.moduleKey)
        : await attachWorkbookContext(client(), {
            pageId: created.page.id,
            questId,
            stage: "EXPLORE",
            relationship: "APPLIES_TO",
          });
      setWorkbookLinks((current) => [
        ...current.filter((item) => item.id !== mapLink.id && item.id !== exploreLink.id),
        mapLink,
        exploreLink,
      ]);
      mapCreateRequest.current = null;
      if (selectedTopic.moduleKey)
        setExpandedModules((current) => new Set(current).add(selectedTopic.moduleKey!));
      setOpenExplorePage({ pageId: created.page.id, moduleKey: selectedTopic.moduleKey });
      const nextJourney = await setQuestJourneyStage(client(), questId, "EXPLORE");
      setDetail((current) => (current ? { ...current, journey: nextJourney } : current));
      setLearningFocus(null);
      setModuleMessage(atlas ? "" : "Workbook created, linked, and opened in Explore.");
    } catch {
      setError(
        "Your Workbook may already be safe. Retry to resume the same creation and linking operation.",
      );
    } finally {
      setPending(false);
    }
  }

  function selectActivity(
    topicKey: string,
    level: LearningLevel,
    lesson?: MapCodexLearning["modules"][number],
    stage = journey.currentStage,
  ) {
    if (pending || editorPending || archived) return;
    const topic = topics.find((item) => item.key === topicKey);
    if (!topic) return;
    setSelectedTopicKey(topic.key);
    setMapLevel(level);
    setLearningFocus(
      lesson
        ? { title: lesson.title, lessonId: lesson.id, level, moduleKey: topic.moduleKey }
        : null,
    );
    if (atlas) {
      setModuleMessage("");
      rememberStage(stage, { skillKey: topic.key });
      if (stage === "EXPLORE") setOpenExplorePage(null);
      try {
        rememberActivitySelection(window.sessionStorage, journey.playerId, questId, {
          topicKey: topic.key,
          level,
          lessonId: lesson?.id ?? null,
        });
      } catch {
        // The selected activity is still available in this workspace.
      }
    }
    if (topic.moduleKey) setExpandedModules((current) => new Set(current).add(topic.moduleKey!));
  }

  async function selectTopicAndMap(topicKey: string) {
    if (editorPending || pending) return;
    if (journey.currentStage !== "MAP" && !(await chooseStage("MAP"))) return;
    selectActivity(topicKey, "foundational", undefined, "MAP");
  }

  async function exploreSelectedTopic(lesson?: MapCodexLearning["modules"][number]) {
    if (!selectedTopic || archived || pending || editorPending) return;
    // Navigation only: the existing stage RPC remains the sole authority.
    if (!(await chooseStage("EXPLORE"))) return;
    selectActivity(selectedTopic.key, mapLevel, lesson, "EXPLORE");
  }

  async function returnToActivity() {
    if (pending || editorPending) return;
    setPending(true);
    setOpenExplorePage(null);
    setModuleMessage("");
    canvasRef.current?.focus({ preventScroll: true });
    try {
      const api = client();
      const [links, snapshot] = await Promise.all([
        readQuestWorkbookLinks(api, questId),
        readWorkbookSnapshot(api),
      ]);
      if (snapshot.authenticated) {
        setWorkbookLinks(links);
        setWorkbookPages(snapshot.pages);
        setWorkbooks(snapshot.workbooks);
      }
    } catch {
      setModuleMessage("Your saved page is unchanged. Linked material could not be refreshed.");
    } finally {
      setPending(false);
    }
  }

  async function saveFocusedLesson() {
    if (!focusedLesson) return;
    await saveLesson(focusedLesson);
  }

  async function saveLesson(lesson: CodexLessonWorkbookSource) {
    if (pending || editorPending || archived) return false;
    setModuleMessage("");
    const existing = matchingPageFor(lesson);
    if (existing) {
      setOpenExplorePage({ pageId: existing.id, moduleKey: lesson.skillSlug });
      return true;
    }
    const target = lessonTargets[lesson.moduleId] ?? "";
    if (
      target &&
      !activeLessonWorkbooks.some((book) => book.id === target) &&
      !lessonReceipts.current.has(lesson.moduleId)
    ) {
      setError("Choose an active Workbook before saving the lesson.");
      return false;
    }
    setPending(true);
    setError(null);
    const receipt = lessonReceipts.current.get(lesson.moduleId) ?? {
      requestId: crypto.randomUUID(),
      document: buildLessonWorkbookDocument(lesson),
      workbookId: target,
    };
    lessonReceipts.current.set(lesson.moduleId, receipt);
    setLessonTargetLocks((current) => ({ ...current, [lesson.moduleId]: true }));
    try {
      const api = client();
      if (!receipt.page && receipt.workbookId) {
        receipt.page = await createPage(
          api,
          receipt.workbookId,
          lesson.title.slice(0, 120),
          receipt.document,
          receipt.requestId,
        );
      }
      if (!receipt.page) {
        const created = await createWorkbook(api, `${lesson.skillName} Practice`, {
          document: receipt.document,
          requestId: receipt.requestId,
        });
        receipt.page = created.page;
        setWorkbooks((current) => [
          created.workbook,
          ...current.filter((book) => book.id !== created.workbook.id),
        ]);
      }
      let page = receipt.page;
      if (page.title !== lesson.title.slice(0, 120)) {
        const saved = await savePage(
          api,
          { ...page, title: lesson.title.slice(0, 120) },
          crypto.randomUUID(),
        );
        page = saved.page;
        receipt.page = page;
      }
      const link = await attachExploreModulePage(api, page.id, questId, lesson.skillSlug);
      setWorkbookPages((current) => [...current.filter((item) => item.id !== page.id), page]);
      setWorkbookLinks((current) => [...current.filter((item) => item.id !== link.id), link]);
      setExpandedModules((current) => new Set(current).add(lesson.skillSlug));
      setOpenExplorePage({ pageId: page.id, moduleKey: lesson.skillSlug });
      setSavedLessonPages((current) => ({ ...current, [lesson.moduleId]: page.id }));
      lessonReceipts.current.delete(lesson.moduleId);
      setLessonTargetLocks((current) => ({ ...current, [lesson.moduleId]: false }));
      return true;
    } catch {
      setError(
        "Your lesson page may already be safe. Retry Save to Workbook to resume linking the same page.",
      );
      return false;
    } finally {
      setPending(false);
    }
  }

  async function usePeekLesson(lessonId: string, save: boolean) {
    if (!activeReference || !peekTopic || !peekLearning || pending || editorPending || archived)
      return false;
    const lesson = peekLearning.modules.find((item) => item.id === lessonId);
    if (!lesson?.source || lesson.source.skillSlug !== peekTopic.moduleKey) return false;
    const reference = activeReference;
    if (journey.currentStage !== "EXPLORE" && !(await chooseStage("EXPLORE"))) return false;
    selectActivity(peekTopic.key, lesson.level, lesson, "EXPLORE");
    if (save && !(await saveLesson(lesson.source))) return false;
    completePeek(reference);
    return true;
  }

  async function continuePageInCraft(pageId: string) {
    if (pending || editorPending || archived) return;
    setPending(true);
    setError(null);
    try {
      const api = client();
      const link = await attachWorkbookContext(api, {
        pageId,
        questId,
        stage: "CRAFT",
        relationship: "APPLIES_TO",
      });
      const nextJourney = await setQuestJourneyStage(api, questId, "CRAFT");
      setWorkbookLinks((current) => [...current.filter((item) => item.id !== link.id), link]);
      setCraftPageId(pageId);
      if (atlas) rememberStage("CRAFT", { pageId });
      setDetail((current) => (current ? { ...current, journey: nextJourney } : current));
    } catch {
      setError("The page is safe in your Workbook. Retry to continue in Craft.");
    } finally {
      setPending(false);
    }
  }

  const availablePages = workbookPages.filter((page) =>
    workbooks.some((book) => book.id === page.workbook_id && !book.archived_at),
  );
  const linkedIds = new Set(
    workbookLinks
      .filter((link) => link.quest_id === questId && link.player_id === journey.playerId)
      .map((link) => link.page_id),
  );
  const linkedPages = availablePages.filter((page) => linkedIds.has(page.id));
  const pagesFor = (topic: (typeof topics)[number]) =>
    componentExplorePages(questId, topic, availablePages, workbookLinks);
  const linkedComponentIds = new Set(
    atlas ? topics.flatMap((topic) => pagesFor(topic).map((page) => page.id)) : [],
  );
  const unassignedLinks = workbookLinks.filter(
    (link) =>
      availablePages.some((page) => page.id === link.page_id) &&
      link.stage === "EXPLORE" &&
      !link.module_key &&
      !linkedComponentIds.has(link.page_id),
  );
  const sharedReference = linkedPages.find((page) => page.id === preferences.referencePageId);
  const currentNoteTarget = noteTarget?.stage === journey.currentStage ? noteTarget.page : null;
  const referencePages = linkedPages.filter(
    (page) =>
      page.id !== currentNoteTarget?.pageId &&
      !(journey.currentStage === "EXPLORE" && page.id === openExplorePage?.pageId),
  );
  const referencePage = referencePages.find((page) => page.id === sharedReference?.id);
  const referenceView =
    journey.currentStage === "MAP" && preferences.referencePageId && !sharedReference
      ? "support"
      : (preferenceStage?.view ?? defaultWorkspaceView(journey.currentStage));
  const readerPage =
    showingReferences &&
    referenceView === "reference" &&
    referencePage?.id === expandedReference?.id
      ? referencePage
      : undefined;
  const railTopics = [
    ...orderedModuleKeys.flatMap((key) => topics.filter((topic) => topic.moduleKey === key)),
    ...topics.filter((topic) => !topic.moduleKey),
  ];
  const railTopic = journey.currentStage === "CRAFT" ? toolkitTopic : selectedTopic;

  function selectWorkspaceView(view: WorkspaceView) {
    stopMusicalPlayback();
    setPreparationStage(null);
    setExpandedReference(null);
    if (view === "reference" && preferences.referencePageId && !sharedReference)
      setPreferences((previous) => ({ ...previous, referencePageId: null }));
    rememberStage(journey.currentStage, { view });
  }
  function selectReferencePage(page: WorkbookPageRow, focus = true) {
    stopMusicalPlayback();
    if (activeReference) completePeek(activeReference);
    setPreparationStage(null);
    setExpandedReference(null);
    setPreferences((previous) => ({ ...previous, referencePageId: page.id }));
    rememberStage(journey.currentStage, { view: "reference", panelOpen: true });
    if (!focus) return;
    requestAnimationFrame(() => {
      const reference = document.getElementById("quest-page-reference");
      if (!reference) return;
      reference.focus({ preventScroll: true });
      if (!roomForReference) reference.scrollIntoView({ block: "start" });
    });
  }

  function openComponentPage(topic: (typeof topics)[number] | null, page: WorkbookPageRow) {
    if (journey.currentStage === "EXPLORE") {
      if (!editorPending) {
        setActiveExplorePageId(page.id);
        setModuleMessage("");
        setOpenExplorePage({
          pageId: page.id,
          moduleKey: topic?.moduleKey ?? null,
          topic: topic ?? undefined,
        });
      }
      return;
    }
    selectReferencePage(page);
  }

  function componentSave(
    topic: (typeof topics)[number],
    mode: "add" | "bookmark",
    triggerLabel?: string,
    hideTrigger?: boolean,
  ) {
    return (
      <QuestComponentSave
        key={topic.key}
        mode={mode}
        triggerLabel={triggerLabel}
        hideTrigger={hideTrigger}
        questId={questId}
        questTitle={quest.identity.title}
        playerId={journey.playerId}
        topic={topic}
        lesson={mode === "bookmark" ? focusedLesson : undefined}
        workbooks={workbooks}
        pages={workbookPages}
        links={workbookLinks}
        disabled={archived || pending || editorPending}
        onSaved={(book, page, link) => {
          setWorkbooks((items) => [book, ...items.filter((item) => item.id !== book.id)]);
          acceptEmbeddedPage(page);
          acceptEmbeddedLink(link);
        }}
      />
    );
  }
  const unassignedPages =
    unassignedLinks.length > 0 ? (
      <details className="explore-unassigned">
        <summary>General Explore Pages / Unassigned</summary>
        <ul>
          {unassignedLinks.map((link) => {
            const page = workbookPages.find((item) => item.id === link.page_id);
            return page ? (
              <li key={link.id}>
                <button
                  type="button"
                  className="text-link"
                  aria-current={
                    compactPageOpen && page.id === activeExplorePageId ? "page" : undefined
                  }
                  disabled={editorPending || pending}
                  onClick={() => openComponentPage(null, page)}
                >
                  {page.title}
                </button>
                {journey.currentStage === "EXPLORE" && (
                  <label>
                    Assign to
                    <select
                      defaultValue=""
                      disabled={pending || archived || editorPending}
                      onChange={async (event) => {
                        if (!event.target.value) return;
                        try {
                          const updated = await assignExploreModulePage(
                            client(),
                            link.id,
                            event.target.value,
                          );
                          setWorkbookLinks((current) =>
                            current.map((item) => (item.id === updated.id ? updated : item)),
                          );
                        } catch {
                          setModuleMessage("That legacy page could not be assigned.");
                        }
                      }}
                    >
                      <option value="">Choose module</option>
                      {exploreModules.map((item) => (
                        <option key={item.slug} value={item.slug}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </li>
            ) : null;
          })}
        </ul>
      </details>
    ) : null;

  const inspector =
    showingPreparation && preparation ? (
      <aside
        id="atlas-quest-inspector"
        ref={preparationPanel}
        tabIndex={-1}
        className={`panel journey-practice ${guidedStyles.panel}`}
        aria-labelledby="journey-practice-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") closePreparation();
        }}
      >
        <div className={guidedStyles.readingHeader}>
          <h2 id="journey-practice-title">Before You Begin</h2>
          <button type="button" className="text-link" onClick={closePreparation}>
            Close preparation
          </button>
        </div>
        <LearningPreparationContent preparation={preparation} />
      </aside>
    ) : (
      <aside
        id={atlas ? "atlas-quest-inspector" : undefined}
        tabIndex={atlas ? -1 : undefined}
        className={`panel journey-practice${atlas ? ` ${guidedStyles.panel}` : ""}`}
        hidden={atlas && !showingReferences}
        aria-labelledby="journey-practice-title"
        onKeyDown={(event) => {
          if (atlas && event.key === "Escape") closeReference();
        }}
      >
        {atlas && (
          <button type="button" className="text-link" onClick={closeReference}>
            Close references
          </button>
        )}
        {atlas ? (
          <>
            <h2 id="journey-practice-title">
              {notesPanel ? "Notes and references" : "Learning Support"}
            </h2>
            <div className={guidedStyles.switcher} role="group" aria-label="Panel contents">
              <button
                type="button"
                aria-pressed={referenceView === "support"}
                onClick={() => selectWorkspaceView("support")}
              >
                Learning Support
              </button>
              <button
                type="button"
                aria-pressed={referenceView === "reference"}
                onClick={() => selectWorkspaceView("reference")}
              >
                Reference
              </button>
              {notesPanel && (
                <button
                  type="button"
                  aria-pressed={referenceView === "notes"}
                  onClick={() => selectWorkspaceView("notes")}
                >
                  Notes
                </button>
              )}
            </div>
            {showingReferences && referenceView === "support" && (
              <LearningSupportContent
                path={guided?.path}
                step={guided?.step}
                references={[
                  ...references.secondarySkills,
                  ...references.requiredTechniques,
                  ...references.concepts,
                ].map(withLearning)}
              />
            )}
            {notesPanel && (
              <div hidden={referenceView !== "notes"}>
                <GuidedQuestNotes
                  key={`${journey.playerId}:${questId}`}
                  playerId={journey.playerId}
                  questId={questId}
                  stage={journey.currentStage === "CRAFT" ? "CRAFT" : "EXPLORE"}
                  archived={archived}
                  objective={Boolean(guided)}
                  pages={workbookPages}
                  links={workbookLinks}
                  currentPage={currentNoteTarget}
                  editorPending={editorPending}
                  onSaved={(page, link) => {
                    acceptEmbeddedPage(page);
                    acceptEmbeddedLink(link);
                  }}
                />
              </div>
            )}
          </>
        ) : (
          <>
            <p className="eyebrow">
              {journey.currentStage === "CRAFT"
                ? "QUEST TOOLKIT"
                : journey.currentStage === "MAP"
                  ? "QUEST WORKBOOKS"
                  : "EXPLORE"}
            </p>
            <h2 id="journey-practice-title">
              {journey.currentStage === "CRAFT"
                ? guided
                  ? "Objective ingredients"
                  : "Quest ingredients"
                : journey.currentStage === "MAP"
                  ? "Linked pages"
                  : "Practice workspaces"}
            </h2>
          </>
        )}
        {atlas &&
          showingReferences &&
          referenceView === "reference" &&
          referencePages.length > 0 && (
            <label className={guidedStyles.referenceSelector}>
              Workbook reference
              <select
                value={referencePage?.id ?? ""}
                onChange={(event) => {
                  const page = referencePages.find((item) => item.id === event.target.value);
                  if (page) selectReferencePage(page, false);
                  else {
                    stopMusicalPlayback();
                    setPreferences((previous) => ({ ...previous, referencePageId: null }));
                  }
                }}
              >
                <option value="">
                  {guidedReference ? "Original musical example" : "Choose a linked page"}
                </option>
                {referencePages.map((page) => (
                  <option key={page.id} value={page.id}>
                    {workbooks.find((book) => book.id === page.workbook_id)?.title ?? "Workbook"} ·{" "}
                    {page.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        {atlas && showingReferences && referenceView === "reference" && referencePage && (
          <section
            className={guidedStyles.pageReference}
            id="quest-page-reference"
            tabIndex={-1}
            aria-label="Explore page reference"
          >
            <header>
              <small>
                {workbooks.find((book) => book.id === referencePage.workbook_id)?.title}
              </small>
              <h3>{referencePage.title}</h3>
              <div className={guidedStyles.referenceActions}>
                <button
                  ref={expandReferenceTrigger}
                  type="button"
                  className="text-link"
                  onClick={(event) => {
                    stopMusicalPlayback();
                    setExpandedReference({
                      id: referencePage.id,
                      position: referenceOpeningPosition(event.currentTarget.closest("aside")),
                    });
                  }}
                >
                  Expand reference
                </button>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    selectWorkspaceView("support");
                    document
                      .getElementById("atlas-quest-inspector")
                      ?.focus({ preventScroll: true });
                  }}
                >
                  Close page reference
                </button>
              </div>
            </header>
            {!readerPage && (
              <WorkbookDisplay
                key={referencePage.id}
                document={referencePage.document}
                pageId={referencePage.id}
              />
            )}
          </section>
        )}
        {readerPage && (
          <WorkbookReferenceReader
            key={readerPage.id}
            pageTitle={readerPage.title}
            pageId={readerPage.id}
            document={readerPage.document}
            workbookTitle={
              workbooks.find((book) => book.id === readerPage.workbook_id)?.title ?? "Workbook"
            }
            returnFocus={expandReferenceTrigger}
            openingPosition={expandedReference?.position}
            onClose={() => setExpandedReference(null)}
          />
        )}
        {atlas &&
          showingReferences &&
          referenceView === "reference" &&
          !referencePage &&
          guidedReference && <GuidedQuestReference {...guidedReference} placement="panel" />}
        {atlas &&
          showingReferences &&
          !guidedReference &&
          !referencePage &&
          referenceView === "reference" &&
          railTopic && (
            <section className={guidedStyles.componentReference}>
              <h3>{railTopic.name}</h3>
              <p>{railTopic.codex?.definition ?? railTopic.questDetails[0]}</p>
            </section>
          )}
        {journey.currentStage === "MAP" && (!atlas || referenceView === "support") ? (
          <>
            {atlas && <h3>Linked pages</h3>}
            {stageLinks.length ? (
              <ul className="journey-list">
                {stageLinks.map((link) => {
                  const page = (atlas ? linkedPages : workbookPages).find(
                    (item) => item.id === link.page_id,
                  );
                  const owner = page
                    ? workbooks.find((item) => item.id === page.workbook_id)
                    : null;
                  return page ? (
                    <li key={link.id}>
                      <Link
                        href={workbookContextHref(questId, "MAP", link.relationship, {
                          pageId: page.id,
                        })}
                      >
                        {owner?.title ?? "Workbook"} · {page.title}
                      </Link>
                    </li>
                  ) : null;
                })}
              </ul>
            ) : (
              <p>No Map-linked pages yet.</p>
            )}
            <Link
              className="action-button action-button--secondary"
              href={workbookContextHref(questId, "MAP", "REFERENCE")}
            >
              Open or link a Workbook
            </Link>
          </>
        ) : null}
        {!notesPanel && journey.currentStage === "EXPLORE" ? (
          <p>
            Select a module page to edit it here. Select any challenge item above to return to its
            Map detail.
          </p>
        ) : null}
        {!guided &&
        journey.currentStage === "CRAFT" &&
        (!notesPanel || referenceView === "reference") ? (
          <details className="quest-toolkit" open={!notesPanel}>
            <summary>Creative guidance</summary>
            {atlas ? <p className="atlas-toolkit-objective">{quest.objective.summary}</p> : null}
            <dl className="journey-detail-list">
              <div>
                <dt>Primary</dt>
                <dd>
                  <CodexReferenceLink reference={withLearning(references.primarySkill)} />
                </dd>
              </div>
              {references.secondarySkills.length ? (
                <div>
                  <dt>Supporting</dt>
                  <dd>
                    <CodexReferenceList references={references.secondarySkills.map(withLearning)} />
                  </dd>
                </div>
              ) : null}
              {references.requiredTechniques.length ? (
                <div>
                  <dt>Techniques</dt>
                  <dd>
                    <CodexReferenceList
                      references={references.requiredTechniques.map(withLearning)}
                    />
                  </dd>
                </div>
              ) : null}
            </dl>
            {constraints.length ? (
              <ul className="journey-list">
                {constraints.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
            {atlas ? (
              <p className="atlas-lesson-note">
                Choose a creative direction that fits your objective. These are optional ideas, not
                required milestones.
              </p>
            ) : null}
            <div className="craft-prompts" aria-label="Creative prompt ideas">
              {["Riff", "Progression", "Melody", "Groove", "Étude", "Freeform idea"].map(
                (label) => (
                  <span key={label}>{label}</span>
                ),
              )}
            </div>
          </details>
        ) : null}
        {atlas &&
        journey.currentStage === "CRAFT" &&
        (!notesPanel || referenceView === "reference") ? (
          <details className="atlas-toolkit-reference">
            <summary>Musical reference tools</summary>
            <p className="atlas-lesson-note">
              Select an ingredient to view its available interactive reference.
            </p>
            <label>
              Toolkit ingredient
              <select
                value={toolkitTopic?.key ?? ""}
                disabled={editorPending || pending}
                onChange={(event) => rememberStage("CRAFT", { skillKey: event.target.value })}
              >
                {topics.map((topic) => (
                  <option key={topic.key} value={topic.key}>
                    {topic.name}
                  </option>
                ))}
              </select>
            </label>
            {toolkitTopic && toolkitCodex?.blocks.length ? (
              <Link
                className="text-link"
                href={codexQuestPreviewHref(questId, toolkitTopic.slug)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open interactive reference in Codex ↗
              </Link>
            ) : (
              <p>No separate interactive reference is available for this ingredient.</p>
            )}
          </details>
        ) : null}
        {journey.currentStage === "CRAFT" && (!notesPanel || referenceView === "reference") ? (
          <div className="quest-toolkit__practice">
            <strong className="journey-duration">
              {quest.execution.estimated_minutes} minutes
            </strong>
            <p>Start Practice from the shared Quest header.</p>
          </div>
        ) : null}
        {atlas ? (
          <a className="text-link atlas-inspector-return" href="#atlas-quest-canvas">
            Return to workspace ↑
          </a>
        ) : null}
      </aside>
    );

  function questDestinations(compact: boolean) {
    return (
      <nav
        className={compact ? "journey-links--compact" : "sa-actions journey-links--full"}
        aria-label={guided ? "Objective destinations" : "Quest destinations"}
      >
        {!guided && (
          <Link className="text-link journey-back" href="/quests">
            {compact ? "Saved Quests" : "← Saved Quests"}
          </Link>
        )}
        {atlas && (
          <Link
            className="text-link"
            href={fromWorkshop ? "/workshop" : `/workshop?quest=${questId}`}
            aria-label={
              fromWorkshop
                ? "Open standalone Workshop"
                : guided
                  ? "Open Objective in Workshop"
                  : "Open Quest in Workshop"
            }
          >
            {compact
              ? "Workshop"
              : fromWorkshop
                ? "Open standalone Workshop"
                : guided
                  ? "Open Objective in Workshop"
                  : "Open Quest in Workshop"}
          </Link>
        )}
      </nav>
    );
  }

  const practiceActivity = (
    <section
      className={atlas ? guidedStyles.recentSessions : "panel journey-sessions"}
      aria-labelledby="quest-sessions-title"
    >
      <div className="journey-section-heading">
        <div>
          {!atlas && <p className="eyebrow">PRACTICE ACTIVITY</p>}
          <h2 id="quest-sessions-title">Recent Sessions</h2>
        </div>
        {!atlas && <strong>{detail.sessionCount} total</strong>}
      </div>
      {!detail.recentSessions.length ? (
        <p>No Sessions yet. This is activity history, not a measure of ability.</p>
      ) : (
        <ul className="quest-session-list">
          {detail.recentSessions.map((session) => {
            const action = sessionAction(session);
            return (
              <li key={session.id}>
                <div>
                  <strong>
                    {session.status === "ENDED"
                      ? "Ended"
                      : session.status === "ACTIVE"
                        ? "In progress"
                        : "Paused"}
                  </strong>
                  <span>
                    {dateTime(session.startedAt)}
                    {session.resultOutcome
                      ? ` · Session result: ${session.resultOutcome[0] + session.resultOutcome.slice(1).toLowerCase()}`
                      : ""}
                  </span>
                </div>
                <Link className="text-link" href={action.href}>
                  {action.label}
                </Link>
                <Link
                  className="text-link"
                  href={workbookContextHref(questId, journey.currentStage, "APPLIES_TO", {
                    sessionId: session.id,
                  })}
                >
                  Session Workbook
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
  const mapSkillPageIds =
    learningMap && railTopic
      ? new Set([
          ...pagesFor(railTopic).map((page) => page.id),
          ...stageLinks.map((link) => link.page_id),
        ])
      : new Set<string>();
  const mapSkillPages = linkedPages.filter((page) => mapSkillPageIds.has(page.id));
  const needsDiscoveryPage = railTopic && pagesFor(railTopic).length === 0;
  const workspaceSkills = (
    <>
      <aside className={guidedStyles.primaryReference} aria-label="Primary Skill">
        <span>Primary Skill</span>
        <CodexReferenceLink reference={withLearning(references.primarySkill)} />
      </aside>
      {mapSkillPages.length > 0 && (
        <ul className={guidedStyles.pageList} aria-label="Linked Workbook pages">
          {mapSkillPages.map((page) => (
            <li key={page.id}>
              <button
                type="button"
                aria-current={
                  referenceView === "reference" && referencePage?.id === page.id
                    ? "page"
                    : undefined
                }
                onClick={() => selectReferencePage(page)}
              >
                {page.title}
              </button>
            </li>
          ))}
        </ul>
      )}
      {atlas && journey.currentStage === "EXPLORE" && railTopic && !archived && (
        <div className={needsDiscoveryPage ? guidedStyles.discoveryPrompt : undefined}>
          {needsDiscoveryPage && (
            <section aria-label="Start exploring">
              <h3>Start exploring</h3>
              <p>
                Select the + button beside a Skill to create a Workbook page for your discoveries,
                exercises and musical ideas.
              </p>
            </section>
          )}
          {componentSave(railTopic, "add", "Create Workbook Page", !needsDiscoveryPage)}
        </div>
      )}
      <dl className="journey-detail-list">
        {[
          { label: "Supporting Skills", entries: references.secondarySkills },
          { label: "Required Techniques", entries: references.requiredTechniques },
          { label: "Concepts", entries: references.concepts },
        ].map(({ label, entries }) =>
          entries.length ? (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <CodexReferenceList references={entries.map(withLearning)} />
              </dd>
            </div>
          ) : null,
        )}
      </dl>
      {atlas && railTopic && !learningMap && (
        <QuestComponentRail
          key={journey.currentStage}
          stage={journey.currentStage}
          objective={Boolean(guided)}
          topics={railTopics}
          current={railTopic}
          activePageId={
            compactPageOpen
              ? activeExplorePageId
              : referenceView === "reference"
                ? (referencePage?.id ?? null)
                : null
          }
          blocked={pending || (journey.currentStage !== "CRAFT" && editorPending)}
          readOnly={archived}
          pagesFor={pagesFor}
          renderAdd={(topic) => componentSave(topic, "add")}
          onSelect={(topic) => {
            if (journey.currentStage === "CRAFT" || archived)
              rememberStage(journey.currentStage, { skillKey: topic.key });
            else selectActivity(topic.key, "foundational");
          }}
          onOpenPage={openComponentPage}
          order={orderedModuleKeys}
          onReorder={(keys) => void persistModuleOrder(keys)}
          onReset={
            orderedModuleKeys.some((key, index) => key !== suggestedModules[index]?.slug)
              ? () => void persistModuleOrder(suggestedModules.map((item) => item.slug))
              : undefined
          }
          unassigned={journey.currentStage === "MAP" ? null : unassignedPages}
        >
          {selectedTopic && !archived && (
            <div className={guidedStyles.activityPicker} aria-label="Your activity">
              <h3>Your activity</h3>
              <label>
                Activity level
                <select
                  value={mapLevel}
                  disabled={pending || archived || editorPending}
                  onChange={(event) =>
                    selectActivity(selectedTopic.key, event.target.value as LearningLevel)
                  }
                >
                  {learningLevels.map((level) => (
                    <option key={level.id} value={level.id}>
                      {level.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Learning activity
                <select
                  value={focusedLesson?.moduleId ?? ""}
                  disabled={pending || archived || editorPending}
                  onChange={(event) =>
                    selectActivity(
                      selectedTopic.key,
                      mapLevel,
                      mapLevelLessons.find((lesson) => lesson.id === event.target.value),
                    )
                  }
                >
                  <option value="">Explore ingredient freely</option>
                  {mapLevelLessons.map((lesson) => (
                    <option key={lesson.id} value={lesson.id}>
                      {lesson.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </QuestComponentRail>
      )}
    </>
  );
  const workspaceRequirements = (
    <>
      <p>Difficulty level {quest.difficulty_profile.declared_overall_demand}</p>
      {guided && completionStage && (
        <p>Complete the Objective in {journeyStageContent[completionStage].label}.</p>
      )}
      {(guided?.step.criteria ?? quest.objective.criteria).length > 0 && (
        <ul className="journey-list">
          {guided
            ? guided.step.criteria.map((criterion) => (
                <li key={criterion.metric}>{criterion.label}</li>
              ))
            : quest.objective.criteria.map((criterion) => (
                <li key={criterion.metric}>{questCriterionLabel(criterion)}</li>
              ))}
        </ul>
      )}
      {constraints.length > 0 && (
        <ul className="journey-list">
          {constraints.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <CodexReferenceList references={references.constraints} />
    </>
  );

  const questOverview = (
    <dl
      className="journey-header__status-strip"
      aria-label={guided ? "Objective overview" : "Quest overview"}
    >
      <div
        className="journey-header__stat journey-header__stat--status"
        data-lifecycle={journey.lifecycleStatus}
      >
        <dt>Status</dt>
        <dd>{journeyStatusLabel[journey.lifecycleStatus]}</dd>
      </div>
      <div className="journey-header__stat journey-header__stat--stage">
        <dt>Working stage</dt>
        <dd>{journeyStageContent[journey.currentStage].label}</dd>
      </div>
      {!guided && (
        <div className="journey-header__stat journey-header__stat--demand">
          <dt>Demand</dt>
          <dd>Level {quest.difficulty_profile.declared_overall_demand}</dd>
        </div>
      )}
      <div className="journey-header__stat journey-header__stat--skill">
        <dt>Primary Skill</dt>
        <dd>{quest.execution.primary_skill.name}</dd>
      </div>
      <div className="journey-header__stat journey-header__stat--duration">
        <dt>Suggested Session</dt>
        <dd>{quest.execution.estimated_minutes} min</dd>
      </div>
    </dl>
  );

  return (
    <section
      className={`generate-stack journey-shell${atlas ? " journey-shell--atlas" : ""}`}
      data-learning-objective={guided ? "true" : undefined}
      ref={atlas ? observeReferenceWidth : undefined}
      aria-labelledby="quest-journey-title"
      onClickCapture={(event) => {
        if (!navigationBlocked || !(event.target instanceof Element)) return;
        const link = event.target.closest("a[href]");
        const href = link?.getAttribute("href");
        const sameActiveSession =
          !pending &&
          !editorPending &&
          detail.recentSessions.some(
            (session) => session.status !== "ENDED" && href === `/session/${session.id}`,
          );
        if (
          href &&
          link?.getAttribute("target") !== "_blank" &&
          !href.startsWith("#") &&
          !sameActiveSession
        ) {
          event.preventDefault();
          setError(
            editorPending
              ? "Wait for your Workbook to show Saved before leaving this workspace."
              : practiceBusy
                ? "End and record the current Practice Session before leaving the workspace."
                : "Wait for the current change to finish.",
          );
        }
      }}
    >
      {learningSlot && peekLearning && peekTopic && activeReference
        ? createPortal(
            <CodexPeekLearning
              key={`${questId}:${peekTopic.key}`}
              lessons={peekLearning.modules.flatMap((module) =>
                module.source ? [module.source] : [],
              )}
              initialLevel={selectedTopic?.key === peekTopic.key ? mapLevel : "foundational"}
              disabled={pending || editorPending || archived}
              blockedReason={
                archived
                  ? `Restore this ${guided ? "Objective" : "Quest"} before opening an activity.`
                  : editorPending
                    ? "Wait for your current Workbook to show Saved."
                    : null
              }
              workbooks={activeLessonWorkbooks}
              savedIds={peekLearning.modules
                .filter((module) => module.source && matchingPageFor(module.source))
                .map((module) => module.id)}
              targets={lessonTargets}
              lockedTargets={lessonTargetLocks}
              onTargetChange={(id, target) =>
                setLessonTargets((current) => ({ ...current, [id]: target }))
              }
              onAction={usePeekLesson}
            />,
            learningSlot,
          )
        : null}
      {questDestinations(false)}
      <header className="journey-header">
        {!atlas && questOverview}
        <div className="journey-header__intro">
          <h1 id="quest-journey-title">{guided?.step.title ?? quest.identity.title}</h1>
          {!atlas && <p>{guided?.step.goal ?? quest.objective.summary}</p>}
          {atlas && <AtlasQuestIdentity quest={quest} journeyHeader />}
        </div>
        {!atlas && (
          <div className="journey-header__topics" aria-label="Quest challenge items">
            {topics.map((topic) => (
              <button
                key={topic.key}
                type="button"
                aria-pressed={selectedTopic?.key === topic.key}
                disabled={pending || archived || editorPending}
                onClick={() => void selectTopicAndMap(topic.key)}
              >
                <span>{topic.name}</span>
                <small>{topic.roles.join(" · ")}</small>
              </button>
            ))}
          </div>
        )}
        {!guided && !archived && (
          <div className="journey-header__actions">
            {journey.lifecycleStatus === "SAVED" ? (
              <button
                className="action-button action-button--secondary"
                disabled={pending || editorPending}
                onClick={() => void lifecycle("START")}
              >
                Start Quest
              </button>
            ) : null}
            <button
              className="action-button action-button--primary"
              disabled={pending || editorPending}
              id="quest-practice"
              onClick={() => void practice()}
            >
              {pending ? "Working…" : practiceLabel}
            </button>
            {!atlas && <small>This Quest can span multiple practice Sessions.</small>}
          </div>
        )}
        {atlas && questOverview}
      </header>
      {error ? (
        <p className="session-notice" role="alert">
          {error}
        </p>
      ) : null}

      {editorPending && !compactPageOpen ? (
        <p role="status" className="session-notice">
          Wait for your Workbook to show Saved before switching pages, stages or starting practice.
        </p>
      ) : null}
      <nav
        className={atlas ? "mec-navigator atlas-stage-nav" : "mec-navigator"}
        aria-label={guided ? "Objective stages" : "Quest Journey stages"}
      >
        {stages.map((stage) => {
          const copy = journeyStageContent[stage];
          const current = journey.currentStage === stage;
          const requirement = guided?.step.activityRequirements?.[stage];
          const requirementId = requirement
            ? `objective-stage-${stage.toLowerCase()}-requirement`
            : undefined;
          return (
            <button
              key={stage}
              type="button"
              aria-pressed={current}
              aria-label={guided ? copy.label : undefined}
              aria-describedby={requirementId}
              data-stage={atlas ? stage : undefined}
              className={`mec-stage${current ? " is-current" : ""}${atlas ? " atlas-stage-control" : ""}`}
              disabled={navigationBlocked || archived}
              onClick={() => void chooseStage(stage)}
            >
              {atlas ? (
                <>
                  <AtlasStageArtwork stage={stage} />
                  <span className="atlas-stage-caption">
                    <AtlasStageMarker stage={stage} />
                    <small className="sr-only">{copy.verb}</small>
                    {requirement && (
                      <small id={requirementId} data-objective-requirement>
                        {requirement.toLowerCase()}
                      </small>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span>{copy.label}</span>
                  <small>{copy.verb}</small>
                  {requirement && <small id={requirementId}>{requirement.toLowerCase()}</small>}
                  {current ? <em>Current stage</em> : null}
                </>
              )}
            </button>
          );
        })}
      </nav>
      {guided && (
        <ObjectivePathNavigation
          path={guided.path}
          step={guided.step}
          progress={pathProgress}
          blocked={navigationBlocked || archived}
        />
      )}
      {atlas && questDestinations(true)}

      {incomingLesson && !incomingDismissed && journey.currentStage !== "EXPLORE" ? (
        <section className="panel" aria-label="Lesson from Codex">
          <p className="eyebrow">From the Codex</p>
          <h2>{incomingLesson.title}</h2>
          <p>{incomingLesson.source?.explanation}</p>
          <button
            className="action-button action-button--primary"
            type="button"
            disabled={pending || archived || editorPending}
            onClick={async () => {
              if (await chooseStage("EXPLORE")) {
                selectActivity(selectedTopic.key, incomingLesson.level, incomingLesson, "EXPLORE");
                setIncomingDismissed(true);
              }
            }}
          >
            Explore this lesson in this {guided ? "Objective" : "Quest"}
          </button>
        </section>
      ) : null}
      {atlas ? (
        <div
          className={`atlas-workspace-jumps ${guidedStyles.shortcuts}`}
          aria-label={guided ? "Objective workspace shortcuts" : "Quest workspace shortcuts"}
        >
          <a href="#atlas-quest-canvas" className="text-link" aria-label="Go to current workspace">
            <span className={guidedStyles.fullJumpLabel}>Go to current workspace</span>
            <span className={guidedStyles.shortJumpLabel}>Workspace</span>
          </a>
          <button
            ref={referenceTrigger}
            type="button"
            className={`action-button action-button--secondary ${guidedStyles.toggle}`}
            aria-expanded={showingReferences}
            aria-controls="atlas-quest-inspector"
            onClick={toggleReferences}
          >
            {notesPanel
              ? showingReferences
                ? "Hide notes and references"
                : "Show notes and references"
              : showingReferences
                ? guided
                  ? "Hide Learning Support"
                  : "Hide Quest references"
                : guided
                  ? "Show Learning Support"
                  : "Show Quest references"}
          </button>
          {preparation && (
            <button
              ref={preparationTrigger}
              type="button"
              className={`action-button action-button--secondary ${guidedStyles.toggle}`}
              aria-expanded={showingPreparation}
              aria-controls="atlas-quest-inspector"
              onClick={openPreparation}
            >
              Before You Begin
            </button>
          )}
        </div>
      ) : null}
      <div
        className={`journey-layout${atlas ? ` ${guidedStyles.workspace}` : ""}`}
        data-reference-open={atlas ? workspaceReferenceOpen : undefined}
        data-learning-map={learningMap || undefined}
      >
        <section
          id={atlas ? "atlas-quest-canvas" : undefined}
          ref={canvasRef}
          data-open-workbook={compactPageOpen || undefined}
          tabIndex={atlas ? -1 : undefined}
          className="panel journey-canvas"
          aria-label={guided ? "Objective workspace" : "Quest workspace"}
        >
          {guided?.step.guide && !(journey.currentStage === "EXPLORE" && openExplorePage) && (
            <GuidedQuestActivity
              path={guided.path}
              step={guided.step}
              stage={journey.currentStage}
            />
          )}
          {learningMap && guided ? (
            <div className={guidedStyles.objectiveLesson}>
              {guidedReference && <GuidedQuestReference {...guidedReference} placement="map" />}
              <GuidedQuestBrief step={guided.step} showCriteria={!atlas} />
              {objectivePractice}
            </div>
          ) : journey.currentStage === "MAP" ? (
            selectedTopic ? (
              <section className="map-topic" aria-labelledby="map-topic-title">
                <header className="map-topic__summary">
                  <p className="eyebrow">{selectedTopic.roles.join(" · ")}</p>
                  <h2 id="map-topic-title">
                    {selectedTopic.codex ? (
                      <CodexReferenceLink
                        reference={withLearning({
                          kind: selectedTopic.codex.kind,
                          slug: selectedTopic.codex.slug,
                          name: selectedTopic.codex.name,
                          role: selectedTopic.roles[0] ?? "Quest item",
                          href: selectedTopic.codex.href,
                          fullHref:
                            selectedTopic.kind === "SKILL"
                              ? fullCodexHref(selectedTopic.slug)
                              : undefined,
                        })}
                      />
                    ) : (
                      selectedTopic.name
                    )}
                  </h2>
                  {selectedTopic.codex ? (
                    <p>{selectedTopic.codex.definition}</p>
                  ) : (
                    <p>No verified Codex definition is available for this snapshot item.</p>
                  )}
                  {selectedTopic.kind !== "SKILL" &&
                  selectedTopic.questDetails.some((item) => item !== quest.objective.summary) ? (
                    <ul className="journey-list">
                      {selectedTopic.questDetails
                        .filter((item) => item !== quest.objective.summary)
                        .map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                    </ul>
                  ) : null}
                </header>
                <section className="map-topic__learn" aria-labelledby="map-how-to-explore">
                  {atlas && !guided && quest.objective.criteria.length ? (
                    <details className="atlas-quest-criteria">
                      <summary>Quest success criteria</summary>
                      <ul>
                        {quest.objective.criteria.map((criterion) => (
                          <li key={criterion.metric}>{questCriterionLabel(criterion)}</li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                  <h3 id="map-how-to-explore">How to explore</h3>
                  <p>
                    Choose a learning level and open this ingredient in Explore. Opening a lesson
                    does not automatically create a Workbook or record practice progress.
                  </p>
                  <div className="map-topic__level-tabs" role="tablist" aria-label="Learning level">
                    {learningLevels.map((item) => (
                      <button
                        key={item.id}
                        id={`map-level-tab-${item.id}`}
                        type="button"
                        role="tab"
                        aria-selected={mapLevel === item.id}
                        aria-controls="map-level-content"
                        tabIndex={atlas ? (mapLevel === item.id ? 0 : -1) : undefined}
                        disabled={atlas && (pending || editorPending || archived)}
                        onKeyDown={(event) => {
                          if (!atlas || pending || editorPending || archived) return;
                          const index = learningLevels.findIndex((level) => level.id === item.id);
                          const next =
                            event.key === "ArrowRight"
                              ? (index + 1) % learningLevels.length
                              : event.key === "ArrowLeft"
                                ? (index + learningLevels.length - 1) % learningLevels.length
                                : event.key === "Home"
                                  ? 0
                                  : event.key === "End"
                                    ? learningLevels.length - 1
                                    : -1;
                          if (next < 0) return;
                          event.preventDefault();
                          const level = learningLevels[next]!;
                          selectActivity(selectedTopic.key, level.id);
                          document.getElementById(`map-level-tab-${level.id}`)?.focus();
                        }}
                        onClick={() =>
                          atlas ? selectActivity(selectedTopic.key, item.id) : setMapLevel(item.id)
                        }
                      >
                        {item.label}
                        {atlas && selectedMapCodex ? (
                          <small aria-hidden="true" className="atlas-level-count">
                            {
                              selectedMapCodex.modules.filter((lesson) => lesson.level === item.id)
                                .length
                            }{" "}
                            lessons
                          </small>
                        ) : null}
                      </button>
                    ))}
                  </div>
                  <div
                    className="map-topic__level-content"
                    id="map-level-content"
                    role="tabpanel"
                    aria-labelledby={`map-level-tab-${mapLevel}`}
                  >
                    {mapLevelLessons.length ? (
                      <ul className="map-topic__lesson-list">
                        {mapLevelLessons.map((lesson) => (
                          <li key={lesson.id}>
                            <div>
                              <strong>{lesson.title}</strong>
                              <small>{lesson.application} · Codex preview lesson</small>
                              {atlas && lesson.source?.outcomes[0] ? (
                                <p className="atlas-lesson-purpose">{lesson.source.outcomes[0]}</p>
                              ) : null}
                            </div>
                            <button
                              type="button"
                              disabled={pending || archived || editorPending}
                              onClick={() => void exploreSelectedTopic(lesson)}
                            >
                              Explore this lesson →
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>
                        {selectedTopic.codex
                          ? "No level-specific draft lesson is available here. You can still explore this Quest ingredient or read its canonical Codex reference."
                          : "This Quest item has no separate Codex lesson. Explore it using the Quest objective as a starting point."}
                      </p>
                    )}
                    <div className="map-topic__level-actions">
                      <button
                        className="action-button action-button--primary"
                        type="button"
                        disabled={pending || archived || editorPending}
                        onClick={() => void exploreSelectedTopic()}
                      >
                        Open {selectedTopic.name} in Explore →
                      </button>
                      {selectedTopic.codex ? (
                        <Link
                          href={
                            (selectedTopic.kind === "SKILL" && fullCodexHref(selectedTopic.slug)) ||
                            selectedTopic.codex.href
                          }
                          className="text-link"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Read in Codex ↗
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </section>
                {selectedMapCodex?.blocks.length ? (
                  <details className="map-topic__interactive">
                    <summary>Try the interactive Codex reference</summary>
                    <CodexV2Reference blocks={selectedMapCodex.blocks} />
                  </details>
                ) : null}
                <section className="map-topic__action">
                  <h3>Optional: Start a Workbook</h3>
                  <p>
                    Create a private Workbook seeded with this Quest context, or simply open Explore
                    above and connect an existing Page there. Creating a Workbook is an explicit
                    separate action.
                  </p>
                  <button
                    className="action-button action-button--secondary"
                    type="button"
                    disabled={pending || archived || editorPending}
                    onClick={() => void createTopicWorkbook()}
                  >
                    {pending ? "Preparing Workbook…" : "Create Workbook and open Explore"}
                  </button>
                </section>
              </section>
            ) : (
              <p>No selectable Quest items are available.</p>
            )
          ) : null}
          {journey.currentStage === "EXPLORE" ? (
            <>
              <section
                className="explore-workspaces"
                aria-label={atlas ? "Explore activity" : undefined}
                aria-labelledby={atlas ? undefined : "explore-workspaces-title"}
              >
                {atlas && moduleMessage && <p role="status">{moduleMessage}</p>}
                {atlas && openExplorePage ? null : atlas && focusedLesson ? (
                  <AtlasLessonActivity
                    bookmark={selectedTopic && componentSave(selectedTopic, "bookmark")}
                    lesson={focusedLesson}
                    blocks={mapCodexLearning[focusedLesson.skillSlug]?.blocks ?? []}
                    disabled={pending || editorPending || archived}
                    saved={Boolean(matchingLessonPage)}
                    workbooks={activeLessonWorkbooks}
                    target={lessonTargets[focusedLesson.moduleId] ?? ""}
                    targetLocked={Boolean(lessonTargetLocks[focusedLesson.moduleId])}
                    onTargetChange={(target) =>
                      setLessonTargets((current) => ({
                        ...current,
                        [focusedLesson.moduleId]: target,
                      }))
                    }
                    onSave={() => void saveFocusedLesson()}
                  />
                ) : atlas && selectedTopic ? (
                  <section
                    className="atlas-free-activity"
                    aria-labelledby="atlas-free-activity-title"
                  >
                    <div className={guidedStyles.readingHeader}>
                      <div>
                        <p className="eyebrow">{selectedTopic.roles.join(" · ")}</p>
                        <h2 id="atlas-free-activity-title">{selectedTopic.name}</h2>
                      </div>
                      {componentSave(selectedTopic, "bookmark")}
                    </div>
                    {selectedTopic.codex ? <p>{selectedTopic.codex.definition}</p> : null}
                    {selectedTopic.questDetails.map((text) => (
                      <p key={text}>{text}</p>
                    ))}
                    {selectedMapCodex?.blocks.length ? (
                      <details>
                        <summary>Open interactive Skill reference</summary>
                        <CodexV2Reference blocks={selectedMapCodex.blocks} />
                      </details>
                    ) : null}
                  </section>
                ) : learningFocus ? (
                  <div className="explore-learning-focus" role="status">
                    <span className="eyebrow">
                      Selected from Map ·{" "}
                      {learningLevels.find((item) => item.id === learningFocus.level)?.label}
                    </span>
                    <strong>{learningFocus.title}</strong>
                    <p>
                      Work with this ingredient here or link an existing Page. Entering Explore does
                      not create a Workbook.
                    </p>
                    {learningFocus.moduleKey && mapCodexLearning[learningFocus.moduleKey] ? (
                      <Link
                        className="text-link"
                        href={codexQuestPreviewHref(questId, learningFocus.moduleKey)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open this Skill in the Codex preview ↗
                      </Link>
                    ) : null}
                  </div>
                ) : null}
                {atlas && openExplorePage ? (
                  <WorkbookPersistenceSurface
                    compactExplore
                    lessonSources={lessonSources}
                    context={exploreContext}
                    embeddedExplore={openExplorePage}
                    onEmbeddedActivePageChange={setActiveExplorePageId}
                    onEmbeddedPageLinked={acceptEmbeddedLink}
                    onEmbeddedPageDeleted={removeEmbeddedPage}
                    onEmbeddedPendingChange={setEditorPending}
                    onEmbeddedNoteTargetChange={onExploreNoteTarget}
                    embeddedMode={preferences.stages.EXPLORE?.mode}
                    onEmbeddedModeChange={(mode) => rememberStage("EXPLORE", { mode })}
                    exploreReadOnly={archived}
                    onEmbeddedPageSaved={acceptEmbeddedPage}
                    onContinueInCraft={atlas && !archived ? continuePageInCraft : undefined}
                    onReturnToActivity={atlas ? returnToActivity : undefined}
                  />
                ) : null}
                {!atlas && (
                  <>
                    <div className="journey-section-heading">
                      <div>
                        <p className="eyebrow">MODULAR PRACTICE WORKSPACES</p>
                        <h2 id="explore-workspaces-title">
                          Explore the {guided ? "Objective" : "Quest"} ingredients
                        </h2>
                      </div>
                      <button
                        type="button"
                        disabled={
                          pending ||
                          archived ||
                          editorPending ||
                          orderedModuleKeys.every(
                            (key, index) => key === suggestedModules[index]?.slug,
                          )
                        }
                        onClick={() =>
                          void persistModuleOrder(suggestedModules.map((item) => item.slug))
                        }
                      >
                        Reset to Suggested Order
                      </button>
                    </div>
                    <p role="status">{moduleMessage}</p>
                    {exploreModules.map((module, index) => {
                      const expanded = expandedModules.has(module.slug);
                      const links = workbookLinks.filter(
                        (link) => link.stage === "EXPLORE" && link.module_key === module.slug,
                      );
                      const reference = [
                        references.primarySkill,
                        ...references.secondarySkills,
                        ...references.requiredTechniques,
                      ].find((item) => item.slug === module.slug);
                      return (
                        <section
                          className="explore-module"
                          key={module.slug}
                          aria-labelledby={`module-${module.slug}`}
                        >
                          <div className="explore-module__heading">
                            <button
                              id={`module-${module.slug}`}
                              type="button"
                              className="explore-module__disclosure"
                              aria-expanded={expanded}
                              aria-controls={`module-panel-${module.slug}`}
                              onClick={() =>
                                setExpandedModules((current) => {
                                  const next = new Set(current);
                                  if (next.has(module.slug)) next.delete(module.slug);
                                  else next.add(module.slug);
                                  return next;
                                })
                              }
                            >
                              <span>
                                <strong>{module.name}</strong>
                                <small>{module.roles.join(" · ")}</small>
                              </span>
                              <span>
                                {links.length} linked {links.length === 1 ? "page" : "pages"}
                              </span>
                            </button>
                            <div
                              className="explore-module__reorder"
                              role="group"
                              aria-label={`Reorder ${module.name}`}
                            >
                              <button
                                type="button"
                                aria-label={`Move ${module.name} earlier`}
                                title="Move this ingredient earlier"
                                disabled={pending || archived || editorPending || index === 0}
                                onClick={() => {
                                  const next = [...orderedModuleKeys];
                                  [next[index - 1], next[index]] = [next[index], next[index - 1]];
                                  void persistModuleOrder(next);
                                }}
                              >
                                ↑ Earlier
                              </button>
                              <button
                                type="button"
                                aria-label={`Move ${module.name} later`}
                                title="Move this ingredient later"
                                disabled={
                                  pending ||
                                  archived ||
                                  editorPending ||
                                  index === exploreModules.length - 1
                                }
                                onClick={() => {
                                  const next = [...orderedModuleKeys];
                                  [next[index + 1], next[index]] = [next[index], next[index + 1]];
                                  void persistModuleOrder(next);
                                }}
                              >
                                ↓ Later
                              </button>
                            </div>
                          </div>
                          <div
                            id={`module-panel-${module.slug}`}
                            hidden={!expanded}
                            className="explore-module__panel"
                          >
                            {module.roles.includes("Primary") ? (
                              <p>{quest.objective.summary}</p>
                            ) : (
                              <p>
                                This ingredient supports the practice goal. No separate target is
                                inferred.
                              </p>
                            )}
                            {reference ? (
                              <p>
                                Codex:{" "}
                                <CodexReferenceLink
                                  reference={withLearning({
                                    ...reference,
                                    fullHref: fullCodexHref(module.slug),
                                  })}
                                />
                              </p>
                            ) : null}
                            {links.length ? (
                              <ul>
                                {links.map((link) => {
                                  const page = workbookPages.find(
                                    (item) => item.id === link.page_id,
                                  );
                                  return page ? (
                                    <li key={link.id}>
                                      <button
                                        type="button"
                                        className="text-link"
                                        disabled={editorPending || pending}
                                        onClick={() =>
                                          setOpenExplorePage({
                                            pageId: page.id,
                                            moduleKey: module.slug,
                                          })
                                        }
                                      >
                                        {page.title}
                                      </button>
                                    </li>
                                  ) : null;
                                })}
                              </ul>
                            ) : (
                              <p>No module-assigned pages yet.</p>
                            )}
                            <div className="explore-module__actions">
                              <button
                                type="button"
                                disabled={pending || archived || editorPending}
                                onClick={() => void newModulePage(module.slug)}
                              >
                                New Page
                              </button>
                              <details className="explore-module__existing-page">
                                <summary>Use an existing Page</summary>
                                <WorkbookPagePicker
                                  compact
                                  searchLabel={`Find a Page for ${module.name}`}
                                  pages={workbookPages}
                                  workbooks={workbooks}
                                  preferredPageIds={workbookLinks.map((link) => link.page_id)}
                                  disabled={pending || archived || editorPending}
                                  onSelect={(page) => void linkModulePage(module.slug, page.id)}
                                />
                              </details>
                            </div>
                          </div>
                        </section>
                      );
                    })}
                  </>
                )}
                {!atlas && unassignedPages}
              </section>
              {!atlas && openExplorePage ? (
                <WorkbookPersistenceSurface
                  context={exploreContext}
                  embeddedExplore={openExplorePage}
                  onEmbeddedPendingChange={setEditorPending}
                  onEmbeddedPageSaved={acceptEmbeddedPage}
                  onContinueInCraft={atlas && !archived ? continuePageInCraft : undefined}
                  onReturnToActivity={atlas ? returnToActivity : undefined}
                />
              ) : null}
            </>
          ) : null}
          {guided && !learningMap && completionStage === journey.currentStage && (
            <div className={guidedStyles.objectiveLesson}>
              <GuidedQuestBrief step={guided.step} showCriteria={!atlas} />
              {objectivePractice}
            </div>
          )}
          {guided && !learningMap && completionStage !== journey.currentStage && objectivePractice}
          {journey.currentStage === "CRAFT" ? (
            <WorkbookPersistenceSurface
              context={craftContext}
              embeddedCraft
              atlasCraft={atlas}
              craftReadOnly={atlas && archived}
              embeddedInitialPageId={atlas ? craftPageId : undefined}
              embeddedMode={atlas ? preferences.stages.CRAFT?.mode : undefined}
              onEmbeddedModeChange={atlas ? (mode) => rememberStage("CRAFT", { mode }) : undefined}
              onEmbeddedNoteTargetChange={atlas ? onCraftNoteTarget : undefined}
              onReturnToExplore={
                atlas
                  ? async () => {
                      await chooseStage("EXPLORE");
                    }
                  : undefined
              }
              onEmbeddedPendingChange={setEditorPending}
              onEmbeddedPageSaved={acceptEmbeddedPage}
            />
          ) : null}
        </section>

        {atlas && (
          <QuestWorkspaceInformation
            objective={
              <>
                <p>{guided?.step.goal ?? quest.objective.summary}</p>
                <p>
                  {humanizeQuestValue(quest.purpose.reason)} · {quest.execution.estimated_minutes}{" "}
                  min
                </p>
                {guided && <p>{guided.step.connection}</p>}
              </>
            }
            skills={workspaceSkills}
            requirements={workspaceRequirements}
            practiceActivity={practiceActivity}
            sessionCount={detail.sessionCount}
            activeSession={detail.recentSessions.some((session) => session.status !== "ENDED")}
          />
        )}
        {inspector}
      </div>

      {!atlas && constraints.length ? (
        <details className="panel journey-requirements">
          <summary>{guided ? "Objective requirements" : "Quest requirements"}</summary>
          <ul className="journey-list">
            {constraints.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>
            Codex references: <CodexReferenceList references={references.constraints} />
          </p>
        </details>
      ) : null}

      {!atlas && practiceActivity}

      <QuestJourneyFooter
        stage={journey.currentStage}
        status={journey.lifecycleStatus}
        guided={Boolean(guided)}
        disabled={navigationBlocked}
        practiceHref={
          guided
            ? completionStage === journey.currentStage
              ? "#objective-practice"
              : undefined
            : journey.currentStage === "MAP"
              ? "#quest-practice"
              : undefined
        }
        practiceLabel={
          guided && journey.currentStage === "CRAFT" ? "Complete Objective" : undefined
        }
        objectiveNavigation={objectiveNavigation}
        onStage={(stage) => void chooseStage(stage)}
        onLifecycle={(action) => void lifecycle(action)}
      />
    </section>
  );
}
