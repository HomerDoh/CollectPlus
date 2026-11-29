/**
 * Extension 内部跨上下文强类型消息协议定义与发送封装。
 *
 * 通过显式 `target` 字段（'background' | 'offscreen' | 'content'）隔离各上下文监听器，
 * 防止 Background Service Worker 与 Offscreen Document 之间互相误消费广播消息。
 */

import type {
  CapturedCommentInput,
  CapturedPayload,
  CaptureTriggerSource,
  RemoteUncollectTargetInput,
  RemoteUncollectTargetOutcome,
} from './adapter.ts';
import type {
  AutoSyncExclusionReason,
  CollectionItemRecord,
  FolderNode,
  MediaAsset,
  OversizedVideoNotifyMode,
  PlatformExtraValue,
  PlatformId,
  UserPreferences,
} from './schema.ts';
import type { VaultProviderId } from './storage-provider.ts';

/** 跳过本地持久化、仅保存元数据时的原因载荷 */
export interface CaptureAutoSyncExclusionInput {
  reason: AutoSyncExclusionReason;
  detail?: string;
}

/** 消息目标上下文标识 */
export type MessageTarget = 'background' | 'offscreen' | 'content';

/** 通用成功/失败响应封装 */
export type OkResult<T extends Record<string, unknown> = Record<never, never>> =
  { ok: true } & T;

export interface ErrorResult {
  ok: false;
  error: string;
}

export type ActionResult<
  T extends Record<string, unknown> = Record<never, never>,
> = OkResult<T> | ErrorResult;

// ============================================================================
// 1. 发往 Background Service Worker 的消息协议 (target: 'background')
// ============================================================================

export interface CaptureItemMessage {
  target: 'background';
  type: 'CAPTURE_ITEM';
  payload: CapturedPayload;
  folderId?: string | null;
  tags?: string[];
  /** 为 true 时跳过“视频过大取消自动保存”拦截（用于弹窗点击继续保存） */
  forceSave?: boolean;
  /** 非空时取消/跳过本地媒体持久化，仅保留轻量元数据并归入「不自动同步」 */
  autoSyncExclusion?: CaptureAutoSyncExclusionInput;
}

export interface CaptureBatchItemsMessage {
  target: 'background';
  type: 'CAPTURE_BATCH_ITEMS';
  payloads: CapturedPayload[];
}

export interface UncollectItemsMessage {
  target: 'background';
  type: 'UNCOLLECT_ITEMS';
  platform: PlatformId;
  sourceIds: string[];
}

export interface UncollectItemByIdMessage {
  target: 'background';
  type: 'UNCOLLECT_ITEM_BY_ID';
  itemId: string;
}

export interface InspectActiveTabContextMessage {
  target: 'background';
  type: 'INSPECT_ACTIVE_TAB_CONTEXT';
  tabId?: number;
}

export interface RemoteUncollectTarget {
  platform: PlatformId;
  sourceId: string;
  platformExtra?: Record<string, PlatformExtraValue>;
}

export interface RemoteUncollectItemResult {
  platform: PlatformId;
  sourceId: string;
  ok: boolean;
  reason?: string;
}

export interface RemoteUncollectItemsMessage {
  target: 'background';
  type: 'REMOTE_UNCOLLECT_ITEMS';
  items: RemoteUncollectTarget[];
}

export interface CancelItemDownloadTasksMessage {
  target: 'background';
  type: 'CANCEL_ITEM_DOWNLOAD_TASKS';
  itemIds: string[];
}

export interface CheckAccountSyncActionMessage {
  target: 'background';
  type: 'CHECK_ACCOUNT_SYNC_ACTION';
  platform: PlatformId;
  accountId: string;
}

export interface BeginManualAccountSyncMessage {
  target: 'background';
  type: 'BEGIN_MANUAL_ACCOUNT_SYNC';
  platform: PlatformId;
  accountId: string;
}

export type AccountSyncReportOutcome =
  | 'synced'
  | 'dismissed'
  | 'fallback_needed'
  | 'failed';

export interface ReportAccountSyncResultMessage {
  target: 'background';
  type: 'REPORT_ACCOUNT_SYNC_RESULT';
  platform: PlatformId;
  accountId: string;
  outcome: AccountSyncReportOutcome;
  syncedCount?: number;
}

export interface GetStatusSummaryMessage {
  target: 'background';
  type: 'GET_STATUS_SUMMARY';
  tabUrl?: string;
}

export interface TriggerActiveTabCaptureMessage {
  target: 'background';
  type: 'TRIGGER_ACTIVE_TAB_CAPTURE';
  tabId?: number;
  /** 前置手动指定的目标文件夹 ID（null 表示显式未分类；undefined 表示未指定、由自动分类决策） */
  folderId?: string | null;
  /** 非空时取消当前页面作品的本地持久化，仅保存元数据与原因 */
  autoSyncExclusion?: CaptureAutoSyncExclusionInput;
}

export interface GetCaptureFoldersMessage {
  target: 'background';
  type: 'GET_CAPTURE_FOLDERS';
}

export interface PreviewAutoClassifyMessage {
  target: 'background';
  type: 'PREVIEW_AUTO_CLASSIFY';
  payload: CapturedPayload;
}

export interface NotifyTaxonomyUpdatedMessage {
  target: 'background';
  type: 'NOTIFY_TAXONOMY_UPDATED';
}

export interface RetryDownloadTaskMessage {
  target: 'background';
  type: 'RETRY_DOWNLOAD_TASK';
  taskId: string;
}

export interface CancelDownloadTaskMessage {
  target: 'background';
  type: 'CANCEL_DOWNLOAD_TASK';
  taskId: string;
}

export interface OpenLibraryPageMessage {
  target: 'background';
  type: 'OPEN_LIBRARY_PAGE';
  itemId?: string;
  section?: 'vault';
}

export interface GetUserPreferencesMessage {
  target: 'background';
  type: 'GET_USER_PREFERENCES';
}

export interface NotifyPreferencesUpdatedMessage {
  target: 'background';
  type: 'NOTIFY_PREFERENCES_UPDATED';
}

export interface GetLocaleMessagesMessage {
  target: 'background';
  type: 'GET_LOCALE_MESSAGES';
  locale: 'zh_CN' | 'en';
}

export interface StorageProviderAuthMessage {
  target: 'background';
  type: 'STORAGE_PROVIDER_AUTH';
  providerId: VaultProviderId;
  action: 'get_token' | 'invalidate_token' | 'clear_token';
  interactive?: boolean;
  token?: string;
}

export interface OffscreenProgressMessage {
  target: 'background';
  type: 'OFFSCREEN_PROGRESS';
  taskId: string;
  itemId: string;
  progress: number;
  completedAssets: number;
  totalAssets: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface OffscreenCompleteMessage {
  target: 'background';
  type: 'OFFSCREEN_COMPLETE';
  taskId: string;
  itemId: string;
  assets: MediaAsset[];
  totalSizeBytes: number;
  thumbnailDataUrl?: string;
}

export interface OffscreenErrorMessage {
  target: 'background';
  type: 'OFFSCREEN_ERROR';
  taskId: string;
  itemId: string;
  error: string;
  retryable: boolean;
}

export interface SaveItemCommentsMessage {
  target: 'background';
  type: 'SAVE_ITEM_COMMENTS';
  itemId: string;
  platform: PlatformId;
  sourceId: string;
  comments: CapturedCommentInput[];
  limit: number;
}

export interface OffscreenCommentsCompleteMessage {
  target: 'background';
  type: 'OFFSCREEN_COMMENTS_COMPLETE';
  itemId: string;
  commentsRelativePath: string;
  savedCommentCount: number;
  commentsSizeBytes: number;
}

export interface OffscreenCommentsErrorMessage {
  target: 'background';
  type: 'OFFSCREEN_COMMENTS_ERROR';
  itemId: string;
  error: string;
}

/** 所有发往 Background 的消息判别联合 */
export type BackgroundMessage =
  | CaptureItemMessage
  | CaptureBatchItemsMessage
  | SaveItemCommentsMessage
  | UncollectItemsMessage
  | UncollectItemByIdMessage
  | InspectActiveTabContextMessage
  | RemoteUncollectItemsMessage
  | CancelItemDownloadTasksMessage
  | CheckAccountSyncActionMessage
  | BeginManualAccountSyncMessage
  | ReportAccountSyncResultMessage
  | GetStatusSummaryMessage
  | TriggerActiveTabCaptureMessage
  | GetCaptureFoldersMessage
  | PreviewAutoClassifyMessage
  | NotifyTaxonomyUpdatedMessage
  | RetryDownloadTaskMessage
  | CancelDownloadTaskMessage
  | OpenLibraryPageMessage
  | GetUserPreferencesMessage
  | NotifyPreferencesUpdatedMessage
  | GetLocaleMessagesMessage
  | StorageProviderAuthMessage
  | OffscreenProgressMessage
  | OffscreenCompleteMessage
  | OffscreenErrorMessage
  | OffscreenCommentsCompleteMessage
  | OffscreenCommentsErrorMessage;

/** Background 消息类型名联合 */
export type BackgroundRequestType = BackgroundMessage['type'];

/** Background 各消息类型对应的响应映射表 */
export interface BackgroundResponseMap {
  CAPTURE_ITEM:
    | {
        ok: true;
        skippedOversized?: false;
        itemId: string;
        taskId?: string;
        deduplicated: boolean;
        skippedReason?: 'in_trash' | 'auto_sync_excluded';
        item: CollectionItemRecord;
      }
    | {
        ok: true;
        skippedOversized: true;
        videoSizeBytes: number;
        thresholdMb: number;
        notifyMode: OversizedVideoNotifyMode;
      }
    | ErrorResult;
  CAPTURE_BATCH_ITEMS:
    | {
        ok: true;
        capturedCount: number;
        deduplicatedCount: number;
        skippedOversizedCount: number;
      }
    | ErrorResult;
  UNCOLLECT_ITEMS:
    | {
        ok: true;
        removedItemIds: string[];
        skipped: boolean;
      }
    | ErrorResult;
  UNCOLLECT_ITEM_BY_ID:
    | {
        ok: true;
        removed: boolean;
      }
    | ErrorResult;
  INSPECT_ACTIVE_TAB_CONTEXT:
    | {
        ok: true;
        isCollected: boolean;
        collectedItemId: string | null;
        predictedFolderId: string | null;
        predictedFolderName: string | null;
        autoClassifyEnabled: boolean;
      }
    | ErrorResult;
  REMOTE_UNCOLLECT_ITEMS:
    | {
        ok: true;
        results: RemoteUncollectItemResult[];
      }
    | ErrorResult;
  CANCEL_ITEM_DOWNLOAD_TASKS:
    | {
        ok: true;
        cancelledCount: number;
      }
    | ErrorResult;
  CHECK_ACCOUNT_SYNC_ACTION:
    | {
        ok: true;
        action: 'auto_sync' | 'prompt' | 'none';
        passiveFallbackActive: boolean;
      }
    | ErrorResult;
  BEGIN_MANUAL_ACCOUNT_SYNC:
    | {
        ok: true;
        started: boolean;
      }
    | ErrorResult;
  REPORT_ACCOUNT_SYNC_RESULT: { ok: true } | ErrorResult;
  GET_STATUS_SUMMARY:
    | {
        ok: true;
        supportedPlatform: PlatformId | null;
        /** 当前页采集模式：Tier 3 深度站点 / Tier 2 规则站点 / Tier 1 通用网页 / 不支持（内部页） */
        captureMode: 'deep' | 'recipe' | 'universal' | 'unsupported';
        /** 当前页规范化主机名（通用网页模式下用于 Popup 展示） */
        siteHost?: string;
        totalItems: number;
        stagedCount: number;
        metaDirtyCount: number;
        activeTaskCount: number;
        hasVaultDirectory: boolean;
      }
    | ErrorResult;
  TRIGGER_ACTIVE_TAB_CAPTURE: { ok: true } | ErrorResult;
  GET_CAPTURE_FOLDERS:
    | {
        ok: true;
        folders: FolderNode[];
        autoClassifyEnabled: boolean;
        defaultFolderId: string | null;
      }
    | ErrorResult;
  PREVIEW_AUTO_CLASSIFY:
    | {
        ok: true;
        folderId: string | null;
        folderName: string | null;
        autoClassifyEnabled: boolean;
      }
    | ErrorResult;
  NOTIFY_TAXONOMY_UPDATED: { ok: true };
  RETRY_DOWNLOAD_TASK: { ok: true } | ErrorResult;
  CANCEL_DOWNLOAD_TASK: { ok: true } | ErrorResult;
  OPEN_LIBRARY_PAGE: { ok: true };
  GET_USER_PREFERENCES:
    | { ok: true; preferences: UserPreferences }
    | ErrorResult;
  NOTIFY_PREFERENCES_UPDATED: { ok: true };
  GET_LOCALE_MESSAGES:
    | { ok: true; messages: Record<string, string> }
    | ErrorResult;
  STORAGE_PROVIDER_AUTH:
    | { ok: true; token: string | null }
    | ErrorResult;
  OFFSCREEN_PROGRESS: { ok: true };
  OFFSCREEN_COMPLETE: { ok: true };
  OFFSCREEN_ERROR: { ok: true };
  SAVE_ITEM_COMMENTS: { ok: true } | ErrorResult;
  OFFSCREEN_COMMENTS_COMPLETE: { ok: true };
  OFFSCREEN_COMMENTS_ERROR: { ok: true };
}

// ============================================================================
// 2. 发往 Offscreen Document 的消息协议 (target: 'offscreen')
// ============================================================================

export interface OffscreenStartDownloadMessage {
  target: 'offscreen';
  type: 'OFFSCREEN_START_DOWNLOAD';
  taskId: string;
  itemId: string;
  platform: PlatformId;
  relativeDir: string;
  assets: MediaAsset[];
  /** 文章类条目允许可选内嵌图片全部失败而不阻断正文与评论归档 */
  allowAllAssetsFailed?: boolean;
}

export interface OffscreenStageCommentsMessage {
  target: 'offscreen';
  type: 'OFFSCREEN_STAGE_COMMENTS';
  itemId: string;
  platform: PlatformId;
  sourceId: string;
  comments: CapturedCommentInput[];
  limit: number;
}

export interface OffscreenAbortDownloadMessage {
  target: 'offscreen';
  type: 'OFFSCREEN_ABORT_DOWNLOAD';
  taskId: string;
}

export interface OffscreenProbeMediaSizeMessage {
  target: 'offscreen';
  type: 'OFFSCREEN_PROBE_MEDIA_SIZE';
  assets: MediaAsset[];
}

export interface OffscreenPingMessage {
  target: 'offscreen';
  type: 'OFFSCREEN_PING';
}

/** 所有发往 Offscreen Document 的消息判别联合 */
export type OffscreenMessage =
  | OffscreenStartDownloadMessage
  | OffscreenStageCommentsMessage
  | OffscreenAbortDownloadMessage
  | OffscreenProbeMediaSizeMessage
  | OffscreenPingMessage;

/** Offscreen 消息类型名联合 */
export type OffscreenRequestType = OffscreenMessage['type'];

/** Offscreen 各消息类型对应的响应映射表 */
export interface OffscreenResponseMap {
  OFFSCREEN_START_DOWNLOAD: { ok: true } | ErrorResult;
  OFFSCREEN_STAGE_COMMENTS: { ok: true } | ErrorResult;
  OFFSCREEN_ABORT_DOWNLOAD: { ok: true };
  OFFSCREEN_PROBE_MEDIA_SIZE:
    | { ok: true; totalSizeBytes?: number }
    | ErrorResult;
  OFFSCREEN_PING: { ok: true; ready: true };
}

// ============================================================================
// 3. 发往 Content Script 的消息协议 (target: 'content')
// ============================================================================

export interface ContentTriggerCaptureMessage {
  target: 'content';
  type: 'CONTENT_TRIGGER_CAPTURE';
  triggerSource: CaptureTriggerSource;
  /** 前置手动指定的目标文件夹 ID（null 表示显式未分类；undefined 表示未指定、交由自动分类） */
  folderId?: string | null;
  /** 非空时仅保存当前作品元数据并标记为不自动同步（跳过本地持久化） */
  autoSyncExclusion?: CaptureAutoSyncExclusionInput;
}

export interface ContentPreferencesUpdatedMessage {
  target: 'content';
  type: 'CONTENT_PREFERENCES_UPDATED';
  floatingButtonEnabled: boolean;
  nativeCollectToastEnabled: boolean;
  autoSyncAllCollections: boolean;
  syncUncollectToPlugin: boolean;
  autoClassifyEnabled?: boolean;
  defaultFolderId?: string | null;
}

export interface ContentFoldersUpdatedMessage {
  target: 'content';
  type: 'CONTENT_FOLDERS_UPDATED';
  folders: FolderNode[];
  autoClassifyEnabled: boolean;
  defaultFolderId: string | null;
}

export interface ContentRemoteUncollectMessage {
  target: 'content';
  type: 'CONTENT_REMOTE_UNCOLLECT';
  items: RemoteUncollectTargetInput[];
}

export interface ContentInspectCurrentItemMessage {
  target: 'content';
  type: 'CONTENT_INSPECT_CURRENT_ITEM';
}

/** 所有发往 Content Script 的消息判别联合 */
export type ContentMessage =
  | ContentTriggerCaptureMessage
  | ContentPreferencesUpdatedMessage
  | ContentFoldersUpdatedMessage
  | ContentRemoteUncollectMessage
  | ContentInspectCurrentItemMessage;

/** Content Script 消息类型名联合 */
export type ContentRequestType = ContentMessage['type'];

/** Content Script 各消息类型对应的响应映射表 */
export interface ContentResponseMap {
  CONTENT_TRIGGER_CAPTURE: { ok: true } | ErrorResult;
  CONTENT_PREFERENCES_UPDATED: { ok: true };
  CONTENT_FOLDERS_UPDATED: { ok: true };
  CONTENT_REMOTE_UNCOLLECT:
    | {
        ok: true;
        results: RemoteUncollectTargetOutcome[];
      }
    | ErrorResult;
  CONTENT_INSPECT_CURRENT_ITEM:
    | {
        ok: true;
        payload: CapturedPayload | null;
      }
    | ErrorResult;
}

/** Extension 内部所有跨上下文消息总联合类型 */
export type ExtensionMessage =
  | BackgroundMessage
  | OffscreenMessage
  | ContentMessage;

// ============================================================================
// 4. 运行时类型守卫
// ============================================================================

const BACKGROUND_MESSAGE_TYPES: ReadonlySet<string> = new Set<
  BackgroundRequestType
>([
  'CAPTURE_ITEM',
  'CAPTURE_BATCH_ITEMS',
  'SAVE_ITEM_COMMENTS',
  'UNCOLLECT_ITEMS',
  'UNCOLLECT_ITEM_BY_ID',
  'INSPECT_ACTIVE_TAB_CONTEXT',
  'REMOTE_UNCOLLECT_ITEMS',
  'CANCEL_ITEM_DOWNLOAD_TASKS',
  'CHECK_ACCOUNT_SYNC_ACTION',
  'BEGIN_MANUAL_ACCOUNT_SYNC',
  'REPORT_ACCOUNT_SYNC_RESULT',
  'GET_STATUS_SUMMARY',
  'TRIGGER_ACTIVE_TAB_CAPTURE',
  'GET_CAPTURE_FOLDERS',
  'PREVIEW_AUTO_CLASSIFY',
  'NOTIFY_TAXONOMY_UPDATED',
  'RETRY_DOWNLOAD_TASK',
  'CANCEL_DOWNLOAD_TASK',
  'OPEN_LIBRARY_PAGE',
  'GET_USER_PREFERENCES',
  'NOTIFY_PREFERENCES_UPDATED',
  'GET_LOCALE_MESSAGES',
  'STORAGE_PROVIDER_AUTH',
  'OFFSCREEN_PROGRESS',
  'OFFSCREEN_COMPLETE',
  'OFFSCREEN_ERROR',
  'OFFSCREEN_COMMENTS_COMPLETE',
  'OFFSCREEN_COMMENTS_ERROR',
]);

const OFFSCREEN_MESSAGE_TYPES: ReadonlySet<string> = new Set<
  OffscreenRequestType
>([
  'OFFSCREEN_START_DOWNLOAD',
  'OFFSCREEN_STAGE_COMMENTS',
  'OFFSCREEN_ABORT_DOWNLOAD',
  'OFFSCREEN_PROBE_MEDIA_SIZE',
  'OFFSCREEN_PING',
]);

const CONTENT_MESSAGE_TYPES: ReadonlySet<string> = new Set<ContentRequestType>([
  'CONTENT_TRIGGER_CAPTURE',
  'CONTENT_PREFERENCES_UPDATED',
  'CONTENT_FOLDERS_UPDATED',
  'CONTENT_REMOTE_UNCOLLECT',
  'CONTENT_INSPECT_CURRENT_ITEM',
]);

function isMessageObject(
  value: unknown,
): value is { target: unknown; type: unknown } {
  return typeof value === 'object' && value !== null && 'target' in value && 'type' in value;
}

/** 校验消息是否为发往 Background 的合法消息 */
export function isBackgroundMessage(
  message: unknown,
): message is BackgroundMessage {
  return (
    isMessageObject(message) &&
    message.target === 'background' &&
    typeof message.type === 'string' &&
    BACKGROUND_MESSAGE_TYPES.has(message.type)
  );
}

/** 校验消息是否为发往 Offscreen 的合法消息 */
export function isOffscreenMessage(
  message: unknown,
): message is OffscreenMessage {
  return (
    isMessageObject(message) &&
    message.target === 'offscreen' &&
    typeof message.type === 'string' &&
    OFFSCREEN_MESSAGE_TYPES.has(message.type)
  );
}

/** 校验消息是否为发往 Content Script 的合法消息 */
export function isContentMessage(message: unknown): message is ContentMessage {
  return (
    isMessageObject(message) &&
    message.target === 'content' &&
    typeof message.type === 'string' &&
    CONTENT_MESSAGE_TYPES.has(message.type)
  );
}

// ============================================================================
// 5. 强类型跨上下文发送封装
// ============================================================================

/** 向 Background Service Worker 发送强类型请求并等待响应 */
export function sendToBackground<T extends BackgroundRequestType>(
  message: Extract<BackgroundMessage, { type: T }>,
): Promise<BackgroundResponseMap[T]> {
  return chrome.runtime.sendMessage<
    Extract<BackgroundMessage, { type: T }>,
    BackgroundResponseMap[T]
  >(message);
}

/** 向 Offscreen Document 发送强类型请求并等待响应 */
export function sendToOffscreen<T extends OffscreenRequestType>(
  message: Extract<OffscreenMessage, { type: T }>,
): Promise<OffscreenResponseMap[T]> {
  return chrome.runtime.sendMessage<
    Extract<OffscreenMessage, { type: T }>,
    OffscreenResponseMap[T]
  >(message);
}

/** 向指定标签页的 Content Script 发送强类型请求并等待响应 */
export function sendToTab<T extends ContentRequestType>(
  tabId: number,
  message: Extract<ContentMessage, { type: T }>,
): Promise<ContentResponseMap[T]> {
  return chrome.tabs.sendMessage<
    Extract<ContentMessage, { type: T }>,
    ContentResponseMap[T]
  >(tabId, message);
}
