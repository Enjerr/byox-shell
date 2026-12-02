import { expect, test } from '@playwright/test';
import { createShellServer } from '../../src/ui/server.ts';

test('shell web playground renders input and output container', async ({ page }) => {
  const server = createShellServer();
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  try {
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Invalid port');
    }
    await page.goto(`http://127.0.0.1:${addr.port}/`);
    await expect(page.locator('#cmd-input')).toBeVisible();
    await expect(page.locator('#exec-btn')).toBeVisible();
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
});
