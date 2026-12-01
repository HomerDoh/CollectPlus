import { expect, test } from './fixtures/extension.ts';
import {
  installDouyinMockRoutes,
  MOCK_VIDEO_AWEME_ID,
} from './fixtures/douyin-mock.ts';

test.describe('CollectPlus 悬浮图标位置与悬停展开', () => {
  test('默认右上角仅显示图标 -> 悬停展开 -> 拖动后位置跨页面保留', async ({
    context,
    pageErrors,
  }) => {
    const tracker = await installDouyinMockRoutes(context);
    try {
      const page = await context.newPage();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`https://www.douyin.com/video/${MOCK_VIDEO_AWEME_ID}`, {
        waitUntil: 'domcontentloaded',
      });

      const wrap = page.getByTestId('cp-fab-wrap');
      const fabButton = page.locator('button.cp-fab-btn');
      const folderBtn = page.getByTestId('cp-fab-folder-btn');
      await expect(fabButton).toBeVisible();
      await expect(wrap).not.toContainText('Alt+S');

      // 默认右上角、收起态仅为 40px 图标且不显示目录按钮
      const initialBox = await fabButton.boundingBox();
      expect(initialBox).not.toBeNull();
      if (!initialBox) return;
      expect(Math.round(initialBox.width)).toBe(40);
      expect(initialBox.y).toBeLessThan(40);
      expect(initialBox.x + initialBox.width).toBeGreaterThan(1280 - 60);
      await expect(folderBtn).toBeHidden();

      // 悬停展开，移开收起
      await wrap.hover();
      await expect(wrap).toHaveClass(/cp-fab-wrap--expanded/);
      await expect(folderBtn).toBeVisible();
      await page.mouse.move(640, 400);
      await expect(wrap).not.toHaveClass(/cp-fab-wrap--expanded/);
      await expect(folderBtn).toBeHidden();

      // 拖动图标到左下区域，拖动不应触发收藏
      const startX = initialBox.x + initialBox.width / 2;
      const startY = initialBox.y + initialBox.height / 2;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX - 200, startY + 100, { steps: 4 });
      await page.mouse.move(220, 520, { steps: 8 });
      await page.mouse.up();
      await page.mouse.move(640, 300);

      const draggedBox = await fabButton.boundingBox();
      expect(draggedBox).not.toBeNull();
      if (!draggedBox) return;
      expect(Math.abs(draggedBox.x + 20 - 220)).toBeLessThanOrEqual(2);
      expect(Math.abs(draggedBox.y + 20 - 520)).toBeLessThanOrEqual(2);
      await expect(wrap).toHaveClass(/cp-fab-wrap--left/);
      await expect(fabButton).toBeEnabled();
      expect(tracker.requestedMediaUrls).toEqual([]);

      // 新开页面应恢复拖动后的位置
      const secondPage = await context.newPage();
      await secondPage.setViewportSize({ width: 1280, height: 800 });
      await secondPage.goto(
        `https://www.douyin.com/video/${MOCK_VIDEO_AWEME_ID}`,
        { waitUntil: 'domcontentloaded' },
      );
      const secondFab = secondPage.locator('button.cp-fab-btn');
      await expect(secondFab).toBeVisible();
      await expect
        .poll(async () => {
          const box = await secondFab.boundingBox();
          return box ? Math.round(box.x + 20) : -1;
        })
        .toBe(220);
    } finally {
      await tracker.dispose();
    }
    expect(pageErrors).toEqual([]);
  });
});
