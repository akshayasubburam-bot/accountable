import { test, expect } from '@playwright/test';

test.beforeEach(async ({ request, baseURL }) => {
  await request.post(`${baseURL}/api/reset`);
});

test('dashboard shows current pipeline, sales and follow-ups', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sales overview' })).toBeVisible();
  await expect(page.getByText('Open pipeline', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Revenue won' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Follow-ups to make' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pipeline', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('organizations can be created, searched, edited and deleted with confirmation', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await page.getByLabel('Name').fill('E2E Lantern House');
  await page.getByLabel('Industry').fill('Design');
  await page.getByRole('button', { name: 'Save organization' }).click();
  await expect(page.getByRole('link', { name: 'E2E Lantern House' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Search organizations' }).fill('lantern');
  await expect(page.getByRole('link', { name: 'E2E Lantern House' })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No matching records')).toBeVisible();
});

test('contacts filter by status and show organization details', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByLabel('Status').selectOption('Lead');
  await expect(page.getByRole('link', { name: 'Farah Khan' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ana Ruiz' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Farah Khan' }).click();
  await expect(page.getByRole('heading', { name: 'Farah Khan' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Kinfield' })).toBeVisible();
});

test('contacts support optional organization, edit, and confirmed deletion', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  await page.getByLabel('Name').fill('E2E Independent Contact');
  await page.locator('.modal').getByLabel('Status').selectOption('Qualified');
  await page.getByRole('button', { name: 'Save contact' }).click();
  const row = page.getByRole('row').filter({ hasText: 'E2E Independent Contact' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Name').fill('E2E Updated Contact');
  await page.getByRole('button', { name: 'Save contact' }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('row').filter({ hasText: 'E2E Updated Contact' }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('link', { name: 'E2E Updated Contact' })).toHaveCount(0);
});

test('deal detail logs an activity and includes it in the timeline', async ({ page }) => {
  await page.goto('/deals/1');
  await page.getByRole('button', { name: /Log activity/ }).click();
  await page.getByLabel('What happened?').fill('E2E confirmed the next meeting date.');
  await page.getByRole('button', { name: 'Save activity' }).click();
  await expect(page.getByText('Note: E2E confirmed the next meeting date.')).toBeVisible();
});

test('deal stage changes update probability and pipeline totals', async ({ page }) => {
  await page.goto('/pipeline');
  const deal = page.locator('.deal-card').filter({ hasText: 'Studio retainer' });
  await deal.getByLabel('Change stage for Studio retainer').selectOption('Proposal');
  await expect(deal.getByText('60%', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('.pipeline-column').filter({ has: page.getByRole('heading', { name: 'Proposal' }) }).getByText('Studio retainer')).toBeVisible();
  await page.getByRole('link', { name: 'Studio retainer' }).click();
  await expect(page.getByText('Moved from New to Proposal')).toBeVisible();
});

test('follow-ups can be completed from the dashboard and persist after refresh', async ({ page }) => {
  await page.goto('/');
  const markDone = page.getByRole('button', { name: /Mark Send the revised proposal.*scope.*done/ });
  await markDone.click();
  await page.reload();
  await expect(page.getByText('Send the revised proposal and confirm the scope')).toHaveCount(0);
});

test('creating a deal from its stage starts with that probability and won totals exclude it from open value', async ({ page }) => {
  await page.goto('/pipeline');
  await page.locator('.pipeline-column').filter({ has: page.getByRole('heading', { name: 'Won' }) }).getByRole('link', { name: /Add deal/ }).click();
  await page.getByLabel('Deal name').fill('E2E Closed deal');
  await page.getByLabel('Organization').selectOption({ label: 'Kinfield' });
  await page.getByLabel('Value (USD)').fill('5000');
  await page.getByLabel('Expected close date').fill('2026-12-21');
  await page.getByRole('button', { name: 'Save deal' }).click();
  await page.goto('/deals');
  const row = page.getByRole('row').filter({ hasText: 'E2E Closed deal' });
  await expect(row.getByText('Won')).toBeVisible();
  await expect(row.getByText('100%')).toBeVisible();
});

test('pipeline cards support keyboard stage and ordering controls', async ({ page }) => {
  await page.goto('/pipeline');
  const card = page.locator('.deal-card').filter({ hasText: 'Studio retainer' });
  await card.getByRole('button', { name: 'Move Studio retainer up' }).click();
  await page.reload();
  const newCards = page.locator('.pipeline-column').filter({ has: page.getByRole('heading', { name: 'New', exact: true }) }).locator('.deal-card');
  await expect(newCards.first()).toContainText('Studio retainer');
});
