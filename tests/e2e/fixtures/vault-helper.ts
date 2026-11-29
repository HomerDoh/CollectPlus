import { expect, type BrowserContext, type Page } from '@playwright/test';

/**
 * 在已打开的 Library 页面中绑定基于 OPFS 目录句柄的 Mock 本地同步目录，
 * 使 `hasConfiguredActiveVault()` 返回 `true`。
 */
export async function bindMockLocalVaultOnLibraryPage(
  libraryPage: Page,
  dirName = 'CollectVault',
): Promise<void> {
  const settingsBtn = libraryPage.getByRole('button', {
    name: '设置',
    exact: true,
  });
  await settingsBtn.click();

  const vaultSection = libraryPage.getByTestId('settings-vault-section');
  await expect(vaultSection).toBeVisible();

  await libraryPage.evaluate((targetDirName: string) => {
    const win = window as unknown as {
      showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
    };
    win.showDirectoryPicker = async () => {
      const root = await navigator.storage.getDirectory();
      return root.getDirectoryHandle(targetDirName, { create: true });
    };
  }, dirName);

  await vaultSection
    .getByRole('button', { name: '选择本地同步目录' })
    .click();
  await expect(vaultSection.getByText('已授权就绪')).toBeVisible({
    timeout: 15_000,
  });
}

/**
 * 通过临时打开 Library 设置页完成 Mock 本地同步目录绑定后关闭临时页。
 */
export async function bindMockLocalVault(
  context: BrowserContext,
  extensionUrl: (path: string) => string,
  dirName = 'CollectVault',
): Promise<void> {
  const libraryPage = await context.newPage();
  try {
    await libraryPage.goto(extensionUrl('library.html'));
    await bindMockLocalVaultOnLibraryPage(libraryPage, dirName);
  } finally {
    await libraryPage.close();
  }
}
