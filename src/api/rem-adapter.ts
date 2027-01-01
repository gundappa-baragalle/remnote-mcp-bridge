/**
 * RemNote API Adapter
 * Wraps the RemNote Plugin SDK with correct method signatures for v0.0.46+
 */

import {
  ReactRNPlugin,
  RichTextInterface,
  PluginRem,
  RemType,
  BuiltInPowerupCodes,
} from '@remnote/plugin-sdk';
import {
  AutomationBridgeSettings,
  DEFAULT_ACCEPT_DELETE_OPERATION,
  DEFAULT_ACCEPT_REPLACE_OPERATION,
  DEFAULT_ACCEPT_WRITE_OPERATIONS,
  DEFAULT_AUTO_TAG_REM_ID,
  DEFAULT_JOURNAL_PREFIX,
} from '../settings';
import { withScopedLogPrefix } from '../logging';

// Build-time constant injected by webpack DefinePlugin
declare const __PLUGIN_VERSION__: string;

export type ContentMode = 'none' | 'markdown' | 'structured';
export type SearchByTagResultMode = 'context' | 'tagged';
export type ResultView = 'compact' | 'standard' | 'full';

export interface CreateNoteParams {
  title?: string;
  content?: string;
  parentId?: string;
  tagRemIds?: string[];
  asDocument?: boolean;
  aliases?: string[];
}

export interface AppendJournalParams {
  content: string;
  timestamp?: boolean;
  tagRemIds?: string[];
}

export interface SearchParams {
  query: string;
  parentRemId?: string;
  limit?: number;
  cursor?: string;
  contentMode?: ContentMode;
  depth?: number;
  childLimit?: number;
  maxContentLength?: number;
  ancestorDepth?: number;
  view?: ResultView;
}

export interface SearchByTagParams {
  tagRemId: string;
  resultMode?: SearchByTagResultMode;
  limit?: number;
  cursor?: string;
  contentMode?: ContentMode;
  depth?: number;
  childLimit?: number;
  maxContentLength?: number;
  ancestorDepth?: number;
  view?: ResultView;
}

export interface ReadNoteParams {
  remId: string;
  depth?: number;
  contentMode?: ContentMode;
  childLimit?: number;
  maxContentLength?: number;
  ancestorDepth?: number;
  view?: ResultView;
  includeMediaMetadata?: boolean;
}

export interface ReadNoteResult {
  remId: string;
  title: string;
  headline: string;
  inlineRefs?: InlineReference[];
  parentRemId?: string;
  parentTitle?: string;
  ancestors?: AncestorInfo[];
  ancestorsTruncated?: boolean;
  aliases?: string[];
  aliasDetails?: AliasDetail[];
  tags?: TagInfo[];
  remType: RemClassification;
  isTable?: boolean;
  cardDirection?: CardDirection;
  frontCardHint?: string;
  backCardHint?: string;
  features?: ControlledRemFeatures;
  rawText?: unknown[];
  rawBackText?: unknown[];
  content?: string;
  contentStructured?: StructuredContentNode[];
  contentProperties?: ContentProperties;
  media?: RemMediaMetadata[];
}

export interface GetDailyDocParams extends Omit<ReadNoteParams, 'remId'> {
  date?: string;
}

export interface GetDailyDocResult extends ReadNoteResult {
  date: string;
}

export type MediaField = 'text' | 'backText';

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface RemMediaMetadata {
  mediaId: string;
  kind: 'image';
  field: MediaField;
  elementIndex: number;
  imageIndex: number;
  imgId?: string;
  title?: string;
  dimensions?: ImageDimensions;
  mimeType?: string;
  source?: 'remnote_managed_local';
}

export interface GetMediaLocatorParams {
  remId: string;
  field: MediaField;
  mediaId: string;
}

export interface MediaLocatorResult extends Omit<RemMediaMetadata, 'source'> {
  remId: string;
  source: 'remnote_managed_local';
  localToken: string;
}

export interface RichTextToken {
  type: 'text' | 'rem' | 'image' | 'link' | 'code';
  value?: string;
  remId?: string;
  url?: string;
  width?: number;
  height?: number;
  language?: string;
}

export interface UpdateNoteParams {
  remId: string;
  title?: string;
  addAliases?: string[];
  removeAliases?: string[];
  highlight?: string | number | null;
  mergeFromRemId?: string;
  richText?: RichTextToken[];
  richTextBack?: RichTextToken[];
  frontCardHint?: string | null;
  backCardHint?: string | null;
}

export interface RawRichTextTextElement {
  i: 'm';
  text: string;
  b?: boolean;
  l?: boolean;
  u?: boolean;
  code?: boolean;
  str?: boolean;
  sup?: boolean;
  sub?: boolean;
  h?: string | number;
  tc?: string | number;
  url?: string;
  qId?: string;
  language?: string;
}

export interface SetRichTextParams {
  remId: string;
  richText: Array<string | RawRichTextTextElement>;
}

export interface SetRichTextResult {
  remId: string;
  title: string;
  elementCount: number;
}

export interface SetImageSizeParams {
  remId: string;
  scope?: 'rem' | 'descendants';
  field?: MediaField;
  width?: number;
  height?: number;
  widths?: number[];
}

export interface SetImageSizeItem {
  remId: string;
  width: number;
  height?: number;
}

export interface SetImageSizeResult {
  remId: string;
  scope: 'rem' | 'descendants';
  imagesResized: number;
  items: SetImageSizeItem[];
}

export interface SetFontSizeParams {
  remId: string;
  size: 'H1' | 'H2' | 'H3' | null;
}

export interface SetFontSizeResult {
  remId: string;
  title: string;
  fontSize: 'H1' | 'H2' | 'H3' | null;
}

export interface AddSourceParams {
  remId: string;
  sourceRemId: string;
}

export interface AddSourceResult {
  remId: string;
  sourceRemId: string;
  sources: Array<{ remId: string; title: string }>;
}

export type QueryCardsScope = 'tree' | 'children' | 'self';
export type QueryCardsStudyState = 'reviewed' | 'new' | 'mixed' | 'unknown';
export type QueryCardsMark =
  | 'extra'
  | 'legacy'
  | 'answer'
  | 'disabled'
  | 'multipleChoice'
  | 'typeAnswer'
  | 'list'
  | 'autoSort';
export type QueryCardsField =
  | 'remId'
  | 'title'
  | 'headline'
  | 'back'
  | 'cardDirection'
  | 'study'
  | 'cards'
  | 'history'
  | 'marks'
  | 'tags'
  | 'path'
  | 'document'
  | 'remType';

export interface QueryCardsParams {
  rootRemId?: string;
  tagRemId?: string;
  scope?: QueryCardsScope;
  study?: QueryCardsStudyState;
  mark?: QueryCardsMark;
  contains?: string;
  fields?: QueryCardsField[];
  limit?: number;
  cursor?: string;
}

export interface QueryCardsCardInfo {
  cardId: string;
  remId: string;
  type: string;
  createdAt?: number;
  lastRepetitionTime?: number;
  nextRepetitionTime?: number;
  timesWrongInRow?: number;
  reviewed: boolean | null;
  repetitions: number | null;
  historyIncomplete: boolean;
}

export interface QueryCardsHistoryEntry {
  date?: number;
  score?: number;
  scheduled?: number;
  responseTime?: number;
  isCram?: boolean;
}

export interface QueryCardsMarks {
  isCardItem: boolean;
  extraCardDetail: boolean;
  legacyExtraCardDetail: boolean;
  disabled: boolean;
  autoSort: boolean;
  listItem: boolean;
  multipleChoice: boolean;
  typeAnswer: boolean;
}

export interface QueryCardsResultItem {
  remId: string;
  title?: string;
  headline?: string;
  back?: string;
  cardDirection?: CardDirection;
  study?: QueryCardsStudyState;
  cards?: QueryCardsCardInfo[];
  history?: Array<{ cardId: string; repetitionHistory: QueryCardsHistoryEntry[] | null }>;
  marks?: QueryCardsMarks;
  tags?: TagInfo[];
  path?: string[];
  document?: boolean;
  remType?: RemClassification;
}

export interface QueryCardsResult {
  results: QueryCardsResultItem[];
  hasMore: boolean;
  nextCursor?: string;
  scanned: number;
  totalResults: number;
}

export interface SetDocumentStatusParams {
  remId: string;
  isDocument: boolean;
  dryRun?: boolean;
  expectedOldRemType?: RemClassification;
}

export type InsertChildrenPosition = 'first' | 'last' | 'before' | 'after';

export interface InsertChildrenParams {
  parentRemId: string;
  content: string;
  position: InsertChildrenPosition;
  siblingRemId?: string;
}

export interface ReplaceChildrenParams {
  parentRemId: string;
  content: string;
}

export interface UpdateTagsParams {
  remId: string;
  addTagRemIds?: string[];
  removeTagRemIds?: string[];
}

export type SetPropertyValue =
  | { kind: 'text'; text: string; literal?: boolean }
  | { kind: 'rem_reference'; remId: string; aliasId?: string }
  | { kind: 'clear' };

export interface SetPropertyParams {
  remId: string;
  tagRemId: string;
  propertyRemId: string;
  value: SetPropertyValue;
}

export interface SetPropertyResult {
  remId: string;
  tagRemId: string;
  propertyRemId: string;
  valueKind: SetPropertyValue['kind'];
}

export interface GetPropertyValuesParams {
  remIds: string[];
  propertyRemId: string;
}

export interface GetPropertyValuesResult {
  propertyRemId: string;
  propertyTitle: string;
  propertyType: string;
  values: Array<{ remId: string; value: string }>;
}

export type ReferenceMatchKind = 'primary' | 'alias' | 'both' | 'inline_link' | 'sdk_reported';

export interface GetReferencingRemsParams {
  remId: string;
  tagRemId?: string;
  parentRemId?: string;
  includeParentTagged?: boolean;
  limit?: number;
  offset?: number;
  view?: ResultView;
}

export interface ReferencingRemItem {
  remId: string;
  title: string;
  headline: string;
  remType: RemClassification;
  isProperty?: boolean;
  parentRemId?: string;
  parentTitle?: string;
  tags?: TagInfo[];
  parentTags?: TagInfo[];
  matchedTagOn?: 'self' | 'parent';
  aliasIds?: string[];
  referenceKind?: ReferenceMatchKind;
  rawText?: unknown[];
  rawBackText?: unknown[];
}

export interface GetReferencingRemsResult {
  remId: string;
  targetTitle: string;
  totalRaw: number;
  totalUnique: number;
  totalCount: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset?: number;
  results: ReferencingRemItem[];
}

export interface ListChildrenParams {
  parentRemId: string;
  limit?: number;
  cursor?: string;
  ancestorDepth?: number;
  view?: ResultView;
}

export interface MoveNoteParams {
  remId: string;
  newParentRemId: string;
  position?: InsertChildrenPosition;
  siblingRemId?: string;
  dryRun?: boolean;
  expectedOldParentRemId?: string;
  ancestorDepth?: number;
}

export interface DeleteNoteParams {
  remId: string;
  dryRun?: boolean;
  expectedTitle?: string;
  expectedDescendantCount?: number;
}

export interface DeleteNoteResult {
  remId: string;
  title: string;
  dryRun: boolean;
  deleted: boolean;
  parentRemId?: string;
  parentTitle?: string;
  childCount: number;
  descendantCount: number;
  descendantCountTruncated?: boolean;
}

export interface SetRemFeaturesParams {
  remId: string;
  isExtraCardDetail?: boolean;
  todoStatus?: 'todo' | 'finished' | 'clear';
  codeLanguage?: string | null;
  isQuote?: boolean;
  isListItem?: boolean;
  templateRemId?: string | null;
  multipleChoice?: boolean;
  isCardItem?: boolean;
  multipleChoiceCorrectAnswer?: boolean;
}

export interface ControlledRemFeatures {
  isExtraCardDetail: boolean;
  todoStatus?: string;
  codeLanguage?: string;
  isQuote: boolean;
  isListItem: boolean;
  templateRemId?: string;
  multipleChoice: boolean;
  isCardItem: boolean;
}

export interface SetRemFeaturesResult extends ControlledRemFeatures {
  remId: string;
  multipleChoiceCorrectNote?: string;
}

export interface CreateTableParams {
  title: string;
  parentRemId?: string;
  columns: Array<{ name: string; type?: string }>;
}

export interface MultipleChoiceOptionInput {
  text: string;
  rationale?: string;
}

export interface CreateMultipleChoiceParams {
  question: string;
  options: MultipleChoiceOptionInput[];
  correctOption: number | string;
  parentRemId?: string;
  tagRemIds?: string[];
  explanation?: string;
  frontCardHint?: string;
}

export interface CreateMultipleChoiceResult {
  questionRemId: string;
  title: string;
  optionRemIds: string[];
  correctOptionId: string;
  correctOptionText: string;
  tagRemIds?: string[];
  frontCardHint?: string;
}

export interface CreateTableResult {
  tableRemId: string;
  tablePortalRemId?: string;
  title: string;
  columns: Array<{
    propertyId: string;
    name: string;
    requestedType: string;
    actualType: string;
    typeApplied: boolean;
    typeNote?: string;
  }>;
}

export interface CreateTableRowParams {
  tableRemId: string;
  title: string;
  parentRemId?: string;
  values?: Record<string, SetPropertyValue>;
}

export interface CreateTableRowResult {
  remId: string;
  tableRemId: string;
  title: string;
  propertyIds: string[];
}

export interface ManagePortalParams {
  operation: 'create' | 'add' | 'remove' | 'read';
  portalRemId?: string;
  remId?: string;
  title?: string;
  parentRemId?: string;
}

export interface ManagePortalResult {
  portalRemId: string;
  portalType: string;
  includedRems: Array<{ remId: string; title: string }>;
}

export interface CreateLinkRemParams {
  url: string;
  title?: string;
  parentRemId?: string;
}

export interface CreateLinkRemResult {
  remId: string;
  title: string;
  url: string;
}

export interface ReadTableParams {
  tableRemId?: string;
  tableTitle?: string;
  limit?: number;
  offset?: number;
  propertyFilter?: string[];
  schemaOnly?: boolean;
}

export interface TableColumnOption {
  optionId: string;
  name: string;
}

export interface TableColumn {
  propertyId: string;
  name: string;
  type: string;
  options?: TableColumnOption[];
}

export interface TableRow {
  remId: string;
  name: string;
  values: Record<string, string>;
}

export interface ReadTableResult {
  tableId: string;
  tableName: string;
  schemaOnly?: boolean;
  columns: TableColumn[];
  rows: TableRow[];
  totalRows: number;
  rowsReturned: number;
}

export interface ContentProperties {
  childrenRendered: number;
  childrenTotal: number;
  contentTruncated: boolean;
}

export interface InlineReference {
  text: string;
  targetRemId: string;
  kind: 'rem';
}

export interface SearchResultItem {
  remId: string;
  title: string;
  headline: string;
  inlineRefs?: InlineReference[];
  parentRemId?: string;
  parentTitle?: string;
  ancestors?: AncestorInfo[];
  ancestorsTruncated?: boolean;
  aliases?: string[];
  tags?: TagInfo[];
  remType: RemClassification;
  isTable?: boolean;
  matchedRems?: MatchedRemMetadata[];
  contextRemId?: string;
  contextTitle?: string;
  contextReason?: SearchByTagContextReason;
  cardDirection?: CardDirection;
  frontCardHint?: string;
  backCardHint?: string;
  content?: string;
  contentStructured?: StructuredContentNode[];
  contentProperties?: ContentProperties;
}

export type SearchTruncationReason = 'cursor_snapshot_limit';

export interface SearchResult {
  results: SearchResultItem[];
  hasMore: boolean;
  nextCursor?: string;
  truncated: boolean;
  truncationReason?: SearchTruncationReason;
}

export interface MatchedRemMetadata {
  remId: string;
  title: string;
  headline: string;
  inlineRefs?: InlineReference[];
  remType: RemClassification;
  parentRemId?: string;
  parentTitle?: string;
  ancestors?: AncestorInfo[];
  ancestorsTruncated?: boolean;
  tags?: TagInfo[];
}

export interface StructuredContentNode {
  remId: string;
  title: string;
  headline: string;
  inlineRefs?: InlineReference[];
  remType: RemClassification;
  aliases?: string[];
  tags?: TagInfo[];
  cardDirection?: CardDirection;
  frontCardHint?: string;
  backCardHint?: string;
  children?: StructuredContentNode[];
}

export interface TagInfo {
  tagRemId: string;
  name: string;
}

export interface AliasDetail {
  aliasRemId: string;
  text: string;
}

export interface AncestorInfo {
  remId: string;
  title: string;
  remType?: RemClassification;
}

interface ParentContext {
  parentRemId?: string;
  parentTitle?: string;
}

interface AncestorContext {
  ancestors?: AncestorInfo[];
  ancestorsTruncated?: boolean;
}

export interface ListChildrenResult {
  children: SearchResultItem[];
  hasMore: boolean;
  nextCursor?: string;
  totalChildren: number;
}

export interface MoveNoteResult {
  remId: string;
  title: string;
  dryRun: boolean;
  oldParentRemId?: string;
  oldParentTitle?: string;
  newParentRemId: string;
  newParentTitle: string;
  position: InsertChildrenPosition;
  siblingRemId?: string;
  ancestorsBefore?: AncestorInfo[];
  ancestorsBeforeTruncated?: boolean;
  ancestorsAfter?: AncestorInfo[];
  ancestorsAfterTruncated?: boolean;
}

export interface SetDocumentStatusResult {
  remId: string;
  title: string;
  oldRemType: RemClassification;
  newRemType: RemClassification;
  oldIsDocument: boolean;
  newIsDocument: boolean;
  requestedIsDocument: boolean;
  dryRun: boolean;
  changed: boolean;
  wouldChange: boolean;
  sdkSupportsDocumentStatus: boolean;
  warnings?: string[];
  cardDirectionBefore?: CardDirection;
  cardDirectionAfter?: CardDirection;
}

export type RemClassification =
  'document' | 'dailyDocument' | 'concept' | 'descriptor' | 'portal' | 'text';

export type CardDirection = 'forward' | 'reverse' | 'bidirectional';
export type SearchByTagContextReason =
  'ancestor-document' | 'ancestor-concept' | 'ancestor-context' | 'self';

/** Default number of search results when no limit is specified. */
const DEFAULT_SEARCH_LIMIT = 50;
/** Fetch extra search results from SDK before dedupe to reduce underfilled unique result sets. */
const SEARCH_OVERSAMPLE_FACTOR = 2;
/** Maximum SDK result window captured for cursor-backed search snapshots. */
const SEARCH_CURSOR_SNAPSHOT_LIMIT = 1000;
/** Maximum active search snapshots retained by the bridge. */
const SEARCH_CURSOR_MAX_ACTIVE = 20;
/** Search snapshots are short-lived because they capture an ordering view of mutable KB state. */
const SEARCH_CURSOR_TTL_MS = 15 * 60 * 1000;

/** Default recursion depth for read operations. */
const DEFAULT_DEPTH = 5;

/** Default child limit per level for content rendering. */
const DEFAULT_CHILD_LIMIT = 100;

/** Absolute cap for childrenTotal counting to prevent expensive full-tree traversal. */
const CHILDREN_TOTAL_CAP = 2000;

/** Maximum parent traversal depth when checking for descendant relationship. */
const MAX_DESCENDANT_DEPTH_CHECK = 100;

/** Cap for descendant counting before a delete preview reports a truncated count. */
const DELETE_DESCENDANT_COUNT_LIMIT = 5000;

/** Maximum concurrent child reads for structured/list traversals. */
const READ_CHILD_CONCURRENCY = 8;

/** Soft cap for a query_cards page based on serialized characters. */
const QUERY_CARDS_PAGE_MAX_SERIALIZED_CHARS = 28000;

/** Built-in powerup codes exposed in status so agents can pass exact powerup Rem IDs to update_tags. */
const EXPOSED_POWERUP_CODES = [
  BuiltInPowerupCodes.ExtraCardDetail,
  BuiltInPowerupCodes.Todo,
  BuiltInPowerupCodes.Code,
  BuiltInPowerupCodes.AppliedTemplates,
  BuiltInPowerupCodes.MultipleChoice,
] as const;

/** Default max content length for search markdown rendering. */
const DEFAULT_SEARCH_MAX_CONTENT_LENGTH = 3000;

/** Default max content length for read markdown rendering. */
const DEFAULT_READ_MAX_CONTENT_LENGTH = 100000;

/** Default depth for search content rendering. */
const DEFAULT_SEARCH_DEPTH = 1;

/** Default child limit for search content rendering. */
const DEFAULT_SEARCH_CHILD_LIMIT = 20;

/** Type priority for search result sorting (lower = higher priority). */
const TYPE_PRIORITY: Record<RemClassification, number> = {
  document: 0,
  concept: 0,
  dailyDocument: 1,
  descriptor: 3,
  portal: 2,
  text: 4,
};

/** Type-aware delimiter strings for headline formatting. */
const REM_TYPE_DELIMITERS: Partial<Record<RemClassification, string>> = {
  concept: '::',
  descriptor: ';;',
};

/** Default delimiter for types not in the map. */
const DEFAULT_DELIMITER = '>>';

/** Internal result from renderContentMarkdown. */
interface RenderResult {
  content: string;
  childrenRendered: number;
  truncatedByLength: boolean;
}

interface SearchContentOptions {
  contentMode: ContentMode;
  depth: number;
  childLimit: number;
  maxContentLength: number;
  ancestorDepth: number;
  view: ResultView;
}

interface SearchCursorSnapshot {
  id: string;
  query: string;
  queryHash: string;
  parentRemId?: string;
  remIds: string[];
  createdAt: number;
  lastAccessedAt: number;
  truncated: boolean;
  truncationReason?: SearchTruncationReason;
}

interface SearchByTagSnapshotEntry {
  remId: string;
  remType: RemClassification;
  sourceIndex: number;
  matchedRemIds?: string[];
  contextRemId?: string;
  contextReason?: SearchByTagContextReason;
}

interface SearchByTagCursorSnapshot {
  id: string;
  tagRemId: string;
  resultMode: SearchByTagResultMode;
  bindingHash: string;
  entries: SearchByTagSnapshotEntry[];
  createdAt: number;
  lastAccessedAt: number;
  truncated: boolean;
  truncationReason?: SearchTruncationReason;
}

interface ParsedSearchCursor {
  snapshotId: string;
  offset: number;
  queryHash: string;
}

interface QueryCardsSnapshot {
  id: string;
  entries: QueryCardsResultItem[];
  scanned: number;
  createdAt: number;
  lastAccessedAt: number;
}

const QUERY_CARDS_SCOPE_VALUES: readonly QueryCardsScope[] = ['tree', 'children', 'self'];
const QUERY_CARDS_STUDY_VALUES: readonly QueryCardsStudyState[] = [
  'reviewed',
  'new',
  'mixed',
  'unknown',
];
const QUERY_CARDS_MARK_VALUES: readonly QueryCardsMark[] = [
  'extra',
  'legacy',
  'answer',
  'disabled',
  'multipleChoice',
  'typeAnswer',
  'list',
  'autoSort',
];
const QUERY_CARDS_FIELD_VALUES: readonly QueryCardsField[] = [
  'remId',
  'title',
  'headline',
  'back',
  'cardDirection',
  'study',
  'cards',
  'history',
  'marks',
  'tags',
  'path',
  'document',
  'remType',
];
const QUERY_CARDS_DEFAULT_FIELDS: QueryCardsField[] = [
  'remId',
  'title',
  'headline',
  'cardDirection',
  'study',
  'cards',
];

type TagNameCache = Map<string, string | null>;

type TagReferenceLike = {
  _id?: string;
  text?: RichTextInterface;
};

interface RichTextRenderResult {
  text: string;
  inlineRefs: InlineReference[];
}

interface TitleDetailRenderResult {
  title: string;
  detail?: string;
  inlineRefs: InlineReference[];
}

interface IdReferenceToken {
  placeholder: string;
  remId: string;
}

interface LiteralToken {
  placeholder: string;
  text: string;
}

interface PreparedMarkdown {
  markdown: string;
  idReferenceTokens: IdReferenceToken[];
  literalTokens: LiteralToken[];
}

interface DiagnosticTrace {
  action: string;
  operationId: string;
  startedAtMs: number;
}

const CONTENT_MODES: readonly ContentMode[] = ['none', 'markdown', 'structured'];
const RESULT_VIEWS: readonly ResultView[] = ['compact', 'standard', 'full'];
const ID_REFERENCE_TOKEN_PATTERN = /\[\[id:([^\]\n]*)\]\]/g;
const ID_REFERENCE_PLACEHOLDER_PREFIX = 'rnbridgeidrefplaceholder';
const LITERAL_ARROW_PLACEHOLDER_PREFIX = 'rnbridgearrowplaceholder';
/**
 * RemNote's markdown importer treats the Unicode arrow as a flashcard
 * delimiter (`A → B` becomes a Basic card and the arrow disappears). Literal
 * arrows are swapped for placeholders before import and restored afterwards.
 */
const LITERAL_ARROW = '→';
const LOCAL_FILE_PREFIX = '%LOCAL_FILE%';
export class RemAdapter {
  private settings: AutomationBridgeSettings;
  private readonly emittedTagDebugKeys = new Set<string>();
  private readonly searchCursorSnapshots = new Map<string, SearchCursorSnapshot>();
  private readonly searchByTagCursorSnapshots = new Map<string, SearchByTagCursorSnapshot>();
  private readonly queryCardsSnapshots = new Map<string, QueryCardsSnapshot>();
  private builtInPowerupCodeByRemId: Map<string, string> | undefined;
  private exposedPowerupRemIdsByCode: Record<string, string> | undefined;
  private nextDiagnosticSequence = 1;

  constructor(
    private plugin: ReactRNPlugin,
    settings?: Partial<AutomationBridgeSettings>
  ) {
    // Default settings
    this.settings = {
      acceptWriteOperations: DEFAULT_ACCEPT_WRITE_OPERATIONS,
      acceptReplaceOperation: DEFAULT_ACCEPT_REPLACE_OPERATION,
      acceptDeleteOperation: DEFAULT_ACCEPT_DELETE_OPERATION,
      autoTagEnabled: true,
      autoTagRemId: DEFAULT_AUTO_TAG_REM_ID,
      journalPrefix: DEFAULT_JOURNAL_PREFIX,
      journalTimestamp: true,
      wsUrl: 'ws://127.0.0.1:3002',
      authToken: '',
      defaultParentId: '',
      ...settings,
    };
  }

  /**
   * Update settings dynamically
   */
  updateSettings(settings: Partial<AutomationBridgeSettings>): void {
    this.settings = { ...this.settings, ...settings };
  }

  /**
   * Get current settings
   */
  getSettings(): AutomationBridgeSettings {
    return { ...this.settings };
  }

  private mergeInlineRefs(...refGroups: InlineReference[][]): InlineReference[] {
    return refGroups.flat();
  }

  /**
   * Render RichTextInterface, resolving references and applying markdown formatting.
   *
   * Handles all SDK rich text element types:
   * - Plain strings, formatted text (bold/italic/code/links), Rem references,
   *   global names, LaTeX, annotations, images, audio, drawings.
   * - Card delimiters and plugin elements produce empty strings.
   * - Circular references are guarded via visitedIds set.
   */
  private async renderRichText(
    richText: RichTextInterface | undefined,
    visitedIds?: Set<string>
  ): Promise<RichTextRenderResult> {
    if (!richText || !Array.isArray(richText)) return { text: '', inlineRefs: [] };

    const visited = visitedIds ?? new Set<string>();
    const parts: string[] = [];
    const inlineRefs: InlineReference[] = [];

    for (const element of richText) {
      if (typeof element === 'string') {
        parts.push(element);
        continue;
      }

      if (!element || typeof element !== 'object') continue;

      const el = element as Record<string, unknown>;
      const discriminant = el.i as string | undefined;

      switch (discriminant) {
        case 'm': {
          // Card hint markers are their own richText element (native /hint
          // output) carrying the hint text in `text`, flagged by a boolean
          // card-hint-front/back field. They are metadata, not front/back
          // content — skip them here (read via getFrontCardHintForRem /
          // getBackCardHintForRem in full views) so a hint never leaks into
          // the rendered title/detail/headline.
          if (el['card-hint-front'] === true || el['card-hint-back'] === true) {
            break;
          }
          // Cloze/multiline-card hint annotations are metadata elements, not
          // content — skip them so hint text never leaks into rendered text.
          if (el['cloze-hint'] === true || el['multiline-card-item-hint'] === true) {
            break;
          }

          // Formatted text
          let text = (el.text as string) || '';
          if (!text) break;

          // Apply markdown formatting (innermost to outermost). Underline,
          // super/subscript, and highlight have no RemNote markdown syntax;
          // render them with explicit annotations so they are not silently
          // dropped (highlight uses ==…== as a render-only annotation).
          if (el.code === true) text = `\`${text}\``;
          if (el.b === true) text = `**${text}**`;
          if (el.l === true) text = `*${text}*`;
          if (el.u === true) text = `<u>${text}</u>`;
          if (el.sup === true) text = `<sup>${text}</sup>`;
          if (el.sub === true) text = `<sub>${text}</sub>`;
          if (el.h !== undefined && el.h !== null && el.h !== false) text = `==${text}==`;

          // External URL link wraps the formatted text. Older RemNote
          // elements store it in `url`; current elements use inline `qId`
          // for URLs, while non-URL qId values reference another Rem.
          const inlineUrl =
            typeof el.url === 'string' && el.url
              ? el.url
              : typeof el.qId === 'string' && /^https?:\/\//i.test(el.qId)
                ? el.qId
                : undefined;
          if (inlineUrl) {
            text = `[${text}](${inlineUrl})`;
          } else if (typeof el.qId === 'string' && el.qId.length > 0) {
            inlineRefs.push({
              text: (el.text as string) || '',
              targetRemId: el.qId,
              kind: 'rem',
            });
          }

          parts.push(text);
          break;
        }

        case 'q': {
          // Rem reference — must resolve via SDK lookup
          const refId = el._id as string | undefined;
          if (!refId) {
            parts.push('[deleted reference]');
            break;
          }
          if (visited.has(refId)) {
            parts.push('[circular reference]');
            break;
          }
          visited.add(refId);
          try {
            const refRem = await this.plugin.rem.findOne(refId);
            if (refRem) {
              const aliasId =
                typeof el.aliasId === 'string' && el.aliasId.length > 0 ? el.aliasId : undefined;
              let refText = '';
              if (aliasId && !visited.has(aliasId)) {
                let aliasRem = await this.plugin.rem.findOne(aliasId);
                if (
                  !aliasRem &&
                  'getAliases' in refRem &&
                  typeof refRem.getAliases === 'function'
                ) {
                  const aliases = await refRem.getAliases();
                  aliasRem = aliases?.find((candidate) => candidate._id === aliasId);
                }
                if (aliasRem) {
                  visited.add(aliasId);
                  try {
                    refText = (await this.renderRichText(aliasRem.text, visited)).text;
                  } finally {
                    visited.delete(aliasId);
                  }
                }
              }
              if (!refText) {
                const refRender = await this.renderRichText(refRem.text, visited);
                refText = refRender.text || '[untitled reference]';
              }
              parts.push(`[[${refText}]]`);
              inlineRefs.push({
                text: refText,
                targetRemId: refId,
                kind: 'rem',
              });
            } else if (el.textOfDeletedRem) {
              const deletedRender = await this.renderRichText(
                el.textOfDeletedRem as RichTextInterface,
                visited
              );
              parts.push(deletedRender.text || '[deleted reference]');
            } else {
              parts.push('[deleted reference]');
            }
          } finally {
            // Keep cycle detection scoped to the current recursion branch.
            visited.delete(refId);
          }
          break;
        }

        case 'g': {
          // Global name — resolve via SDK lookup (has _id, no text)
          const gId = el._id as string | null;
          if (!gId) break;
          if (visited.has(gId)) {
            parts.push('[circular reference]');
            break;
          }
          visited.add(gId);
          try {
            const gRem = await this.plugin.rem.findOne(gId);
            if (gRem) {
              const gRender = await this.renderRichText(gRem.text, visited);
              parts.push(gRender.text);
            }
          } finally {
            visited.delete(gId);
          }
          break;
        }

        case 'x': {
          // LaTeX — preserve $…$ (or $$…$$ for block math) so the rendered
          // markdown round-trips back through the markdown importer.
          const latex = (el.text as string) || '';
          if (latex) parts.push(el.block === true ? `$$${latex}$$` : `$${latex}$`);
          break;
        }

        case 'n': // Annotation
          parts.push((el.text as string) || '');
          break;

        case 'i': // Image
          parts.push((el.title as string) || '[image]');
          break;

        case 'a': // Audio
          parts.push('[audio]');
          break;

        case 'r': // Drawing
          parts.push('[drawing]');
          break;

        case 's': // Card delimiter — structural, not displayable
        case 'p': // Plugin element — not user content
          break;

        default: {
          // Fallback: try to extract text property (forward-compat for unknown types)
          if ('text' in el) {
            parts.push((el.text as string) || '');
          }
          break;
        }
      }
    }

    return {
      text: parts.join(''),
      inlineRefs,
    };
  }

  /**
   * Extract rendered text from RichTextInterface.
   */
  private async extractText(
    richText: RichTextInterface | undefined,
    visitedIds?: Set<string>
  ): Promise<string> {
    return (await this.renderRichText(richText, visitedIds)).text;
  }

  private stableMediaId(remId: string, field: MediaField, identity: string): string {
    const value = `${remId}\u0000${field}\u0000${identity}`;
    const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
    const digest = seeds
      .map((seed) => {
        let hash = seed;
        for (let index = 0; index < value.length; index += 1) {
          hash ^= value.charCodeAt(index);
          hash = Math.imul(hash, 0x01000193);
        }
        return (hash >>> 0).toString(16).padStart(8, '0');
      })
      .join('');
    return `media_${digest}`;
  }

  private inferImageMimeType(locator: string | undefined): string | undefined {
    const extension = locator
      ?.split(/[?#]/, 1)[0]
      .match(/\.([^.]+)$/)?.[1]
      ?.toLowerCase();
    switch (extension) {
      case 'png':
        return 'image/png';
      case 'jpg':
      case 'jpeg':
        return 'image/jpeg';
      case 'gif':
        return 'image/gif';
      case 'webp':
        return 'image/webp';
      default:
        return undefined;
    }
  }

  private getImageDimensions(element: Record<string, unknown>): ImageDimensions | undefined {
    const dimensions =
      typeof element.dimensions === 'object' && element.dimensions !== null
        ? (element.dimensions as Record<string, unknown>)
        : element;
    const width = dimensions.width;
    const height = dimensions.height;
    return typeof width === 'number' &&
      Number.isFinite(width) &&
      width > 0 &&
      typeof height === 'number' &&
      Number.isFinite(height) &&
      height > 0
      ? { width, height }
      : undefined;
  }

  private getLocalToken(locator: string): string {
    if (!locator.startsWith(LOCAL_FILE_PREFIX)) {
      throw new Error('Unsupported media locator: image is not RemNote-managed local media');
    }

    const encodedToken = locator.slice(LOCAL_FILE_PREFIX.length);
    let decoded: string;
    try {
      decoded = decodeURIComponent(encodedToken);
    } catch {
      throw new Error('Media path traversal rejected: invalid local media token encoding');
    }

    if (
      !decoded ||
      decoded.normalize('NFC') !== decoded ||
      decoded === '.' ||
      decoded === '..' ||
      decoded.includes('/') ||
      decoded.includes('\\') ||
      decoded.includes('\u0000')
    ) {
      throw new Error('Media path traversal rejected: local media token must be a basename');
    }

    return decoded;
  }

  private extractMediaFromField(
    remId: string,
    field: MediaField,
    richText: RichTextInterface | undefined
  ): Array<{ metadata: RemMediaMetadata; locator?: string }> {
    if (!Array.isArray(richText)) return [];

    const records: Array<{ metadata: RemMediaMetadata; locator?: string }> = [];
    let imageIndex = 0;
    richText.forEach((element, elementIndex) => {
      if (!element || typeof element !== 'object') return;
      const image = element as Record<string, unknown>;
      if (image.i !== 'i') return;

      const locator = typeof image.url === 'string' ? image.url : undefined;
      const imgId = typeof image.imgId === 'string' && image.imgId ? image.imgId : undefined;
      const identity = imgId ?? locator;
      if (!identity) return;

      const title = typeof image.title === 'string' && image.title ? image.title : undefined;
      const dimensions = this.getImageDimensions(image);
      const mimeType = this.inferImageMimeType(locator);
      records.push({
        metadata: {
          mediaId: this.stableMediaId(remId, field, identity),
          kind: 'image',
          field,
          elementIndex,
          imageIndex,
          ...(imgId ? { imgId } : {}),
          ...(title ? { title } : {}),
          ...(dimensions ? { dimensions } : {}),
          ...(mimeType ? { mimeType } : {}),
          ...(locator?.startsWith(LOCAL_FILE_PREFIX)
            ? { source: 'remnote_managed_local' as const }
            : {}),
        },
        locator,
      });
      imageIndex += 1;
    });
    return records;
  }

  private extractRootMedia(rem: PluginRem): Array<{
    metadata: RemMediaMetadata;
    locator?: string;
  }> {
    return [
      ...this.extractMediaFromField(rem._id, 'text', rem.text),
      ...this.extractMediaFromField(rem._id, 'backText', rem.backText),
    ];
  }

  /**
   * Classify a Rem into a semantic type using SDK metadata.
   */
  private async classifyRem(
    rem: PluginRem,
    documentStatusOverride?: boolean
  ): Promise<RemClassification> {
    if (await rem.hasPowerup(BuiltInPowerupCodes.DailyDocument)) return 'dailyDocument';
    const isDocument = documentStatusOverride ?? (await rem.isDocument());
    if (isDocument) return 'document';
    if (rem.type === RemType.CONCEPT) return 'concept';
    if (rem.type === RemType.DESCRIPTOR) return 'descriptor';
    if (rem.type === RemType.PORTAL) return 'portal';
    return 'text';
  }

  /**
   * Map SDK practice direction to contract card direction values.
   * Returns undefined when direction is 'none' (omit from output).
   */
  private mapCardDirection(
    sdkDirection: 'forward' | 'backward' | 'both' | 'none'
  ): CardDirection | undefined {
    switch (sdkDirection) {
      case 'forward':
        return 'forward';
      case 'backward':
        return 'reverse';
      case 'both':
        return 'bidirectional';
      default:
        return undefined;
    }
  }

  private async getCardDirection(rem: PluginRem): Promise<CardDirection | undefined> {
    if (!rem.backText) return undefined;
    return this.mapCardDirection(await rem.getPracticeDirection());
  }

  /** Read the controlled powerup/quote/list features of a Rem (full-view diagnostics and set_rem_features readback). */
  private async getControlledRemFeatures(rem: PluginRem): Promise<ControlledRemFeatures> {
    const record = rem as unknown as Record<string, unknown>;
    const hasPowerup = async (code: BuiltInPowerupCodes): Promise<boolean> =>
      typeof record.hasPowerup === 'function'
        ? await (rem.hasPowerup(code) as Promise<boolean>)
        : false;
    const getPowerupProperty = async (
      code: BuiltInPowerupCodes,
      slot: string
    ): Promise<string | undefined> =>
      typeof record.getPowerupProperty === 'function'
        ? await (rem.getPowerupProperty(code, slot) as Promise<string | undefined>)
        : undefined;

    const [
      isExtraCardDetail,
      hasTodo,
      hasCode,
      hasTemplate,
      isQuote,
      isListItem,
      multipleChoice,
      isCardItem,
    ] = await Promise.all([
      hasPowerup(BuiltInPowerupCodes.ExtraCardDetail),
      hasPowerup(BuiltInPowerupCodes.Todo),
      hasPowerup(BuiltInPowerupCodes.Code),
      hasPowerup(BuiltInPowerupCodes.AppliedTemplates),
      typeof record.isQuote === 'function' ? rem.isQuote() : Promise.resolve(false),
      typeof record.isListItem === 'function' ? rem.isListItem() : Promise.resolve(false),
      hasPowerup(BuiltInPowerupCodes.MultipleChoice),
      typeof record.isCardItem === 'function' ? rem.isCardItem() : Promise.resolve(false),
    ]);

    let templateRemId: string | undefined;
    if (hasTemplate) {
      if (typeof record.getPowerupPropertyAsRichText === 'function') {
        const templateRichText = await rem.getPowerupPropertyAsRichText(
          BuiltInPowerupCodes.AppliedTemplates,
          'Templates'
        );
        const refElement = Array.isArray(templateRichText)
          ? templateRichText.find(
              (el): el is { i: 'q'; _id: string } =>
                Boolean(el) &&
                typeof el === 'object' &&
                (el as Record<string, unknown>).i === 'q' &&
                typeof (el as Record<string, unknown>)._id === 'string'
            )
          : undefined;
        templateRemId = refElement?._id;
      } else if (typeof record.getPowerupPropertyAsRem === 'function') {
        const template = await rem.getPowerupPropertyAsRem(
          BuiltInPowerupCodes.AppliedTemplates,
          'Templates'
        );
        templateRemId = template?._id;
      }
    }

    return {
      isExtraCardDetail,
      ...(hasTodo
        ? { todoStatus: await getPowerupProperty(BuiltInPowerupCodes.Todo, 'Status') }
        : {}),
      ...(hasCode
        ? { codeLanguage: await getPowerupProperty(BuiltInPowerupCodes.Code, 'Language') }
        : {}),
      isQuote,
      isListItem,
      ...(templateRemId ? { templateRemId } : {}),
      multipleChoice,
      isCardItem,
    };
  }

  private getCardDelimiterIndex(richText: RichTextInterface | undefined): number {
    if (!richText || !Array.isArray(richText)) return -1;
    return richText.findIndex(
      (element) =>
        typeof element === 'object' &&
        element !== null &&
        'i' in (element as Record<string, unknown>) &&
        (element as Record<string, unknown>).i === 's'
    );
  }

  /**
   * Read a card hint from a rich-text field.
   *
   * RemNote represents a card hint as its own richText element (this is what
   * the native /hint editor command produces), not as a property grafted onto
   * an existing content element. The hint element's own `text` IS the hint
   * string; the `card-hint-front`/`card-hint-back` field is a boolean flag,
   * not the hint value. Verified against real /hint-authored Rems:
   *   backText: [{ i:'m', text:'<hint>', 'card-hint-back': true }, <answer>]
   *   text:     [<question>, { i:'m', text:'<hint>', 'card-hint-front': true }]
   */
  private getCardHintField(
    richText: RichTextInterface | undefined,
    field: 'card-hint-front' | 'card-hint-back'
  ): string | undefined {
    for (const element of richText ?? []) {
      const record =
        element && typeof element === 'object' ? (element as Record<string, unknown>) : undefined;
      if (record && record[field] === true && typeof record.text === 'string') {
        return record.text;
      }
    }
    return undefined;
  }

  /**
   * Hint shown when practicing the front card (front → back). Stored as a
   * `card-hint-back` element on backText — or, for markdown-imported Basic
   * ">>" cards that keep front+answer inline in `text` (split by a card
   * delimiter) with backText empty, on the inline answer portion.
   */
  private getFrontCardHintForRem(rem: PluginRem): string | undefined {
    const fromBackText = this.getCardHintField(rem.backText, 'card-hint-back');
    if (fromBackText !== undefined) return fromBackText;

    const delimiterIndex = this.getCardDelimiterIndex(rem.text);
    if (delimiterIndex >= 0 && Array.isArray(rem.text)) {
      return this.getCardHintField(
        rem.text.slice(delimiterIndex + 1) as RichTextInterface,
        'card-hint-back'
      );
    }
    // Fallback: hints written onto text by the /hint child conversion for
    // parents without a separate backText or inline delimiter.
    return this.getCardHintField(rem.text, 'card-hint-back');
  }

  /** Hint shown when practicing the back card (back → front), stored as a `card-hint-front` element on text. */
  private getBackCardHintForRem(rem: PluginRem): string | undefined {
    return this.getCardHintField(rem.text, 'card-hint-front');
  }

  /**
   * Write a card hint as its own element. `card-hint-back` precedes the answer
   * it clarifies; `card-hint-front` follows the question it clarifies (matches
   * real /hint-authored Rems). Writing the hint value onto an existing content
   * element would make RemNote render that whole element as the hint bubble.
   */
  private setCardHint(
    richText: RichTextInterface,
    field: 'card-hint-front' | 'card-hint-back',
    hint: string
  ): RichTextInterface {
    const withoutExistingHint = richText.filter((element) => {
      const record =
        element && typeof element === 'object' ? (element as Record<string, unknown>) : undefined;
      return !(record && record[field] === true);
    });
    const hintElement = { i: 'm', text: hint, [field]: true };
    return (
      field === 'card-hint-back'
        ? [hintElement, ...withoutExistingHint]
        : [...withoutExistingHint, hintElement]
    ) as RichTextInterface;
  }

  private parseOptionalCardHint(
    value: unknown,
    fieldName: 'frontCardHint' | 'backCardHint'
  ): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') {
      throw new Error(`${fieldName} must be a string or null`);
    }
    // Empty/whitespace-only hints clear the existing hint, matching null.
    return value.trim().length === 0 ? null : value;
  }

  private applyCardHintEdit(
    richText: RichTextInterface,
    field: 'card-hint-front' | 'card-hint-back',
    hint: string | null
  ): RichTextInterface {
    if (hint !== null) {
      return this.setCardHint(richText, field, hint);
    }
    return richText.filter((element) => {
      const record =
        element && typeof element === 'object' ? (element as Record<string, unknown>) : undefined;
      return !(record && record[field] === true);
    }) as RichTextInterface;
  }

  private async getTitleAndDetail(rem: PluginRem): Promise<TitleDetailRenderResult> {
    const delimiterIndex = this.getCardDelimiterIndex(rem.text);
    if (delimiterIndex >= 0 && Array.isArray(rem.text)) {
      const front = await this.renderRichText(
        rem.text.slice(0, delimiterIndex) as RichTextInterface
      );

      // Prefer canonical SDK backText when available; fallback to right side of inline delimiter.
      const detailSource =
        rem.backText && rem.backText.length > 0
          ? rem.backText
          : (rem.text.slice(delimiterIndex + 1) as RichTextInterface);

      const detail = await this.renderRichText(detailSource);
      return {
        title: front.text,
        ...(detail.text ? { detail: detail.text } : {}),
        inlineRefs: this.mergeInlineRefs(front.inlineRefs, detail.inlineRefs),
      };
    }

    const title = await this.renderRichText(rem.text);
    if (rem.backText && rem.backText.length > 0) {
      const detail = await this.renderRichText(rem.backText);
      return {
        title: title.text,
        ...(detail.text ? { detail: detail.text } : {}),
        inlineRefs: this.mergeInlineRefs(title.inlineRefs, detail.inlineRefs),
      };
    }

    return { title: title.text, inlineRefs: title.inlineRefs };
  }

  private async getAliasDetails(rem: PluginRem): Promise<AliasDetail[]> {
    if (!('getAliases' in rem) || typeof rem.getAliases !== 'function') return [];
    const aliasRems: PluginRem[] = await rem.getAliases();
    if (!aliasRems || aliasRems.length === 0) return [];

    const results: AliasDetail[] = [];
    for (const aliasRem of aliasRems) {
      const text = await this.extractText(aliasRem.text);
      if (text) {
        results.push({ aliasRemId: aliasRem._id, text });
      }
    }
    return results;
  }

  /**
   * Get alternate names for a Rem via the SDK aliases API.
   * The SDK returns alias Rems whose `.text` contains the alias content.
   */
  private async getAliases(rem: PluginRem): Promise<string[]> {
    return (await this.getAliasDetails(rem)).map((alias) => alias.text);
  }

  /**
   * Resolve direct tags for a Rem.
   *
   * Live validation in RemNote confirmed `getTagRems()` as the working reverse tag-read path.
   */
  private async getTags(rem: PluginRem, tagNameCache: TagNameCache): Promise<TagInfo[]> {
    const getTagRems = (
      rem as unknown as { getTagRems?: () => TagReferenceLike[] | Promise<TagReferenceLike[]> }
    ).getTagRems;

    if (typeof getTagRems !== 'function') {
      this.logTagDebugOnce(
        `missing-getTagRems:${rem._id}`,
        `Tag read unavailable for rem ${rem._id}: getTagRems() is missing`
      );
      return [];
    }

    let tagRefs: TagReferenceLike[];
    try {
      const resolved = await Promise.resolve(getTagRems.call(rem));
      if (!Array.isArray(resolved)) {
        this.logTagDebugOnce(
          `non-array-getTagRems:${rem._id}`,
          `Tag read via getTagRems() returned a non-array result for rem ${rem._id}`,
          {
            resolvedType: typeof resolved,
            resolved,
          }
        );
        return [];
      }
      tagRefs = resolved;
    } catch (error) {
      this.logTagDebugOnce(
        `throwing-getTagRems:${rem._id}`,
        `Tag read via getTagRems() failed for rem ${rem._id}`,
        {
          error: this.describeError(error),
        }
      );
      return [];
    }

    if (tagRefs.length === 0) {
      return [];
    }

    const results: TagInfo[] = [];
    const seen = new Set<string>();

    for (const tagRef of tagRefs) {
      const resolvedTag = await this.resolveTagReference(tagRef, tagNameCache);
      const { tagRemId, name } = resolvedTag;

      if (!tagRemId || !name || seen.has(tagRemId)) continue;
      seen.add(tagRemId);
      results.push({ tagRemId, name });

      if (tagNameCache.get(tagRemId) === undefined) {
        tagNameCache.set(tagRemId, name);
      }
    }

    if (tagRefs.length > 0 && results.length === 0) {
      this.logTagDebugOnce(
        `unresolved-getTagRems:${rem._id}`,
        `Tag read via getTagRems() returned values for rem ${rem._id}, but none could be resolved`,
        {
          references: tagRefs.slice(0, 3).map((tagRef) => this.describeTagReference(tagRef)),
          resultCount: tagRefs.length,
        }
      );
    }

    return results;
  }

  private async resolveTagReference(
    tagRef: TagReferenceLike,
    tagNameCache: TagNameCache
  ): Promise<{ tagRemId?: string; name: string | null }> {
    if (!tagRef || typeof tagRef !== 'object') {
      return { name: null };
    }

    const tagRemId = typeof tagRef._id === 'string' && tagRef._id ? tagRef._id : undefined;
    if (tagRemId) {
      const cachedTagName = tagNameCache.get(tagRemId);
      if (cachedTagName !== undefined) {
        return { tagRemId, name: cachedTagName };
      }
    }

    const inlineTagName =
      Array.isArray(tagRef.text) && tagRef.text.length > 0
        ? (await this.extractText(tagRef.text)) || null
        : null;
    if (tagRemId && inlineTagName !== null) {
      tagNameCache.set(tagRemId, inlineTagName);
    }

    if (inlineTagName || !tagRemId) {
      return { tagRemId, name: inlineTagName };
    }

    const resolvedById = await this.resolveTagId(tagRemId, tagNameCache);
    return resolvedById;
  }

  private async resolveTagId(
    tagRemId: string,
    tagNameCache: TagNameCache
  ): Promise<{ tagRemId: string; name: string | null }> {
    const cachedTagName = tagNameCache.get(tagRemId);
    if (cachedTagName !== undefined) {
      return { tagRemId, name: cachedTagName };
    }

    const tagRem = await this.plugin.rem.findOne(tagRemId);
    const tagName = tagRem ? (await this.extractText(tagRem.text)) || null : null;
    tagNameCache.set(tagRemId, tagName);
    return { tagRemId, name: tagName };
  }

  private describeTagReference(tagRef: TagReferenceLike): Record<string, unknown> {
    if (!tagRef || typeof tagRef !== 'object') {
      return { kind: typeof tagRef, value: tagRef };
    }

    return {
      kind: 'object',
      id: typeof tagRef._id === 'string' ? tagRef._id : undefined,
      hasText: Array.isArray(tagRef.text),
    };
  }

  private describeError(error: unknown): { name?: string; message: string } {
    if (error instanceof Error) {
      return {
        ...(error.name ? { name: error.name } : {}),
        message: error.message,
      };
    }

    return { message: String(error) };
  }

  private logTagDebugOnce(debugKey: string, message: string, details?: unknown): void {
    if (this.emittedTagDebugKeys.has(debugKey)) return;
    this.emittedTagDebugKeys.add(debugKey);

    if (details === undefined) {
      console.warn(withScopedLogPrefix('adapter', message));
      return;
    }

    console.warn(withScopedLogPrefix('adapter', message), details);
  }

  private startDiagnosticTrace(action: string, details?: Record<string, unknown>): DiagnosticTrace {
    const trace: DiagnosticTrace = {
      action,
      operationId: `${action}-${Date.now().toString(36)}-${this.nextDiagnosticSequence++}`,
      startedAtMs: Date.now(),
    };
    this.logDiagnosticTrace(trace, 'start', details);
    return trace;
  }

  private logDiagnosticTrace(
    trace: DiagnosticTrace | undefined,
    step: string,
    details?: Record<string, unknown>
  ): void {
    if (!trace) return;

    const elapsedMs = Date.now() - trace.startedAtMs;
    const message = `${trace.action} ${trace.operationId} ${step} +${elapsedMs}ms`;

    if (details === undefined) {
      console.log(withScopedLogPrefix('adapter', message));
      return;
    }

    console.log(withScopedLogPrefix('adapter', message), details);
  }

  /**
   * Resolve the direct parent Rem for a Rem.
   */
  private async getParentRem(rem: PluginRem): Promise<PluginRem | undefined> {
    let parentRem: PluginRem | undefined;

    if ('getParentRem' in rem && typeof rem.getParentRem === 'function') {
      parentRem = await rem.getParentRem();
    } else {
      const parentId = (rem as unknown as { parent?: string | null }).parent;
      if (parentId) {
        parentRem = (await this.plugin.rem.findOne(parentId)) ?? undefined;
      }
    }

    return parentRem;
  }

  /**
   * Resolve parent metadata for a Rem.
   * Returns empty object for top-level rems.
   */
  private async getParentContext(rem: PluginRem): Promise<ParentContext> {
    const parentRem = await this.getParentRem(rem);
    if (!parentRem) return {};

    const { title: parentTitle } = await this.getTitleAndDetail(parentRem);
    return {
      parentRemId: parentRem._id,
      parentTitle,
    };
  }

  private async getAncestors(rem: PluginRem, ancestorDepth: number): Promise<AncestorContext> {
    if (ancestorDepth <= 0) return {};

    const ancestors: AncestorInfo[] = [];
    let parentRem = await this.getParentRem(rem);

    while (parentRem && ancestors.length < ancestorDepth) {
      const [{ title }, remType] = await Promise.all([
        this.getTitleAndDetail(parentRem),
        this.classifyRem(parentRem),
      ]);
      ancestors.push({ remId: parentRem._id, title, remType });
      parentRem = await this.getParentRem(parentRem);
    }

    if (ancestors.length === 0) return {};
    return {
      ancestors,
      ...(parentRem ? { ancestorsTruncated: true } : {}),
    };
  }

  /**
   * Get the type-aware delimiter string for headline formatting.
   */
  private getRemTypeDelimiter(remType: RemClassification): string {
    return REM_TYPE_DELIMITERS[remType] ?? DEFAULT_DELIMITER;
  }

  /**
   * Format a display-oriented headline from title, detail, and remType.
   * Example: "Term :: Definition" or "Question >> Answer"
   */
  private formatHeadline(
    title: string,
    detail: string | undefined,
    remType: RemClassification
  ): string {
    if (!detail) return title;
    const delimiter = this.getRemTypeDelimiter(remType);
    return `${title} ${delimiter} ${detail}`;
  }

  /**
   * Render a Rem's child subtree as indented markdown.
   *
   * Walks children recursively up to `depth` levels, respecting `childLimit` per level.
   * Each line is prefixed with `indentLevel * 2` spaces and a `- ` bullet.
   * Rems with a detail (flashcard) include a type-aware delimiter in the line.
   *
   * Truncation: if the accumulated output exceeds `maxContentLength`, rendering stops
   * at the last complete line boundary before the limit.
   */
  private async renderContentMarkdown(
    rem: PluginRem,
    depth: number,
    childLimit: number,
    maxContentLength: number,
    indentLevel: number = 0,
    accumulated: string = ''
  ): Promise<RenderResult> {
    if (depth <= 0) {
      return { content: accumulated, childrenRendered: 0, truncatedByLength: false };
    }

    const limitedChildren = await this.getRenderableChildren(rem, childLimit);
    if (limitedChildren.length === 0) {
      return { content: accumulated, childrenRendered: 0, truncatedByLength: false };
    }
    let content = accumulated;
    let childrenRendered = 0;
    let truncatedByLength = false;

    for (const child of limitedChildren) {
      const [{ title, detail }, childRemType] = await Promise.all([
        this.getTitleAndDetail(child),
        this.classifyRem(child),
      ]);

      const headline = this.formatHeadline(title, detail, childRemType);
      const indent = '  '.repeat(indentLevel);
      const line = `${indent}- ${headline}\n`;

      // Check if adding this line would exceed the limit
      if (content.length + line.length > maxContentLength) {
        truncatedByLength = true;
        break;
      }

      content += line;
      childrenRendered++;

      // Recurse into grandchildren
      const subResult = await this.renderContentMarkdown(
        child,
        depth - 1,
        childLimit,
        maxContentLength,
        indentLevel + 1,
        content
      );

      if (subResult.truncatedByLength) {
        content = subResult.content;
        childrenRendered += subResult.childrenRendered;
        truncatedByLength = true;
        break;
      }

      content = subResult.content;
      childrenRendered += subResult.childrenRendered;
    }

    return { content, childrenRendered, truncatedByLength };
  }

  /**
   * Check if a Rem is a descendant of a specific ancestor Rem ID.
   * Uses a cache Map to avoid redundant parent traversal API calls.
   */
  private async isDescendant(
    rem: PluginRem,
    ancestorId: string,
    cache?: Map<string, boolean>
  ): Promise<boolean> {
    if (rem._id === ancestorId) {
      return false;
    }
    let current: PluginRem | undefined = rem;
    const path: string[] = [];
    const visited = new Set<string>();
    let isMatch = false;
    let depth = 0;

    while (current) {
      if (depth >= MAX_DESCENDANT_DEPTH_CHECK) {
        throw new Error(
          `Subtree hierarchy validation exceeded maximum depth check of ${MAX_DESCENDANT_DEPTH_CHECK} levels. Traversal stopped to prevent infinite loops (e.g., circular portal references).`
        );
      }
      if (visited.has(current._id)) {
        break;
      }
      visited.add(current._id);

      const cacheKey = `${ancestorId}:${current._id}`;
      if (cache?.has(cacheKey)) {
        isMatch = cache.get(cacheKey)!;
        break;
      }
      if (current._id === ancestorId) {
        isMatch = true;
        break;
      }
      path.push(current._id);
      current = await this.getParentRem(current);
      depth++;
    }

    if (cache) {
      for (const id of path) {
        const cacheKey = `${ancestorId}:${id}`;
        cache.set(cacheKey, isMatch);
      }
    }
    return isMatch;
  }

  /**
   * Count total children in a Rem's subtree, capped at CHILDREN_TOTAL_CAP.
   */
  private async countChildren(rem: PluginRem, depth: number): Promise<number> {
    if (depth <= 0) return 0;

    const children = await rem.getChildrenRem();
    if (!children || children.length === 0) return 0;

    let total = children.length;
    if (total >= CHILDREN_TOTAL_CAP) return CHILDREN_TOTAL_CAP;

    for (const child of children) {
      total += await this.countChildren(child, depth - 1);
      if (total >= CHILDREN_TOTAL_CAP) return CHILDREN_TOTAL_CAP;
    }

    return total;
  }

  /**
   * Build contentProperties for a rendered result.
   * Only counts total children when rendering was truncated (optimization).
   */
  private async buildContentProperties(
    rem: PluginRem,
    renderResult: RenderResult,
    depth: number
  ): Promise<ContentProperties> {
    const childrenTotal = renderResult.truncatedByLength
      ? await this.countChildren(rem, depth)
      : renderResult.childrenRendered;

    return {
      childrenRendered: renderResult.childrenRendered,
      childrenTotal,
      contentTruncated: renderResult.truncatedByLength,
    };
  }

  private async isPowerupContentMetadataRem(rem: PluginRem): Promise<boolean> {
    const checks = [
      'isPowerupProperty',
      'isPowerupPropertyListItem',
      'isPowerupSlot',
      'isPowerupEnum',
    ] as const;

    for (const checkName of checks) {
      const check = (rem as unknown as Record<string, unknown>)[checkName];
      if (typeof check !== 'function') continue;
      try {
        if (await (check as (this: PluginRem) => Promise<boolean>).call(rem)) return true;
      } catch {
        // Ignore SDK/mocking gaps and fall back to keeping the node visible.
      }
    }

    return false;
  }

  private async isProtectedParentMetadataChild(
    rem: PluginRem,
    aliasRemIds: ReadonlySet<string>
  ): Promise<boolean> {
    if (aliasRemIds.has(rem._id)) return true;
    if (await rem.isProperty()) return true;

    return (
      (await rem.isPowerupProperty()) ||
      (await rem.isPowerupPropertyListItem()) ||
      (await rem.isPowerupSlot()) ||
      (await rem.isPowerupEnum())
    );
  }

  private async isEmptyTextLeaf(rem: PluginRem): Promise<boolean> {
    const remType = await this.classifyRem(rem);
    if (remType !== 'text') return false;

    const { title, detail } = await this.getTitleAndDetail(rem);
    if (title !== '' || detail) return false;

    const children = await rem.getChildrenRem();
    return !children || children.length === 0;
  }

  private async mapWithConcurrency<T, R>(
    items: T[],
    limit: number,
    fn: (item: T, index: number) => Promise<R>
  ): Promise<R[]> {
    if (items.length === 0) return [];
    const results = new Array<R>(items.length);
    let nextIndex = 0;
    const worker = async (): Promise<void> => {
      while (nextIndex < items.length) {
        const current = nextIndex++;
        results[current] = await fn(items[current], current);
      }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
    return results;
  }

  /**
   * Read a Rem's direct children and validate the SDK snapshot: duplicate or
   * missing IDs and (when exposed as a string) a child whose parent does not
   * match this Rem indicate a mid-sync read. Callers get a retryable error
   * instead of a silently inconsistent subtree.
   */
  private async getChildrenConsistent(rem: PluginRem): Promise<PluginRem[]> {
    const children = await rem.getChildrenRem();
    const rows = Array.isArray(children) ? children : [];
    const seen = new Set<string>();
    for (const child of rows) {
      const id = child?._id;
      if (!id || seen.has(id)) {
        throw new Error(
          'Inconsistent child list from SDK (duplicate or missing Rem ID). Wait for sync and retry.'
        );
      }
      seen.add(id);
      const parentRef = (child as unknown as { parent?: unknown }).parent;
      if (typeof parentRef === 'string' && parentRef !== rem._id) {
        throw new Error(
          'Inconsistent child list from SDK (child parent mismatch). Wait for sync and retry.'
        );
      }
    }
    return rows;
  }

  private async getRenderableChildren(rem: PluginRem, childLimit: number): Promise<PluginRem[]> {
    const children = await this.getChildrenConsistent(rem);
    if (!children || children.length === 0) return [];

    const visibleChildren: PluginRem[] = [];
    for (const child of children) {
      if (await this.isPowerupContentMetadataRem(child)) continue;
      visibleChildren.push(child);
    }

    const limitedChildren = visibleChildren.slice(0, childLimit);
    while (limitedChildren.length > 0) {
      const last = limitedChildren[limitedChildren.length - 1];
      if (!(await this.isEmptyTextLeaf(last))) break;
      limitedChildren.pop();
    }

    return limitedChildren;
  }

  private parseContentMode(
    contentMode: ContentMode | undefined,
    fieldName: string,
    defaultMode: ContentMode
  ): ContentMode {
    const mode = contentMode ?? defaultMode;
    if ((CONTENT_MODES as readonly string[]).includes(mode)) {
      return mode;
    }
    throw new Error(
      `Invalid ${fieldName}: ${String(mode)}. Expected one of: ${CONTENT_MODES.join(', ')}`
    );
  }

  private parseSearchByTagResultMode(
    resultMode: SearchByTagParams['resultMode']
  ): SearchByTagResultMode {
    const mode = resultMode ?? 'context';
    if (mode === 'context' || mode === 'tagged') {
      return mode;
    }
    throw new Error(
      `Invalid resultMode for search_by_tag: ${String(
        resultMode
      )}. Expected one of: context, tagged`
    );
  }

  private parseResultView(view: ResultView | undefined): ResultView {
    const resultView = view ?? 'standard';
    if ((RESULT_VIEWS as readonly string[]).includes(resultView)) {
      return resultView;
    }
    throw new Error(`Invalid view: ${String(view)}. Expected one of: ${RESULT_VIEWS.join(', ')}`);
  }

  private getAncestorDepth(requestedDepth: number | undefined): number {
    const depth = requestedDepth ?? 0;
    if (!Number.isInteger(depth) || depth < 0 || depth > 20) {
      throw new Error('ancestorDepth must be an integer between 0 and 20');
    }
    return depth;
  }

  private getSearchSdkFetchLimit(requestedLimit: number): number {
    return Math.max(requestedLimit, Math.trunc(requestedLimit * SEARCH_OVERSAMPLE_FACTOR));
  }

  private getSearchLimit(requestedLimit: number | undefined): number {
    const limit = requestedLimit ?? DEFAULT_SEARCH_LIMIT;
    if (!Number.isInteger(limit) || limit < 1) {
      throw new Error('Search limit must be a positive integer');
    }
    return limit;
  }

  private createListChildrenCursor(
    parentRemId: string,
    offset: number,
    totalChildren: number
  ): string | undefined {
    if (offset >= totalChildren) {
      return undefined;
    }
    return `list_children:v1:${parentRemId}:${offset}:${this.hashSearchQuery(parentRemId)}`;
  }

  private parseListChildrenCursor(parentRemId: string, cursor: string | undefined): number {
    if (!cursor) return 0;
    const parts = cursor.split(':');
    if (parts.length !== 5 || parts[0] !== 'list_children' || parts[1] !== 'v1') {
      throw new Error('Invalid list_children cursor');
    }

    const offset = Number(parts[3]);
    if (!Number.isInteger(offset) || offset < 0) {
      throw new Error('Invalid list_children cursor offset');
    }

    if (parts[2] !== parentRemId || parts[4] !== this.hashSearchQuery(parentRemId)) {
      throw new Error('list_children cursor does not match parentRemId');
    }

    return offset;
  }

  private createSearchSnapshotId(): string {
    const cryptoWithUuid = globalThis.crypto as Crypto | undefined;
    if (cryptoWithUuid?.randomUUID) {
      return cryptoWithUuid.randomUUID();
    }

    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  private hashSearchQuery(query: string): string {
    let hash = 2166136261;
    for (let i = 0; i < query.length; i++) {
      hash ^= query.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  }

  private createSearchCursor(snapshot: SearchCursorSnapshot, offset: number): string | undefined {
    if (offset >= snapshot.remIds.length) {
      return undefined;
    }
    return `search:v1:${snapshot.id}:${offset}:${snapshot.queryHash}`;
  }

  private createSearchByTagCursor(
    snapshot: SearchByTagCursorSnapshot,
    offset: number
  ): string | undefined {
    if (offset >= snapshot.entries.length) {
      return undefined;
    }
    return `search_by_tag:v1:${snapshot.id}:${offset}:${snapshot.bindingHash}`;
  }

  private sliceQueryCardsPage(
    entries: QueryCardsResultItem[],
    offset: number,
    limit: number
  ): { page: QueryCardsResultItem[]; nextOffset: number } {
    const page: QueryCardsResultItem[] = [];
    let chars = 0;
    let index = offset;
    while (index < entries.length && page.length < limit) {
      const entry = entries[index];
      const size = JSON.stringify(entry).length;
      if (page.length > 0 && chars + size > QUERY_CARDS_PAGE_MAX_SERIALIZED_CHARS) {
        break;
      }
      page.push(entry);
      chars += size;
      index += 1;
    }
    return { page, nextOffset: index };
  }

  private createQueryCardsCursor(snapshot: QueryCardsSnapshot, offset: number): string | undefined {
    if (offset >= snapshot.entries.length) {
      return undefined;
    }
    return `query_cards:v1:${snapshot.id}:${offset}`;
  }

  private parseQueryCardsCursor(cursor: string): { snapshotId: string; offset: number } {
    const parts = cursor.split(':');
    if (parts.length !== 4 || parts[0] !== 'query_cards' || parts[1] !== 'v1') {
      throw new Error('Invalid query_cards cursor');
    }
    const offset = Number(parts[3]);
    if (!Number.isInteger(offset) || offset < 0) {
      throw new Error('Invalid query_cards cursor offset');
    }
    return { snapshotId: parts[2], offset };
  }

  private parseSearchCursor(cursor: string): ParsedSearchCursor {
    const parts = cursor.split(':');
    if (parts.length !== 5 || parts[0] !== 'search' || parts[1] !== 'v1') {
      throw new Error('Invalid search cursor');
    }

    const offset = Number(parts[3]);
    if (!Number.isInteger(offset) || offset < 0) {
      throw new Error('Invalid search cursor offset');
    }

    return {
      snapshotId: parts[2],
      offset,
      queryHash: parts[4],
    };
  }

  private parseSearchByTagCursor(cursor: string): ParsedSearchCursor {
    const parts = cursor.split(':');
    if (parts.length !== 5 || parts[0] !== 'search_by_tag' || parts[1] !== 'v1') {
      throw new Error('Invalid search_by_tag cursor');
    }

    const offset = Number(parts[3]);
    if (!Number.isInteger(offset) || offset < 0) {
      throw new Error('Invalid search_by_tag cursor offset');
    }

    return {
      snapshotId: parts[2],
      offset,
      queryHash: parts[4],
    };
  }

  private pruneExpiredSearchSnapshots(now = Date.now()): void {
    for (const [id, snapshot] of this.searchCursorSnapshots.entries()) {
      if (now - snapshot.lastAccessedAt > SEARCH_CURSOR_TTL_MS) {
        this.searchCursorSnapshots.delete(id);
      }
    }

    for (const [id, snapshot] of this.searchByTagCursorSnapshots.entries()) {
      if (now - snapshot.lastAccessedAt > SEARCH_CURSOR_TTL_MS) {
        this.searchByTagCursorSnapshots.delete(id);
      }
    }

    for (const [id, snapshot] of this.queryCardsSnapshots.entries()) {
      if (now - snapshot.lastAccessedAt > SEARCH_CURSOR_TTL_MS) {
        this.queryCardsSnapshots.delete(id);
      }
    }
  }

  private enforceSearchSnapshotLimit(): void {
    this.enforceSnapshotMapLimit(this.searchCursorSnapshots);
    this.enforceSnapshotMapLimit(this.searchByTagCursorSnapshots);
    this.enforceSnapshotMapLimit(this.queryCardsSnapshots);
  }

  private enforceSnapshotMapLimit<T extends { lastAccessedAt: number }>(
    snapshots: Map<string, T>
  ): void {
    while (snapshots.size > SEARCH_CURSOR_MAX_ACTIVE) {
      let oldestId: string | undefined;
      let oldestAccess = Number.POSITIVE_INFINITY;

      for (const [id, snapshot] of snapshots.entries()) {
        if (snapshot.lastAccessedAt < oldestAccess) {
          oldestAccess = snapshot.lastAccessedAt;
          oldestId = id;
        }
      }

      if (!oldestId) return;
      snapshots.delete(oldestId);
    }
  }

  private getSearchSnapshotFromCursor(
    query: string,
    cursor: string,
    parentRemId?: string
  ): {
    snapshot: SearchCursorSnapshot;
    offset: number;
  } {
    this.pruneExpiredSearchSnapshots();
    const parsed = this.parseSearchCursor(cursor);
    const snapshot = this.searchCursorSnapshots.get(parsed.snapshotId);

    if (!snapshot) {
      throw new Error('Search cursor expired or not found; rerun search');
    }

    if (
      snapshot.query !== query ||
      snapshot.queryHash !== parsed.queryHash ||
      snapshot.parentRemId !== parentRemId
    ) {
      throw new Error('Search cursor does not match query or parent rem id');
    }

    snapshot.lastAccessedAt = Date.now();
    return { snapshot, offset: parsed.offset };
  }

  private getSearchByTagSnapshotFromCursor(
    tagRemId: string,
    resultMode: SearchByTagResultMode,
    cursor: string
  ): {
    snapshot: SearchByTagCursorSnapshot;
    offset: number;
  } {
    this.pruneExpiredSearchSnapshots();
    const parsed = this.parseSearchByTagCursor(cursor);
    const snapshot = this.searchByTagCursorSnapshots.get(parsed.snapshotId);

    if (!snapshot) {
      throw new Error('Search by tag cursor expired or not found; rerun search_by_tag');
    }

    const bindingHash = this.hashSearchQuery(`${tagRemId}\0${resultMode}`);
    if (
      snapshot.tagRemId !== tagRemId ||
      snapshot.resultMode !== resultMode ||
      snapshot.bindingHash !== parsed.queryHash ||
      snapshot.bindingHash !== bindingHash
    ) {
      throw new Error('Search by tag cursor does not match tagRemId/resultMode');
    }

    snapshot.lastAccessedAt = Date.now();
    return { snapshot, offset: parsed.offset };
  }

  private async createSearchSnapshot(
    query: string,
    parentRemId?: string
  ): Promise<SearchCursorSnapshot> {
    this.pruneExpiredSearchSnapshots();
    const searchResults = await this.plugin.search.search(
      this.textToRichText(query),
      parentRemId || undefined,
      {
        numResults: SEARCH_CURSOR_SNAPSHOT_LIMIT,
      }
    );
    const collected: Array<{ remId: string; remType: RemClassification; sourceIndex: number }> = [];
    const seen = new Set<string>();
    const relationCache = new Map<string, boolean>();
    let sourceIndex = 0;

    for (const rem of searchResults) {
      if (seen.has(rem._id)) continue;
      seen.add(rem._id);

      if (parentRemId) {
        const isChild = await this.isDescendant(rem, parentRemId, relationCache);
        if (!isChild) continue;
      }

      collected.push({
        remId: rem._id,
        remType: await this.classifyRem(rem),
        sourceIndex: sourceIndex++,
      });
    }

    collected.sort((a, b) => {
      const pa = TYPE_PRIORITY[a.remType] ?? 5;
      const pb = TYPE_PRIORITY[b.remType] ?? 5;
      if (pa !== pb) return pa - pb;
      return a.sourceIndex - b.sourceIndex;
    });

    const now = Date.now();
    const snapshot: SearchCursorSnapshot = {
      id: this.createSearchSnapshotId(),
      query,
      queryHash: this.hashSearchQuery(query + '\0' + (parentRemId || '')),
      parentRemId,
      remIds: collected.map((item) => item.remId),
      createdAt: now,
      lastAccessedAt: now,
      truncated: searchResults.length >= SEARCH_CURSOR_SNAPSHOT_LIMIT,
      truncationReason:
        searchResults.length >= SEARCH_CURSOR_SNAPSHOT_LIMIT ? 'cursor_snapshot_limit' : undefined,
    };

    this.searchCursorSnapshots.set(snapshot.id, snapshot);
    this.enforceSearchSnapshotLimit();
    return snapshot;
  }

  private async renderSearchPage(
    snapshot: SearchCursorSnapshot,
    offset: number,
    limit: number,
    options: SearchContentOptions,
    tagNameCache: TagNameCache
  ): Promise<SearchResult> {
    const pageRemIds = snapshot.remIds.slice(offset, offset + limit);
    const results: SearchResultItem[] = [];

    for (let i = 0; i < pageRemIds.length; i++) {
      const rem = await this.plugin.rem.findOne(pageRemIds[i]);
      if (!rem) continue;

      const built = await this.buildSearchResultItem(rem, offset + i, options, tagNameCache);
      const item: SearchResultItem = { ...built };
      delete (item as { _sourceIndex?: number })._sourceIndex;
      results.push(item);
    }

    const nextOffset = offset + limit;
    const nextCursor = this.createSearchCursor(snapshot, nextOffset);

    return {
      results,
      hasMore: nextCursor !== undefined,
      nextCursor,
      truncated: snapshot.truncated,
      truncationReason: snapshot.truncationReason,
    };
  }

  private async createSearchByTagSnapshot(
    tagRem: PluginRem,
    tagRemId: string,
    resultMode: SearchByTagResultMode
  ): Promise<SearchByTagCursorSnapshot> {
    this.pruneExpiredSearchSnapshots();
    const taggedRems =
      'taggedRem' in tagRem && typeof tagRem.taggedRem === 'function'
        ? await tagRem.taggedRem()
        : [];

    const entries: SearchByTagSnapshotEntry[] = [];
    const seenTargets = new Set<string>();
    let sourceIndex = 0;
    let scannedCount = 0;

    for (const taggedRem of taggedRems) {
      if (scannedCount >= SEARCH_CURSOR_SNAPSHOT_LIMIT) break;
      scannedCount += 1;
      const { targetRem, contextReason } = await this.resolveSearchByTagContext(taggedRem);

      if (resultMode === 'context') {
        const existing = entries.find((item) => item.remId === targetRem._id);
        if (existing) {
          existing.matchedRemIds = [...(existing.matchedRemIds ?? []), taggedRem._id];
          continue;
        }

        if (entries.length >= SEARCH_CURSOR_SNAPSHOT_LIMIT) break;
        seenTargets.add(targetRem._id);
        entries.push({
          remId: targetRem._id,
          remType: await this.classifyRem(targetRem),
          sourceIndex: sourceIndex++,
          matchedRemIds: [taggedRem._id],
        });
        continue;
      }

      if (seenTargets.has(taggedRem._id)) continue;
      if (entries.length >= SEARCH_CURSOR_SNAPSHOT_LIMIT) break;
      seenTargets.add(taggedRem._id);

      entries.push({
        remId: taggedRem._id,
        remType: await this.classifyRem(taggedRem),
        sourceIndex: sourceIndex++,
        contextRemId: targetRem._id,
        contextReason,
      });
    }

    entries.sort((a, b) => {
      const pa = TYPE_PRIORITY[a.remType] ?? 5;
      const pb = TYPE_PRIORITY[b.remType] ?? 5;
      if (pa !== pb) return pa - pb;
      return a.sourceIndex - b.sourceIndex;
    });

    const now = Date.now();
    const truncated = scannedCount < taggedRems.length;
    const snapshot: SearchByTagCursorSnapshot = {
      id: this.createSearchSnapshotId(),
      tagRemId,
      resultMode,
      bindingHash: this.hashSearchQuery(`${tagRemId}\0${resultMode}`),
      entries,
      createdAt: now,
      lastAccessedAt: now,
      truncated,
      truncationReason: truncated ? 'cursor_snapshot_limit' : undefined,
    };

    this.searchByTagCursorSnapshots.set(snapshot.id, snapshot);
    this.enforceSearchSnapshotLimit();
    return snapshot;
  }

  private async renderSearchByTagPage(
    snapshot: SearchByTagCursorSnapshot,
    offset: number,
    limit: number,
    options: SearchContentOptions,
    tagNameCache: TagNameCache
  ): Promise<SearchResult> {
    const pageEntries = snapshot.entries.slice(offset, offset + limit);
    const results: SearchResultItem[] = [];

    for (let i = 0; i < pageEntries.length; i++) {
      const entry = pageEntries[i];
      const rem = await this.plugin.rem.findOne(entry.remId);
      if (!rem) continue;

      const built = await this.buildSearchResultItem(rem, offset + i, options, tagNameCache);
      const item: SearchResultItem = { ...built };
      delete (item as { _sourceIndex?: number })._sourceIndex;

      if (snapshot.resultMode === 'context') {
        const matchedRems: MatchedRemMetadata[] = [];
        for (const matchedRemId of entry.matchedRemIds ?? []) {
          const matchedRem = await this.plugin.rem.findOne(matchedRemId);
          if (matchedRem) {
            matchedRems.push(await this.buildMatchedRemMetadata(matchedRem, tagNameCache, options));
          }
        }
        results.push({ ...item, matchedRems });
        continue;
      }

      const contextRem = entry.contextRemId
        ? await this.plugin.rem.findOne(entry.contextRemId)
        : undefined;
      const contextTitle = contextRem
        ? (await this.getTitleAndDetail(contextRem)).title
        : undefined;
      results.push({
        ...item,
        ...(entry.contextRemId ? { contextRemId: entry.contextRemId } : {}),
        ...(contextTitle ? { contextTitle } : {}),
        ...(entry.contextReason ? { contextReason: entry.contextReason } : {}),
      });
    }

    const nextOffset = offset + limit;
    const nextCursor = this.createSearchByTagCursor(snapshot, nextOffset);

    return {
      results,
      hasMore: nextCursor !== undefined,
      nextCursor,
      truncated: snapshot.truncated,
      truncationReason: snapshot.truncationReason,
    };
  }

  private getSearchContentOptions(
    params: Pick<
      SearchParams,
      'contentMode' | 'depth' | 'childLimit' | 'maxContentLength' | 'ancestorDepth' | 'view'
    >
  ): SearchContentOptions {
    return {
      contentMode: this.parseContentMode(params.contentMode, 'contentMode for search', 'none'),
      depth: params.depth ?? DEFAULT_SEARCH_DEPTH,
      childLimit: params.childLimit ?? DEFAULT_SEARCH_CHILD_LIMIT,
      maxContentLength: params.maxContentLength ?? DEFAULT_SEARCH_MAX_CONTENT_LENGTH,
      ancestorDepth: this.getAncestorDepth(params.ancestorDepth),
      view: this.parseResultView(params.view),
    };
  }

  private async buildSearchResultItem(
    rem: PluginRem,
    sourceIndex: number,
    options: SearchContentOptions,
    tagNameCache: TagNameCache
  ): Promise<SearchResultItem & { _sourceIndex: number }> {
    const [
      { title, detail, inlineRefs },
      remType,
      isTable,
      cardDirection,
      aliases,
      tags,
      parentContext,
      ancestorContext,
    ] = await Promise.all([
      this.getTitleAndDetail(rem),
      this.classifyRem(rem),
      options.view !== 'compact' ? this.getIsTableFlag(rem) : Promise.resolve(false),
      options.view !== 'compact' && rem.backText
        ? rem.getPracticeDirection().then((direction) => this.mapCardDirection(direction))
        : Promise.resolve(undefined),
      options.view !== 'compact' ? this.getAliases(rem) : Promise.resolve([]),
      options.view !== 'compact' ? this.getTags(rem, tagNameCache) : Promise.resolve([]),
      this.getParentContext(rem),
      this.getAncestors(rem, options.ancestorDepth),
    ]);

    const frontCardHint = options.view === 'full' ? this.getFrontCardHintForRem(rem) : undefined;
    const backCardHint = options.view === 'full' ? this.getBackCardHintForRem(rem) : undefined;

    const headline = this.formatHeadline(title, detail, remType);

    let content: string | undefined;
    let contentStructured: StructuredContentNode[] | undefined;
    let contentProperties: ContentProperties | undefined;

    if (options.contentMode === 'markdown') {
      const renderResult = await this.renderContentMarkdown(
        rem,
        options.depth,
        options.childLimit,
        options.maxContentLength
      );
      if (renderResult.content) {
        content = renderResult.content;
        if (options.view !== 'compact') {
          contentProperties = await this.buildContentProperties(rem, renderResult, options.depth);
        }
      }
    } else if (options.contentMode === 'structured') {
      const structuredChildren = await this.renderContentStructured(
        rem,
        options.depth,
        options.childLimit,
        tagNameCache,
        options.view
      );
      if (structuredChildren.length > 0) {
        contentStructured = structuredChildren;
      }
    }

    return {
      remId: rem._id,
      title,
      headline,
      ...(options.view !== 'compact' && inlineRefs.length > 0 ? { inlineRefs } : {}),
      ...parentContext,
      ...ancestorContext,
      ...(options.view !== 'compact' && aliases.length > 0 ? { aliases } : {}),
      ...(options.view !== 'compact' && tags.length > 0 ? { tags } : {}),
      remType,
      ...(isTable ? { isTable: true } : {}),
      ...(options.view !== 'compact' && cardDirection ? { cardDirection } : {}),
      ...(frontCardHint !== undefined ? { frontCardHint } : {}),
      ...(backCardHint !== undefined ? { backCardHint } : {}),
      ...(content ? { content } : {}),
      ...(contentStructured ? { contentStructured } : {}),
      ...(contentProperties ? { contentProperties } : {}),
      _sourceIndex: sourceIndex,
    };
  }

  private async buildMatchedRemMetadata(
    rem: PluginRem,
    tagNameCache: TagNameCache,
    options: SearchContentOptions
  ): Promise<MatchedRemMetadata> {
    const [{ title, detail, inlineRefs }, remType, tags, parentContext, ancestorContext] =
      await Promise.all([
        this.getTitleAndDetail(rem),
        this.classifyRem(rem),
        options.view !== 'compact' ? this.getTags(rem, tagNameCache) : Promise.resolve([]),
        this.getParentContext(rem),
        this.getAncestors(rem, options.ancestorDepth),
      ]);

    const headline = this.formatHeadline(title, detail, remType);

    return {
      remId: rem._id,
      title,
      headline,
      ...(options.view !== 'compact' && inlineRefs.length > 0 ? { inlineRefs } : {}),
      remType,
      ...parentContext,
      ...ancestorContext,
      ...(options.view !== 'compact' && tags.length > 0 ? { tags } : {}),
    };
  }

  private getSearchByTagContextReason(
    taggedRem: PluginRem,
    contextRem: PluginRem,
    contextType: RemClassification
  ): SearchByTagContextReason {
    if (taggedRem._id === contextRem._id) return 'self';
    if (contextType === 'document' || contextType === 'dailyDocument') return 'ancestor-document';
    if (contextType === 'concept') return 'ancestor-concept';
    return 'ancestor-context';
  }

  private async resolveSearchByTagContext(rem: PluginRem): Promise<{
    targetRem: PluginRem;
    contextReason: SearchByTagContextReason;
  }> {
    const remType = await this.classifyRem(rem);
    if (remType === 'document' || remType === 'dailyDocument') {
      return { targetRem: rem, contextReason: 'self' };
    }

    let current: PluginRem = rem;
    let nearestNonDocumentAncestor: PluginRem | undefined;
    let parentRem = await this.getParentRem(current);
    while (parentRem) {
      if (!nearestNonDocumentAncestor) {
        nearestNonDocumentAncestor = parentRem;
      }

      const parentType = await this.classifyRem(parentRem);
      if (parentType === 'document' || parentType === 'dailyDocument') {
        return { targetRem: parentRem, contextReason: 'ancestor-document' };
      }

      current = parentRem;
      parentRem = await this.getParentRem(current);
    }

    const targetRem = nearestNonDocumentAncestor ?? rem;
    const targetType =
      targetRem._id === rem._id && targetRem === rem ? remType : await this.classifyRem(targetRem);
    return {
      targetRem,
      contextReason: this.getSearchByTagContextReason(rem, targetRem, targetType),
    };
  }

  private normalizeLookupText(text: string): string {
    return text.trim().replace(/\s+/g, ' ').toLowerCase();
  }

  private async getIsTableFlag(rem: PluginRem): Promise<boolean> {
    const tableCandidate = rem as unknown as { isTable?: () => Promise<unknown> };
    return typeof tableCandidate.isTable === 'function'
      ? Boolean(await tableCandidate.isTable())
      : false;
  }

  private async getTablePropertyChildren(rem: PluginRem): Promise<PluginRem[]> {
    const children = await rem.getChildrenRem();
    const flags = await this.mapWithConcurrency(children, READ_CHILD_CONCURRENCY, async (child) =>
      child.isProperty()
    );
    return children.filter((_, idx) => Boolean(flags[idx]));
  }

  /**
   * Direct O(1) property ownership check — avoids scanning thousands of sibling
   * row children on large tables (e.g. a 4,700-row question bank) when validating
   * known property Rem IDs.
   */
  private async findDirectPropertyChild(
    parentRem: PluginRem,
    propertyRemId: string
  ): Promise<PluginRem | undefined> {
    const propertyRem = await this.plugin.rem.findOne(propertyRemId);
    if (!propertyRem) {
      return undefined;
    }
    const resolvedParentId =
      typeof propertyRem.getParentRem === 'function'
        ? (await propertyRem.getParentRem())?._id
        : typeof propertyRem.parent === 'string'
          ? propertyRem.parent
          : (propertyRem.parent as { _id?: string } | null | undefined)?._id;
    if (resolvedParentId !== parentRem._id) {
      return undefined;
    }
    if (typeof propertyRem.isProperty !== 'function' || !(await propertyRem.isProperty())) {
      return undefined;
    }
    return propertyRem;
  }

  private async collectExactTitleCandidates(
    rem: PluginRem,
    normalizedTitle: string,
    seen: Set<string>
  ): Promise<PluginRem[]> {
    const collected: PluginRem[] = [];
    const queue: PluginRem[] = [rem];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (seen.has(current._id)) {
        continue;
      }

      const title = this.normalizeLookupText(await this.extractText(current.text));
      if (title !== normalizedTitle) {
        continue;
      }

      seen.add(current._id);
      collected.push(current);

      const children = await current.getChildrenRem();
      queue.push(...children);
    }

    return collected;
  }

  private async resolveTableRem(params: ReadTableParams): Promise<PluginRem> {
    const tableRemId = params.tableRemId?.trim();
    const tableTitle = params.tableTitle?.trim();

    if ((!tableRemId && !tableTitle) || (tableRemId && tableTitle)) {
      throw new Error('Provide exactly one of tableRemId or tableTitle');
    }

    if (tableRemId) {
      const remById = await this.plugin.rem.findOne(tableRemId);
      if (remById) {
        return remById;
      }
      throw new Error(`Table not found: '${tableRemId}'`);
    }

    const searchResults = await this.plugin.search.search(
      this.textToRichText(tableTitle!),
      undefined,
      { numResults: this.getSearchSdkFetchLimit(DEFAULT_SEARCH_LIMIT) }
    );

    const normalizedIdentifier = this.normalizeLookupText(tableTitle!);
    const exactMatches: PluginRem[] = [];
    const seen = new Set<string>();

    for (const rem of searchResults) {
      const candidates = await this.collectExactTitleCandidates(rem, normalizedIdentifier, seen);
      exactMatches.push(...candidates);
    }

    const tableMatches: PluginRem[] = [];
    for (const rem of exactMatches) {
      const propertyChildren = await this.getTablePropertyChildren(rem);
      if (propertyChildren.length > 0) {
        tableMatches.push(rem);
      }
    }

    if (tableMatches.length === 1) {
      return tableMatches[0];
    }

    if (tableMatches.length > 1) {
      throw new Error(`Multiple tables found with exact title: '${tableTitle}'`);
    }

    if (exactMatches.length > 0) {
      throw new Error(`Rem found for '${tableTitle}' is not a table`);
    }

    throw new Error(`Table not found: '${tableTitle}'`);
  }

  private async renderContentStructured(
    rem: PluginRem,
    depth: number,
    childLimit: number,
    tagNameCache: TagNameCache,
    view: ResultView
  ): Promise<StructuredContentNode[]> {
    if (depth <= 0) return [];

    const limitedChildren = await this.getRenderableChildren(rem, childLimit);
    if (limitedChildren.length === 0) return [];

    return await this.mapWithConcurrency(
      limitedChildren,
      READ_CHILD_CONCURRENCY,
      async (child): Promise<StructuredContentNode> => {
        const [{ title, detail, inlineRefs }, remType, cardDirection, aliases, tags] =
          await Promise.all([
            this.getTitleAndDetail(child),
            this.classifyRem(child),
            view !== 'compact' && child.backText
              ? child.getPracticeDirection().then((direction) => this.mapCardDirection(direction))
              : Promise.resolve(undefined),
            view !== 'compact' ? this.getAliases(child) : Promise.resolve([]),
            view !== 'compact' ? this.getTags(child, tagNameCache) : Promise.resolve([]),
          ]);

        const children = await this.renderContentStructured(
          child,
          depth - 1,
          childLimit,
          tagNameCache,
          view
        );

        const frontCardHint = view === 'full' ? this.getFrontCardHintForRem(child) : undefined;
        const backCardHint = view === 'full' ? this.getBackCardHintForRem(child) : undefined;

        return {
          remId: child._id,
          title,
          headline: this.formatHeadline(title, detail, remType),
          ...(view !== 'compact' && inlineRefs.length > 0 ? { inlineRefs } : {}),
          remType,
          ...(view !== 'compact' && aliases.length > 0 ? { aliases } : {}),
          ...(view !== 'compact' && tags.length > 0 ? { tags } : {}),
          ...(view !== 'compact' && cardDirection ? { cardDirection } : {}),
          ...(frontCardHint !== undefined ? { frontCardHint } : {}),
          ...(backCardHint !== undefined ? { backCardHint } : {}),
          ...(children.length > 0 ? { children } : {}),
        };
      }
    );
  }

  /**
   * Convert plain text to RichTextInterface
   */
  private textToRichText(text: string): RichTextInterface {
    return [text];
  }

  private createMarkdownPlaceholder(
    prefix: string,
    index: number,
    markdown: string,
    usedPlaceholders: Set<string>
  ): string {
    let attempt = 0;
    while (true) {
      const suffix = attempt === 0 ? '' : `x${attempt}`;
      const placeholder = `${prefix}${index}${suffix}`;
      if (!markdown.includes(placeholder) && !usedPlaceholders.has(placeholder)) {
        usedPlaceholders.add(placeholder);
        return placeholder;
      }
      attempt += 1;
    }
  }

  private async createRemReferenceRichText(remId: string): Promise<RichTextInterface> {
    return await this.plugin.richText.rem(remId).value();
  }

  private async runInTransaction<T>(fn: () => Promise<T>): Promise<T> {
    return await this.plugin.app.transaction(fn);
  }

  private async prepareMarkdownIdReferenceTokens(markdown: string): Promise<PreparedMarkdown> {
    const matches = Array.from(markdown.matchAll(ID_REFERENCE_TOKEN_PATTERN)).map((match) => ({
      token: match[0],
      remId: match[1].trim(),
    }));

    if (matches.length > 0) {
      const uniqueRemIds = new Set<string>();
      for (const match of matches) {
        if (!match.remId) {
          throw new Error('Reference token must include a Rem ID: [[id:<remId>]]');
        }
        uniqueRemIds.add(match.remId);
      }

      for (const remId of uniqueRemIds) {
        const rem = await this.plugin.rem.findOne(remId);
        if (!rem) {
          throw new Error(`Reference note not found: ${remId}`);
        }
      }
    }

    let preparedMarkdown = markdown;
    const usedPlaceholders = new Set<string>();
    const idReferenceTokens: IdReferenceToken[] = [];

    for (const [index, match] of matches.entries()) {
      const placeholder = this.createMarkdownPlaceholder(
        ID_REFERENCE_PLACEHOLDER_PREFIX,
        index,
        preparedMarkdown,
        usedPlaceholders
      );
      preparedMarkdown = preparedMarkdown.replace(match.token, placeholder);
      idReferenceTokens.push({ placeholder, remId: match.remId });
    }

    const literalTokens: LiteralToken[] = [];
    let arrowIndex = 0;
    while (preparedMarkdown.includes(LITERAL_ARROW)) {
      const placeholder = this.createMarkdownPlaceholder(
        LITERAL_ARROW_PLACEHOLDER_PREFIX,
        arrowIndex,
        preparedMarkdown,
        usedPlaceholders
      );
      preparedMarkdown = preparedMarkdown.replace(LITERAL_ARROW, placeholder);
      literalTokens.push({ placeholder, text: LITERAL_ARROW });
      arrowIndex += 1;
    }

    return { markdown: preparedMarkdown, idReferenceTokens, literalTokens };
  }

  private async replaceMarkdownTokensInRichText(
    richText: RichTextInterface,
    preparedMarkdown: PreparedMarkdown
  ): Promise<RichTextInterface> {
    let nextRichText = richText;
    for (const token of preparedMarkdown.idReferenceTokens) {
      const replacement = await this.createRemReferenceRichText(token.remId);
      nextRichText = await this.plugin.richText.replaceAllRichText(
        nextRichText,
        [token.placeholder],
        replacement
      );
    }
    for (const token of preparedMarkdown.literalTokens) {
      nextRichText = await this.plugin.richText.replaceAllRichText(
        nextRichText,
        [token.placeholder],
        [token.text]
      );
    }
    return nextRichText;
  }

  private async applyPreparedMarkdownTokensToRem(
    rem: PluginRem,
    preparedMarkdown: PreparedMarkdown
  ): Promise<RichTextInterface | undefined> {
    if (
      preparedMarkdown.idReferenceTokens.length === 0 &&
      preparedMarkdown.literalTokens.length === 0
    ) {
      return rem.text;
    }

    let nextText: RichTextInterface | undefined = rem.text;
    if (rem.text) {
      nextText = await this.replaceMarkdownTokensInRichText(rem.text, preparedMarkdown);
      await rem.setText(nextText);
    }

    if (rem.backText) {
      await rem.setBackText(
        await this.replaceMarkdownTokensInRichText(rem.backText, preparedMarkdown)
      );
    }
    return nextText;
  }

  private removeRichTextPrefix(
    richText: RichTextInterface,
    prefixPattern: RegExp
  ): RichTextInterface {
    let removed = false;
    const result: RichTextInterface = [];
    for (const element of richText) {
      if (removed) {
        result.push(element);
        continue;
      }
      if (typeof element === 'string') {
        const next = element.replace(prefixPattern, '');
        removed = next !== element;
        if (next) result.push(next);
        continue;
      }
      if (element && typeof element === 'object' && 'text' in element) {
        const text = typeof element.text === 'string' ? element.text : '';
        const next = text.replace(prefixPattern, '');
        removed = next !== text;
        if (next) result.push({ ...element, text: next });
        continue;
      }
      result.push(element);
    }
    return result;
  }

  /**
   * Apply /extra and /hint child syntax to freshly markdown-created Rems:
   * - `/extra <text>` becomes a native Extra Card Detail powerup Rem (a
   *   same-name tag is NOT a detail; only the powerup counts for cards).
   * - `/hint <text>` nested under a flashcard Rem becomes card-hint metadata
   *   on the parent (bare /hint is the default forward-practice hint,
   *   `card-hint-back`, scoped to the answer portion for `>>` cards) and the
   *   hint child Rem is removed.
   */
  private async applyEnhancedCardChildSyntax(rems: PluginRem[]): Promise<PluginRem[]> {
    const keptRems: PluginRem[] = [];
    for (const rem of rems) {
      const text = await this.extractText(rem.text);
      if (/^\/extra(?:\s|$)/.test(text)) {
        await rem.setText(this.removeRichTextPrefix(rem.text ?? [], /^\/extra\s*/));
        await rem.addPowerup(BuiltInPowerupCodes.ExtraCardDetail);
        keptRems.push(rem);
        continue;
      }
      if (/^\/hint(?:\s|$)/.test(text)) {
        const parent = await this.getParentRem(rem);
        if (!parent) {
          throw new Error('/hint must be nested under a flashcard Rem');
        }
        const hint = text.replace(/^\/hint\s*/, '');
        if (parent.backText && parent.backText.length > 0) {
          // Classic Basic card: the answer lives in backText, and the front
          // hint is a card-hint-back element preceding it there.
          await parent.setBackText(this.setCardHint(parent.backText, 'card-hint-back', hint));
        } else {
          const parentText = parent.text ?? [];
          const delimiterIndex = this.getCardDelimiterIndex(parentText);
          const newParentText =
            delimiterIndex >= 0
              ? ([
                  ...parentText.slice(0, delimiterIndex + 1),
                  ...this.setCardHint(
                    parentText.slice(delimiterIndex + 1) as RichTextInterface,
                    'card-hint-back',
                    hint
                  ),
                ] as RichTextInterface)
              : this.setCardHint(parentText, 'card-hint-back', hint);
          await parent.setText(newParentText);
        }
        await rem.remove();
        continue;
      }
      keptRems.push(rem);
    }
    return await Promise.all(
      keptRems.map(async (rem) => (await this.plugin.rem.findOne(rem._id)) ?? rem)
    );
  }

  private optionalPositiveNumber(value: unknown, fieldName: string): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      throw new Error(`${fieldName} must be a positive number`);
    }
    return value;
  }

  /**
   * Build a RichTextInterface from typed tokens: plain text, exact Rem
   * references, http(s) images (optional width/height), http(s) inline links
   * (`qId`), and language-labelled code. Malformed tokens fail loudly before
   * any write happens.
   */
  private async buildRichTextFromTokens(
    tokens: RichTextToken[],
    fieldName: string
  ): Promise<RichTextInterface> {
    if (!Array.isArray(tokens) || tokens.length === 0) {
      throw new Error(`${fieldName} must be a non-empty array of rich text tokens`);
    }
    const result: RichTextInterface = [];
    for (const [index, token] of tokens.entries()) {
      if (!token || typeof token !== 'object') {
        throw new Error(`${fieldName}[${index}] must be an object`);
      }
      switch (token.type) {
        case 'text': {
          if (typeof token.value !== 'string') {
            throw new Error(`${fieldName}[${index}].value must be a string for text tokens`);
          }
          result.push(token.value);
          break;
        }
        case 'rem': {
          const remId = this.requireNonEmptyString(token.remId, `${fieldName}[${index}].remId`);
          const target = await this.plugin.rem.findOne(remId);
          if (!target) {
            throw new Error(`Reference note not found: ${remId}`);
          }
          result.push(...(await this.plugin.richText.rem(remId).value()));
          break;
        }
        case 'image': {
          const url = this.requireHttpUrl(
            this.requireString(token.url, `${fieldName}[${index}].url`),
            `${fieldName}[${index}].url`
          ).toString();
          const width = this.optionalPositiveNumber(token.width, `${fieldName}[${index}].width`);
          const height = this.optionalPositiveNumber(token.height, `${fieldName}[${index}].height`);
          result.push({
            i: 'i',
            url,
            ...(width !== undefined ? { width } : {}),
            ...(height !== undefined ? { height } : {}),
          } as RichTextInterface[number]);
          break;
        }
        case 'link': {
          const url = this.requireHttpUrl(
            this.requireString(token.url, `${fieldName}[${index}].url`),
            `${fieldName}[${index}].url`
          ).toString();
          const text =
            token.value === undefined
              ? url
              : this.requireString(token.value, `${fieldName}[${index}].value`);
          result.push({ i: 'm', text, qId: url } as RichTextInterface[number]);
          break;
        }
        case 'code': {
          const value = this.requireString(token.value, `${fieldName}[${index}].value`);
          const language =
            token.language === undefined
              ? 'text'
              : this.requireString(token.language, `${fieldName}[${index}].language`);
          result.push({ i: 'm', text: value, code: true, language } as RichTextInterface[number]);
          break;
        }
        default:
          throw new Error(
            `Unsupported rich text token type: ${String((token as { type?: unknown }).type)}`
          );
      }
    }
    return result;
  }

  private async parseMarkdownWithIdReferenceTokens(markdown: string): Promise<RichTextInterface> {
    const preparedMarkdown = await this.prepareMarkdownIdReferenceTokens(markdown);
    const richText = await this.plugin.richText.parseFromMarkdown(preparedMarkdown.markdown);
    return await this.replaceMarkdownTokensInRichText(richText, preparedMarkdown);
  }

  private async createSingleRemWithPreparedMarkdown(
    preparedMarkdown: PreparedMarkdown,
    parentId?: string
  ): Promise<{ rem: PluginRem; text: RichTextInterface | undefined }> {
    const rem = await this.plugin.rem.createSingleRemWithMarkdown(
      preparedMarkdown.markdown,
      parentId
    );
    if (!rem) throw new Error('Failed to create Rem');
    const text = await this.applyPreparedMarkdownTokensToRem(rem, preparedMarkdown);
    return { rem, text };
  }

  private requireString(value: unknown, fieldName: string): string {
    if (typeof value !== 'string') {
      throw new Error(`${fieldName} must be a string`);
    }
    return value;
  }

  private requireNonEmptyString(value: unknown, fieldName: string): string {
    const stringValue = this.requireString(value, fieldName);
    if (stringValue.length === 0) {
      throw new Error(`${fieldName} must be a non-empty string`);
    }
    return stringValue;
  }

  private requireBoolean(value: unknown, fieldName: string): boolean {
    if (typeof value !== 'boolean') {
      throw new Error(`${fieldName} must be a boolean`);
    }
    return value;
  }

  private optionalRemClassification(
    value: unknown,
    fieldName: string
  ): RemClassification | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (
      value === 'document' ||
      value === 'dailyDocument' ||
      value === 'concept' ||
      value === 'descriptor' ||
      value === 'portal' ||
      value === 'text'
    ) {
      return value;
    }

    throw new Error(
      `${fieldName} must be one of document, dailyDocument, concept, descriptor, portal, text`
    );
  }

  private optionalStringArray(value: unknown, fieldName: string): string[] {
    if (value === undefined) {
      return [];
    }

    if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string')) {
      throw new Error(`${fieldName} must be an array of strings`);
    }

    return value;
  }

  private normalizeAliasText(value: string): string {
    return value.trim().replace(/\s+/g, ' ');
  }

  private parseAliases(value: unknown, fieldName: string): string[] {
    const aliases = this.optionalStringArray(value, fieldName);
    const uniqueAliases = new Map<string, string>();

    for (const alias of aliases) {
      const normalized = this.normalizeAliasText(alias);
      if (!normalized) {
        throw new Error(`${fieldName} must not contain empty aliases`);
      }
      uniqueAliases.set(normalized, normalized);
    }

    return [...uniqueAliases.values()];
  }

  private rejectOverlappingAliasChanges(addAliases: string[], removeAliases: string[]): void {
    const removeSet = new Set(removeAliases);
    const overlap = addAliases.find((alias) => removeSet.has(alias));
    if (overlap !== undefined) {
      throw new Error(`Alias cannot be both added and removed: ${overlap}`);
    }
  }

  private async addAliasesToRem(
    rem: PluginRem,
    aliases: string[],
    primaryTitle: string
  ): Promise<void> {
    const normalizedPrimaryTitle = this.normalizeAliasText(primaryTitle);
    for (const alias of aliases) {
      if (alias === normalizedPrimaryTitle) continue;
      const aliasRem = await rem.getOrCreateAliasWithText(this.textToRichText(alias));
      if (!aliasRem) {
        throw new Error(`Failed to create alias: ${alias}`);
      }
    }
  }

  private async updateAliasesOnRem(
    rem: PluginRem,
    addAliases: string[],
    removeAliases: string[],
    primaryTitle: string
  ): Promise<void> {
    const existingAliasRems = await rem.getAliases();
    const existingByNormalizedText = new Map<string, PluginRem[]>();

    for (const aliasRem of existingAliasRems) {
      const normalized = this.normalizeAliasText(await this.extractText(aliasRem.text));
      const matches = existingByNormalizedText.get(normalized) ?? [];
      matches.push(aliasRem);
      existingByNormalizedText.set(normalized, matches);
    }

    for (const alias of removeAliases) {
      const matches = existingByNormalizedText.get(alias) ?? [];
      for (const aliasRem of matches) {
        await aliasRem.remove();
      }
      existingByNormalizedText.delete(alias);
    }

    const normalizedPrimaryTitle = this.normalizeAliasText(primaryTitle);
    for (const alias of addAliases) {
      if (alias === normalizedPrimaryTitle || existingByNormalizedText.has(alias)) continue;
      const aliasRem = await rem.getOrCreateAliasWithText(this.textToRichText(alias));
      if (!aliasRem) {
        throw new Error(`Failed to create alias: ${alias}`);
      }
      existingByNormalizedText.set(alias, [aliasRem]);
    }
  }

  private requireHttpUrl(value: string, fieldName: string): URL {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`${fieldName} must be a valid http(s) URL`);
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error(`${fieldName} must be a valid http(s) URL`);
    }
    return url;
  }

  private requireInsertPosition(value: unknown): InsertChildrenPosition {
    if (value === 'first' || value === 'last' || value === 'before' || value === 'after') {
      return value;
    }

    throw new Error('position must be one of first, last, before, after');
  }

  private async addTagRemIdsToRem(rem: PluginRem, tagRemIds: string[]): Promise<void> {
    for (const tagRemId of tagRemIds) {
      await rem.addTag(tagRemId);
    }
  }

  private async requirePropertyChild(tagRem: PluginRem, propertyRemId: string): Promise<PluginRem> {
    const propertyRem = await this.findDirectPropertyChild(tagRem, propertyRemId);
    if (!propertyRem) {
      throw new Error(`Property ${propertyRemId} is not a property child of tag ${tagRem._id}`);
    }
    return propertyRem;
  }

  private parseHighlightPaletteId(
    value: string | number | null | undefined
  ): number | null | undefined {
    if (value === undefined || value === null) return value;
    if (typeof value === 'number') {
      if (!Number.isInteger(value) || value < 0) {
        throw new Error(
          'highlight must be a numeric palette ID (non-negative integer, e.g. 3) or null'
        );
      }
      return value;
    }
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
      // Live SDK hangs when a color-name string (e.g. "Yellow") is stored
      // in the highlight field; reject names before any write.
      throw new Error(
        'highlight must be a numeric palette ID (e.g. 3) or null; color names are not supported'
      );
    }
    return Number(trimmed);
  }

  private withHighlight(
    richText: RichTextInterface,
    highlight: string | number | null
  ): RichTextInterface {
    // RemNote markdown has no highlight syntax (== is card-delimiter syntax),
    // so set/remove the stored highlight field (h) on text elements directly.
    // Reference and other non-text elements are left untouched.
    return richText.map((element) => {
      if (typeof element === 'string') {
        return highlight === null ? element : { i: 'm', text: element, h: highlight };
      }
      if (element && typeof element === 'object' && (element as { i?: unknown }).i === 'm') {
        const next = { ...(element as unknown as Record<string, unknown>) };
        if (highlight === null) {
          delete next.h;
        } else {
          next.h = highlight;
        }
        return next;
      }
      return element;
    }) as RichTextInterface;
  }

  private async requireAliasOfRem(rem: PluginRem, aliasId: string): Promise<void> {
    const aliasRems = await rem.getAliases();
    if (!aliasRems.some((aliasRem) => aliasRem._id === aliasId)) {
      throw new Error(`Alias ${aliasId} is not an alias of rem ${rem._id}`);
    }
  }

  private createAliasReferenceRichText(remId: string, aliasId: string): RichTextInterface {
    // Mirrors the stored shape RemNote uses for alias references
    // (RichTextElementRemInterface with _id = primary Rem, aliasId = alias Rem).
    // The SDK rich-text builder has no alias form, so construct it directly.
    return ['', { i: 'q', _id: remId, aliasId, pin: false }, ''] as unknown as RichTextInterface;
  }

  private async normalizeSetPropertyValue(
    value: unknown
  ): Promise<{ kind: SetPropertyValue['kind']; richText: RichTextInterface | undefined }> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('value must be an object with kind');
    }

    const valueRecord = value as Record<string, unknown>;

    switch (valueRecord.kind) {
      case 'text': {
        const text = this.requireString(valueRecord.text, 'value.text');
        if (valueRecord.literal !== undefined && typeof valueRecord.literal !== 'boolean') {
          throw new Error('value.literal must be a boolean');
        }
        return {
          kind: 'text',
          richText: valueRecord.literal
            ? text.length === 0
              ? []
              : [text]
            : await this.parseMarkdownWithIdReferenceTokens(text),
        };
      }

      case 'rem_reference': {
        const targetRemId = this.requireNonEmptyString(valueRecord.remId, 'value.remId');
        const targetRem = await this.plugin.rem.findOne(targetRemId);
        if (!targetRem) {
          throw new Error(`Reference note not found: ${targetRemId}`);
        }
        if (valueRecord.aliasId !== undefined) {
          const aliasId = this.requireNonEmptyString(valueRecord.aliasId, 'value.aliasId');
          await this.requireAliasOfRem(targetRem, aliasId);
          return {
            kind: 'rem_reference',
            richText: this.createAliasReferenceRichText(targetRemId, aliasId),
          };
        }
        return {
          kind: 'rem_reference',
          richText: await this.createRemReferenceRichText(targetRemId),
        };
      }

      case 'clear':
        // Pass an empty rich-text array, not undefined: live SDK 0.0.46
        // hangs inside setSlotValue when the value is undefined.
        return { kind: 'clear', richText: [] as RichTextInterface };

      default:
        throw new Error('value.kind must be one of text, rem_reference, clear');
    }
  }

  private sdkSupportsDocumentStatus(rem: PluginRem): boolean {
    return (
      typeof rem.isDocument === 'function' &&
      'setIsDocument' in rem &&
      typeof rem.setIsDocument === 'function'
    );
  }

  private async setRemDocumentStatus(rem: PluginRem, isDocument: boolean): Promise<void> {
    if (!this.sdkSupportsDocumentStatus(rem)) {
      throw new Error('Document status updates are unsupported by the current RemNote SDK');
    }

    await rem.setIsDocument(isDocument);
  }

  private async addTagRemIdsToTopLevelRems(
    rems: PluginRem[],
    parentId: string,
    tagRemIds: string[]
  ): Promise<void> {
    if (tagRemIds.length === 0) {
      return;
    }

    for (const rem of rems) {
      const parentOfRem = await this.getParentRem(rem);
      if (
        (!parentId && !parentOfRem) ||
        (parentOfRem && parentOfRem._id === parentId) ||
        (!parentOfRem && parentId === '')
      ) {
        await this.addTagRemIdsToRem(rem, tagRemIds);
      }
    }
  }

  /**
   * Normalize content before passing to create note.
   * Removes all blank lines.
   * This prevents the SDK from creating empty Rem nodes for blank lines,
   * which commonly appear in LLM-generated or user-pasted plain text.
   */
  private normalizeContent(content: string): string {
    return content
      .split('\n')
      .filter((line) => line.trim() !== '')
      .join('\n');
  }

  /**
   * Helper to create Rems from markdown with proper single-line handling.
   * Dummy Root Strategy:
   * Prepend a dummy root and indent all user content.
   * This ensures that the SDK correctly parses structural markdown (esp. headers in first line)
   * even on what was originally the first line.
   */
  private async createRemsFromMarkdown(
    markdown: string,
    parentId: string,
    positionAmongstSiblings?: number
  ): Promise<PluginRem[]> {
    if (!markdown.trim()) {
      return [];
    }

    const preparedMarkdown = await this.prepareMarkdownIdReferenceTokens(markdown);
    return await this.createRemsFromPreparedMarkdown(
      preparedMarkdown,
      parentId,
      positionAmongstSiblings
    );
  }

  private async createRemsFromPreparedMarkdown(
    preparedMarkdown: PreparedMarkdown,
    parentId: string,
    positionAmongstSiblings?: number,
    diagnosticTrace?: DiagnosticTrace
  ): Promise<PluginRem[]> {
    if (!preparedMarkdown.markdown.trim()) {
      this.logDiagnosticTrace(diagnosticTrace, 'markdown_tree:empty');
      return [];
    }

    this.logDiagnosticTrace(diagnosticTrace, 'markdown_tree:start', {
      parentId,
      positionAmongstSiblings,
      markdownLength: preparedMarkdown.markdown.length,
      lineCount: preparedMarkdown.markdown.split('\n').length,
      idReferenceTokenCount: preparedMarkdown.idReferenceTokens.length,
    });

    const indentedMarkdown = preparedMarkdown.markdown
      .split('\n')
      .map((line) => '  ' + line)
      .join('\n');
    const dummyMarkdown = `dummy\n${indentedMarkdown}`;

    // Create the tree with the dummy root.
    // Use the same parentId so the dummy root is created where the content should eventually be.
    this.logDiagnosticTrace(diagnosticTrace, 'create_tree_with_markdown:start', {
      parentId,
      dummyMarkdownLength: dummyMarkdown.length,
    });
    const tree = (await this.plugin.rem.createTreeWithMarkdown(dummyMarkdown, parentId)) || [];
    this.logDiagnosticTrace(diagnosticTrace, 'create_tree_with_markdown:done', {
      treeLength: tree.length,
      dummyRootId: tree[0]?._id,
    });

    if (tree.length === 0) {
      this.logDiagnosticTrace(diagnosticTrace, 'markdown_tree:no_tree');
      return [];
    }

    // The first element is our dummy root.
    const dummyRoot = tree[0];
    this.logDiagnosticTrace(diagnosticTrace, 'dummy_children:start', {
      dummyRootId: dummyRoot._id,
    });
    const directChildren = await dummyRoot.getChildrenRem();
    this.logDiagnosticTrace(diagnosticTrace, 'dummy_children:done', {
      dummyRootId: dummyRoot._id,
      directChildCount: directChildren.length,
      directChildIds: directChildren.map((child) => child._id),
    });

    // Move all direct children to the same parent as the dummy root when a concrete
    // target parent exists. When the dummy root lives at the top level, the SDK should
    // leave promoted children top-level after the dummy root is removed.
    this.logDiagnosticTrace(diagnosticTrace, 'target_parent_lookup:start', { parentId });
    const targetParent = await this.plugin.rem.findOne(parentId);
    this.logDiagnosticTrace(diagnosticTrace, 'target_parent_lookup:done', {
      parentId,
      found: Boolean(targetParent),
    });
    this.logDiagnosticTrace(diagnosticTrace, 'base_position:start', {
      hasTargetParent: Boolean(targetParent),
      requestedPosition: positionAmongstSiblings,
    });
    const basePosition =
      targetParent && positionAmongstSiblings === undefined
        ? (await targetParent.getChildrenRem()).filter((child) => child._id !== dummyRoot._id)
            .length
        : positionAmongstSiblings;
    this.logDiagnosticTrace(diagnosticTrace, 'base_position:done', { basePosition });

    for (const [index, child] of directChildren.entries()) {
      if (targetParent) {
        const targetPosition = basePosition === undefined ? undefined : basePosition + index;
        this.logDiagnosticTrace(diagnosticTrace, 'child_reparent:start', {
          childId: child._id,
          targetParentId: targetParent._id,
          targetPosition,
        });
        await child.setParent(targetParent, targetPosition);
        this.logDiagnosticTrace(diagnosticTrace, 'child_reparent:done', {
          childId: child._id,
          targetParentId: targetParent._id,
          targetPosition,
        });
      }
    }

    // Important: remove the dummy root.
    this.logDiagnosticTrace(diagnosticTrace, 'dummy_remove:start', { dummyRootId: dummyRoot._id });
    await dummyRoot.remove();
    this.logDiagnosticTrace(diagnosticTrace, 'dummy_remove:done', { dummyRootId: dummyRoot._id });

    // Return all created Rems (all descendants in the tree except the dummy root).
    const createdRems = tree.slice(1);
    const refreshedRems: PluginRem[] = [];
    for (const rem of createdRems) {
      this.logDiagnosticTrace(diagnosticTrace, 'id_reference_patch:start', {
        remId: rem._id,
        idReferenceTokenCount: preparedMarkdown.idReferenceTokens.length,
      });
      await this.applyPreparedMarkdownTokensToRem(rem, preparedMarkdown);
      this.logDiagnosticTrace(diagnosticTrace, 'id_reference_patch:done', {
        remId: rem._id,
      });
      refreshedRems.push((await this.plugin.rem.findOne(rem._id)) ?? rem);
    }

    const enhancedRems = await this.applyEnhancedCardChildSyntax(refreshedRems);

    this.logDiagnosticTrace(diagnosticTrace, 'markdown_tree:done', {
      createdRemCount: enhancedRems.length,
      createdRemIds: enhancedRems.map((rem) => rem._id),
    });
    return enhancedRems;
  }

  private async getInsertPosition(params: InsertChildrenParams): Promise<number> {
    if ((params.position === 'before' || params.position === 'after') && !params.siblingRemId) {
      throw new Error(`siblingRemId is required when position is ${params.position}`);
    }

    if ((params.position === 'first' || params.position === 'last') && params.siblingRemId) {
      throw new Error(`siblingRemId must not be provided when position is ${params.position}`);
    }

    const parent = await this.plugin.rem.findOne(params.parentRemId);
    if (!parent) {
      throw new Error(`Parent note not found: ${params.parentRemId}`);
    }

    const children = await parent.getChildrenRem();

    if (params.position === 'first') {
      return 0;
    }

    if (params.position === 'last') {
      return children.length;
    }

    const siblingIndex = children.findIndex((child) => child._id === params.siblingRemId);
    if (siblingIndex === -1) {
      throw new Error(
        `Sibling note not found under parent ${params.parentRemId}: ${params.siblingRemId}`
      );
    }

    return params.position === 'before' ? siblingIndex : siblingIndex + 1;
  }

  private async getMovePosition(
    parent: PluginRem,
    movingRemId: string,
    position: InsertChildrenPosition,
    siblingRemId?: string
  ): Promise<number> {
    if ((position === 'before' || position === 'after') && !siblingRemId) {
      throw new Error(`siblingRemId is required when position is ${position}`);
    }

    if ((position === 'first' || position === 'last') && siblingRemId) {
      throw new Error(`siblingRemId must not be provided when position is ${position}`);
    }

    const allChildren = await parent.getChildrenRem();
    const oldIndex = allChildren.findIndex((child) => child._id === movingRemId);
    const children = allChildren.filter((child) => child._id !== movingRemId);

    let finalIndex: number;
    if (position === 'first') {
      finalIndex = 0;
    } else if (position === 'last') {
      finalIndex = children.length;
    } else {
      const siblingIndex = children.findIndex((child) => child._id === siblingRemId);
      if (siblingIndex === -1) {
        throw new Error(`Sibling note not found under parent ${parent._id}: ${siblingRemId}`);
      }
      finalIndex = position === 'before' ? siblingIndex : siblingIndex + 1;
    }

    // The SDK's setParent position addresses a gap in the *current* sibling
    // list, counted before the moving Rem is removed. Our finalIndex addresses
    // the post-removal list, so a downward same-parent move (oldIndex before
    // finalIndex) must skip the moving Rem's own slot by one. Cross-parent
    // moves (oldIndex === -1) need no adjustment.
    return finalIndex + (oldIndex >= 0 && oldIndex < finalIndex ? 1 : 0);
  }

  private async assertNotMovingUnderDescendant(
    rem: PluginRem,
    newParent: PluginRem
  ): Promise<void> {
    if (rem._id === newParent._id) {
      throw new Error('Cannot move a note under itself');
    }

    let current: PluginRem | undefined = newParent;
    while (current) {
      if (current._id === rem._id) {
        throw new Error('Cannot move a note under one of its descendants');
      }
      current = await this.getParentRem(current);
    }
  }

  /**
   * Remove direct content children without deleting SDK metadata stored in the child collection.
   * Classify every child before mutating so an SDK classification failure aborts safely.
   */
  private async clearDirectContentChildren(rem: PluginRem): Promise<void> {
    const [children, aliases] = await Promise.all([rem.getChildrenRem(), rem.getAliases()]);
    const aliasRemIds = new Set(aliases.map((aliasRem) => aliasRem._id));
    const classifiedChildren = await Promise.all(
      children.map(async (child) => ({
        child,
        isMetadata: await this.isProtectedParentMetadataChild(child, aliasRemIds),
      }))
    );

    for (const { child, isMetadata } of classifiedChildren) {
      if (!isMetadata) await child.remove();
    }
  }

  /**
   * Helper to extract IDs and titles from a list of Rems.
   */
  private async extractRemResults(
    rems: PluginRem[]
  ): Promise<{ remIds: string[]; titles: string[] }> {
    const remIds = rems.map((r) => r._id);
    const titles = await Promise.all(rems.map((r) => this.extractText(r.text)));
    return { remIds, titles };
  }

  /**
   * Read direct parent Rem IDs after a transaction commits using plain IDs
   * (never return PluginRem proxy objects out of plugin.app.transaction).
   */
  private async readParentRemIds(remIds: string[]): Promise<Array<string | null>> {
    return this.mapWithConcurrency(remIds, READ_CHILD_CONCURRENCY, async (remId) => {
      const rem = await this.plugin.rem.findOne(remId);
      if (!rem) return null;
      const rawParent = (rem as unknown as { parent?: string | { _id?: string } | null }).parent;
      if (typeof rawParent === 'string') return rawParent || null;
      if (rawParent && typeof rawParent === 'object' && typeof rawParent._id === 'string') {
        return rawParent._id || null;
      }
      return null;
    });
  }

  /**
   * Create a new note (Rem) in RemNote.
   * Supports both simple note creation and hierarchical markdown import
   * Supports flashcards create through RemNote markdown syntax.
   */
  async createNote(params: CreateNoteParams): Promise<{
    remIds: string[];
    titles: string[];
    rootRemId?: string;
    parentRemIds: Array<string | null>;
  }> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const title =
      params.title === undefined || params.title === null
        ? undefined
        : this.requireString(params.title, 'title');
    const content =
      params.content === undefined || params.content === null
        ? undefined
        : this.requireString(params.content, 'content');
    const parentId =
      params.parentId === undefined || params.parentId === null
        ? this.settings.defaultParentId
        : this.requireString(params.parentId, 'parentId');
    const asDocument =
      params.asDocument === undefined || params.asDocument === null
        ? false
        : this.requireBoolean(params.asDocument, 'asDocument');
    const aliases = this.parseAliases(params.aliases, 'aliases');

    const tagRemIds = [...this.optionalStringArray(params.tagRemIds, 'tagRemIds')];
    if (this.settings.autoTagEnabled && this.settings.autoTagRemId) {
      if (!tagRemIds.includes(this.settings.autoTagRemId)) {
        tagRemIds.push(this.settings.autoTagRemId);
      }
    }

    const remIds: string[] = [];
    const titles: string[] = [];
    const hasContent = content !== undefined;

    if (asDocument && !title) {
      throw new Error('asDocument requires title so the document root is unambiguous');
    }
    if (aliases.length > 0 && !title) {
      throw new Error('aliases requires title so the alias target is unambiguous');
    }

    const preparedTitle = title ? await this.prepareMarkdownIdReferenceTokens(title) : undefined;

    // Scenario 1: title provided
    if (title) {
      let preparedContent: PreparedMarkdown | undefined;
      if (hasContent) {
        const normalizedContent = this.normalizeContent(content);
        if (normalizedContent) {
          preparedContent = await this.prepareMarkdownIdReferenceTokens(normalizedContent);
        }
      }

      const { rootRemId } = await this.runInTransaction(async () => {
        const { rem: titleRem, text: titleRichText } =
          await this.createSingleRemWithPreparedMarkdown(preparedTitle!, parentId);

        if (asDocument) {
          await this.setRemDocumentStatus(titleRem, true);
        }

        await this.addTagRemIdsToRem(titleRem, tagRemIds);
        const primaryTitle = await this.extractText(titleRichText);
        await this.addAliasesToRem(titleRem, aliases, primaryTitle);

        remIds.push(titleRem._id);
        const hasTitleTokens =
          preparedTitle!.idReferenceTokens.length > 0 || preparedTitle!.literalTokens.length > 0;
        titles.push(hasTitleTokens ? primaryTitle || title : title);

        if (hasContent) {
          if (preparedContent) {
            const createdRems = await this.createRemsFromPreparedMarkdown(
              preparedContent,
              titleRem._id
            );
            if (createdRems.length > 0) {
              const results = await this.extractRemResults(createdRems);
              remIds.push(...results.remIds);
              titles.push(...results.titles);
            }
          }
        }

        return { rootRemId: titleRem._id };
      });

      const parentRemIds = await this.readParentRemIds(remIds);

      return { remIds, titles, rootRemId, parentRemIds };
    } else if (hasContent) {
      // Scenario 2: content only
      // Normalize content to collapse consecutive blank lines
      const normalizedContent = this.normalizeContent(content);
      if (!normalizedContent) {
        throw new Error('Content is empty');
      }

      const preparedContent = await this.prepareMarkdownIdReferenceTokens(normalizedContent);
      await this.runInTransaction(async () => {
        const createdRems = await this.createRemsFromPreparedMarkdown(preparedContent, parentId);

        if (!createdRems || createdRems.length === 0) {
          throw new Error('No Rems created from markdown content');
        }

        await this.addTagRemIdsToTopLevelRems(createdRems, parentId, tagRemIds);

        const results = await this.extractRemResults(createdRems);
        remIds.push(...results.remIds);
        titles.push(...results.titles);
      });

      const parentRemIds = await this.readParentRemIds(remIds);
      const expectedTopParent = parentId ? parentId : null;
      const topLevelIds = remIds.filter((_, idx) => parentRemIds[idx] === expectedTopParent);
      const rootRemId = topLevelIds.length === 1 ? topLevelIds[0] : undefined;

      return { remIds, titles, ...(rootRemId ? { rootRemId } : {}), parentRemIds };
    } else {
      throw new Error('create_note requires either title or content');
    }
  }

  /**
   * Append content to today's journal/daily document
   */
  async appendJournal(
    params: AppendJournalParams
  ): Promise<{ remIds: string[]; titles: string[] }> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const content = this.requireString(params.content, 'content');
    const tagRemIds = this.optionalStringArray(params.tagRemIds, 'tagRemIds');

    const today = new Date();
    // Build the content with optional timestamp
    const useTimestamp = params.timestamp ?? this.settings.journalTimestamp;
    const prefix = this.settings.journalPrefix;

    let prefixToCreate = '';
    if (prefix) {
      prefixToCreate += `${prefix} `;
    }
    if (useTimestamp) {
      prefixToCreate += `[${today.toLocaleTimeString()}] `;
    }

    // Normalize and create the tree
    let normalizedContent = this.normalizeContent(content);
    if (!normalizedContent) {
      throw new Error('Journal content is empty');
    }

    const shouldCreateJournalRoot =
      prefixToCreate !== '' && normalizedContent.split('\n').length > 2;
    if (prefixToCreate !== '' && !shouldCreateJournalRoot) {
      // If content is only one or two lines, add prefix to the normalized content directly
      normalizedContent = prefixToCreate + normalizedContent;
    }

    const preparedContent = await this.prepareMarkdownIdReferenceTokens(normalizedContent);

    const dailyDoc = await this.plugin.date.getDailyDoc(today);

    if (!dailyDoc) {
      throw new Error('Failed to access daily document');
    }

    const remIds: string[] = [];
    const titles: string[] = [];
    let parentRemId: string = dailyDoc._id;
    let journalRootRem: PluginRem | undefined;

    return await this.runInTransaction(async () => {
      // If content is > 2 lines of markdown, add all content under a rem with prefix
      if (shouldCreateJournalRoot) {
        const titleRem = await this.plugin.rem.createRem();
        if (titleRem) {
          await titleRem.setText(this.textToRichText(prefixToCreate));
          await titleRem.setParent(dailyDoc);
          journalRootRem = titleRem;

          remIds.push(titleRem._id);
          titles.push(await this.extractText(titleRem.text));
          parentRemId = titleRem._id;
        }
      }

      // Create the tree under daily document or the prefix Rem
      const createdRems = await this.createRemsFromPreparedMarkdown(preparedContent, parentRemId);
      if (tagRemIds.length) {
        if (journalRootRem) {
          await this.addTagRemIdsToRem(journalRootRem, tagRemIds);
        } else {
          await this.addTagRemIdsToTopLevelRems(createdRems, dailyDoc._id, tagRemIds);
        }
      }
      const results = await this.extractRemResults(createdRems);
      remIds.push(...results.remIds);
      titles.push(...results.titles);

      return { remIds, titles };
    });
  }

  /**
   * Search the knowledge base.
   *
   * Results are sorted by remType priority (document/concept > dailyDocument > portal >
   * descriptor > text) with intra-group ordering preserved from RemNote's search API as a proxy
   * for relevance (no score is available from the SDK).
   *
   * Cursor paging uses a short-lived snapshot of up to 1000 ordered Rem IDs. Page rendering is
   * intentionally deferred so content options only apply to the page being returned.
   *
   * The RemNote SDK search API may enforce an opaque hard limit on result count beyond the
   * requested value — this is not controllable from the plugin side.
   */
  async search(params: SearchParams): Promise<SearchResult> {
    const limit = this.getSearchLimit(params.limit);
    const options = this.getSearchContentOptions(params);
    const tagNameCache: TagNameCache = new Map();
    const { snapshot, offset } = params.cursor
      ? this.getSearchSnapshotFromCursor(params.query, params.cursor, params.parentRemId)
      : {
          snapshot: await this.createSearchSnapshot(params.query, params.parentRemId),
          offset: 0,
        };

    return this.renderSearchPage(snapshot, offset, limit, options, tagNameCache);
  }

  /**
   * Search by exact tag Rem ID.
   *
   * Default context mode preserves navigation-friendly ancestor targets and exposes the
   * direct tagged Rems that produced each context result. Tagged mode returns those direct
   * tagged Rems as top-level results with lightweight context metadata.
   */
  async searchByTag(params: SearchByTagParams): Promise<SearchResult> {
    const tagRemId = this.requireString(params.tagRemId, 'tagRemId');
    const tagRem = await this.plugin.rem.findOne(tagRemId);
    if (!tagRem) {
      return { results: [], hasMore: false, truncated: false };
    }

    const options = this.getSearchContentOptions(params);
    const resultMode = this.parseSearchByTagResultMode(params.resultMode);
    const limit = this.getSearchLimit(params.limit);
    const tagNameCache: TagNameCache = new Map();
    const { snapshot, offset } = params.cursor
      ? this.getSearchByTagSnapshotFromCursor(tagRemId, resultMode, params.cursor)
      : { snapshot: await this.createSearchByTagSnapshot(tagRem, tagRemId, resultMode), offset: 0 };

    return this.renderSearchByTagPage(snapshot, offset, limit, options, tagNameCache);
  }

  /**
   * Read a note by its ID.
   *
   * Returns metadata (title, headline, aliases, remType, cardDirection) and optionally
   * rendered markdown content of the child subtree.
   */
  async readNote(params: ReadNoteParams): Promise<ReadNoteResult> {
    const depth = params.depth ?? DEFAULT_DEPTH;
    const contentMode = this.parseContentMode(
      params.contentMode,
      'contentMode for read_note',
      'markdown'
    );
    const childLimit = params.childLimit ?? DEFAULT_CHILD_LIMIT;
    const maxContentLength = params.maxContentLength ?? DEFAULT_READ_MAX_CONTENT_LENGTH;
    const ancestorDepth = this.getAncestorDepth(params.ancestorDepth);
    const view = this.parseResultView(params.view);

    const rem = await this.plugin.rem.findOne(params.remId);

    if (!rem) {
      throw new Error(`Note not found: ${params.remId}`);
    }

    const tagNameCache: TagNameCache = new Map();
    const [
      { title, detail, inlineRefs },
      remType,
      isTable,
      cardDirection,
      aliases,
      aliasDetails,
      tags,
      parentContext,
      ancestorContext,
    ] = await Promise.all([
      this.getTitleAndDetail(rem),
      this.classifyRem(rem),
      view !== 'compact' ? this.getIsTableFlag(rem) : Promise.resolve(false),
      view !== 'compact' && rem.backText
        ? rem.getPracticeDirection().then((direction) => this.mapCardDirection(direction))
        : Promise.resolve(undefined),
      view === 'standard' ? this.getAliases(rem) : Promise.resolve([]),
      view === 'full' ? this.getAliasDetails(rem) : Promise.resolve([]),
      view !== 'compact' ? this.getTags(rem, tagNameCache) : Promise.resolve([]),
      this.getParentContext(rem),
      this.getAncestors(rem, ancestorDepth),
    ]);
    const effectiveAliases = view === 'full' ? aliasDetails.map((alias) => alias.text) : aliases;

    const headline = this.formatHeadline(title, detail, remType);
    const media = params.includeMediaMetadata
      ? this.extractRootMedia(rem).map((record) => record.metadata)
      : undefined;

    // Full views additionally expose card hints, controlled powerup features,
    // and the raw rich-text arrays — the rendered fields cannot represent
    // formatting-level data (e.g. card hint markers), which has made hint
    // bugs invisible to API round-trips.
    const frontCardHint = view === 'full' ? this.getFrontCardHintForRem(rem) : undefined;
    const backCardHint = view === 'full' ? this.getBackCardHintForRem(rem) : undefined;
    const features = view === 'full' ? await this.getControlledRemFeatures(rem) : undefined;
    const rawText = view === 'full' ? ((rem.text ?? []) as unknown[]) : undefined;
    const rawBackText = view === 'full' ? ((rem.backText ?? []) as unknown[]) : undefined;

    let content: string | undefined;
    let contentStructured: StructuredContentNode[] | undefined;
    let contentProperties: ContentProperties | undefined;

    if (contentMode === 'markdown') {
      const renderResult = await this.renderContentMarkdown(
        rem,
        depth,
        childLimit,
        maxContentLength
      );
      // Always include content for markdown mode (even if empty string)
      content = renderResult.content;
      if (view !== 'compact') {
        contentProperties = await this.buildContentProperties(rem, renderResult, depth);
      }
    } else if (contentMode === 'structured') {
      const structuredChildren = await this.renderContentStructured(
        rem,
        depth,
        childLimit,
        tagNameCache,
        view
      );
      if (structuredChildren.length > 0) {
        contentStructured = structuredChildren;
      }
    }

    return {
      remId: rem._id,
      title,
      headline,
      ...(view !== 'compact' && inlineRefs.length > 0 ? { inlineRefs } : {}),
      ...parentContext,
      ...ancestorContext,
      ...(view !== 'compact' && effectiveAliases.length > 0 ? { aliases: effectiveAliases } : {}),
      ...(view === 'full' && aliasDetails.length > 0 ? { aliasDetails } : {}),
      ...(view !== 'compact' && tags.length > 0 ? { tags } : {}),
      remType,
      ...(isTable ? { isTable: true } : {}),
      ...(view !== 'compact' && cardDirection ? { cardDirection } : {}),
      ...(frontCardHint !== undefined ? { frontCardHint } : {}),
      ...(backCardHint !== undefined ? { backCardHint } : {}),
      ...(features ? { features } : {}),
      ...(rawText !== undefined ? { rawText } : {}),
      ...(rawBackText !== undefined ? { rawBackText } : {}),
      ...(content !== undefined ? { content } : {}),
      ...(contentStructured ? { contentStructured } : {}),
      ...(contentProperties ? { contentProperties } : {}),
      ...(media ? { media } : {}),
    };
  }

  /**
   * Read today's daily document (via `getTodaysDoc` when available, else `getDailyDoc`)
   * or a specific calendar date (`YYYY-MM-DD`, which creates the daily document in
   * RemNote if it does not yet exist per SDK `getDailyDoc` semantics).
   */
  async getDailyDoc(params: GetDailyDocParams = {}): Promise<GetDailyDocResult> {
    const formatLocalDate = (value: Date): string => {
      const year = String(value.getFullYear()).padStart(4, '0');
      const month = String(value.getMonth() + 1).padStart(2, '0');
      const day = String(value.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    let targetDate: Date;
    let resolvedDate: string;
    if (params.date === undefined) {
      targetDate = new Date();
      resolvedDate = formatLocalDate(targetDate);
    } else {
      const raw = this.requireString(params.date, 'date').trim();
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
      if (!match) {
        throw new Error(`date must be in YYYY-MM-DD format (got "${raw}")`);
      }
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      // Noon local time avoids DST/UTC midnight boundary shifts.
      const parsed = new Date(year, month - 1, day, 12, 0, 0);
      if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month - 1 ||
        parsed.getDate() !== day
      ) {
        throw new Error(`date is not a valid calendar date: "${raw}"`);
      }
      targetDate = parsed;
      resolvedDate = raw;
    }

    const dateApi = this.plugin.date as unknown as {
      getTodaysDoc?: () => Promise<PluginRem | undefined>;
      getDailyDoc: (date: Date) => Promise<PluginRem | undefined>;
    };
    const dailyDoc =
      params.date === undefined && typeof dateApi.getTodaysDoc === 'function'
        ? await dateApi.getTodaysDoc()
        : await dateApi.getDailyDoc(targetDate);
    if (!dailyDoc) {
      throw new Error(`Daily document not found for date: ${resolvedDate}`);
    }

    const readResult = await this.readNote({
      remId: dailyDoc._id,
      depth: params.depth,
      contentMode: params.contentMode,
      childLimit: params.childLimit,
      maxContentLength: params.maxContentLength,
      ancestorDepth: params.ancestorDepth,
      view: params.view,
      includeMediaMetadata: params.includeMediaMetadata,
    });
    return { date: resolvedDate, ...readResult };
  }

  async getMediaLocator(params: GetMediaLocatorParams): Promise<MediaLocatorResult> {
    const remId = this.requireString(params.remId, 'remId');
    const mediaId = this.requireString(params.mediaId, 'mediaId');
    if (params.field !== 'text' && params.field !== 'backText') {
      throw new Error('field must be either text or backText');
    }

    const rem = await this.plugin.rem.findOne(remId);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    const match = this.extractMediaFromField(remId, params.field, rem[params.field]).find(
      (record) => record.metadata.mediaId === mediaId
    );
    if (!match?.locator) {
      throw new Error(`Stale or missing media ID: ${mediaId}`);
    }

    return {
      ...match.metadata,
      remId,
      source: 'remnote_managed_local',
      localToken: this.getLocalToken(match.locator),
    };
  }

  async listChildren(params: ListChildrenParams): Promise<ListChildrenResult> {
    const parentRemId = this.requireString(params.parentRemId, 'parentRemId');
    const parent = await this.plugin.rem.findOne(parentRemId);

    if (!parent) {
      throw new Error(`Parent note not found: ${parentRemId}`);
    }

    const limit = this.getSearchLimit(params.limit);
    const offset = this.parseListChildrenCursor(parentRemId, params.cursor);
    const view = this.parseResultView(params.view ?? 'compact');
    const ancestorDepth = this.getAncestorDepth(params.ancestorDepth);
    const children = await this.getChildrenConsistent(parent);
    const pageChildren = children.slice(offset, offset + limit);
    const tagNameCache: TagNameCache = new Map();
    const options: SearchContentOptions = {
      contentMode: 'none',
      depth: 0,
      childLimit: 1,
      maxContentLength: DEFAULT_SEARCH_MAX_CONTENT_LENGTH,
      ancestorDepth,
      view,
    };
    const results: SearchResultItem[] = await this.mapWithConcurrency(
      pageChildren,
      READ_CHILD_CONCURRENCY,
      async (child, index) => {
        const built = await this.buildSearchResultItem(
          child,
          offset + index,
          options,
          tagNameCache
        );
        const item: SearchResultItem = { ...built };
        delete (item as { _sourceIndex?: number })._sourceIndex;
        return item;
      }
    );

    const nextOffset = offset + limit;
    const nextCursor = this.createListChildrenCursor(parentRemId, nextOffset, children.length);

    return {
      children: results,
      hasMore: nextCursor !== undefined,
      nextCursor,
      totalChildren: children.length,
    };
  }

  async moveNote(params: MoveNoteParams): Promise<MoveNoteResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const remId = this.requireString(params.remId, 'remId');
    const newParentRemId = this.requireString(params.newParentRemId, 'newParentRemId');
    const position = this.requireInsertPosition(params.position ?? 'last');
    const siblingRemId =
      params.siblingRemId === undefined || params.siblingRemId === null
        ? undefined
        : this.requireString(params.siblingRemId, 'siblingRemId');
    const dryRun = params.dryRun !== false;
    const ancestorDepth = this.getAncestorDepth(params.ancestorDepth);

    const rem = await this.plugin.rem.findOne(remId);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    const newParent = await this.plugin.rem.findOne(newParentRemId);
    if (!newParent) {
      throw new Error(`New parent note not found: ${newParentRemId}`);
    }

    await this.assertNotMovingUnderDescendant(rem, newParent);

    const oldParent = await this.getParentRem(rem);
    if (
      params.expectedOldParentRemId !== undefined &&
      oldParent?._id !== params.expectedOldParentRemId
    ) {
      throw new Error(
        `Current parent does not match expectedOldParentRemId: expected ${params.expectedOldParentRemId}, got ${
          oldParent?._id ?? 'top-level'
        }`
      );
    }

    const positionAmongstSiblings = await this.getMovePosition(
      newParent,
      remId,
      position,
      siblingRemId
    );
    const [{ title }, oldParentContext, newParentContext, ancestorsBefore] = await Promise.all([
      this.getTitleAndDetail(rem),
      oldParent ? this.getParentContext(rem) : Promise.resolve<ParentContext>({}),
      this.getTitleAndDetail(newParent),
      this.getAncestors(rem, ancestorDepth),
    ]);

    if (!dryRun) {
      if ('setParent' in rem && typeof rem.setParent === 'function') {
        await rem.setParent(newParent, positionAmongstSiblings);
      } else {
        throw new Error('RemNote SDK does not expose safe move support for this note');
      }
    }

    const ancestorsAfter = dryRun
      ? await this.getAncestors(newParent, ancestorDepth)
      : await this.getAncestors(rem, ancestorDepth);
    const dryRunAncestorsAfter: AncestorContext =
      dryRun && ancestorDepth > 0
        ? {
            ancestors: [
              {
                remId: newParent._id,
                title: newParentContext.title,
                remType: await this.classifyRem(newParent),
              },
              ...(ancestorsAfter.ancestors ?? []),
            ].slice(0, ancestorDepth),
            ancestorsTruncated:
              (ancestorsAfter.ancestorsTruncated ?? false) ||
              (ancestorsAfter.ancestors?.length ?? 0) >= ancestorDepth,
          }
        : ancestorsAfter;

    return {
      remId,
      title,
      dryRun,
      ...(oldParentContext.parentRemId ? { oldParentRemId: oldParentContext.parentRemId } : {}),
      ...(oldParentContext.parentTitle ? { oldParentTitle: oldParentContext.parentTitle } : {}),
      newParentRemId,
      newParentTitle: newParentContext.title,
      position,
      ...(siblingRemId ? { siblingRemId } : {}),
      ...(ancestorsBefore.ancestors ? { ancestorsBefore: ancestorsBefore.ancestors } : {}),
      ...(ancestorsBefore.ancestorsTruncated ? { ancestorsBeforeTruncated: true } : {}),
      ...(dryRunAncestorsAfter.ancestors ? { ancestorsAfter: dryRunAncestorsAfter.ancestors } : {}),
      ...(dryRunAncestorsAfter.ancestorsTruncated ? { ancestorsAfterTruncated: true } : {}),
    };
  }

  private async countDescendantsForDelete(
    rem: PluginRem
  ): Promise<{ childCount: number; descendantCount: number; truncated: boolean }> {
    const children = await rem.getChildrenRem();
    const childCount = children.length;

    const getDescendants = (rem as unknown as { getDescendants?: () => Promise<PluginRem[]> })
      .getDescendants;
    if (typeof getDescendants === 'function') {
      const descendants = await getDescendants.call(rem);
      const descendantCount = descendants?.length ?? 0;
      return {
        childCount,
        descendantCount: Math.min(descendantCount, DELETE_DESCENDANT_COUNT_LIMIT),
        truncated: descendantCount > DELETE_DESCENDANT_COUNT_LIMIT,
      };
    }

    // Fallback for SDK surfaces without getDescendants(): breadth-first walk.
    let descendantCount = childCount;
    let truncated = false;
    const queue: PluginRem[] = [...children];
    while (queue.length > 0) {
      const current = queue.shift() as PluginRem;
      const grandchildren = await current.getChildrenRem();
      descendantCount += grandchildren.length;
      queue.push(...grandchildren);
      if (descendantCount >= DELETE_DESCENDANT_COUNT_LIMIT) {
        truncated = true;
        break;
      }
    }
    return { childCount, descendantCount, truncated };
  }

  /**
   * Permanently delete a Rem and all of its descendants (no undo, no trash).
   * Dry-run by default: previews report the descendant count; a real deletion
   * of a Rem with descendants additionally requires expectedDescendantCount
   * from the preview. Gated by both acceptWriteOperations and the separate
   * acceptDeleteOperation setting (default off).
   */
  async deleteNote(params: DeleteNoteParams): Promise<DeleteNoteResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }
    if (!this.settings.acceptDeleteOperation) {
      throw new Error('Delete operation is disabled in Automation Bridge settings');
    }

    const remId = this.requireString(params.remId, 'remId');
    const dryRun = params.dryRun !== false;

    const rem = await this.plugin.rem.findOne(remId);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    const [{ title }, parentContext, counts] = await Promise.all([
      this.getTitleAndDetail(rem),
      this.getParentContext(rem),
      this.countDescendantsForDelete(rem),
    ]);

    if (params.expectedTitle !== undefined && params.expectedTitle !== title) {
      throw new Error(
        `Current title does not match expectedTitle: expected "${params.expectedTitle}", got "${title}"`
      );
    }

    const result: DeleteNoteResult = {
      remId,
      title,
      dryRun,
      deleted: false,
      ...(parentContext.parentRemId ? { parentRemId: parentContext.parentRemId } : {}),
      ...(parentContext.parentTitle ? { parentTitle: parentContext.parentTitle } : {}),
      childCount: counts.childCount,
      descendantCount: counts.descendantCount,
      ...(counts.truncated ? { descendantCountTruncated: true } : {}),
    };

    if (dryRun) {
      return result;
    }

    if (counts.descendantCount > 0) {
      if (params.expectedDescendantCount === undefined) {
        throw new Error(
          `This note has ${counts.descendantCount} descendant note(s) that will be deleted too. ` +
            'Run with dryRun first and pass expectedDescendantCount to confirm.'
        );
      }
      if (counts.truncated || params.expectedDescendantCount !== counts.descendantCount) {
        throw new Error(
          `Descendant count does not match expectedDescendantCount: expected ${params.expectedDescendantCount}, got ${counts.descendantCount}${counts.truncated ? '+' : ''}`
        );
      }
    }

    await this.runInTransaction(async () => {
      await rem.remove();
    });

    return { ...result, deleted: true };
  }

  /**
   * Update an existing note
   */
  async updateNote(params: UpdateNoteParams): Promise<{
    titles: string[];
    remIds: string[];
    frontCardHint?: string | null;
    backCardHint?: string | null;
  }> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const remId = this.requireString(params.remId, 'remId');
    const title =
      params.title === undefined || params.title === null
        ? undefined
        : this.requireString(params.title, 'title');
    const addAliases = this.parseAliases(params.addAliases, 'addAliases');
    const removeAliases = this.parseAliases(params.removeAliases, 'removeAliases');
    this.rejectOverlappingAliasChanges(addAliases, removeAliases);
    const mergeFromRemId =
      params.mergeFromRemId === undefined || params.mergeFromRemId === null
        ? undefined
        : this.requireString(params.mergeFromRemId, 'mergeFromRemId');
    const frontCardHint = this.parseOptionalCardHint(params.frontCardHint, 'frontCardHint');
    const backCardHint = this.parseOptionalCardHint(params.backCardHint, 'backCardHint');
    const highlight = this.parseHighlightPaletteId(params.highlight);

    if (title !== undefined && params.richText !== undefined) {
      throw new Error('richText and title cannot be used together');
    }
    if (
      title === undefined &&
      addAliases.length === 0 &&
      removeAliases.length === 0 &&
      params.highlight === undefined &&
      mergeFromRemId === undefined &&
      params.richText === undefined &&
      params.richTextBack === undefined &&
      frontCardHint === undefined &&
      backCardHint === undefined
    ) {
      throw new Error(
        'update_note requires title, addAliases, removeAliases, or highlight (or mergeFromRemId, richText, richTextBack, frontCardHint, backCardHint)'
      );
    }

    const rem = await this.plugin.rem.findOne(remId);

    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    const richText =
      title === undefined ? undefined : await this.parseMarkdownWithIdReferenceTokens(title);
    const tokenRichText =
      params.richText === undefined
        ? undefined
        : await this.buildRichTextFromTokens(params.richText, 'richText');
    const tokenRichTextBack =
      params.richTextBack === undefined
        ? undefined
        : await this.buildRichTextFromTokens(params.richTextBack, 'richTextBack');
    const frontRichText = richText ?? tokenRichText;
    const primaryTitle =
      frontRichText === undefined
        ? (await this.getTitleAndDetail(rem)).title
        : await this.extractText(frontRichText);

    let nextText: RichTextInterface | undefined = frontRichText;
    let nextBackText: RichTextInterface | undefined = tokenRichTextBack;
    let clearBackText = false;

    // Direct card-hint edits: backCardHint lives on the front text
    // (`card-hint-front`); frontCardHint lives as `card-hint-back` on backText
    // for classic cards, inside the answer part for inline ">>" cards, or on
    // the text itself as the creation-time `/hint` / MC fallback.
    // Preserve existing hint elements when replacing text/backText without
    // passing the corresponding hint field explicitly.
    if (backCardHint !== undefined) {
      nextText = this.applyCardHintEdit(
        nextText ?? rem.text ?? [],
        'card-hint-front',
        backCardHint
      );
    } else if (nextText !== undefined) {
      const existingBackCardHint = this.getCardHintField(rem.text, 'card-hint-front');
      if (
        existingBackCardHint !== undefined &&
        this.getCardHintField(nextText, 'card-hint-front') === undefined
      ) {
        nextText = this.setCardHint(nextText, 'card-hint-front', existingBackCardHint);
      }
    }
    if (frontCardHint !== undefined) {
      const effectiveBack = nextBackText ?? rem.backText;
      if (effectiveBack && effectiveBack.length > 0) {
        const editedBack = this.applyCardHintEdit(effectiveBack, 'card-hint-back', frontCardHint);
        if (editedBack.length > 0) {
          nextBackText = editedBack;
          clearBackText = false;
        } else {
          nextBackText = undefined;
          clearBackText = true;
        }
      } else {
        const effectiveText = nextText ?? rem.text ?? [];
        const delimiterIndex = this.getCardDelimiterIndex(effectiveText);
        if (delimiterIndex >= 0) {
          const frontPart = effectiveText.slice(0, delimiterIndex + 1) as RichTextInterface;
          const answerPart = effectiveText.slice(delimiterIndex + 1) as RichTextInterface;
          nextText = [
            ...frontPart,
            ...this.applyCardHintEdit(answerPart, 'card-hint-back', frontCardHint),
          ] as RichTextInterface;
        } else {
          nextText = this.applyCardHintEdit(effectiveText, 'card-hint-back', frontCardHint);
        }
      }
    } else if (
      nextBackText !== undefined &&
      this.getCardHintField(nextBackText, 'card-hint-back') === undefined
    ) {
      const existingFrontCardHint = this.getCardHintField(rem.backText, 'card-hint-back');
      if (existingFrontCardHint !== undefined) {
        nextBackText = this.setCardHint(nextBackText, 'card-hint-back', existingFrontCardHint);
      }
    } else if (nextText !== undefined && (!rem.backText || rem.backText.length === 0)) {
      const oldDelimiterIndex = this.getCardDelimiterIndex(rem.text);
      const existingFrontCardHint =
        oldDelimiterIndex >= 0 && Array.isArray(rem.text)
          ? this.getCardHintField(
              rem.text.slice(oldDelimiterIndex + 1) as RichTextInterface,
              'card-hint-back'
            )
          : this.getCardHintField(rem.text, 'card-hint-back');
      if (existingFrontCardHint !== undefined) {
        const newDelimiterIndex = this.getCardDelimiterIndex(nextText);
        if (newDelimiterIndex >= 0) {
          const frontPart = nextText.slice(0, newDelimiterIndex + 1) as RichTextInterface;
          const answerPart = nextText.slice(newDelimiterIndex + 1) as RichTextInterface;
          if (this.getCardHintField(answerPart, 'card-hint-back') === undefined) {
            nextText = [
              ...frontPart,
              ...this.setCardHint(answerPart, 'card-hint-back', existingFrontCardHint),
            ] as RichTextInterface;
          }
        } else if (this.getCardHintField(nextText, 'card-hint-back') === undefined) {
          nextText = this.setCardHint(nextText, 'card-hint-back', existingFrontCardHint);
        }
      }
    }
    if (highlight !== undefined) {
      const frontForHighlight = nextText ?? rem.text;
      if (frontForHighlight) {
        nextText = this.withHighlight(frontForHighlight, highlight);
      }
      const backForHighlight = nextBackText ?? (clearBackText ? undefined : rem.backText);
      if (backForHighlight) {
        nextBackText = this.withHighlight(backForHighlight, highlight);
        clearBackText = false;
      }
    }

    await this.runInTransaction(async () => {
      if (nextText !== undefined) {
        await rem.setText(nextText);
      }
      if (clearBackText) {
        await rem.setBackText(undefined);
      } else if (nextBackText !== undefined) {
        await rem.setBackText(nextBackText);
      }
      await this.updateAliasesOnRem(rem, addAliases, removeAliases, primaryTitle);
    });

    if (mergeFromRemId !== undefined) {
      if (mergeFromRemId === remId) {
        throw new Error('mergeFromRemId must differ from remId');
      }
      const sourceRem = await this.plugin.rem.findOne(mergeFromRemId);
      if (!sourceRem) {
        throw new Error(`mergeFromRemId not found: ${mergeFromRemId}`);
      }
      try {
        await rem.mergeAndSetAlias(sourceRem._id);
      } catch (error) {
        throw new Error(
          `mergeAndSetAlias failed (target=${remId}, source=${mergeFromRemId}): ${
            this.describeError(error).message
          }`,
          { cause: error }
        );
      }
    }

    if (removeAliases.length > 0) {
      // Some live RemNote builds do not unlink an alias when its Rem is
      // removed via the SDK, even though remove() resolves successfully.
      // Verify after the transaction commits (re-reading aliases inside
      // the transaction can hang live) and fail loudly instead of
      // reporting a removal that did not happen. Additions made in the
      // same call stay committed; only the failed removals are reported.
      const remainingAliasRems = await rem.getAliases();
      const remainingNormalized = new Set<string>();
      for (const aliasRem of remainingAliasRems) {
        remainingNormalized.add(this.normalizeAliasText(await this.extractText(aliasRem.text)));
      }
      const stillPresent = removeAliases.filter((alias) => remainingNormalized.has(alias));
      if (stillPresent.length > 0) {
        throw new Error(
          `Failed to remove alias(es): ${stillPresent.join(', ')} (alias still linked in RemNote after removal)`
        );
      }
    }

    if (frontCardHint !== undefined || backCardHint !== undefined) {
      const refreshed = (await this.plugin.rem.findOne(remId)) ?? rem;
      return {
        titles: [primaryTitle],
        remIds: [remId],
        frontCardHint: this.getFrontCardHintForRem(refreshed) ?? null,
        backCardHint: this.getBackCardHintForRem(refreshed) ?? null,
      };
    }

    return { titles: [primaryTitle], remIds: [remId] };
  }

  async setDocumentStatus(params: SetDocumentStatusParams): Promise<SetDocumentStatusResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const remId = this.requireString(params.remId, 'remId');
    const requestedIsDocument = this.requireBoolean(params.isDocument, 'isDocument');
    const dryRun = params.dryRun !== false;
    const expectedOldRemType = this.optionalRemClassification(
      params.expectedOldRemType,
      'expectedOldRemType'
    );

    const rem = await this.plugin.rem.findOne(remId);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    const sdkSupportsDocumentStatus = this.sdkSupportsDocumentStatus(rem);
    const [{ title }, oldRemType, oldIsDocument, cardDirectionBefore] = await Promise.all([
      this.getTitleAndDetail(rem),
      this.classifyRem(rem),
      rem.isDocument(),
      this.getCardDirection(rem),
    ]);

    if (expectedOldRemType !== undefined && expectedOldRemType !== oldRemType) {
      throw new Error(
        `Expected old remType ${expectedOldRemType}, but current remType is ${oldRemType}`
      );
    }

    const wouldChange = oldIsDocument !== requestedIsDocument;
    const warnings: string[] = [];
    if (rem.type === RemType.CONCEPT) {
      warnings.push(
        'Document status is independent of concept/card status; existing card metadata is preserved.'
      );
    }
    if (!sdkSupportsDocumentStatus) {
      warnings.push('Current RemNote SDK does not expose setIsDocument for this Rem.');
    }

    if (dryRun) {
      const previewRemType = await this.classifyRem(rem, requestedIsDocument);
      return {
        remId,
        title,
        oldRemType,
        newRemType: previewRemType,
        oldIsDocument,
        newIsDocument: requestedIsDocument,
        requestedIsDocument,
        dryRun: true,
        changed: false,
        wouldChange,
        sdkSupportsDocumentStatus,
        ...(warnings.length > 0 ? { warnings } : {}),
        ...(cardDirectionBefore ? { cardDirectionBefore } : {}),
        ...(cardDirectionBefore ? { cardDirectionAfter: cardDirectionBefore } : {}),
      };
    }

    if (!sdkSupportsDocumentStatus) {
      throw new Error('Document status updates are unsupported by the current RemNote SDK');
    }

    if (wouldChange) {
      await this.setRemDocumentStatus(rem, requestedIsDocument);
    }

    const updatedRem = await this.plugin.rem.findOne(remId);
    if (!updatedRem) {
      throw new Error(`Note not found after document status update: ${remId}`);
    }

    const [newRemType, newIsDocument, cardDirectionAfter] = await Promise.all([
      this.classifyRem(updatedRem),
      updatedRem.isDocument(),
      this.getCardDirection(updatedRem),
    ]);

    if (newIsDocument !== requestedIsDocument) {
      throw new Error(
        `Document status update verification failed for ${remId}: expected isDocument=${requestedIsDocument}, got ${newIsDocument}`
      );
    }

    return {
      remId,
      title,
      oldRemType,
      newRemType,
      oldIsDocument,
      newIsDocument,
      requestedIsDocument,
      dryRun: false,
      changed: wouldChange,
      wouldChange,
      sdkSupportsDocumentStatus,
      ...(warnings.length > 0 ? { warnings } : {}),
      ...(cardDirectionBefore ? { cardDirectionBefore } : {}),
      ...(cardDirectionAfter ? { cardDirectionAfter } : {}),
    };
  }

  async insertChildren(
    params: InsertChildrenParams
  ): Promise<{ titles: string[]; remIds: string[] }> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const trace = this.startDiagnosticTrace('insert_children', {
      parentRemId: params.parentRemId,
      position: params.position,
      siblingRemId: params.siblingRemId,
      contentLength: typeof params.content === 'string' ? params.content.length : undefined,
    });

    try {
      this.logDiagnosticTrace(trace, 'validate:start');
      const safeParams: InsertChildrenParams = {
        parentRemId: this.requireString(params.parentRemId, 'parentRemId'),
        content: this.requireString(params.content, 'content'),
        position: this.requireInsertPosition(params.position),
        siblingRemId:
          params.siblingRemId === undefined || params.siblingRemId === null
            ? undefined
            : this.requireString(params.siblingRemId, 'siblingRemId'),
      };
      this.logDiagnosticTrace(trace, 'validate:done');

      this.logDiagnosticTrace(trace, 'get_insert_position:start', {
        parentRemId: safeParams.parentRemId,
        position: safeParams.position,
        siblingRemId: safeParams.siblingRemId,
      });
      const positionAmongstSiblings = await this.getInsertPosition(safeParams);
      this.logDiagnosticTrace(trace, 'get_insert_position:done', { positionAmongstSiblings });

      const normalizedContent = this.normalizeContent(safeParams.content);
      this.logDiagnosticTrace(trace, 'normalize:done', {
        normalizedLength: normalizedContent.length,
        normalizedLineCount: normalizedContent ? normalizedContent.split('\n').length : 0,
      });

      if (!normalizedContent) {
        this.logDiagnosticTrace(trace, 'done:empty_content');
        return { titles: [], remIds: [] };
      }

      this.logDiagnosticTrace(trace, 'prepare_id_references:start');
      const preparedContent = await this.prepareMarkdownIdReferenceTokens(normalizedContent);
      this.logDiagnosticTrace(trace, 'prepare_id_references:done', {
        idReferenceTokenCount: preparedContent.idReferenceTokens.length,
        preparedLength: preparedContent.markdown.length,
      });

      this.logDiagnosticTrace(trace, 'transaction:start');
      const result = await this.runInTransaction(async () => {
        this.logDiagnosticTrace(trace, 'transaction:entered');
        const createdRems = await this.createRemsFromPreparedMarkdown(
          preparedContent,
          safeParams.parentRemId,
          positionAmongstSiblings,
          trace
        );
        this.logDiagnosticTrace(trace, 'transaction:created_rems', {
          createdRemCount: createdRems.length,
        });

        if (createdRems.length === 0) {
          this.logDiagnosticTrace(trace, 'transaction:callback_done', {
            createdRemCount: createdRems.length,
            resultRemCount: 0,
          });
          return { titles: [], remIds: [] };
        }

        this.logDiagnosticTrace(trace, 'extract_results:start', {
          createdRemCount: createdRems.length,
        });
        const extractedResult = await this.extractRemResults(createdRems);
        this.logDiagnosticTrace(trace, 'extract_results:done', {
          remIds: extractedResult.remIds,
          titleCount: extractedResult.titles.length,
        });
        this.logDiagnosticTrace(trace, 'transaction:callback_done', {
          createdRemCount: createdRems.length,
          resultRemCount: extractedResult.remIds.length,
        });
        return extractedResult;
      });
      this.logDiagnosticTrace(trace, 'transaction:done', {
        remIds: result.remIds,
        titleCount: result.titles.length,
      });

      if (result.remIds.length === 0) {
        this.logDiagnosticTrace(trace, 'done:no_created_rems');
        return { titles: [], remIds: [] };
      }

      this.logDiagnosticTrace(trace, 'done', {
        remIds: result.remIds,
        titleCount: result.titles.length,
      });
      return result;
    } catch (error) {
      this.logDiagnosticTrace(trace, 'error', this.describeError(error));
      throw error;
    }
  }

  async replaceChildren(
    params: ReplaceChildrenParams
  ): Promise<{ titles: string[]; remIds: string[] }> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    if (!this.settings.acceptReplaceOperation) {
      throw new Error('Replace operation is disabled in Automation Bridge settings');
    }

    const parentRemId = this.requireString(params.parentRemId, 'parentRemId');
    const content = this.requireString(params.content, 'content');
    const normalizedContent = this.normalizeContent(content);

    const rem = await this.plugin.rem.findOne(parentRemId);

    if (!rem) {
      throw new Error(`Parent note not found: ${parentRemId}`);
    }

    const preparedContent = normalizedContent
      ? await this.prepareMarkdownIdReferenceTokens(normalizedContent)
      : undefined;

    return await this.runInTransaction(async () => {
      await this.clearDirectContentChildren(rem);
      if (preparedContent) {
        const createdRems = await this.createRemsFromPreparedMarkdown(preparedContent, rem._id);

        if (createdRems.length > 0) {
          return await this.extractRemResults(createdRems);
        }
      }

      return { titles: [], remIds: [] };
    });
  }

  /**
   * Map built-in powerup Rem IDs to their powerup codes. `addTag()` does not
   * apply a powerup (it silently fails to persist powerup tags), so tag writes
   * targeting a built-in powerup Rem must route through addPowerup instead.
   */
  private async getBuiltInPowerupCodeByRemId(): Promise<Map<string, string>> {
    if (this.builtInPowerupCodeByRemId) {
      return this.builtInPowerupCodeByRemId;
    }
    const byRemId = new Map<string, string>();
    const powerupNamespace = (
      this.plugin as unknown as {
        powerup?: {
          getPowerupByCode?: (code: string) => Promise<{ _id: string } | null | undefined>;
        };
      }
    ).powerup;
    if (powerupNamespace && typeof powerupNamespace.getPowerupByCode === 'function') {
      await Promise.all(
        Object.values(BuiltInPowerupCodes).map(async (code) => {
          try {
            const powerupRem = await powerupNamespace.getPowerupByCode!(code);
            if (powerupRem?._id) {
              byRemId.set(powerupRem._id, code);
            }
          } catch {
            // Some BuiltInPowerupCodes enum values may not resolve to a
            // powerup Rem in a given knowledge base or SDK build; skip them
            // instead of rejecting the whole lookup.
          }
        })
      );
    }
    if (byRemId.size > 0) {
      this.builtInPowerupCodeByRemId = byRemId;
    }
    return byRemId;
  }

  /**
   * Resolve the powerup code for a tag Rem ID, or undefined for a regular tag.
   * Throws for powerup Rems whose code cannot be resolved (custom powerups),
   * where addTag would silently not persist.
   */
  private async resolvePowerupCodeForTagRem(tagRemId: string): Promise<string | undefined> {
    const tagRem = await this.plugin.rem.findOne(tagRemId);
    if (!tagRem) {
      return undefined;
    }
    const isPowerup = (tagRem as unknown as { isPowerup?: () => Promise<boolean> }).isPowerup;
    const powerup = typeof isPowerup === 'function' ? await isPowerup.call(tagRem) : false;
    if (!powerup) {
      return undefined;
    }
    const byRemId = await this.getBuiltInPowerupCodeByRemId();
    const code = byRemId.get(tagRemId);
    if (!code) {
      throw new Error(
        `Tag Rem ${tagRemId} is a custom powerup; its powerup code cannot be resolved by the bridge. ` +
          'Use remnote_set_rem_features for built-in powerups (Extra Card Detail, Todo, Code, Multiple Choice).'
      );
    }
    return code;
  }

  async updateTags(params: UpdateTagsParams): Promise<{ titles: string[]; remIds: string[] }> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const remId = this.requireString(params.remId, 'remId');
    const addTagRemIds = this.optionalStringArray(params.addTagRemIds, 'addTagRemIds');
    const removeTagRemIds = this.optionalStringArray(params.removeTagRemIds, 'removeTagRemIds');

    if (!addTagRemIds.length && !removeTagRemIds.length) {
      throw new Error('update_tags requires addTagRemIds or removeTagRemIds');
    }

    const rem = await this.plugin.rem.findOne(remId);

    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    for (const tagRemId of addTagRemIds) {
      const powerupCode = await this.resolvePowerupCodeForTagRem(tagRemId);
      if (powerupCode) {
        await rem.addPowerup(powerupCode);
      } else {
        await rem.addTag(tagRemId);
      }
    }

    for (const tagRemId of removeTagRemIds) {
      const powerupCode = await this.resolvePowerupCodeForTagRem(tagRemId);
      if (powerupCode) {
        await rem.removePowerup(powerupCode);
      } else {
        await rem.removeTag(tagRemId);
      }
    }

    return { titles: [], remIds: [remId] };
  }

  /**
   * Set controlled powerup/quote/list features on a Rem: Extra Card Detail,
   * Todo status, Code language, quote/list-item flags, and applied template.
   * Only fields present in params are touched; at least one is required.
   * Returns the full post-write feature readback.
   */
  async setRemFeatures(params: SetRemFeaturesParams): Promise<SetRemFeaturesResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const remId = this.requireString(params.remId, 'remId');
    const hasFeatureField =
      params.isExtraCardDetail !== undefined ||
      params.todoStatus !== undefined ||
      params.codeLanguage !== undefined ||
      params.isQuote !== undefined ||
      params.isListItem !== undefined ||
      params.templateRemId !== undefined ||
      params.multipleChoice !== undefined ||
      params.isCardItem !== undefined ||
      params.multipleChoiceCorrectAnswer !== undefined;
    if (!hasFeatureField) {
      throw new Error(
        'set_rem_features requires at least one of isExtraCardDetail, todoStatus, codeLanguage, isQuote, isListItem, templateRemId, multipleChoice, isCardItem, multipleChoiceCorrectAnswer'
      );
    }

    const rem = await this.plugin.rem.findOne(remId);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    if (params.isExtraCardDetail !== undefined) {
      if (params.isExtraCardDetail) {
        await rem.addPowerup(BuiltInPowerupCodes.ExtraCardDetail);
      } else {
        await rem.removePowerup(BuiltInPowerupCodes.ExtraCardDetail);
      }
    }

    if (params.todoStatus !== undefined) {
      if (params.todoStatus === 'clear') {
        await rem.removePowerup(BuiltInPowerupCodes.Todo);
      } else if (params.todoStatus === 'todo' || params.todoStatus === 'finished') {
        await rem.addPowerup(BuiltInPowerupCodes.Todo);
        await rem.setPowerupProperty(BuiltInPowerupCodes.Todo, 'Status', [
          params.todoStatus === 'finished' ? 'Finished' : 'Todo',
        ]);
      } else {
        throw new Error('todoStatus must be one of todo, finished, clear');
      }
    }

    if (params.codeLanguage !== undefined) {
      if (params.codeLanguage === null) {
        await rem.removePowerup(BuiltInPowerupCodes.Code);
      } else {
        const language = this.requireString(params.codeLanguage, 'codeLanguage');
        await rem.addPowerup(BuiltInPowerupCodes.Code);
        await rem.setPowerupProperty(BuiltInPowerupCodes.Code, 'Language', [language]);
      }
    }

    if (params.isQuote !== undefined) {
      await rem.setIsQuote(this.requireBoolean(params.isQuote, 'isQuote'));
    }

    if (params.isListItem !== undefined) {
      await rem.setIsListItem(this.requireBoolean(params.isListItem, 'isListItem'));
    }

    if (params.templateRemId !== undefined) {
      if (params.templateRemId === null) {
        await rem.removePowerup(BuiltInPowerupCodes.AppliedTemplates);
      } else {
        const templateRemId = this.requireString(params.templateRemId, 'templateRemId');
        const template = await this.plugin.rem.findOne(templateRemId);
        if (!template) {
          throw new Error(`Template note not found: ${templateRemId}`);
        }
        await rem.addPowerup(BuiltInPowerupCodes.AppliedTemplates);
        await rem.setPowerupProperty(
          BuiltInPowerupCodes.AppliedTemplates,
          'Templates',
          await this.plugin.richText.rem(template).value()
        );
      }
    }

    if (params.multipleChoice !== undefined) {
      if (params.multipleChoice) {
        await rem.addPowerup(BuiltInPowerupCodes.MultipleChoice);
      } else {
        await rem.removePowerup(BuiltInPowerupCodes.MultipleChoice);
      }
    }

    if (params.isCardItem !== undefined) {
      const setIsCardItem = (rem as unknown as Record<string, unknown>).setIsCardItem;
      if (typeof setIsCardItem !== 'function') {
        throw new Error('Current RemNote SDK does not expose setIsCardItem for this Rem.');
      }
      await (setIsCardItem as (value: boolean) => Promise<void>).call(
        rem,
        this.requireBoolean(params.isCardItem, 'isCardItem')
      );
    }

    let multipleChoiceCorrectNote: string | undefined;
    if (params.multipleChoiceCorrectAnswer !== undefined) {
      const requested = this.requireBoolean(
        params.multipleChoiceCorrectAnswer,
        'multipleChoiceCorrectAnswer'
      );
      // RemNote stores the correct-option flag as an internal Rem attribute
      // (setIsMultipleChoiceCorrectAnswerCardItem in the app). SDK 0.0.46
      // exposes no plugin API for it; call the setter if a future SDK adds
      // it, otherwise report honestly. RemNote treats the first option
      // (index 0) as correct when no option is flagged, and shuffles
      // options in practice, so placing the correct option first works.
      const setter = (rem as unknown as Record<string, unknown>)
        .setIsMultipleChoiceCorrectAnswerCardItem;
      if (typeof setter === 'function') {
        await (setter as (value: boolean) => Promise<void>).call(rem, requested);
      } else {
        multipleChoiceCorrectNote = requested
          ? 'RemNote plugin SDK does not expose a multiple-choice correct-answer setter; correctness was not flagged explicitly. RemNote treats the first option (index 0) as correct when no option is flagged, and shuffles options in practice — place the correct option first, or mark it in RemNote via the option menu ("Correct Answer").'
          : 'RemNote plugin SDK does not expose a multiple-choice correct-answer setter; this Rem was not explicitly unmarked. Mark correct/incorrect in RemNote via the option menu ("Correct Answer" / "Incorrect Answer").';
      }
    }

    return {
      remId,
      ...(await this.getControlledRemFeatures(rem)),
      ...(multipleChoiceCorrectNote ? { multipleChoiceCorrectNote } : {}),
    };
  }

  /**
   * Create a portal (or manage Rem inclusion in an existing portal) without
   * changing the included Rems' hierarchy. `read` also works with writes
   * disabled.
   */
  async managePortal(params: ManagePortalParams): Promise<ManagePortalResult> {
    const operation = params.operation;
    if (
      operation !== 'create' &&
      operation !== 'add' &&
      operation !== 'remove' &&
      operation !== 'read'
    ) {
      throw new Error('operation must be one of create, add, remove, read');
    }
    if (!this.settings.acceptWriteOperations && operation !== 'read') {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    let portal: PluginRem | null | undefined;
    if (operation === 'create') {
      portal = await this.plugin.rem.createPortal();
      if (!portal) throw new Error('Failed to create portal');
      try {
        if (params.title !== undefined) {
          await portal.setText(
            await this.parseMarkdownWithIdReferenceTokens(this.requireString(params.title, 'title'))
          );
        }
        if (params.parentRemId) {
          const parent = await this.plugin.rem.findOne(
            this.requireNonEmptyString(params.parentRemId, 'parentRemId')
          );
          if (!parent) {
            throw new Error(`Parent note not found: ${params.parentRemId}`);
          }
          await portal.setParent(parent);
        }
      } catch (error) {
        await portal.remove();
        throw error;
      }
    } else {
      const portalRemId = this.requireString(params.portalRemId, 'portalRemId');
      portal = await this.plugin.rem.findOne(portalRemId);
      if (!portal || portal.type !== RemType.PORTAL) {
        throw new Error(`Portal not found: ${portalRemId}`);
      }
    }

    if (operation === 'add' || operation === 'remove') {
      const remId = this.requireString(params.remId, 'remId');
      const rem = await this.plugin.rem.findOne(remId);
      if (!rem) throw new Error(`Note not found: ${remId}`);
      if (operation === 'add') await rem.addToPortal(portal);
      else await rem.removeFromPortal(portal);
    }

    const included = await portal.getPortalDirectlyIncludedRem();
    const includeList = Array.isArray(included) ? included : [];
    const getPortalType = (portal as unknown as { getPortalType?: () => Promise<unknown> })
      .getPortalType;
    const portalType =
      typeof getPortalType === 'function'
        ? String((await getPortalType.call(portal)) ?? 'portal')
        : 'portal';
    return {
      portalRemId: portal._id,
      portalType,
      includedRems: await Promise.all(
        includeList.map(async (rem) => ({
          remId: rem._id,
          title: (await this.getTitleAndDetail(rem)).title,
        }))
      ),
    };
  }

  private normalizePropertyTypeLabel(value: unknown): string {
    if (value === undefined || value === null) return 'text';
    const label = String(value).trim().toLowerCase();
    if (!label || label === '0' || label === 'implicit_text') return 'text';
    return label;
  }

  private normalizeRequestedColumnType(raw: unknown): string {
    if (raw === undefined || raw === null) return 'text';
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new Error('column type must be a non-empty string');
    }
    const normalized = raw
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    const aliases: Record<string, string> = {
      text: 'text',
      implicit_text: 'text',
      number: 'number',
      checkbox: 'checkbox',
      date: 'date',
      single_select: 'single_select',
      singleselect: 'single_select',
      select: 'single_select',
      multi_select: 'multi_select',
      multiselect: 'multi_select',
      created_at: 'created_at',
      createdat: 'created_at',
      last_updated: 'last_updated',
      lastupdated: 'last_updated',
      image: 'image',
      url: 'url',
      definition: 'definition',
    };
    const canonical = aliases[normalized];
    if (!canonical) {
      throw new Error(
        `Unsupported column type: ${raw}. Supported types: text, number, checkbox, date, single_select, multi_select, created_at, last_updated, image, url, definition`
      );
    }
    return canonical;
  }

  /**
   * Apply a requested column type when the RemNote SDK exposes a setter.
   * SDK 0.0.46 only exposes getPropertyType(); if a future SDK adds
   * setPropertyType/setFieldType on Rem objects we call it and verify via
   * readback. Returns false when no setter is available.
   */
  private async tryApplyPropertyType(property: PluginRem, type: string): Promise<boolean> {
    const record = property as unknown as Record<string, unknown>;
    for (const methodName of ['setPropertyType', 'setFieldType']) {
      const setter = record[methodName];
      if (typeof setter === 'function') {
        await (setter as (value: string) => Promise<void>).call(property, type);
        return true;
      }
    }
    return false;
  }

  /**
   * Create an Advanced Table: a tag Rem, the table Rem, and property
   * children. Requested column types are validated and applied when the
   * RemNote SDK exposes a setter; otherwise `typeApplied` is false and
   * `typeNote` explains that RemNote assigns the actual property type via
   * its UI (SDK 0.0.46 exposes no property-type setter).
   */
  async createTable(params: CreateTableParams): Promise<CreateTableResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const title = this.requireString(params.title, 'title');
    if (!Array.isArray(params.columns) || params.columns.length === 0) {
      throw new Error('columns must contain at least one property definition');
    }
    const validatedColumns = params.columns.map((definition) => {
      if (!definition || typeof definition !== 'object') {
        throw new Error('each column definition must be an object with a name');
      }
      const name = this.requireString(definition.name, 'column name');
      if (!name.trim()) {
        throw new Error('column name must be a non-empty string');
      }
      const requestedType = this.normalizeRequestedColumnType(definition.type);
      return { name, requestedType };
    });
    const parent = params.parentRemId
      ? await this.plugin.rem.findOne(this.requireNonEmptyString(params.parentRemId, 'parentRemId'))
      : undefined;
    if (params.parentRemId && !parent) {
      throw new Error(`Parent note not found: ${params.parentRemId}`);
    }

    const tag = await this.plugin.rem.createRem();
    if (!tag) throw new Error('Failed to create table tag');
    let table: PluginRem | undefined;
    try {
      await tag.setText(await this.parseMarkdownWithIdReferenceTokens(title));
      if (parent) await tag.setParent(parent);
      table = await this.plugin.rem.createTable(tag);
      if (!table) throw new Error('Failed to create table');
      if (parent) await table.setParent(parent);
      const columns: CreateTableResult['columns'] = [];
      for (const definition of validatedColumns) {
        const { name, requestedType } = definition;
        const property = await this.plugin.rem.createRem();
        if (!property) throw new Error(`Failed to create table property: ${name}`);
        await property.setText([name]);
        await property.setIsProperty(true);
        await property.setParent(tag);
        let actualType = this.normalizePropertyTypeLabel(await property.getPropertyType());
        let typeNote: string | undefined;
        if (actualType !== requestedType) {
          const setterApplied = await this.tryApplyPropertyType(property, requestedType);
          if (setterApplied) {
            actualType = this.normalizePropertyTypeLabel(await property.getPropertyType());
          }
          if (actualType !== requestedType) {
            typeNote = setterApplied
              ? `Requested column type ${requestedType} could not be verified after applying (actual ${actualType}).`
              : "RemNote plugin SDK does not expose a property-type setter; requested type was not applied. Set the column type in RemNote's table UI.";
          }
        }
        columns.push({
          propertyId: property._id,
          name,
          requestedType,
          actualType,
          typeApplied: actualType === requestedType,
          ...(typeNote ? { typeNote } : {}),
        });
      }
      // The tag Rem is the canonical table Rem: it owns the property
      // columns and rows are tagged with it (read_table/create_table_row
      // resolve tables by this ID). The portal Rem returned by
      // plugin.rem.createTable(tag) is the visual table view.
      return { tableRemId: tag._id, tablePortalRemId: table._id, title, columns };
    } catch (error) {
      if (table) {
        await table.remove().catch(() => undefined);
      }
      await tag.remove();
      throw error;
    }
  }

  /**
   * Create a native RemNote multiple-choice card atomically: creates the
   * question Rem, option children with the correct option first (SDK 0.0.46
   * has no correct-answer setter; RemNote treats index 0 as correct by
   * default and shuffles options in practice), per-option Extra Card Detail
   * rationales, and an optional Extra Card Detail explanation child under the
   * question. Validates every input before creating any Rem, reuses
   * `setRemFeatures` for all powerup/card-item writes, and removes every Rem
   * created so far if any step fails.
   *
   * Optional `frontCardHint` writes `card-hint-back` onto `questionRem.text`
   * (verified in live RemNote practice UI: renders as a lightbulb hint pill
   * on both front and answered views). `backCardHint` is intentionally omitted
   * because native MC cards are forward-only and never render `card-hint-front`.
   */
  async createMultipleChoice(
    params: CreateMultipleChoiceParams
  ): Promise<CreateMultipleChoiceResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const requireTrimmed = (value: unknown, fieldName: string): string => {
      const trimmed = this.requireNonEmptyString(value, fieldName).trim();
      if (!trimmed) {
        throw new Error(`${fieldName} must be a non-empty string`);
      }
      return trimmed;
    };

    const question = requireTrimmed(params.question, 'question');
    if (!Array.isArray(params.options) || params.options.length < 2) {
      throw new Error('options must contain at least 2 entries');
    }

    const validatedOptions: Array<{ text: string; rationale?: string }> = [];
    const seenOptionTexts = new Map<string, number>();
    for (let i = 0; i < params.options.length; i += 1) {
      const option = params.options[i];
      if (!option || typeof option !== 'object' || Array.isArray(option)) {
        throw new Error(`options[${i}] must be an object with a non-empty text string`);
      }
      const text = requireTrimmed(option.text, `options[${i}].text`);
      const existingIndex = seenOptionTexts.get(text);
      if (existingIndex !== undefined) {
        throw new Error(
          `Duplicate option text "${text}" at options[${existingIndex}] and options[${i}]`
        );
      }
      seenOptionTexts.set(text, i);

      let rationale: string | undefined;
      if (option.rationale !== undefined) {
        rationale = requireTrimmed(option.rationale, `options[${i}].rationale`);
      }
      validatedOptions.push({ text, ...(rationale !== undefined ? { rationale } : {}) });
    }

    let correctIndex = -1;
    if (typeof params.correctOption === 'number') {
      if (
        !Number.isInteger(params.correctOption) ||
        params.correctOption < 0 ||
        params.correctOption >= validatedOptions.length
      ) {
        throw new Error(
          `correctOption index ${params.correctOption} is out of range (expected integer 0..${validatedOptions.length - 1})`
        );
      }
      correctIndex = params.correctOption;
    } else if (typeof params.correctOption === 'string') {
      const target = requireTrimmed(params.correctOption, 'correctOption');
      const matches: number[] = [];
      for (let i = 0; i < validatedOptions.length; i += 1) {
        if (validatedOptions[i].text === target) {
          matches.push(i);
        }
      }
      if (matches.length === 1) {
        correctIndex = matches[0];
      } else if (matches.length === 0 && /^\d+$/.test(target)) {
        const parsedIndex = Number.parseInt(target, 10);
        if (
          !Number.isSafeInteger(parsedIndex) ||
          parsedIndex < 0 ||
          parsedIndex >= validatedOptions.length
        ) {
          throw new Error(
            `correctOption index "${target}" is out of range (expected integer 0..${validatedOptions.length - 1})`
          );
        }
        correctIndex = parsedIndex;
      } else {
        throw new Error(
          `correctOption "${target}" must match exactly one option text (found ${matches.length})`
        );
      }
    } else {
      throw new Error('correctOption must be an integer option index or an exact option text');
    }

    const explanation =
      params.explanation === undefined
        ? undefined
        : requireTrimmed(params.explanation, 'explanation');

    const frontCardHint =
      params.frontCardHint === undefined
        ? undefined
        : requireTrimmed(params.frontCardHint, 'frontCardHint');

    const tagRemIds: string[] = [];
    if (params.tagRemIds !== undefined) {
      if (!Array.isArray(params.tagRemIds)) {
        throw new Error('tagRemIds must be an array of non-empty strings');
      }
      const seenTags = new Set<string>();
      for (let i = 0; i < params.tagRemIds.length; i += 1) {
        const tagRemId = requireTrimmed(params.tagRemIds[i], `tagRemIds[${i}]`);
        if (!seenTags.has(tagRemId)) {
          seenTags.add(tagRemId);
          tagRemIds.push(tagRemId);
        }
      }
      for (const tagRemId of tagRemIds) {
        const tagRem = await this.plugin.rem.findOne(tagRemId);
        if (!tagRem) {
          throw new Error(`Tag not found: ${tagRemId}`);
        }
      }
    }

    const parent = params.parentRemId
      ? await this.plugin.rem.findOne(this.requireNonEmptyString(params.parentRemId, 'parentRemId'))
      : undefined;
    if (params.parentRemId && !parent) {
      throw new Error(`Parent note not found: ${params.parentRemId}`);
    }

    // Place the correct option at index 0 while preserving distractor order.
    const reorderedOptions = [
      validatedOptions[correctIndex],
      ...validatedOptions.filter((_, idx) => idx !== correctIndex),
    ];

    const createdRems: PluginRem[] = [];
    try {
      const questionRem = await this.plugin.rem.createRem();
      if (!questionRem) throw new Error('Failed to create multiple-choice question Rem');
      createdRems.push(questionRem);
      const parsedQuestionRichText = await this.parseMarkdownWithIdReferenceTokens(question);
      const questionRichText =
        frontCardHint === undefined
          ? parsedQuestionRichText
          : this.applyCardHintEdit(parsedQuestionRichText, 'card-hint-back', frontCardHint);
      await questionRem.setText(questionRichText);
      if (parent) {
        await questionRem.setParent(parent);
      }
      await this.setRemFeatures({ remId: questionRem._id, multipleChoice: true });
      if (tagRemIds.length > 0) {
        await this.updateTags({ remId: questionRem._id, addTagRemIds: tagRemIds });
      }

      const optionRemIds: string[] = [];
      for (let i = 0; i < reorderedOptions.length; i += 1) {
        const option = reorderedOptions[i];
        const optionRem = await this.plugin.rem.createRem();
        if (!optionRem) {
          throw new Error(`Failed to create multiple-choice option Rem: ${option.text}`);
        }
        createdRems.push(optionRem);
        await optionRem.setText(await this.parseMarkdownWithIdReferenceTokens(option.text));
        await optionRem.setParent(questionRem, i);
        await this.setRemFeatures({ remId: optionRem._id, isCardItem: true });
        optionRemIds.push(optionRem._id);

        if (option.rationale !== undefined) {
          const rationaleRem = await this.plugin.rem.createRem();
          if (!rationaleRem) {
            throw new Error(`Failed to create rationale Rem for option: ${option.text}`);
          }
          createdRems.push(rationaleRem);
          await rationaleRem.setText(
            await this.parseMarkdownWithIdReferenceTokens(option.rationale)
          );
          await rationaleRem.setParent(optionRem, 0);
          await this.setRemFeatures({ remId: rationaleRem._id, isExtraCardDetail: true });
        }
      }

      if (explanation !== undefined) {
        const explanationRem = await this.plugin.rem.createRem();
        if (!explanationRem) {
          throw new Error('Failed to create multiple-choice explanation Rem');
        }
        createdRems.push(explanationRem);
        await explanationRem.setText(await this.parseMarkdownWithIdReferenceTokens(explanation));
        await explanationRem.setParent(questionRem, reorderedOptions.length);
        await this.setRemFeatures({ remId: explanationRem._id, isExtraCardDetail: true });
      }

      const title = await this.extractText(questionRichText);
      return {
        questionRemId: questionRem._id,
        title,
        optionRemIds,
        correctOptionId: optionRemIds[0],
        correctOptionText: reorderedOptions[0].text,
        ...(tagRemIds.length > 0 ? { tagRemIds } : {}),
        ...(frontCardHint !== undefined ? { frontCardHint } : {}),
      };
    } catch (error) {
      for (const created of [...createdRems].reverse()) {
        await created.remove().catch(() => undefined);
      }
      throw error;
    }
  }

  /**
   * Create a row for an Advanced Table: a Rem tagged with the table, with
   * optional initial tag property values. Property IDs are validated against
   * the table's property children before writing.
   */
  async createTableRow(params: CreateTableRowParams): Promise<CreateTableRowResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const tableRemId = this.requireString(params.tableRemId, 'tableRemId');
    const table = await this.plugin.rem.findOne(tableRemId);
    if (!table) throw new Error(`Table not found: ${tableRemId}`);
    const isTable = await this.getIsTableFlag(table);
    const title = this.requireString(params.title, 'title');
    const values = params.values ?? {};
    const valueEntries = Object.entries(values);

    // Validate supplied property IDs directly in O(k) via findOne + parent/isProperty
    // instead of scanning all child Rems on large tables (e.g. thousands of rows).
    if (valueEntries.length > 0) {
      const checks = await this.mapWithConcurrency(
        valueEntries,
        READ_CHILD_CONCURRENCY,
        async ([propertyId]) => ({
          propertyId,
          propertyRem: await this.findDirectPropertyChild(table, propertyId),
        })
      );
      for (const check of checks) {
        if (!check.propertyRem) {
          throw new Error(
            `Property ${check.propertyId} is not a property child of table ${tableRemId}`
          );
        }
      }
    } else if (!isTable) {
      const properties = await this.getTablePropertyChildren(table);
      if (properties.length === 0) {
        throw new Error(`Table not found: ${tableRemId}`);
      }
    }

    const parent = params.parentRemId
      ? await this.plugin.rem.findOne(this.requireNonEmptyString(params.parentRemId, 'parentRemId'))
      : undefined;
    if (params.parentRemId && !parent) {
      throw new Error(`Parent note not found: ${params.parentRemId}`);
    }

    // Normalize all values concurrently before creating the row so invalid values
    // never leave a short-lived Rem behind and multi-reference rows stay fast.
    const normalizedEntries = await this.mapWithConcurrency(
      valueEntries,
      READ_CHILD_CONCURRENCY,
      async ([propertyId, value]) => ({
        propertyId,
        normalized: await this.normalizeSetPropertyValue(value),
      })
    );

    const row = await this.plugin.rem.createRem();
    if (!row) throw new Error('Failed to create table row');
    try {
      await row.setText(await this.parseMarkdownWithIdReferenceTokens(title));
      if (parent) await row.setParent(parent);
      await row.addTag(tableRemId);
      const propertyIds: string[] = [];
      for (const entry of normalizedEntries) {
        await row.setTagPropertyValue(entry.propertyId, entry.normalized.richText);
        propertyIds.push(entry.propertyId);
      }
      return { remId: row._id, tableRemId, title, propertyIds };
    } catch (error) {
      await row.remove();
      throw error;
    }
  }

  /**
   * Create a RemNote-managed external link Rem (URL Rem with an optional link
   * title), optionally nested under a parent. Only http(s) URLs are accepted.
   */
  async createLinkRem(params: CreateLinkRemParams): Promise<CreateLinkRemResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const url = this.requireHttpUrl(this.requireString(params.url, 'url'), 'url').toString();
    const parent = params.parentRemId
      ? await this.plugin.rem.findOne(this.requireNonEmptyString(params.parentRemId, 'parentRemId'))
      : undefined;
    if (params.parentRemId && !parent) {
      throw new Error(`Parent note not found: ${params.parentRemId}`);
    }
    const rem = await this.plugin.rem.createLinkRem(url, false);
    if (!rem) throw new Error('Failed to create external link Rem');
    if (params.title !== undefined) {
      const title = this.requireString(params.title, 'title');
      if (title) {
        await rem.setText([title]);
        await rem.setPowerupProperty(BuiltInPowerupCodes.Link, 'Title', [title]);
      }
    }
    if (parent) await rem.setParent(parent);
    const refreshed = (await this.plugin.rem.findOne(rem._id)) ?? rem;
    return {
      remId: rem._id,
      title: (await this.getTitleAndDetail(refreshed)).title,
      url,
    };
  }

  private remHasCardData(rem: PluginRem): boolean {
    if (rem.backText && rem.backText.length > 0) {
      return true;
    }
    const parts: unknown[] = [...((rem.text ?? []) as unknown[])];
    return parts.some(
      (part) =>
        Boolean(part) &&
        typeof part === 'object' &&
        ('cId' in (part as Record<string, unknown>) ||
          'blocks' in (part as Record<string, unknown>))
    );
  }

  private sizeImageElements(
    richText: RichTextInterface,
    width: number,
    height?: number
  ): { richText: RichTextInterface; resized: Array<{ width: number; height?: number }> } {
    const resized: Array<{ width: number; height?: number }> = [];
    const next = richText.map((element) => {
      if (!element || typeof element !== 'object') return element;
      const record = element as Record<string, unknown>;
      if (record.i !== 'i') return element;
      const copy: Record<string, unknown> = { ...record, width };
      let resolvedHeight: number | undefined;
      if (height !== undefined) {
        copy.height = height;
        resolvedHeight = height;
      } else if (
        typeof record.width === 'number' &&
        record.width > 0 &&
        typeof record.height === 'number' &&
        record.height > 0
      ) {
        resolvedHeight = (record.height * width) / record.width;
        copy.height = resolvedHeight;
      } else {
        delete copy.height;
      }
      delete copy.percent;
      resized.push({
        width,
        ...(resolvedHeight !== undefined ? { height: resolvedHeight } : {}),
      });
      return copy;
    }) as RichTextInterface;
    return { richText: next, resized };
  }

  private async getDescendantsInDocumentOrder(rem: PluginRem): Promise<PluginRem[]> {
    const getDescendants = (rem as unknown as { getDescendants?: () => Promise<PluginRem[]> })
      .getDescendants;
    if (typeof getDescendants === 'function') {
      const descendants = await getDescendants.call(rem);
      return Array.isArray(descendants) ? descendants : [];
    }
    const result: PluginRem[] = [];
    const visit = async (parent: PluginRem): Promise<void> => {
      const children = await parent.getChildrenRem();
      for (const child of children) {
        result.push(child);
        await visit(child);
      }
    };
    await visit(rem);
    return result;
  }

  /**
   * Replace a non-card Rem's text with validated raw rich-text elements
   * (multi-line plain strings and formatted text elements with bold, italic,
   * underline, code, highlight, text colour, super/subscript, http(s) link
   * via `url`, and inline link via `qId` accepting an http(s) URL or an
   * existing target Rem ID). Refuses Rems holding flashcard data (backText,
   * cloze, occlusion).
   */
  async setRichText(params: SetRichTextParams): Promise<SetRichTextResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }
    const remId = this.requireString(params.remId, 'remId');
    const rem = await this.plugin.rem.findOne(remId);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }
    if (this.remHasCardData(rem)) {
      throw new Error(
        'Refused: rem holds flashcard data (back text, cloze, or occlusion); set_rich_text would rewrite card content.'
      );
    }
    if (!Array.isArray(params.richText) || params.richText.length === 0) {
      throw new Error('richText must be a non-empty array of strings or raw text elements');
    }

    const allowedKeys = new Set([
      'i',
      'text',
      'b',
      'l',
      'u',
      'code',
      'sup',
      'sub',
      'h',
      'tc',
      'url',
      'qId',
      'language',
    ]);
    const normalized: RichTextInterface = [];
    for (const [index, element] of params.richText.entries()) {
      if (typeof element === 'string') {
        normalized.push(element);
        continue;
      }
      if (!element || typeof element !== 'object' || Array.isArray(element)) {
        throw new Error(`richText[${index}] must be a string or a raw text element object`);
      }
      const record = element as unknown as Record<string, unknown>;
      if (record.i !== 'm') {
        throw new Error(`richText[${index}].i must be 'm' (only text elements are accepted)`);
      }
      if (typeof record.text !== 'string') {
        throw new Error(`richText[${index}].text must be a string`);
      }
      for (const key of Object.keys(record)) {
        if (!allowedKeys.has(key)) {
          throw new Error(`richText[${index}] has unsupported field: ${key}`);
        }
      }
      for (const flag of ['b', 'l', 'u', 'code', 'sup', 'sub']) {
        if (record[flag] !== undefined && typeof record[flag] !== 'boolean') {
          throw new Error(`richText[${index}].${flag} must be a boolean`);
        }
      }
      for (const colorField of ['h', 'tc']) {
        const value = record[colorField];
        if (value !== undefined && typeof value !== 'string' && typeof value !== 'number') {
          throw new Error(`richText[${index}].${colorField} must be a string or number`);
        }
      }
      if (record.url !== undefined && record.qId !== undefined) {
        throw new Error(`richText[${index}] cannot specify both url and qId`);
      }
      if (record.url !== undefined) {
        this.requireHttpUrl(
          this.requireString(record.url, `richText[${index}].url`),
          `richText[${index}].url`
        );
      }
      if (record.qId !== undefined) {
        const qId = this.requireNonEmptyString(record.qId, `richText[${index}].qId`);
        if (qId.includes(':')) {
          this.requireHttpUrl(qId, `richText[${index}].qId`);
        } else {
          const target = await this.plugin.rem.findOne(qId);
          if (!target) {
            throw new Error(`Reference note not found: ${qId}`);
          }
        }
      }
      if (record.language !== undefined && typeof record.language !== 'string') {
        throw new Error(`richText[${index}].language must be a string`);
      }
      normalized.push({ ...record } as unknown as RichTextInterface[number]);
    }

    await rem.setText(normalized);
    const refreshed = (await this.plugin.rem.findOne(remId)) ?? rem;
    return {
      remId,
      title: (await this.getTitleAndDetail(refreshed)).title,
      elementCount: normalized.length,
    };
  }

  /**
   * Set image display geometry. `scope: "rem"` resizes images in one Rem's
   * text or backText field; `scope: "descendants"` assigns widths in document
   * order to descendants whose first text image has no width yet, skipping
   * card-data Rems. Non-image rich-text elements are preserved untouched.
   */
  async setImageSize(params: SetImageSizeParams): Promise<SetImageSizeResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }
    const remId = this.requireString(params.remId, 'remId');
    const scope = params.scope ?? 'rem';
    if (scope !== 'rem' && scope !== 'descendants') {
      throw new Error('scope must be one of rem, descendants');
    }
    const rem = await this.plugin.rem.findOne(remId);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    if (scope === 'descendants') {
      if (params.width !== undefined || params.height !== undefined || params.field !== undefined) {
        throw new Error(
          'scope "descendants" accepts widths only; do not pass field, width, or height'
        );
      }
      if (!Array.isArray(params.widths) || params.widths.length === 0) {
        throw new Error(
          'widths must be a non-empty array of positive numbers for scope "descendants"'
        );
      }
      const remaining = params.widths.map((value, index) => {
        const parsed = this.optionalPositiveNumber(value, `widths[${index}]`);
        if (parsed === undefined) {
          throw new Error(`widths[${index}] must be a positive number`);
        }
        return parsed;
      });
      const descendants = await this.getDescendantsInDocumentOrder(rem);
      const items: SetImageSizeItem[] = [];
      let widthCursor = 0;
      for (const descendant of descendants) {
        if (widthCursor >= remaining.length) break;
        if (this.remHasCardData(descendant)) continue;
        const text = (descendant.text ?? []) as RichTextInterface;
        const firstImage = text.find(
          (el) => el && typeof el === 'object' && (el as { i?: unknown }).i === 'i'
        ) as { width?: unknown } | undefined;
        if (!firstImage || (typeof firstImage.width === 'number' && firstImage.width > 0)) {
          continue;
        }
        const width = remaining[widthCursor++];
        const { richText, resized } = this.sizeImageElements(text, width);
        if (resized.length === 0) continue;
        await descendant.setText(richText);
        items.push({ remId: descendant._id, ...resized[0] });
      }
      return { remId, scope, imagesResized: items.length, items };
    }

    if (params.widths !== undefined) {
      throw new Error('widths is only valid with scope "descendants"');
    }
    const field = params.field ?? 'text';
    if (field !== 'text' && field !== 'backText') {
      throw new Error('field must be either text or backText');
    }
    const width = this.optionalPositiveNumber(params.width, 'width');
    if (width === undefined) {
      throw new Error('width must be a positive number');
    }
    const height = this.optionalPositiveNumber(params.height, 'height');
    const fieldText = (rem[field] ?? []) as RichTextInterface;
    const { richText, resized } = this.sizeImageElements(fieldText, width, height);
    if (resized.length === 0) {
      return { remId, scope, imagesResized: 0, items: [] };
    }
    if (field === 'text') {
      await rem.setText(richText);
    } else {
      await rem.setBackText(richText);
    }
    return {
      remId,
      scope,
      imagesResized: resized.length,
      items: resized.map((item) => ({ remId, ...item })),
    };
  }

  /** Set or clear a Rem's heading font size (H1/H2/H3, or null to clear). */
  async setFontSize(params: SetFontSizeParams): Promise<SetFontSizeResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }
    const remId = this.requireString(params.remId, 'remId');
    const size = params.size;
    if (size !== null && size !== 'H1' && size !== 'H2' && size !== 'H3') {
      throw new Error('size must be one of H1, H2, H3, or null');
    }
    const rem = await this.plugin.rem.findOne(remId);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }
    const setFontSize = (
      rem as unknown as {
        setFontSize?: (fontSize: 'H1' | 'H2' | 'H3' | undefined) => Promise<void>;
      }
    ).setFontSize;
    if (typeof setFontSize !== 'function') {
      throw new Error('Font size updates are unsupported by the current RemNote SDK');
    }
    await setFontSize.call(rem, size ?? undefined);
    const getFontSize = (
      rem as unknown as { getFontSize?: () => Promise<'H1' | 'H2' | 'H3' | undefined> }
    ).getFontSize;
    const actual =
      typeof getFontSize === 'function' ? ((await getFontSize.call(rem)) ?? null) : size;
    return {
      remId,
      title: (await this.getTitleAndDetail(rem)).title,
      fontSize: actual,
    };
  }

  /** Add an existing Rem (e.g. a PDF) as a source of another Rem. */
  async addSource(params: AddSourceParams): Promise<AddSourceResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }
    const remId = this.requireString(params.remId, 'remId');
    const sourceRemId = this.requireString(params.sourceRemId, 'sourceRemId');
    if (remId === sourceRemId) {
      throw new Error('Cannot add a note as its own source');
    }
    const [rem, sourceRem] = await Promise.all([
      this.plugin.rem.findOne(remId),
      this.plugin.rem.findOne(sourceRemId),
    ]);
    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }
    if (!sourceRem) {
      throw new Error(`Source note not found: ${sourceRemId}`);
    }
    await rem.addSource(sourceRem);
    const getSources = (rem as unknown as { getSources?: () => Promise<PluginRem[]> }).getSources;
    const sourceRems = typeof getSources === 'function' ? await getSources.call(rem) : [];
    const sources = await Promise.all(
      (Array.isArray(sourceRems) ? sourceRems : []).map(async (source) => ({
        remId: source._id,
        title: (await this.getTitleAndDetail(source)).title,
      }))
    );
    return { remId, sourceRemId, sources };
  }

  private summarizeQueryCard(
    rawCard: unknown,
    fallbackRemId: string
  ): { info: QueryCardsCardInfo; history: QueryCardsHistoryEntry[] | null } {
    const card = (rawCard ?? {}) as {
      _id?: string;
      remId?: string;
      type?: unknown;
      createdAt?: number;
      lastRepetitionTime?: number;
      nextRepetitionTime?: number;
      timesWrongInRow?: number;
      repetitionHistory?: Array<{
        date?: number;
        score?: number;
        responseTime?: number;
        scheduled?: number;
        isCram?: boolean;
      }>;
    };
    const events = Array.isArray(card.repetitionHistory) ? card.repetitionHistory : undefined;
    const ratedScores = new Set([0, 0.5, 1, 1.5]);
    const knownScores = new Set([0, 0.5, 1, 1.5, 0.01, 2, 3, 4, 5]);
    const rated = (events ?? []).filter(
      (event) => typeof event.score === 'number' && ratedScores.has(event.score)
    );
    const incomplete =
      events === undefined ||
      events.some((event) => typeof event.score !== 'number' || !knownScores.has(event.score));
    const inferredNew =
      !events &&
      Boolean(card.createdAt) &&
      card.createdAt === card.nextRepetitionTime &&
      !card.lastRepetitionTime &&
      !card.timesWrongInRow;
    const reviewed: boolean | null =
      rated.length > 0
        ? true
        : inferredNew
          ? false
          : incomplete || card.lastRepetitionTime
            ? null
            : false;
    const type =
      typeof card.type === 'string'
        ? card.type
        : card.type && typeof card.type === 'object' && 'clozeId' in card.type
          ? `cloze:${String((card.type as { clozeId?: unknown }).clozeId)}`
          : 'unknown';
    const info: QueryCardsCardInfo = {
      cardId: card._id ?? '',
      remId: card.remId ?? fallbackRemId,
      type,
      ...(card.createdAt !== undefined ? { createdAt: card.createdAt } : {}),
      ...(card.lastRepetitionTime !== undefined
        ? { lastRepetitionTime: card.lastRepetitionTime }
        : {}),
      ...(card.nextRepetitionTime !== undefined
        ? { nextRepetitionTime: card.nextRepetitionTime }
        : {}),
      ...(card.timesWrongInRow !== undefined ? { timesWrongInRow: card.timesWrongInRow } : {}),
      reviewed,
      repetitions: events === undefined ? null : rated.length,
      historyIncomplete: incomplete,
    };
    const history = events
      ? events.map((event) => ({
          ...(event.date !== undefined ? { date: event.date } : {}),
          ...(event.score !== undefined ? { score: event.score } : {}),
          ...(event.scheduled !== undefined ? { scheduled: event.scheduled } : {}),
          ...(event.responseTime !== undefined ? { responseTime: event.responseTime } : {}),
          ...(event.isCram !== undefined ? { isCram: event.isCram } : {}),
        }))
      : null;
    return { info, history };
  }

  private computeQueryCardsStudyState(
    cards: QueryCardsCardInfo[]
  ): QueryCardsStudyState | undefined {
    if (cards.length === 0) return undefined;
    const statuses = cards.map((card) => card.reviewed);
    if (statuses.includes(null)) return 'unknown';
    if (statuses.every(Boolean)) return 'reviewed';
    if (statuses.some(Boolean)) return 'mixed';
    return 'new';
  }

  private async getQueryCardsMarks(rem: PluginRem, tags: TagInfo[]): Promise<QueryCardsMarks> {
    const record = rem as unknown as Record<string, unknown>;
    const hasPowerup = async (code: BuiltInPowerupCodes): Promise<boolean> =>
      typeof record.hasPowerup === 'function' ? Boolean(await rem.hasPowerup(code)) : false;
    const [isCardItem, extraCardDetail, disabled, autoSort, multipleChoice, typeAnswer, listItem] =
      await Promise.all([
        typeof record.isCardItem === 'function' ? rem.isCardItem() : Promise.resolve(false),
        hasPowerup(BuiltInPowerupCodes.ExtraCardDetail),
        hasPowerup(BuiltInPowerupCodes.DisableCards),
        hasPowerup(BuiltInPowerupCodes.AutoSort),
        hasPowerup(BuiltInPowerupCodes.MultipleChoice),
        hasPowerup(BuiltInPowerupCodes.TypeInAnswer),
        typeof record.isListItem === 'function' ? rem.isListItem() : Promise.resolve(false),
      ]);
    return {
      isCardItem,
      extraCardDetail,
      legacyExtraCardDetail: tags.some(
        (tag) => tag.name.trim().toLowerCase() === 'extra card detail'
      ),
      disabled,
      autoSort,
      listItem,
      multipleChoice,
      typeAnswer,
    };
  }

  private matchesQueryCardsMark(mark: QueryCardsMark, marks: QueryCardsMarks): boolean {
    switch (mark) {
      case 'extra':
        return marks.extraCardDetail;
      case 'legacy':
        return marks.legacyExtraCardDetail;
      case 'answer':
        return marks.isCardItem;
      case 'disabled':
        return marks.disabled;
      case 'multipleChoice':
        return marks.multipleChoice;
      case 'typeAnswer':
        return marks.typeAnswer;
      case 'list':
        return marks.listItem;
      case 'autoSort':
        return marks.autoSort;
      default:
        return false;
    }
  }

  private async collectQueryCardsCandidates(
    rootRemId: string | undefined,
    tagRemId: string | undefined,
    scope: QueryCardsScope
  ): Promise<PluginRem[]> {
    if (tagRemId !== undefined) {
      const tagRem = await this.plugin.rem.findOne(tagRemId);
      if (!tagRem) {
        throw new Error(`Tag not found: ${tagRemId}`);
      }
      const taggedRem = (tagRem as unknown as { taggedRem?: () => Promise<PluginRem[]> }).taggedRem;
      if (typeof taggedRem !== 'function') return [];
      const rows = await taggedRem.call(tagRem);
      return Array.isArray(rows) ? rows : [];
    }
    if (rootRemId === undefined) {
      throw new Error('query_cards requires rootRemId or tagRemId');
    }
    const root = await this.plugin.rem.findOne(rootRemId);
    if (!root) {
      throw new Error(`Note not found: ${rootRemId}`);
    }
    if (scope === 'self') return [root];
    if (scope === 'children') {
      return await this.getChildrenConsistent(root);
    }
    const result: PluginRem[] = [];
    const visit = async (rem: PluginRem): Promise<void> => {
      result.push(rem);
      const children = await this.getChildrenConsistent(rem);
      for (const child of children) {
        await visit(child);
      }
    };
    await visit(root);
    return result;
  }

  /**
   * Inspect flashcard progress and Rem card markers under a root Rem (or
   * directly tagged Rems of a tag): card IDs, types, repetition history
   * (optionally), due/last/wrong timestamps, study state
   * (reviewed/new/mixed/unknown), real-vs-legacy Extra Card Detail marks, and
   * field selection with cursor paging. Read-only; never grades cards.
   */
  async queryCards(params: QueryCardsParams): Promise<QueryCardsResult> {
    const limit = params.limit ?? 50;
    if (!Number.isInteger(limit) || limit < 1 || limit > 150) {
      throw new Error('limit must be an integer between 1 and 150');
    }
    if (params.cursor !== undefined) {
      if (
        params.rootRemId !== undefined ||
        params.tagRemId !== undefined ||
        params.scope !== undefined ||
        params.study !== undefined ||
        params.mark !== undefined ||
        params.contains !== undefined ||
        params.fields !== undefined
      ) {
        throw new Error('When cursor is provided, pass only cursor and optional limit');
      }
      this.pruneExpiredSearchSnapshots();
      const parsed = this.parseQueryCardsCursor(params.cursor);
      const snapshot = this.queryCardsSnapshots.get(parsed.snapshotId);
      if (!snapshot) {
        throw new Error('Query cards cursor expired or not found; rerun query_cards');
      }
      snapshot.lastAccessedAt = Date.now();
      const { page, nextOffset } = this.sliceQueryCardsPage(snapshot.entries, parsed.offset, limit);
      const nextCursor =
        nextOffset < snapshot.entries.length
          ? this.createQueryCardsCursor(snapshot, nextOffset)
          : undefined;
      return {
        results: page,
        hasMore: nextCursor !== undefined,
        ...(nextCursor ? { nextCursor } : {}),
        scanned: snapshot.scanned,
        totalResults: snapshot.entries.length,
      };
    }

    if ((params.rootRemId === undefined) === (params.tagRemId === undefined)) {
      throw new Error('query_cards requires exactly one of rootRemId or tagRemId');
    }
    const rootRemId =
      params.rootRemId === undefined
        ? undefined
        : this.requireNonEmptyString(params.rootRemId, 'rootRemId');
    const tagRemId =
      params.tagRemId === undefined
        ? undefined
        : this.requireNonEmptyString(params.tagRemId, 'tagRemId');
    const scope = params.scope ?? 'tree';
    if (!QUERY_CARDS_SCOPE_VALUES.includes(scope)) {
      throw new Error('scope must be one of tree, children, self');
    }
    if (params.study !== undefined && !QUERY_CARDS_STUDY_VALUES.includes(params.study)) {
      throw new Error('study must be one of reviewed, new, mixed, unknown');
    }
    if (params.mark !== undefined && !QUERY_CARDS_MARK_VALUES.includes(params.mark)) {
      throw new Error(
        'mark must be one of extra, legacy, answer, disabled, multipleChoice, typeAnswer, list, autoSort'
      );
    }
    if (params.contains !== undefined && typeof params.contains !== 'string') {
      throw new Error('contains must be a string');
    }
    const fields = params.fields ?? QUERY_CARDS_DEFAULT_FIELDS;
    if (!Array.isArray(fields) || fields.length === 0) {
      throw new Error('fields must be a non-empty array');
    }
    for (const field of fields) {
      if (!QUERY_CARDS_FIELD_VALUES.includes(field)) {
        throw new Error(`Unsupported field: ${String(field)}`);
      }
    }
    const fieldSet = new Set<QueryCardsField>(fields);
    const studyFilter = params.study;
    const markFilter = params.mark;
    const contains = params.contains;
    const needsTitleDetail =
      fieldSet.has('title') ||
      fieldSet.has('headline') ||
      fieldSet.has('back') ||
      contains !== undefined;
    const needsCards =
      fieldSet.has('cards') ||
      fieldSet.has('history') ||
      fieldSet.has('study') ||
      studyFilter !== undefined;
    const needsTags = fieldSet.has('tags') || markFilter !== undefined;
    const needsMarks = fieldSet.has('marks') || markFilter !== undefined;
    const needsHeadline = fieldSet.has('headline');
    const needsRemType = fieldSet.has('remType') || needsHeadline;

    const tagNameCache: TagNameCache = new Map();
    const candidates = await this.collectQueryCardsCandidates(rootRemId, tagRemId, scope);
    const results: QueryCardsResultItem[] = [];

    for (const rem of candidates) {
      const titleDetail = needsTitleDetail ? await this.getTitleAndDetail(rem) : undefined;
      if (
        contains !== undefined &&
        !(titleDetail?.title ?? '').toLowerCase().includes(contains.toLowerCase())
      ) {
        continue;
      }

      let cards: QueryCardsCardInfo[] | undefined;
      let history: QueryCardsResultItem['history'];
      let study: QueryCardsStudyState | undefined;
      if (needsCards) {
        const getCards = (rem as unknown as { getCards?: () => Promise<unknown[]> }).getCards;
        const rawCards = typeof getCards === 'function' ? await getCards.call(rem) : [];
        const summaries = (Array.isArray(rawCards) ? rawCards : []).map((card) =>
          this.summarizeQueryCard(card, rem._id)
        );
        cards = summaries.map((summary) => summary.info);
        study = this.computeQueryCardsStudyState(cards);
        if (fieldSet.has('history')) {
          history = summaries.map((summary) => ({
            cardId: summary.info.cardId,
            repetitionHistory: summary.history,
          }));
        }
      }

      if (studyFilter !== undefined && study !== studyFilter) {
        continue;
      }

      let tags: TagInfo[] | undefined;
      if (needsTags) {
        tags = await this.getTags(rem, tagNameCache);
      }
      let marks: QueryCardsMarks | undefined;
      if (needsMarks) {
        marks = await this.getQueryCardsMarks(rem, tags ?? []);
        if (markFilter !== undefined && !this.matchesQueryCardsMark(markFilter, marks)) {
          continue;
        }
      }

      let remType: RemClassification | undefined;
      if (needsRemType) {
        remType = await this.classifyRem(rem);
      }

      const item: QueryCardsResultItem = { remId: rem._id };
      if (fieldSet.has('title') && titleDetail) {
        item.title = titleDetail.title;
      }
      if (needsHeadline && titleDetail && remType) {
        item.headline = this.formatHeadline(titleDetail.title, titleDetail.detail, remType);
      }
      if (fieldSet.has('back') && titleDetail?.detail) {
        item.back = titleDetail.detail;
      }
      if (fieldSet.has('cardDirection')) {
        const cardDirection = rem.backText
          ? this.mapCardDirection(await rem.getPracticeDirection())
          : undefined;
        if (cardDirection) item.cardDirection = cardDirection;
      }
      if (fieldSet.has('study') && study !== undefined) {
        item.study = study;
      }
      if (fieldSet.has('cards') && cards !== undefined) {
        item.cards = cards;
      }
      if (history !== undefined) {
        item.history = history;
      }
      if (fieldSet.has('marks') && marks !== undefined) {
        item.marks = marks;
      }
      if (fieldSet.has('tags') && tags !== undefined) {
        item.tags = tags;
      }
      if (fieldSet.has('path')) {
        const path: string[] = [];
        const seen = new Set<string>([rem._id]);
        let current = await this.getParentRem(rem);
        while (current && !seen.has(current._id) && path.length < 50) {
          seen.add(current._id);
          path.unshift((await this.getTitleAndDetail(current)).title);
          current = await this.getParentRem(current);
        }
        item.path = path;
      }
      if (fieldSet.has('document')) {
        item.document = await rem.isDocument();
      }
      if (fieldSet.has('remType') && remType !== undefined) {
        item.remType = remType;
      }
      results.push(item);
    }

    const now = Date.now();
    const { page, nextOffset } = this.sliceQueryCardsPage(results, 0, limit);
    let nextCursor: string | undefined;
    if (nextOffset < results.length) {
      const snapshot: QueryCardsSnapshot = {
        id: this.createSearchSnapshotId(),
        entries: results,
        scanned: candidates.length,
        createdAt: now,
        lastAccessedAt: now,
      };
      this.pruneExpiredSearchSnapshots();
      this.queryCardsSnapshots.set(snapshot.id, snapshot);
      this.enforceSearchSnapshotLimit();
      nextCursor = this.createQueryCardsCursor(snapshot, nextOffset);
    }
    return {
      results: page,
      hasMore: nextCursor !== undefined,
      ...(nextCursor ? { nextCursor } : {}),
      scanned: candidates.length,
      totalResults: results.length,
    };
  }

  async setProperty(params: SetPropertyParams): Promise<SetPropertyResult> {
    if (!this.settings.acceptWriteOperations) {
      throw new Error('Write operations are disabled in Automation Bridge settings');
    }

    const remId = this.requireNonEmptyString(params.remId, 'remId');
    const tagRemId = this.requireNonEmptyString(params.tagRemId, 'tagRemId');
    const propertyRemId = this.requireNonEmptyString(params.propertyRemId, 'propertyRemId');

    const [rem, tagRem] = await Promise.all([
      this.plugin.rem.findOne(remId),
      this.plugin.rem.findOne(tagRemId),
    ]);

    if (!rem) {
      throw new Error(`Note not found: ${remId}`);
    }

    if (!tagRem) {
      throw new Error(`Tag not found: ${tagRemId}`);
    }

    await this.requirePropertyChild(tagRem, propertyRemId);
    const normalizedValue = await this.normalizeSetPropertyValue(params.value);

    await this.runInTransaction(async () => {
      await rem.addTag(tagRemId);
      await rem.setTagPropertyValue(propertyRemId, normalizedValue.richText);
    });

    return {
      remId,
      tagRemId,
      propertyRemId,
      valueKind: normalizedValue.kind,
    };
  }

  /**
   * Read a tag-property value for a set of Rems (read-only; missing tags or
   * unset values return an empty string). Used for sorting siblings by
   * property in the server plan journal.
   */
  async getPropertyValues(params: GetPropertyValuesParams): Promise<GetPropertyValuesResult> {
    const propertyRemId = this.requireNonEmptyString(params.propertyRemId, 'propertyRemId');
    if (!Array.isArray(params.remIds) || params.remIds.length === 0) {
      throw new Error('remIds must be a non-empty array of Rem IDs');
    }
    const remIds = params.remIds.map((remId, index) =>
      this.requireNonEmptyString(remId, `remIds[${index}]`)
    );
    const property = await this.plugin.rem.findOne(propertyRemId);
    if (!property) {
      throw new Error(`Property not found: ${propertyRemId}`);
    }
    const propertyRecord = property as unknown as {
      isProperty?: () => Promise<boolean>;
    };
    if (typeof propertyRecord.isProperty === 'function') {
      const isProperty = await propertyRecord.isProperty();
      if (!isProperty) {
        throw new Error(`Rem is not a property: ${propertyRemId}`);
      }
    }
    const propertyType = this.normalizePropertyTypeLabel(await property.getPropertyType());
    const propertyTitle = await this.extractText(property.text);
    const values: Array<{ remId: string; value: string }> = [];
    for (const remId of remIds) {
      const rem = await this.plugin.rem.findOne(remId);
      if (!rem) {
        throw new Error(`Note not found: ${remId}`);
      }
      let value = '';
      const rawValue = await rem.getTagPropertyValue(propertyRemId);
      if (rawValue && rawValue.length > 0) {
        value = await this.extractText(rawValue);
      }
      values.push({ remId, value });
    }
    return { propertyRemId, propertyTitle, propertyType, values };
  }

  private inspectReferenceMatch(
    rem: PluginRem,
    targetRemId: string
  ): { referenceKind: ReferenceMatchKind; aliasIds: string[] } {
    let hasPrimary = false;
    let hasAlias = false;
    let hasInlineLink = false;
    const aliasIds: string[] = [];
    const seenAliases = new Set<string>();

    const scan = (richText: RichTextInterface | undefined) => {
      if (!Array.isArray(richText)) return;
      for (const element of richText) {
        if (!element || typeof element !== 'object') continue;
        const record = element as Record<string, unknown>;
        if (record.i === 'q' && record._id === targetRemId) {
          if (typeof record.aliasId === 'string' && record.aliasId.length > 0) {
            hasAlias = true;
            if (!seenAliases.has(record.aliasId)) {
              seenAliases.add(record.aliasId);
              aliasIds.push(record.aliasId);
            }
          } else {
            hasPrimary = true;
          }
        } else if (record.i === 'm' && record.qId === targetRemId) {
          hasInlineLink = true;
        }
      }
    };

    scan(rem.text);
    scan(rem.backText);

    if (hasPrimary && hasAlias) return { referenceKind: 'both', aliasIds };
    if (hasAlias) return { referenceKind: 'alias', aliasIds };
    if (hasPrimary) return { referenceKind: 'primary', aliasIds };
    if (hasInlineLink) return { referenceKind: 'inline_link', aliasIds };
    return { referenceKind: 'sdk_reported', aliasIds };
  }

  /**
   * Read-only lookup of inbound references to a Rem via SDK `remsReferencingThis()`.
   * Deduplicates and sorts deterministically by Rem ID. When `tagRemId` is set,
   * matches Rems directly carrying that tag and (by default) property/child Rems
   * whose direct parent row carries that tag, exposing parent metadata and
   * `aliasId` details when present in rich text.
   */
  async getReferencingRems(params: GetReferencingRemsParams): Promise<GetReferencingRemsResult> {
    const remId = this.requireNonEmptyString(params.remId, 'remId');
    const tagRemId =
      params.tagRemId === undefined
        ? undefined
        : this.requireNonEmptyString(params.tagRemId, 'tagRemId');
    const parentRemId =
      params.parentRemId === undefined
        ? undefined
        : this.requireNonEmptyString(params.parentRemId, 'parentRemId');
    const includeParentTagged = params.includeParentTagged ?? true;
    if (typeof includeParentTagged !== 'boolean') {
      throw new Error('includeParentTagged must be a boolean');
    }

    const limit = params.limit ?? 50;
    if (!Number.isInteger(limit) || limit < 1 || limit > 150) {
      throw new Error('limit must be an integer between 1 and 150');
    }
    const offset = params.offset ?? 0;
    if (!Number.isInteger(offset) || offset < 0) {
      throw new Error('offset must be a non-negative integer');
    }
    const view = params.view === undefined ? 'standard' : this.parseResultView(params.view);

    const targetRem = await this.plugin.rem.findOne(remId);
    if (!targetRem) {
      throw new Error(`Note not found: ${remId}`);
    }

    const remsReferencingThis = (
      targetRem as unknown as { remsReferencingThis?: () => Promise<PluginRem[]> }
    ).remsReferencingThis;
    if (typeof remsReferencingThis !== 'function') {
      throw new Error('RemNote SDK does not expose remsReferencingThis() for this runtime');
    }

    const [targetTitle, rawList] = await Promise.all([
      this.extractText(targetRem.text),
      remsReferencingThis.call(targetRem),
    ]);
    const safeRaw = Array.isArray(rawList) ? rawList : [];
    const seen = new Set<string>();
    const uniqueRems: PluginRem[] = [];
    for (const candidate of safeRaw) {
      if (!candidate || typeof candidate._id !== 'string' || seen.has(candidate._id)) continue;
      seen.add(candidate._id);
      uniqueRems.push(candidate);
    }
    uniqueRems.sort((a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0));

    const tagNameCache: TagNameCache = new Map();
    type MatchEntry = {
      rem: PluginRem;
      parentRem?: PluginRem;
      selfTags?: TagInfo[];
      parentTags?: TagInfo[];
      matchedTagOn?: 'self' | 'parent';
    };

    let matchedEntries: MatchEntry[];
    if (tagRemId || parentRemId) {
      const checked = await this.mapWithConcurrency(
        uniqueRems,
        READ_CHILD_CONCURRENCY,
        async (candidate): Promise<MatchEntry | null> => {
          let loadedParent: PluginRem | undefined;
          let parentLoaded = false;
          const loadParent = async (): Promise<PluginRem | undefined> => {
            if (!parentLoaded) {
              loadedParent = await this.getParentRem(candidate);
              parentLoaded = true;
            }
            return loadedParent;
          };

          if (parentRemId) {
            const rawParent = (
              candidate as unknown as { parent?: string | { _id?: string } | null }
            ).parent;
            const syncParentId =
              typeof rawParent === 'string'
                ? rawParent
                : rawParent && typeof rawParent === 'object' && typeof rawParent._id === 'string'
                  ? rawParent._id
                  : undefined;
            if (syncParentId !== undefined) {
              if (syncParentId !== parentRemId) return null;
            } else {
              const parent = await loadParent();
              if (parent?._id !== parentRemId) return null;
            }
          }

          if (!tagRemId) {
            return { rem: candidate, ...(parentLoaded ? { parentRem: loadedParent } : {}) };
          }

          const selfTags = await this.getTags(candidate, tagNameCache);
          if (selfTags.some((tag) => tag.tagRemId === tagRemId)) {
            return {
              rem: candidate,
              selfTags,
              matchedTagOn: 'self',
              ...(parentLoaded ? { parentRem: loadedParent } : {}),
            };
          }

          if (includeParentTagged) {
            const parent = await loadParent();
            if (parent) {
              const parentTags = await this.getTags(parent, tagNameCache);
              if (parentTags.some((tag) => tag.tagRemId === tagRemId)) {
                return {
                  rem: candidate,
                  parentRem: parent,
                  selfTags,
                  parentTags,
                  matchedTagOn: 'parent',
                };
              }
            }
          }

          return null;
        }
      );
      matchedEntries = checked.filter((entry): entry is MatchEntry => entry !== null);
    } else {
      matchedEntries = uniqueRems.map((rem) => ({ rem }));
    }

    const totalCount = matchedEntries.length;
    const pageEntries = matchedEntries.slice(offset, offset + limit);
    const hasMore = offset + limit < totalCount;
    const nextOffset = hasMore ? offset + limit : undefined;

    const results = await this.mapWithConcurrency(
      pageEntries,
      READ_CHILD_CONCURRENCY,
      async (entry): Promise<ReferencingRemItem> => {
        const { rem } = entry;
        const parentRem = entry.parentRem ?? (await this.getParentRem(rem));
        const [{ title, detail }, remType, isProp, parentTitle, tags, parentTags] =
          await Promise.all([
            this.getTitleAndDetail(rem),
            this.classifyRem(rem),
            typeof (rem as unknown as { isProperty?: () => Promise<boolean> }).isProperty ===
            'function'
              ? Boolean(
                  await (rem as unknown as { isProperty: () => Promise<boolean> }).isProperty()
                )
              : Promise.resolve(false),
            parentRem ? this.extractText(parentRem.text) : Promise.resolve(undefined),
            view !== 'compact'
              ? entry.selfTags !== undefined
                ? Promise.resolve(entry.selfTags)
                : this.getTags(rem, tagNameCache)
              : Promise.resolve([]),
            parentRem && (tagRemId !== undefined || view === 'full')
              ? entry.parentTags !== undefined
                ? Promise.resolve(entry.parentTags)
                : this.getTags(parentRem, tagNameCache)
              : Promise.resolve([]),
          ]);

        const { referenceKind, aliasIds } = this.inspectReferenceMatch(rem, remId);
        const headline = this.formatHeadline(title, detail, remType);

        return {
          remId: rem._id,
          title,
          headline,
          remType,
          ...(isProp ? { isProperty: true } : {}),
          ...(parentRem ? { parentRemId: parentRem._id } : {}),
          ...(parentTitle ? { parentTitle } : {}),
          ...(view !== 'compact' && tags.length > 0 ? { tags } : {}),
          ...(parentTags.length > 0 ? { parentTags } : {}),
          ...(entry.matchedTagOn ? { matchedTagOn: entry.matchedTagOn } : {}),
          ...(aliasIds.length > 0 ? { aliasIds } : {}),
          referenceKind,
          ...(view === 'full' ? { rawText: (rem.text ?? []) as unknown[] } : {}),
          ...(view === 'full' ? { rawBackText: (rem.backText ?? []) as unknown[] } : {}),
        };
      }
    );

    return {
      remId,
      targetTitle,
      totalRaw: safeRaw.length,
      totalUnique: uniqueRems.length,
      totalCount,
      offset,
      limit,
      hasMore,
      ...(nextOffset !== undefined ? { nextOffset } : {}),
      results,
    };
  }

  /**
   * Read table data from a RemNote table (tagged rems with properties).
   */
  async readTable(params: ReadTableParams): Promise<ReadTableResult> {
    const limit = params.limit ?? 50;
    const offset = params.offset ?? 0;

    // 1. Resolve table rem from one explicit identifier
    const tableRem = await this.resolveTableRem(params);

    // 2. Extract columns: get children, filter by isProperty()
    const propertyChildren = await this.getTablePropertyChildren(tableRem);

    // Check for no properties BEFORE applying filter
    if (propertyChildren.length === 0) {
      throw new Error(`Rem '${tableRem._id}' has no properties — not a table`);
    }

    // Get property names for filtering
    const propertyNames = await Promise.all(
      propertyChildren.map((prop) => this.extractText(prop.text))
    );

    // Apply propertyFilter if provided (matches by property NAME)
    const selectedProps =
      params.propertyFilter && params.propertyFilter.length > 0
        ? (() => {
            const filterSet = new Set(params.propertyFilter.map((f) => f.toLowerCase()));
            return propertyChildren.filter((_, idx) =>
              filterSet.has(propertyNames[idx].toLowerCase())
            );
          })()
        : propertyChildren;

    const columns: TableColumn[] = await this.mapWithConcurrency(
      selectedProps,
      READ_CHILD_CONCURRENCY,
      async (prop) => {
        const propType = await prop.getPropertyType();
        const col: TableColumn = {
          propertyId: prop._id,
          name: await this.extractText(prop.text),
          type: this.normalizePropertyTypeLabel(propType),
        };
        if (params.schemaOnly) {
          const optionChildren = await prop.getChildrenRem();
          if (optionChildren.length > 0) {
            col.options = await this.mapWithConcurrency(
              optionChildren,
              READ_CHILD_CONCURRENCY,
              async (optionRem) => ({
                optionId: optionRem._id,
                name: await this.extractText(optionRem.text),
              })
            );
          }
        }
        return col;
      }
    );

    if (params.schemaOnly) {
      return {
        tableId: tableRem._id,
        tableName: await this.extractText(tableRem.text),
        schemaOnly: true,
        columns,
        rows: [],
        totalRows: 0,
        rowsReturned: 0,
      };
    }

    // 3. Extract rows: RemNote SDK 0.0.46 only exposes `taggedRem(): Promise<RemObject[]>`
    // with no offset/limit or cursor parameter, so slicing after fetching all tagged Rems is
    // currently the only SDK-supported pagination mechanism.
    const allTaggedRems =
      'taggedRem' in tableRem && typeof tableRem.taggedRem === 'function'
        ? await tableRem.taggedRem()
        : [];

    const totalRows = allTaggedRems.length;
    const slicedRows = allTaggedRems.slice(offset, offset + limit);

    // 4. Build row data
    const rows: TableRow[] = await Promise.all(
      slicedRows.map(async (row) => {
        const name = await this.extractText(row.text);
        const values: Record<string, string> = {};

        for (const column of columns) {
          const propValue = await row.getTagPropertyValue(column.propertyId);
          values[column.propertyId] = await this.extractText(propValue);
        }

        return {
          remId: row._id,
          name,
          values,
        };
      })
    );

    return {
      tableId: tableRem._id,
      tableName: await this.extractText(tableRem.text),
      columns,
      rows,
      totalRows,
      rowsReturned: rows.length,
    };
  }

  /**
   * Get plugin status
   */
  private async getExposedPowerupRemIds(): Promise<Record<string, string>> {
    if (this.exposedPowerupRemIdsByCode) {
      return this.exposedPowerupRemIdsByCode;
    }
    const result: Record<string, string> = {};
    const powerupNamespace = (
      this.plugin as unknown as {
        powerup?: {
          getPowerupByCode?: (code: string) => Promise<{ _id: string } | null | undefined>;
        };
      }
    ).powerup;
    if (powerupNamespace && typeof powerupNamespace.getPowerupByCode === 'function') {
      await Promise.all(
        EXPOSED_POWERUP_CODES.map(async (code) => {
          try {
            const powerupRem = await powerupNamespace.getPowerupByCode!(code);
            if (powerupRem?._id) {
              result[code] = powerupRem._id;
            }
          } catch {
            // Skip unresolvable powerup codes rather than failing status.
          }
        })
      );
    }
    if (Object.keys(result).length > 0) {
      this.exposedPowerupRemIdsByCode = result;
    }
    return result;
  }

  async getStatus(): Promise<{
    connected: boolean;
    pluginVersion: string;
    knowledgeBaseId?: string;
    acceptWriteOperations: boolean;
    acceptReplaceOperation: boolean;
    acceptDeleteOperation: boolean;
    powerupRemIds: Record<string, string>;
  }> {
    const powerupRemIds = await this.getExposedPowerupRemIds();
    return {
      connected: true,
      pluginVersion: __PLUGIN_VERSION__,
      knowledgeBaseId: undefined,
      acceptWriteOperations: this.settings.acceptWriteOperations,
      acceptReplaceOperation: this.settings.acceptReplaceOperation,
      acceptDeleteOperation: this.settings.acceptDeleteOperation,
      powerupRemIds,
    };
  }
}
