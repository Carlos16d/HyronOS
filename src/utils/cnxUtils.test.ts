import test from 'node:test';
import assert from 'node:assert/strict';
import { CNX_TRANSLATIONS } from '../data/cnxTranslations';
import { buildDirectPackagePayload, filterCnxTranslations, isLiveCnxUrl } from './cnxUtils';

test('all CNX_TRANSLATIONS entries have live verified URLs and valid metadata', () => {
  assert.ok(CNX_TRANSLATIONS.length >= 400, `Expected >= 400 translations, got ${CNX_TRANSLATIONS.length}`);
  const seenIds = new Set<string>();

  for (const entry of CNX_TRANSLATIONS) {
    assert.ok(entry.id.startsWith('cnx-'), `Invalid id prefix: ${entry.id}`);
    assert.ok(!seenIds.has(entry.id), `Duplicate id: ${entry.id}`);
    seenIds.add(entry.id);

    assert.ok(entry.title.length > 0, `Empty title for ${entry.id}`);
    assert.match(entry.titleId, /^[0-9A-F]{16}$/, `Invalid titleId for ${entry.title}: ${entry.titleId}`);
    assert.ok(entry.size.length > 0, `Empty size for ${entry.title}`);
    assert.ok(isLiveCnxUrl(entry.url), `Dead or invalid URL for ${entry.title}: ${entry.url}`);
    assert.ok(entry.iconUrl.startsWith('https://'), `Invalid iconUrl for ${entry.title}: ${entry.iconUrl}`);
  }
});

test('filterCnxTranslations filters by query, titleId, and active flag', () => {
  const zelda = filterCnxTranslations(CNX_TRANSLATIONS, 'all', 'Breath of the Wild', []);
  assert.ok(zelda.length >= 1);
  assert.ok(zelda.some((e) => e.titleId === '01007EF00011E000'));

  const byId = filterCnxTranslations(CNX_TRANSLATIONS, 'all', '01007EF00011E000', []);
  assert.ok(byId.length >= 1);

  const activeOnly = filterCnxTranslations(CNX_TRANSLATIONS, 'active', '', [zelda[0].id]);
  assert.equal(activeOnly.length, 1);
  assert.equal(activeOnly[0].id, zelda[0].id);
});

test('buildDirectPackagePayload embeds url, filename, and Switch metadata cleanly', () => {
  const raw = buildDirectPackagePayload('zelda-ptbr.zip', 'https://example.com/zelda.zip', {
    titleId: '01007EF00011E000',
  });
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  assert.equal(parsed.packageFile, 'zelda-ptbr.zip');
  assert.equal(parsed.sourceUrl, 'https://example.com/zelda.zip');
  assert.equal(parsed.titleId, '01007EF00011E000');
});

