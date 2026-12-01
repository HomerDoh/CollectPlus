/**
 * 页面悬浮收藏图标位置：纯计算逻辑 + chrome.storage.local 持久化（全站共享同一位置）。
 * 位置以「贴靠边（左/右）+ 距该边距离 + 距顶部距离」记录，窗口尺寸变化时图标保持贴靠同一侧。
 */

export const FAB_POSITION_STORAGE_KEY = 'collectplus.fabPosition';

/** 收起态图标边长（px），需与 capture-overlay.css 中 .cp-fab-btn 保持一致 */
export const FAB_ICON_SIZE = 40;

/** 图标距视口边缘的最小留白（px） */
export const FAB_EDGE_MARGIN = 8;

export type FabAnchor = 'left' | 'right';

export interface FabPosition {
  anchor: FabAnchor;
  /** 图标到贴靠边的距离（px） */
  inset: number;
  /** 图标到视口顶部的距离（px） */
  top: number;
}

export const DEFAULT_FAB_POSITION: FabPosition = {
  anchor: 'right',
  inset: 24,
  top: 24,
};

export interface ViewportSize {
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

export function isFabPosition(value: unknown): value is FabPosition {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const v = value as Record<string, unknown>;
  return (
    (v.anchor === 'left' || v.anchor === 'right') &&
    typeof v.inset === 'number' &&
    Number.isFinite(v.inset) &&
    typeof v.top === 'number' &&
    Number.isFinite(v.top)
  );
}

/** 将位置约束在当前视口内，保证图标始终完整可见 */
export function clampFabPosition(
  position: FabPosition,
  viewport: ViewportSize,
): FabPosition {
  return {
    anchor: position.anchor,
    inset: clamp(
      position.inset,
      FAB_EDGE_MARGIN,
      viewport.width - FAB_ICON_SIZE - FAB_EDGE_MARGIN,
    ),
    top: clamp(
      position.top,
      FAB_EDGE_MARGIN,
      viewport.height - FAB_ICON_SIZE - FAB_EDGE_MARGIN,
    ),
  };
}

/** 由图标左上角视口坐标换算位置：图标中心位于右半屏时贴靠右侧，否则贴靠左侧 */
export function fabPositionFromPoint(
  left: number,
  top: number,
  viewport: ViewportSize,
): FabPosition {
  const anchor: FabAnchor =
    left + FAB_ICON_SIZE / 2 > viewport.width / 2 ? 'right' : 'left';
  const inset =
    anchor === 'right' ? viewport.width - left - FAB_ICON_SIZE : left;
  return clampFabPosition({ anchor, inset, top }, viewport);
}

/** 图标左上角在当前视口中的 x 坐标 */
export function fabIconLeft(
  position: FabPosition,
  viewport: ViewportSize,
): number {
  return position.anchor === 'right'
    ? viewport.width - position.inset - FAB_ICON_SIZE
    : position.inset;
}

function hasStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    Boolean(chrome.storage?.local) &&
    typeof chrome.storage.local.get === 'function'
  );
}

export async function loadFabPosition(): Promise<FabPosition | null> {
  if (!hasStorage()) {
    return null;
  }
  try {
    const stored = await chrome.storage.local.get(FAB_POSITION_STORAGE_KEY);
    const saved: unknown = stored[FAB_POSITION_STORAGE_KEY];
    return isFabPosition(saved) ? saved : null;
  } catch {
    return null;
  }
}

export async function saveFabPosition(position: FabPosition): Promise<void> {
  if (!hasStorage()) {
    return;
  }
  try {
    await chrome.storage.local.set({ [FAB_POSITION_STORAGE_KEY]: position });
  } catch {
    // 扩展上下文失效（如扩展刚被重载）时忽略，位置仅在当前页生效
  }
}

/** 订阅其它标签页对图标位置的修改，返回取消订阅函数 */
export function subscribeFabPosition(
  listener: (position: FabPosition) => void,
): () => void {
  if (!hasStorage() || !chrome.storage.onChanged) {
    return () => {};
  }
  const handler = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
  ) => {
    if (areaName !== 'local') {
      return;
    }
    const next: unknown = changes[FAB_POSITION_STORAGE_KEY]?.newValue;
    if (isFabPosition(next)) {
      listener(next);
    }
  };
  try {
    chrome.storage.onChanged.addListener(handler);
  } catch {
    return () => {};
  }
  return () => {
    try {
      chrome.storage.onChanged.removeListener(handler);
    } catch {
      // 扩展上下文失效时无需处理
    }
  };
}
