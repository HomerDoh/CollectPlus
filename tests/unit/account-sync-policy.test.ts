import assert from 'node:assert/strict';
import test from 'node:test';
import { decideAccountSyncAction } from '../../src/storage/account-sync-policy.ts';

test('未配置同步文件夹且未开启自动同步时不弹窗', () => {
  const action = decideAccountSyncAction({
    accountId: 'acc-1',
    isInFlight: false,
    autoSyncAllCollections: false,
    hasConfiguredVault: false,
    existingStatus: null,
  });
  assert.equal(action, 'none');
});

test('已配置同步文件夹、未同步过且未勾选不再提醒时弹出询问弹窗', () => {
  const action = decideAccountSyncAction({
    accountId: 'acc-1',
    isInFlight: false,
    autoSyncAllCollections: false,
    hasConfiguredVault: true,
    existingStatus: null,
  });
  assert.equal(action, 'prompt');
});

test('已同步过全部收藏的账号不再弹窗', () => {
  const action = decideAccountSyncAction({
    accountId: 'acc-1',
    isInFlight: false,
    autoSyncAllCollections: false,
    hasConfiguredVault: true,
    existingStatus: 'synced',
  });
  assert.equal(action, 'none');
});

test('已勾选不再提醒（dismissed）的账号不再弹窗', () => {
  const action = decideAccountSyncAction({
    accountId: 'acc-1',
    isInFlight: false,
    autoSyncAllCollections: false,
    hasConfiguredVault: true,
    existingStatus: 'dismissed',
  });
  assert.equal(action, 'none');
});

test('开启「自动同步全部收藏」后静默自动同步（即使此前曾勾选不再提醒）且不弹窗', () => {
  for (const hasConfiguredVault of [false, true]) {
    for (const existingStatus of [null, 'dismissed'] as const) {
      const action = decideAccountSyncAction({
        accountId: 'acc-2',
        isInFlight: false,
        autoSyncAllCollections: true,
        hasConfiguredVault,
        existingStatus,
      });
      assert.equal(action, 'auto_sync');
    }
  }
});

test('开启「自动同步全部收藏」但该账号已同步过时返回 none', () => {
  const action = decideAccountSyncAction({
    accountId: 'acc-2',
    isInFlight: false,
    autoSyncAllCollections: true,
    hasConfiguredVault: true,
    existingStatus: 'synced',
  });
  assert.equal(action, 'none');
});

test('accountId 为空或当前账号同步进行中时返回 none', () => {
  assert.equal(
    decideAccountSyncAction({
      accountId: '   ',
      isInFlight: false,
      autoSyncAllCollections: false,
      hasConfiguredVault: true,
      existingStatus: null,
    }),
    'none',
  );
  assert.equal(
    decideAccountSyncAction({
      accountId: 'acc-3',
      isInFlight: true,
      autoSyncAllCollections: true,
      hasConfiguredVault: true,
      existingStatus: null,
    }),
    'none',
  );
});
