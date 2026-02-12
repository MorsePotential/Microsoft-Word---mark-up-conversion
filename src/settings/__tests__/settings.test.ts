import {
  DEFAULT_STYLE_MAPPING,
  validateSettings,
  mergeSettings,
  getDocumentSettings,
  saveDocumentSettings,
  getUserSettings,
  saveUserSettings,
  getMergedSettings,
  setStorage,
  resetStorage,
  InMemoryStorage,
} from '../index';

describe('DEFAULT_STYLE_MAPPING', () => {
  it('has all 6 heading levels', () => {
    expect(DEFAULT_STYLE_MAPPING.heading['1']).toBe('Heading 1');
    expect(DEFAULT_STYLE_MAPPING.heading['2']).toBe('Heading 2');
    expect(DEFAULT_STYLE_MAPPING.heading['3']).toBe('Heading 3');
    expect(DEFAULT_STYLE_MAPPING.heading['4']).toBe('Heading 4');
    expect(DEFAULT_STYLE_MAPPING.heading['5']).toBe('Heading 5');
    expect(DEFAULT_STYLE_MAPPING.heading['6']).toBe('Heading 6');
  });

  it('has correct paragraph style', () => {
    expect(DEFAULT_STYLE_MAPPING.paragraph).toBe('Normal');
  });

  it('has correct codeBlock style', () => {
    expect(DEFAULT_STYLE_MAPPING.codeBlock).toBe('Code Block');
  });

  it('has correct inlineCode style', () => {
    expect(DEFAULT_STYLE_MAPPING.inlineCode).toBe('Code');
  });

  it('has correct blockquote style', () => {
    expect(DEFAULT_STYLE_MAPPING.blockquote).toBe('Quote');
  });

  it('has correct table style', () => {
    expect(DEFAULT_STYLE_MAPPING.table).toBe('Table Grid');
  });
});

describe('validateSettings', () => {
  it('returns defaults for null', () => {
    const result = validateSettings(null);
    expect(result.paragraph).toBe('Normal');
    expect(result.heading['1']).toBe('Heading 1');
  });

  it('returns defaults for undefined', () => {
    const result = validateSettings(undefined);
    expect(result.paragraph).toBe('Normal');
  });

  it('returns defaults for empty object', () => {
    const result = validateSettings({});
    expect(result.paragraph).toBe('Normal');
    expect(result.heading['1']).toBe('Heading 1');
  });

  it('returns defaults for a string', () => {
    const result = validateSettings('not an object');
    expect(result.paragraph).toBe('Normal');
  });

  it('returns defaults for an array', () => {
    const result = validateSettings([1, 2, 3]);
    expect(result.paragraph).toBe('Normal');
  });

  it('preserves valid custom heading', () => {
    const result = validateSettings({ heading: { '1': 'Custom H1' } });
    expect(result.heading['1']).toBe('Custom H1');
    // Other headings should still be defaults
    expect(result.heading['2']).toBe('Heading 2');
  });

  it('preserves valid custom paragraph', () => {
    const result = validateSettings({ paragraph: 'MyStyle' });
    expect(result.paragraph).toBe('MyStyle');
    // Other fields still defaults
    expect(result.codeBlock).toBe('Code Block');
  });

  it('ignores non-string heading values', () => {
    const result = validateSettings({ heading: { '1': 123 } });
    expect(result.heading['1']).toBe('Heading 1');
  });

  it('ignores non-string field values', () => {
    const result = validateSettings({ paragraph: 42, table: true });
    expect(result.paragraph).toBe('Normal');
    expect(result.table).toBe('Table Grid');
  });
});

describe('mergeSettings', () => {
  it('returns defaults with no arguments', () => {
    const result = mergeSettings();
    expect(result).toEqual(DEFAULT_STYLE_MAPPING);
  });

  it('applies a single partial override', () => {
    const result = mergeSettings({ paragraph: 'Custom' });
    expect(result.paragraph).toBe('Custom');
    expect(result.codeBlock).toBe('Code Block');
  });

  it('later layers override earlier layers', () => {
    const result = mergeSettings(
      { paragraph: 'First' },
      { paragraph: 'Second' }
    );
    expect(result.paragraph).toBe('Second');
  });

  it('merges heading overrides', () => {
    const result = mergeSettings(
      { heading: { '1': 'User H1' } },
      { heading: { '2': 'Doc H2' } }
    );
    expect(result.heading['1']).toBe('User H1');
    expect(result.heading['2']).toBe('Doc H2');
    expect(result.heading['3']).toBe('Heading 3');
  });

  it('skips null layers', () => {
    const result = mergeSettings(null, { paragraph: 'Custom' }, null);
    expect(result.paragraph).toBe('Custom');
  });

  it('skips undefined layers', () => {
    const result = mergeSettings(undefined, { table: 'MyTable' });
    expect(result.table).toBe('MyTable');
  });

  it('does not mutate DEFAULT_STYLE_MAPPING', () => {
    const before = { ...DEFAULT_STYLE_MAPPING, heading: { ...DEFAULT_STYLE_MAPPING.heading } };
    mergeSettings({ paragraph: 'Changed' });
    expect(DEFAULT_STYLE_MAPPING).toEqual(before);
  });
});

describe('persistence', () => {
  let docStorage: InMemoryStorage;
  let userStorage: InMemoryStorage;

  beforeEach(() => {
    docStorage = new InMemoryStorage();
    userStorage = new InMemoryStorage();
    setStorage({ documentStorage: docStorage, userStorage: userStorage });
  });

  afterEach(() => {
    resetStorage();
  });

  it('getDocumentSettings returns defaults when nothing saved', async () => {
    const result = await getDocumentSettings();
    expect(result.paragraph).toBe('Normal');
  });

  it('getUserSettings returns defaults when nothing saved', async () => {
    const result = await getUserSettings();
    expect(result.paragraph).toBe('Normal');
  });

  it('save and load round-trip for document settings', async () => {
    const custom = { ...DEFAULT_STYLE_MAPPING, paragraph: 'MyParagraph' };
    await saveDocumentSettings(custom);
    const loaded = await getDocumentSettings();
    expect(loaded.paragraph).toBe('MyParagraph');
  });

  it('save and load round-trip for user settings', async () => {
    const custom = { ...DEFAULT_STYLE_MAPPING, table: 'MyTable' };
    await saveUserSettings(custom);
    const loaded = await getUserSettings();
    expect(loaded.table).toBe('MyTable');
  });

  it('getMergedSettings returns defaults when nothing saved', async () => {
    const result = await getMergedSettings();
    expect(result).toEqual(DEFAULT_STYLE_MAPPING);
  });

  it('document settings override user settings', async () => {
    await saveUserSettings({ ...DEFAULT_STYLE_MAPPING, paragraph: 'UserPara' });
    await saveDocumentSettings({ ...DEFAULT_STYLE_MAPPING, paragraph: 'DocPara' });
    const result = await getMergedSettings();
    expect(result.paragraph).toBe('DocPara');
  });

  it('user settings override defaults', async () => {
    await saveUserSettings({ ...DEFAULT_STYLE_MAPPING, blockquote: 'UserQuote' });
    const result = await getMergedSettings();
    expect(result.blockquote).toBe('UserQuote');
  });

  it('document settings override defaults even without user settings', async () => {
    await saveDocumentSettings({ ...DEFAULT_STYLE_MAPPING, codeBlock: 'DocCode' });
    const result = await getMergedSettings();
    expect(result.codeBlock).toBe('DocCode');
  });

  it('handles corrupt stored data gracefully', async () => {
    await docStorage.save('markup-converter:document-settings', 'not json{{{');
    const result = await getDocumentSettings();
    expect(result.paragraph).toBe('Normal');
  });
});
