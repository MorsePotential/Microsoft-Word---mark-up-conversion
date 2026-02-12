import { StyleMapping } from '../types/settings';

// ---------------------------------------------------------------------------
// Default style mapping — matches docs/conversion-spec.md exactly
// ---------------------------------------------------------------------------

export const DEFAULT_STYLE_MAPPING: StyleMapping = {
  heading: {
    '1': 'Heading 1',
    '2': 'Heading 2',
    '3': 'Heading 3',
    '4': 'Heading 4',
    '5': 'Heading 5',
    '6': 'Heading 6',
  },
  paragraph: 'Normal',
  codeBlock: 'Code Block',
  inlineCode: 'Code',
  blockquote: 'Quote',
  table: 'Table Grid',
};

// ---------------------------------------------------------------------------
// Storage abstraction — mockable for testing
// ---------------------------------------------------------------------------

export interface SettingsStorage {
  load(key: string): Promise<string | null>;
  save(key: string, value: string): Promise<void>;
}

/**
 * In-memory storage implementation for testing.
 */
export class InMemoryStorage implements SettingsStorage {
  private store = new Map<string, string>();

  async load(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async save(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }
}

// ---------------------------------------------------------------------------
// Storage keys
// ---------------------------------------------------------------------------

const DOCUMENT_SETTINGS_KEY = 'markup-converter:document-settings';
const USER_SETTINGS_KEY = 'markup-converter:user-settings';

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Validates an unknown value as StyleMapping, filling in defaults for any
 * missing or invalid fields. Never throws — always returns a valid mapping.
 */
export function validateSettings(settings: unknown): StyleMapping {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return { ...DEFAULT_STYLE_MAPPING, heading: { ...DEFAULT_STYLE_MAPPING.heading } };
  }

  const s = settings as Record<string, unknown>;

  return {
    heading: validateHeadings(s.heading),
    paragraph: typeof s.paragraph === 'string' ? s.paragraph : DEFAULT_STYLE_MAPPING.paragraph,
    codeBlock: typeof s.codeBlock === 'string' ? s.codeBlock : DEFAULT_STYLE_MAPPING.codeBlock,
    inlineCode:
      typeof s.inlineCode === 'string' ? s.inlineCode : DEFAULT_STYLE_MAPPING.inlineCode,
    blockquote:
      typeof s.blockquote === 'string' ? s.blockquote : DEFAULT_STYLE_MAPPING.blockquote,
    table: typeof s.table === 'string' ? s.table : DEFAULT_STYLE_MAPPING.table,
  };
}

function validateHeadings(value: unknown): Record<string, string> {
  const result: Record<string, string> = { ...DEFAULT_STYLE_MAPPING.heading };
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return result;
  }
  const h = value as Record<string, unknown>;
  for (const key of ['1', '2', '3', '4', '5', '6']) {
    if (typeof h[key] === 'string') {
      result[key] = h[key] as string;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Merge utility
// ---------------------------------------------------------------------------

/**
 * Merges any number of partial style mapping layers left-to-right over defaults.
 * Later layers override earlier layers. Null/undefined layers are skipped.
 */
export function mergeSettings(
  ...layers: (Partial<StyleMapping> | null | undefined)[]
): StyleMapping {
  const result: StyleMapping = {
    ...DEFAULT_STYLE_MAPPING,
    heading: { ...DEFAULT_STYLE_MAPPING.heading },
  };

  for (const layer of layers) {
    if (!layer || typeof layer !== 'object') {
      continue;
    }

    if (layer.heading && typeof layer.heading === 'object') {
      result.heading = { ...result.heading };
      for (const [key, value] of Object.entries(layer.heading)) {
        if (typeof value === 'string') {
          result.heading[key] = value;
        }
      }
    }
    if (typeof layer.paragraph === 'string') result.paragraph = layer.paragraph;
    if (typeof layer.codeBlock === 'string') result.codeBlock = layer.codeBlock;
    if (typeof layer.inlineCode === 'string') result.inlineCode = layer.inlineCode;
    if (typeof layer.blockquote === 'string') result.blockquote = layer.blockquote;
    if (typeof layer.table === 'string') result.table = layer.table;
  }

  return result;
}

// ---------------------------------------------------------------------------
// Persistence functions
// ---------------------------------------------------------------------------

let _documentStorage: SettingsStorage | null = null;
let _userStorage: SettingsStorage | null = null;

/**
 * Inject custom storage implementations (useful for testing).
 */
export function setStorage(options: {
  documentStorage?: SettingsStorage;
  userStorage?: SettingsStorage;
}): void {
  if (options.documentStorage) _documentStorage = options.documentStorage;
  if (options.userStorage) _userStorage = options.userStorage;
}

/**
 * Reset storage to defaults (for testing cleanup).
 */
export function resetStorage(): void {
  _documentStorage = null;
  _userStorage = null;
}

function getDocumentStorage(): SettingsStorage {
  if (_documentStorage) return _documentStorage;
  _documentStorage = new InMemoryStorage();
  return _documentStorage;
}

function getUserStorage(): SettingsStorage {
  if (_userStorage) return _userStorage;
  _userStorage = new InMemoryStorage();
  return _userStorage;
}

/**
 * Load document-level settings. Returns defaults if none saved.
 */
export async function getDocumentSettings(): Promise<StyleMapping> {
  const storage = getDocumentStorage();
  const raw = await storage.load(DOCUMENT_SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_STYLE_MAPPING, heading: { ...DEFAULT_STYLE_MAPPING.heading } };
  try {
    return validateSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_STYLE_MAPPING, heading: { ...DEFAULT_STYLE_MAPPING.heading } };
  }
}

/**
 * Save document-level settings.
 */
export async function saveDocumentSettings(settings: StyleMapping): Promise<void> {
  const storage = getDocumentStorage();
  await storage.save(DOCUMENT_SETTINGS_KEY, JSON.stringify(settings));
}

/**
 * Load user-level settings. Returns defaults if none saved.
 */
export async function getUserSettings(): Promise<StyleMapping> {
  const storage = getUserStorage();
  const raw = await storage.load(USER_SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_STYLE_MAPPING, heading: { ...DEFAULT_STYLE_MAPPING.heading } };
  try {
    return validateSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_STYLE_MAPPING, heading: { ...DEFAULT_STYLE_MAPPING.heading } };
  }
}

/**
 * Save user-level settings.
 */
export async function saveUserSettings(settings: StyleMapping): Promise<void> {
  const storage = getUserStorage();
  await storage.save(USER_SETTINGS_KEY, JSON.stringify(settings));
}

/**
 * Load merged settings: document > user > defaults.
 */
export async function getMergedSettings(): Promise<StyleMapping> {
  const [docSettings, userSettings] = await Promise.all([
    getDocumentSettingsRaw(),
    getUserSettingsRaw(),
  ]);
  return mergeSettings(userSettings, docSettings);
}

// Internal helpers to load raw partial settings

async function getDocumentSettingsRaw(): Promise<Partial<StyleMapping> | null> {
  const storage = getDocumentStorage();
  const raw = await storage.load(DOCUMENT_SETTINGS_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
    return null;
  } catch {
    return null;
  }
}

async function getUserSettingsRaw(): Promise<Partial<StyleMapping> | null> {
  const storage = getUserStorage();
  const raw = await storage.load(USER_SETTINGS_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
    return null;
  } catch {
    return null;
  }
}
