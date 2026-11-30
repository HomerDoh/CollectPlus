/**
 * 浏览器扩展工具栏图标（`chrome.action`）动态圆形外圈进度与多任务计数渲染器。
 *
 * 视觉规则：
 * - 空闲时品牌圆占满工具栏图标槽位。
 * - 下载时外圈占满槽位，细蓝弧与内部品牌圆之间留透明空隙。
 *   - 单个任务下载中（`remainingCount === 1`）：内圆保留品牌图形；
 *   - 多任务排队/并发（`remainingCount >= 2`）：内圆居中显示剩余任务数（不显示 `1`）。
 */

import { liveQuery } from 'dexie';
import { i18n } from '../i18n/index.ts';
import { db } from '../storage/db.ts';
import type { DownloadTask } from '../types/schema.ts';
import { ACTION_ICON_PATHS } from './action-icon-paths.ts';

const DEFAULT_ACTION_TITLE = 'CollectPlus';
export type ActionIconState =
  | {
      mode: 'idle';
      remainingCount: 0;
      progress: 0;
      countLabel: null;
      title: string;
    }
  | {
      mode: 'active';
      remainingCount: number;
      progress: number;
      /** `remainingCount >= 2` 时为数字文本（`2`~`99` 或 `99+`），仅剩 1 个时为 `null` */
      countLabel: string | null;
      title: string;
    };

let baseIconBitmap: Promise<ImageBitmap | null> | undefined;
let lastAppliedSignature: string | null = null;
let isSyncing = false;
let pendingSync = false;
let liveSyncStarted = false;
let renderLockChain: Promise<void> = Promise.resolve();

interface ActionIconGeometry {
  center: number;
  outerRadius: number;
  strokeWidth: number;
  ringRadius: number;
  ringInnerRadius: number;
  ringGap: number;
  iconRadius: number;
  iconDiameter: number;
}

export function computeActionIconGeometry(size: number): ActionIconGeometry {
  const center = size / 2;
  const strokeWidth = size / 16;
  const outerRadius = center;
  const ringRadius = outerRadius - strokeWidth / 2;
  const ringInnerRadius = outerRadius - strokeWidth;
  const ringGap = size / 12;
  const iconRadius = Math.max(2, ringInnerRadius - ringGap);
  return {
    center,
    outerRadius,
    strokeWidth,
    ringRadius,
    ringInnerRadius,
    ringGap,
    iconRadius,
    iconDiameter: iconRadius * 2,
  };
}

/**
 * 串行互斥锁：确保 SW 的 `OffscreenCanvas` 图标渲染与 `chrome.offscreen.createDocument` 不在同一时刻并发执行，
 * 避免 Windows Chromium 扩展进程内 Blink 字体初始化竞态导致访问冲突崩溃。
 */
export async function withActionIconRenderLock<T>(
  task: () => Promise<T>,
): Promise<T> {
  const prev = renderLockChain;
  let release: () => void = () => undefined;
  renderLockChain = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await task();
  } finally {
    release();
  }
}

/**
 * 根据按 `createdAt` 升序排列的未完成任务列表计算当前扩展图标展示状态。
 */
export function computeActionIconState(
  activeTasks: readonly Pick<DownloadTask, 'status' | 'progress'>[],
): ActionIconState {
  const remainingCount = activeTasks.length;
  if (remainingCount === 0) {
    return {
      mode: 'idle',
      remainingCount: 0,
      progress: 0,
      countLabel: null,
      title: DEFAULT_ACTION_TITLE,
    };
  }

  const currentTask =
    activeTasks.find(
      (task) => task.status === 'downloading' || task.status === 'processing',
    ) ?? activeTasks[0]!;

  const progress = Math.max(0, Math.min(100, Math.round(currentTask.progress)));
  const countLabel =
    remainingCount >= 2
      ? remainingCount > 99
        ? '99+'
        : String(remainingCount)
      : null;

  const hasI18n =
    typeof chrome !== 'undefined' &&
    typeof chrome.i18n?.getMessage === 'function';
  const title = hasI18n
    ? remainingCount >= 2
      ? i18n.t('actionIcon.downloadingMulti', {
          count: remainingCount,
          progress,
        })
      : i18n.t('actionIcon.downloadingSingle', { progress })
    : remainingCount >= 2
      ? `${DEFAULT_ACTION_TITLE} · 剩余 ${remainingCount} 项下载 (${progress}%)`
      : `${DEFAULT_ACTION_TITLE} · 下载中 ${progress}%`;

  return {
    mode: 'active',
    remainingCount,
    progress,
    countLabel,
    title,
  };
}

function loadBaseIconBitmap(): Promise<ImageBitmap | null> {
  baseIconBitmap ??= fetch(chrome.runtime.getURL(ACTION_ICON_PATHS[48]))
    .then(async (response) =>
      response.ok ? createImageBitmap(await response.blob()) : null,
    )
    .catch(() => null);
  return baseIconBitmap;
}

function resolveCountFontSize(iconDiameter: number, textLength: number): number {
  if (textLength >= 3) {
    return Math.max(5.2, iconDiameter * 0.39);
  }
  if (textLength === 2) {
    return Math.max(6.4, iconDiameter * 0.51);
  }
  return Math.max(7.5, iconDiameter * 0.62);
}

/** 将工具栏专用品牌图标绘制成指定尺寸的空闲态帧。 */
export function renderIdleIconFrame(
  size: number,
  baseBitmap: ImageBitmap | null,
): ImageData {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D context unavailable on OffscreenCanvas');
  }
  ctx.clearRect(0, 0, size, size);
  if (baseBitmap) {
    ctx.drawImage(baseBitmap, 0, 0, size, size);
  }
  return ctx.getImageData(0, 0, size, size);
}

/** 渲染带外圈圆形进度弧（与内圆之间留透明空隙）与可选多任务计数的激活态扩展图标。 */
export function renderActiveIconFrame(
  size: number,
  progress: number,
  countLabel: string | null,
  baseBitmap: ImageBitmap | null,
): ImageData {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D context unavailable on OffscreenCanvas');
  }
  const {
    center,
    outerRadius,
    strokeWidth,
    ringRadius,
    iconRadius,
    iconDiameter,
  } = computeActionIconGeometry(size);

  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. 绘制内部正圆形渐变底盘
  const bgGradient = ctx.createLinearGradient(
    0,
    center - iconRadius,
    0,
    center + iconRadius,
  );
  bgGradient.addColorStop(0, '#0f766e');
  bgGradient.addColorStop(1, '#0d9488');

  ctx.beginPath();
  ctx.arc(center, center, iconRadius, 0, Math.PI * 2);
  ctx.fillStyle = bgGradient;
  ctx.fill();

  // 2. 内部正圆形内容：多任务显示剩余数量；单任务保留品牌图形
  if (countLabel !== null) {
    const fontSize = resolveCountFontSize(iconDiameter, countLabel.length);
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(countLabel, center, center + iconDiameter * 0.025, iconDiameter);
  } else if (baseBitmap) {
    ctx.drawImage(
      baseBitmap,
      center - iconRadius,
      center - iconRadius,
      iconDiameter,
      iconDiameter,
    );
  }

  // 3. 在空隙之外绘制 360° 正圆形底轨（中性灰蓝，兼顾深色与浅色浏览器工具栏）
  ctx.save();
  ctx.beginPath();
  ctx.arc(center, center, ringRadius, 0, Math.PI * 2);
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = 'rgba(128, 140, 165, 0.8)';
  ctx.stroke();

  // 从 12 点钟方向顺时针绘制进度，0% 时保留起始短弧。
  const visualRatio = Math.max(0.06, Math.min(1, progress / 100));
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + Math.PI * 2 * visualRatio;

  const arcGradient = ctx.createLinearGradient(0, 0, size, size);
  arcGradient.addColorStop(0, '#2f83ff');
  arcGradient.addColorStop(0.5, '#4b9bff');
  arcGradient.addColorStop(1, '#aaa1ef');

  ctx.beginPath();
  ctx.arc(center, center, ringRadius, startAngle, endAngle, false);
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = visualRatio >= 0.995 ? 'butt' : 'round';
  ctx.strokeStyle = arcGradient;
  ctx.stroke();
  ctx.restore();

  return ctx.getImageData(0, 0, size, size);
}

async function syncOnce(): Promise<void> {
  const activeTasks = await db.tasks
    .where('status')
    .anyOf(['queued', 'downloading', 'processing'])
    .sortBy('createdAt');

  const state = computeActionIconState(activeTasks);
  const signature =
    state.mode === 'idle'
      ? 'idle'
      : `active:${state.remainingCount}:${state.progress}`;

  if (signature === lastAppliedSignature) {
    return;
  }

  if (state.mode === 'idle') {
    await chrome.action.setIcon({ path: ACTION_ICON_PATHS });
    await chrome.action.setBadgeText({ text: '' });
    await chrome.action.setTitle({ title: state.title });
    lastAppliedSignature = signature;
    return;
  }

  const bitmap = await loadBaseIconBitmap();
  const imageData: Record<number, ImageData> = {};
  for (const size of Object.keys(ACTION_ICON_PATHS).map(Number)) {
    imageData[size] = renderActiveIconFrame(
      size, state.progress, state.countLabel, bitmap,
    );
  }
  await chrome.action.setIcon({ imageData });
  await chrome.action.setBadgeText({ text: '' });
  await chrome.action.setTitle({ title: state.title });
  lastAppliedSignature = signature;
}

/**
 * 单飞合并刷新扩展工具栏图标状态，防止高频进度事件并发乱序覆盖终态恢复。
 */
export async function scheduleActionIconSync(): Promise<void> {
  if (isSyncing) {
    pendingSync = true;
    return;
  }

  isSyncing = true;
  try {
    do {
      pendingSync = false;
      await withActionIconRenderLock(() => syncOnce());
    } while (pendingSync);
  } catch (error) {
    console.warn('[CollectPlus] Failed to sync action icon state:', error);
  } finally {
    isSyncing = false;
  }
}

/**
 * 启动基于 Dexie `liveQuery` 的后台图标响应式监听，覆盖管理台清空缓存等跨上下文任务表变更。
 */
export function startActionIconLiveSync(): void {
  if (liveSyncStarted) {
    return;
  }
  liveSyncStarted = true;

  liveQuery(() =>
    db.tasks
      .where('status')
      .anyOf(['queued', 'downloading', 'processing'])
      .count(),
  ).subscribe({
    next: () => {
      void scheduleActionIconSync();
    },
    error: (error) => {
      console.warn('[CollectPlus] Action icon liveQuery error:', error);
    },
  });
}
