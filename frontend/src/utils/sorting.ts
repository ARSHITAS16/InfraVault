import type { SortOption, SortPreferences } from '../types';

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'name_asc', label: 'Name: A–Z' },
  { value: 'name_desc', label: 'Name: Z–A' },
  { value: 'created_desc', label: 'Date Created: Newest First' },
  { value: 'created_asc', label: 'Date Created: Oldest First' },
];

export const DEFAULT_SORT_PREFERENCES: SortPreferences = {
  dcSort: 'name_asc',
  childSort: 'name_asc',
};

const VALID_SORT_OPTIONS = new Set<SortOption>([
  'name_asc',
  'name_desc',
  'created_desc',
  'created_asc',
]);

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

export function isValidSortOption(value: unknown): value is SortOption {
  return typeof value === 'string' && VALID_SORT_OPTIONS.has(value as SortOption);
}

export function naturalCompareNames(a?: string | null, b?: string | null): number {
  const safeA = (a ?? '').trim();
  const safeB = (b ?? '').trim();
  const primary = naturalCollator.compare(safeA, safeB);
  if (primary !== 0) return primary;
  if (safeA < safeB) return -1;
  if (safeA > safeB) return 1;
  return 0;
}

function parseTimestampMs(iso?: string | null): number | null {
  if (!iso) return null;
  const trimmed = iso.trim();
  if (!trimmed) return null;
  const normalized = !trimmed.endsWith('Z') && !/[+-]\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}Z`
    : trimmed;
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export interface SortableRecord {
  id?: number;
  numericId?: number;
  name?: string | null;
  hostname?: string | null;
  createdAt?: string | null;
  type?: string;
}

export function compareBySortOption<T extends SortableRecord>(
  a: T,
  b: T,
  sortOption: SortOption,
  getName?: (item: T) => string,
  getCreatedAt?: (item: T) => string | undefined | null
): number {
  const nameA = getName ? getName(a) : (a.name ?? a.hostname ?? '');
  const nameB = getName ? getName(b) : (b.name ?? b.hostname ?? '');
  const idA = a.numericId ?? a.id ?? 0;
  const idB = b.numericId ?? b.id ?? 0;

  if (sortOption === 'name_asc') {
    const cmp = naturalCompareNames(nameA, nameB);
    return cmp !== 0 ? cmp : idA - idB;
  }

  if (sortOption === 'name_desc') {
    const cmp = naturalCompareNames(nameB, nameA);
    return cmp !== 0 ? cmp : idA - idB;
  }

  const tsA = parseTimestampMs(getCreatedAt ? getCreatedAt(a) : a.createdAt);
  const tsB = parseTimestampMs(getCreatedAt ? getCreatedAt(b) : b.createdAt);

  // Records with unknown/null creation timestamps sort deterministically after known timestamps
  if (tsA === null && tsB !== null) return 1;
  if (tsA !== null && tsB === null) return -1;
  if (tsA !== null && tsB !== null && tsA !== tsB) {
    return sortOption === 'created_desc' ? tsB - tsA : tsA - tsB;
  }

  const tieName = naturalCompareNames(nameA, nameB);
  return tieName !== 0 ? tieName : idA - idB;
}

export function sortItems<T extends SortableRecord>(
  items: readonly T[],
  sortOption: SortOption,
  getName?: (item: T) => string,
  getCreatedAt?: (item: T) => string | undefined | null
): T[] {
  return [...items].sort((a, b) => compareBySortOption(a, b, sortOption, getName, getCreatedAt));
}

export interface SortableTreeNode {
  type: 'datacenter' | 'folder' | 'device';
  id: string;
  numericId: number;
  name: string;
  datacenterId: number;
  description?: string;
  createdAt?: string;
  children?: SortableTreeNode[];
  rawObject?: { createdAt?: string };
}

function getNodeTypeRank(type: SortableTreeNode['type']): number {
  if (type === 'datacenter') return 0;
  if (type === 'folder') return 1;
  return 2;
}

export function sortTreeNodes<T extends SortableTreeNode>(
  nodes: readonly T[],
  dcSort: SortOption = 'name_asc',
  childSort: SortOption = 'name_asc',
  isRootLevel = true
): T[] {
  const activeSort = isRootLevel ? dcSort : childSort;

  const sorted = [...nodes].sort((a, b) => {
    if (!isRootLevel && a.type !== b.type) {
      return getNodeTypeRank(a.type) - getNodeTypeRank(b.type);
    }
    return compareBySortOption(
      a,
      b,
      activeSort,
      (n) => n.name,
      (n) => n.createdAt ?? n.rawObject?.createdAt
    );
  });

  return sorted.map((node) => {
    if (!node.children || node.children.length === 0) {
      return { ...node };
    }
    return {
      ...node,
      children: sortTreeNodes(node.children, dcSort, childSort, false),
    };
  });
}

export function getSortStorageKey(username?: string | null): string {
  const normalized = (username || 'default').trim().toLowerCase() || 'default';
  return `infravault:sort:${normalized}`;
}

export function loadSortPreferences(
  username?: string | null,
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): SortPreferences {
  if (!storage) return { ...DEFAULT_SORT_PREFERENCES };
  try {
    const raw = storage.getItem(getSortStorageKey(username));
    if (!raw) return { ...DEFAULT_SORT_PREFERENCES };
    const parsed = JSON.parse(raw);
    return {
      dcSort: isValidSortOption(parsed?.dcSort) ? parsed.dcSort : 'name_asc',
      childSort: isValidSortOption(parsed?.childSort) ? parsed.childSort : 'name_asc',
    };
  } catch {
    return { ...DEFAULT_SORT_PREFERENCES };
  }
}

export function saveSortPreferences(
  username: string | null | undefined,
  prefs: SortPreferences,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): void {
  if (!storage) return;
  try {
    const sanitized: SortPreferences = {
      dcSort: isValidSortOption(prefs.dcSort) ? prefs.dcSort : 'name_asc',
      childSort: isValidSortOption(prefs.childSort) ? prefs.childSort : 'name_asc',
    };
    storage.setItem(getSortStorageKey(username), JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
