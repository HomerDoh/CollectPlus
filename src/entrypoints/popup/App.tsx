import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  Loader2,
  Pin,
} from 'lucide-react';
import { getAllSiteAdapters } from '@/adapters/registry.ts';
import { flattenFolderOptions } from '@/components/folder-options.ts';
import {
  i18n,
  translateOptionalKey,
  useI18nLocale,
} from '@/i18n/index.ts';
import { useTheme } from '@/theme/index.ts';
import { sendToBackground } from '@/types/messages.ts';
import {
  PIN_HINT_PENDING_KEY,
  VAULT_SETUP_POPUP_MUTED_KEY,
  type FolderNode,
  type PlatformId,
} from '@/types/schema.ts';
import { getErrorMessage } from '../library/utils/format.ts';

interface PopupSummary {
  supportedPlatform: PlatformId | null;
  captureMode: 'deep' | 'recipe' | 'universal' | 'unsupported';
  siteHost?: string;
  totalItems: number;
  stagedCount: number;
  metaDirtyCount: number;
  activeTaskCount: number;
  hasVaultDirectory: boolean;
}

interface ActiveTabContext {
  isCollected: boolean;
  collectedItemId: string | null;
  predictedFolderId: string | null;
  predictedFolderName: string | null;
}

const EMPTY_TAB_CONTEXT: ActiveTabContext = {
  isCollected: false,
  collectedItemId: null,
  predictedFolderId: null,
  predictedFolderName: null,
};

type CaptureFeedback =
  | { state: 'idle' }
  | { state: 'loading'; action: 'collect' | 'uncollect' }
  | { state: 'success'; message: string }
  | { state: 'error'; message: string };

function getPlatformReadyText(summary: PopupSummary): string {
  const host = summary.siteHost ?? summary.supportedPlatform ?? '';
  if (!host) {
    return '';
  }
  return i18n.t('popup.readyWithHost', { host });
}

export default function App() {
  useI18nLocale();
  useTheme();
  const [activeTabId, setActiveTabId] = useState<number | undefined>(undefined);
  const [summary, setSummary] = useState<PopupSummary | null>(null);
  const [tabContext, setTabContext] =
    useState<ActiveTabContext>(EMPTY_TAB_CONTEXT);
  const [loadingSummary, setLoadingSummary] = useState<boolean>(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [showPinHint, setShowPinHint] = useState<boolean>(false);
  const [vaultPopupMuted, setVaultPopupMuted] = useState<boolean>(false);
  const [captureFeedback, setCaptureFeedback] = useState<CaptureFeedback>({
    state: 'idle',
  });
  const [folders, setFolders] = useState<FolderNode[]>([]);
  const [selectedFolderValue, setSelectedFolderValue] =
    useState<string>('__auto__');
  const loadSeqRef = useRef(0);

  const folderOptions = useMemo(() => flattenFolderOptions(folders), [folders]);

  const loadStatus = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoadingSummary(true);
    setSummaryError(null);
    try {
      const tabs = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (seq !== loadSeqRef.current) {
        return;
      }

      const activeTab = tabs[0];
      setActiveTabId(activeTab?.id);

      const inspectPromise =
        activeTab?.id !== undefined
          ? sendToBackground({
              target: 'background',
              type: 'INSPECT_ACTIVE_TAB_CONTEXT',
              tabId: activeTab.id,
            }).catch(() => null)
          : Promise.resolve(null);

      const [response, foldersRes] = await Promise.all([
        sendToBackground({
          target: 'background',
          type: 'GET_STATUS_SUMMARY',
          ...(activeTab?.url ? { tabUrl: activeTab.url } : {}),
        }),
        sendToBackground({
          target: 'background',
          type: 'GET_CAPTURE_FOLDERS',
        }).catch(() => null),
      ]);

      if (seq !== loadSeqRef.current) {
        return;
      }

      if (foldersRes && foldersRes.ok) {
        setFolders(foldersRes.folders);
        setSelectedFolderValue((prev) => {
          if (prev === '__auto__') {
            return prev;
          }
          return foldersRes.folders.some((f) => f.id === prev)
            ? prev
            : '__auto__';
        });
      }

      if (!response.ok) {
        setSummaryError(response.error);
        setTabContext(EMPTY_TAB_CONTEXT);
        return;
      }

      setSummary({
        supportedPlatform: response.supportedPlatform,
        captureMode: response.captureMode,
        ...(response.siteHost ? { siteHost: response.siteHost } : {}),
        totalItems: response.totalItems,
        stagedCount: response.stagedCount,
        metaDirtyCount: response.metaDirtyCount,
        activeTaskCount: response.activeTaskCount,
        hasVaultDirectory: response.hasVaultDirectory,
      });
      setLoadingSummary(false);

      if (!response.supportedPlatform) {
        setTabContext(EMPTY_TAB_CONTEXT);
        return;
      }

      const inspectRes = await inspectPromise;
      if (seq !== loadSeqRef.current) {
        return;
      }

      if (inspectRes && inspectRes.ok) {
        setTabContext({
          isCollected: inspectRes.isCollected,
          collectedItemId: inspectRes.collectedItemId,
          predictedFolderId: inspectRes.predictedFolderId,
          predictedFolderName: inspectRes.predictedFolderName,
        });
      } else {
        setTabContext(EMPTY_TAB_CONTEXT);
      }
    } catch (error) {
      if (seq === loadSeqRef.current) {
        setSummaryError(getErrorMessage(error));
      }
    } finally {
      if (seq === loadSeqRef.current) {
        setLoadingSummary(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    let disposed = false;

    const checkPinHint = async () => {
      try {
        const stored = await chrome.storage.local.get(PIN_HINT_PENDING_KEY);
        if (disposed || stored[PIN_HINT_PENDING_KEY] !== true) {
          return;
        }

        const settings =
          typeof chrome.action?.getUserSettings === 'function'
            ? await chrome.action.getUserSettings()
            : { isOnToolbar: false };

        if (disposed) {
          return;
        }

        if (settings.isOnToolbar) {
          await chrome.storage.local
            .set({ [PIN_HINT_PENDING_KEY]: false })
            .catch(() => undefined);
          return;
        }

        setShowPinHint(true);
      } catch {
        // 忽略扩展存储或工具栏状态读取异常
      }
    };

    void checkPinHint();

    const handleUserSettingsChanged = (
      change: chrome.action.UserSettingsChange,
    ) => {
      if (change.isOnToolbar) {
        setShowPinHint(false);
        void chrome.storage.local
          .set({ [PIN_HINT_PENDING_KEY]: false })
          .catch(() => undefined);
      }
    };

    if (chrome.action?.onUserSettingsChanged) {
      chrome.action.onUserSettingsChanged.addListener(
        handleUserSettingsChanged,
      );
    }

    return () => {
      disposed = true;
      if (chrome.action?.onUserSettingsChanged) {
        chrome.action.onUserSettingsChanged.removeListener(
          handleUserSettingsChanged,
        );
      }
    };
  }, []);

  const handleDismissPinHint = () => {
    setShowPinHint(false);
    void chrome.storage.local
      .set({ [PIN_HINT_PENDING_KEY]: false })
      .catch(() => undefined);
  };

  useEffect(() => {
    let disposed = false;
    void chrome.storage.local
      .get(VAULT_SETUP_POPUP_MUTED_KEY)
      .then((stored) => {
        if (!disposed) {
          setVaultPopupMuted(stored[VAULT_SETUP_POPUP_MUTED_KEY] === true);
        }
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
    };
  }, []);

  const handleToggleVaultPopupMuted = (muted: boolean) => {
    setVaultPopupMuted(muted);
    void chrome.storage.local
      .set({ [VAULT_SETUP_POPUP_MUTED_KEY]: muted })
      .catch(() => undefined);
  };

  const handleTriggerCapture = async () => {
    setCaptureFeedback({ state: 'loading', action: 'collect' });
    try {
      const explicitFolderId =
        selectedFolderValue === '__auto__' ? undefined : selectedFolderValue;
      const response = await sendToBackground({
        target: 'background',
        type: 'TRIGGER_ACTIVE_TAB_CAPTURE',
        ...(activeTabId !== undefined ? { tabId: activeTabId } : {}),
        ...(explicitFolderId !== undefined
          ? { folderId: explicitFolderId }
          : {}),
      });

      if (!response.ok) {
        setCaptureFeedback({
          state: 'error',
          message: response.error,
        });
        return;
      }

      setCaptureFeedback({
        state: 'success',
        message: i18n.t('popup.captureTriggered'),
      });
      await loadStatus();
    } catch (error) {
      setCaptureFeedback({
        state: 'error',
        message: getErrorMessage(error),
      });
    }
  };

  const handleUncollectCurrent = async () => {
    if (!tabContext.collectedItemId) {
      return;
    }
    setCaptureFeedback({ state: 'loading', action: 'uncollect' });
    try {
      const response = await sendToBackground({
        target: 'background',
        type: 'UNCOLLECT_ITEM_BY_ID',
        itemId: tabContext.collectedItemId,
      });

      if (!response.ok) {
        setCaptureFeedback({
          state: 'error',
          message: response.error,
        });
        return;
      }

      setTabContext((prev) => ({
        ...prev,
        isCollected: false,
        collectedItemId: null,
      }));
      setCaptureFeedback({
        state: 'success',
        message: i18n.t('popup.uncollectSuccess'),
      });
      await loadStatus();
    } catch (error) {
      setCaptureFeedback({
        state: 'error',
        message: getErrorMessage(error),
      });
    }
  };

  const handlePrimaryAction = () => {
    if (tabContext.isCollected && tabContext.collectedItemId) {
      void handleUncollectCurrent();
    } else {
      void handleTriggerCapture();
    }
  };

  const handleOpenLibrary = async (section?: 'vault') => {
    try {
      await sendToBackground({
        target: 'background',
        type: 'OPEN_LIBRARY_PAGE',
        ...(section ? { section } : {}),
      });
      window.close();
    } catch (error) {
      setCaptureFeedback({
        state: 'error',
        message: i18n.t('popup.openLibraryFailed', {
          error: getErrorMessage(error),
        }),
      });
    }
  };

  const pendingSyncCount = summary
    ? summary.stagedCount + summary.metaDirtyCount
    : 0;
  const isActionBusy = captureFeedback.state === 'loading';
  const isCollected = tabContext.isCollected && Boolean(tabContext.collectedItemId);

  const primaryActionLabel = isActionBusy
    ? captureFeedback.action === 'uncollect'
      ? i18n.t('popup.uncollecting')
      : i18n.t('popup.capturing')
    : isCollected
      ? i18n.t('popup.uncollectCurrent')
      : i18n.t('popup.captureCurrentWithShortcut');

  return (
    <main className="flex w-[350px] flex-col gap-3 bg-[var(--cp-canvas)] p-3.5 text-[var(--cp-text)]">
      {/* 顶部品牌栏 */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded bg-[var(--cp-accent)] text-[var(--cp-on-accent)]">
            <BookmarkPlus className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-sm font-semibold leading-tight text-[var(--cp-text)]">
              CollectPlus
            </h1>
            <p className="text-[11px] text-[var(--cp-text-muted)]">
              {i18n.t('popup.tagline')}
            </p>
          </div>
        </div>
      </header>

      {/* 首次安装：固定到插件栏提示 */}
      {showPinHint && (
        <section
          data-testid="popup-pin-hint"
          className="flex items-start gap-2 rounded border border-[var(--cp-border-strong)] bg-[var(--cp-active)] p-2.5 text-xs text-[var(--cp-text-active)]"
        >
          <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--cp-accent)]" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug">
              {i18n.t('popup.pinHintTitle')}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--cp-text-secondary)]">
              {i18n.t('popup.pinHintDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismissPinHint}
            aria-label={i18n.t('popup.pinHintDismissAria')}
            className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--cp-text-active)] transition hover:bg-[var(--cp-surface)]"
          >
            {i18n.t('popup.pinHintGotIt')}
          </button>
        </section>
      )}

      {/* 未选定本地同步目录提示 */}
      {summary !== null && !summary.hasVaultDirectory && (
        <section
          data-testid="popup-vault-hint"
          className="flex flex-col gap-2 rounded border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-start gap-2">
              <FolderOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0">
                <p className="font-semibold leading-snug">
                  {i18n.t('popup.vaultHintTitle')}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800/90 dark:text-amber-300/90">
                  {i18n.t('popup.vaultHintDesc')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleOpenLibrary('vault')}
              className="shrink-0 rounded bg-amber-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-amber-700"
            >
              {i18n.t('popup.vaultHintChooseDir')}
            </button>
          </div>
          <div className="flex items-center border-t border-amber-200/70 pt-1.5 dark:border-amber-900/70">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-amber-900/90 select-none dark:text-amber-200/90">
              <input
                type="checkbox"
                data-testid="popup-vault-hint-dont-remind"
                checked={vaultPopupMuted}
                onChange={(e) => handleToggleVaultPopupMuted(e.target.checked)}
                className="h-3.5 w-3.5 cursor-pointer rounded border-amber-400 accent-amber-600"
              />
              <span>{i18n.t('popup.vaultHintDontRemind')}</span>
            </label>
          </div>
        </section>
      )}

      {/* 当前标签页状态卡 */}
      <section className="rounded border border-[var(--cp-border)] bg-[var(--cp-surface)] p-3">
        {loadingSummary && !summary ? (
          <div className="flex items-center gap-2 py-2 text-xs text-[var(--cp-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--cp-accent)]" />
            <span>{i18n.t('popup.checkingPage')}</span>
          </div>
        ) : summaryError ? (
          <div className="flex items-start gap-2 rounded bg-rose-50 p-2.5 text-xs text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {i18n.t('popup.statusLoadFailed', { error: summaryError })}
            </span>
          </div>
        ) : summary?.supportedPlatform ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
              </span>
              <p
                data-testid="popup-ready-status"
                className="truncate text-xs font-medium text-emerald-700 dark:text-emerald-300"
              >
                {getPlatformReadyText(summary)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="popup-folder-select"
                className="shrink-0 text-[11px] font-medium text-[var(--cp-text-secondary)]"
              >
                {i18n.t('popup.targetFolderLabel')}
              </label>
              <select
                id="popup-folder-select"
                data-testid="popup-folder-select"
                value={selectedFolderValue}
                onChange={(e) => setSelectedFolderValue(e.target.value)}
                disabled={isActionBusy}
                className="min-w-0 flex-1 rounded border border-[var(--cp-border)] bg-[var(--cp-canvas)] px-2 py-1 text-[11px] font-medium text-[var(--cp-text)] transition hover:border-[var(--cp-border-strong)] focus:border-[var(--cp-accent)] focus:outline-none"
              >
                <option value="__auto__">
                  {tabContext.predictedFolderName
                    ? i18n.t('popup.targetFolderAutoPredicted', {
                        folder: tabContext.predictedFolderName,
                      })
                    : i18n.t('popup.targetFolderAutoUncategorized')}
                </option>
                {folderOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              data-testid="popup-primary-action-btn"
              onClick={handlePrimaryAction}
              disabled={isActionBusy}
              className={
                isCollected
                  ? 'flex w-full items-center justify-center rounded border border-[var(--cp-border-strong)] bg-[var(--cp-canvas)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cp-text)] transition hover:border-rose-400 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-65 dark:hover:border-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-300'
                  : 'flex w-full items-center justify-center rounded bg-[var(--cp-accent)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cp-on-accent)] transition hover:bg-[var(--cp-accent-hover)] disabled:cursor-not-allowed disabled:opacity-65'
              }
            >
              <span>{primaryActionLabel}</span>
            </button>

            {captureFeedback.state === 'success' && (
              <div className="flex items-center gap-1.5 rounded bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{captureFeedback.message}</span>
              </div>
            )}

            {captureFeedback.state === 'error' && (
              <div className="flex items-start gap-1.5 rounded bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{captureFeedback.message}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--cp-border-strong)]" />
              <p className="text-xs leading-relaxed text-[var(--cp-text-secondary)]">
                {i18n.t('popup.unsupportedPageDesc')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {getAllSiteAdapters()
                .filter((adapter) => Boolean(adapter.uiMeta?.entryUrl))
                .slice(0, 6)
                .map((adapter) => {
                  const labelKey =
                    adapter.uiMeta?.i18nNameKey ?? `platform.${adapter.id}`;
                  const label =
                    translateOptionalKey(labelKey) ?? adapter.displayName;
                  return (
                    <a
                      key={adapter.id}
                      href={adapter.uiMeta?.entryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-fit items-center gap-1 text-[11px] font-medium text-[var(--cp-accent)] hover:text-[var(--cp-accent-hover)] hover:underline"
                    >
                      <span>{label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  );
                })}
            </div>
          </div>
        )}
      </section>

      {/* 底部主操作 */}
      <button
        type="button"
        onClick={() => void handleOpenLibrary()}
        className="flex w-full items-center justify-center gap-2 rounded border border-[var(--cp-border)] bg-[var(--cp-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--cp-text)] transition hover:border-[var(--cp-accent)] hover:bg-[var(--cp-active)] hover:text-[var(--cp-text-active)]"
      >
        <span>{i18n.t('popup.openLibraryBtn')}</span>
        {pendingSyncCount > 0 && (
          <span className="inline-flex min-w-5 items-center justify-center rounded bg-[var(--cp-accent-2)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
            {pendingSyncCount > 99 ? '99+' : pendingSyncCount}
          </span>
        )}
        <ExternalLink className="h-3.5 w-3.5 text-[var(--cp-text-muted)]" />
      </button>
    </main>
  );
}
