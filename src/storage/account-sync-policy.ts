/**
 * 账号全量收藏同步动作判定策略（纯函数）：
 * - 开启「自动同步全部收藏」时静默触发 `auto_sync`（已同步过则跳过），不弹窗；
 * - 关闭时，仅在「已设置同步文件夹 + 未同步过全部收藏 + 未勾选不再提醒」时弹出询问弹窗。
 */

import type { PlatformAccountSyncStatus } from '../types/schema.ts';

export type AccountSyncDecisionAction = 'auto_sync' | 'prompt' | 'none';

export interface AccountSyncDecisionInput {
  accountId: string;
  isInFlight: boolean;
  autoSyncAllCollections: boolean;
  hasConfiguredVault: boolean;
  existingStatus: PlatformAccountSyncStatus | null;
}

export function decideAccountSyncAction(
  input: AccountSyncDecisionInput,
): AccountSyncDecisionAction {
  if (!input.accountId.trim() || input.isInFlight) {
    return 'none';
  }

  if (input.autoSyncAllCollections) {
    return input.existingStatus === 'synced' ? 'none' : 'auto_sync';
  }

  if (!input.hasConfiguredVault) {
    return 'none';
  }

  if (
    input.existingStatus === 'synced' ||
    input.existingStatus === 'dismissed'
  ) {
    return 'none';
  }

  return 'prompt';
}
