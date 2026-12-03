import { expect, test, type Page } from '@playwright/test';

const switcher = (page: Page) => page.getByRole('region', { name: 'Permission preview' });
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Document actions' });

async function open(page: Page, query = '') {
  await page.goto(query);
  await expect(page.getByRole('heading', { name: 'Q3 roadmap' })).toBeVisible();
}

test('switching from editor to guest updates the visible actions', async ({ page }) => {
  await open(page, '?role=editor');
  await expect(toolbar(page).getByRole('button', { name: 'Edit' })).toBeEnabled();
  await expect(toolbar(page).getByRole('button', { name: 'Delete' })).toBeDisabled();
  await expect(toolbar(page).getByText('Only workspace admins can delete documents.')).toBeVisible();

  await switcher(page).getByLabel('Role').selectOption('guest');
  await expect(page.getByRole('heading', { name: 'Q3 roadmap' })).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await expect(toolbar(page).getByRole('button', { name: 'Delete' })).toHaveCount(0);
  await expect(toolbar(page).getByRole('button', { name: 'Comment' })).toBeDisabled();
  await expect(toolbar(page).getByText('Sign in to join the discussion.')).toBeVisible();
});

test('the unauthorized screen can be demonstrated independently of the role', async ({ page }) => {
  for (const role of ['admin', 'guest']) {
    await open(page, `?role=${role}`);
    await switcher(page).getByLabel('API scenario').selectOption('unauthorized');
    await expect(page.getByTestId('unauthorized-screen')).toBeVisible();
    await expect(page.getByText('HTTP 401')).toBeVisible();
    await switcher(page).getByLabel('API scenario').selectOption('normal');
  }
});

test('the loading scenario keeps the page in its loading state', async ({ page }) => {
  await open(page, '?role=editor');
  await switcher(page).getByLabel('API scenario').selectOption('loading');
  await expect(page.getByRole('status')).toHaveText('Loading document…');
  await page.waitForTimeout(800);
  await expect(page.getByRole('status')).toHaveText('Loading document…');
});

test('support staff: read stays available, restricted write returns the configured forbidden state', async ({
  page,
}) => {
  await open(page, '?role=support&scenario=normal');
  const outcomes = page.getByTestId('api-outcome');

  await toolbar(page).getByRole('button', { name: 'View audit log' }).click();
  await expect(outcomes.first()).toHaveAttribute('data-status', 'ok');

  await toolbar(page).getByRole('button', { name: 'Edit' }).click();
  await expect(outcomes.first()).toHaveAttribute('data-status', 'forbidden');
  await expect(outcomes.first()).toContainText('403');
  await expect(outcomes.first()).toContainText('Support staff have read-only access to customer documents.');
});

test('the role matrix shows every role and clicking a column previews it', async ({ page }) => {
  await open(page, '?role=editor');
  for (const label of ['Admin', 'Editor', 'Support staff', 'Guest']) {
    await expect(page.getByRole('columnheader', { name: label })).toBeVisible();
  }
  await page.getByRole('columnheader', { name: 'Guest' }).getByRole('button').click();
  await expect(switcher(page).getByLabel('Role')).toHaveValue('guest');
});

test('in-page role cards and the floating switcher stay in sync', async ({ page }) => {
  await open(page, '?role=editor');
  await page.getByRole('radiogroup', { name: 'Preview as' }).getByRole('radio', { name: /Support staff/ }).click();
  await expect(switcher(page).getByLabel('Role')).toHaveValue('support');
  await page.getByRole('radiogroup', { name: 'API scenario' }).getByRole('radio', { name: '401' }).click();
  await expect(page.getByTestId('unauthorized-screen')).toBeVisible();
});
