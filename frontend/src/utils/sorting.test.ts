import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SORT_PREFERENCES,
  getSortStorageKey,
  isValidSortOption,
  loadSortPreferences,
  naturalCompareNames,
  saveSortPreferences,
  sortItems,
  sortTreeNodes,
  type SortableTreeNode,
} from './sorting.ts';

describe('naturalCompareNames', () => {
  it('orders alphanumeric strings naturally and case-insensitively', () => {
    const names = ['device10', 'device2', 'Device1', 'sjc51-c01-dds10', 'sjc51-c01-dds02', 'alpha', 'Beta'];
    const sorted = [...names].sort(naturalCompareNames);
    assert.deepEqual(sorted, [
      'alpha',
      'Beta',
      'Device1',
      'device2',
      'device10',
      'sjc51-c01-dds02',
      'sjc51-c01-dds10',
    ]);
  });
});

describe('sortItems', () => {
  const records = [
    { id: 3, name: 'device10', createdAt: '2026-01-03T10:00:00.000Z' },
    { id: 1, name: 'device2', createdAt: '2026-01-01T10:00:00.000Z' },
    { id: 4, name: 'Alpha', createdAt: '2026-01-05T10:00:00.000Z' },
    { id: 2, name: 'beta', createdAt: undefined },
  ];

  it('sorts by Name: A–Z naturally', () => {
    const sorted = sortItems(records, 'name_asc');
    assert.deepEqual(sorted.map((r) => r.name), ['Alpha', 'beta', 'device2', 'device10']);
  });

  it('sorts by Name: Z–A naturally', () => {
    const sorted = sortItems(records, 'name_desc');
    assert.deepEqual(sorted.map((r) => r.name), ['device10', 'device2', 'beta', 'Alpha']);
  });

  it('sorts by Date Created: Newest First with null createdAt placed last', () => {
    const sorted = sortItems(records, 'created_desc');
    assert.deepEqual(sorted.map((r) => r.name), ['Alpha', 'device10', 'device2', 'beta']);
  });

  it('sorts by Date Created: Oldest First with null createdAt placed last', () => {
    const sorted = sortItems(records, 'created_asc');
    assert.deepEqual(sorted.map((r) => r.name), ['device2', 'device10', 'Alpha', 'beta']);
  });

  it('breaks duplicate names and equal timestamps deterministically using id', () => {
    const dupes = [
      { id: 20, name: 'host1', createdAt: null },
      { id: 5, name: 'Host1', createdAt: null },
      { id: 10, name: 'host1', createdAt: null },
    ];
    const sorted = sortItems(dupes, 'name_asc');
    // Uppercase 'Host1' sorts predictably before lowercase 'host1' in fallback compare, then numeric ids 10 < 20
    assert.deepEqual(sorted.map((d) => d.id), [5, 10, 20]);
  });
});

describe('sortTreeNodes', () => {
  const sampleTree: SortableTreeNode[] = [
    {
      type: 'datacenter',
      id: 'dc-2',
      numericId: 2,
      name: 'DC10',
      datacenterId: 2,
      createdAt: '2026-01-01T00:00:00Z',
      children: [
        {
          type: 'folder',
          id: 'folder-10',
          numericId: 10,
          name: 'rack10',
          datacenterId: 2,
          createdAt: '2026-01-02T00:00:00Z',
          children: [
            { type: 'device', id: 'device-9', numericId: 9, name: 'node10', datacenterId: 2, createdAt: '2026-01-01T00:00:00Z' },
            { type: 'device', id: 'device-8', numericId: 8, name: 'node2', datacenterId: 2, createdAt: '2026-01-03T00:00:00Z' },
          ],
        },
        {
          type: 'folder',
          id: 'folder-2',
          numericId: 2,
          name: 'rack2',
          datacenterId: 2,
          createdAt: '2026-01-04T00:00:00Z',
        },
      ],
    },
    {
      type: 'datacenter',
      id: 'dc-1',
      numericId: 1,
      name: 'DC2',
      datacenterId: 1,
      createdAt: '2026-01-05T00:00:00Z',
    },
  ];

  it('sorts datacenters and all nested children independently', () => {
    const sorted = sortTreeNodes(sampleTree, 'name_asc', 'created_desc');
    assert.deepEqual(sorted.map((d) => d.name), ['DC2', 'DC10']);
    const dc10 = sorted[1];
    assert.deepEqual(dc10.children?.map((f) => f.name), ['rack2', 'rack10']);
    const rack10 = dc10.children?.[1];
    assert.deepEqual(rack10?.children?.map((dev) => dev.name), ['node2', 'node10']);
  });

  it('defaults to recursive ascending natural order without mutating input', () => {
    const sorted = sortTreeNodes(sampleTree);
    assert.deepEqual(sorted.map((d) => d.name), ['DC2', 'DC10']);
    assert.deepEqual(sorted[1].children?.map((f) => f.name), ['rack2', 'rack10']);
    assert.deepEqual(sorted[1].children?.[1].children?.map((dev) => dev.name), ['node2', 'node10']);
    assert.equal(sampleTree[0].name, 'DC10');
  });

  it('keeps folders ordered before devices if mixed in a child list', () => {
    const mixed: SortableTreeNode[] = [
      { type: 'device', id: 'device-1', numericId: 1, name: 'aaa-host', datacenterId: 1 },
      { type: 'folder', id: 'folder-1', numericId: 1, name: 'zzz-folder', datacenterId: 1 },
    ];
    const sorted = sortTreeNodes(mixed, 'name_asc', 'name_asc', false);
    assert.deepEqual(sorted.map((n) => n.type), ['folder', 'device']);
  });
});

describe('sort preference storage', () => {
  it('validates sort options strictly', () => {
    assert.equal(isValidSortOption('name_asc'), true);
    assert.equal(isValidSortOption('created_desc'), true);
    assert.equal(isValidSortOption('invalid'), false);
    assert.equal(isValidSortOption(null), false);
  });

  it('saves and loads per-user preferences and falls back safely on corrupt JSON', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    assert.deepEqual(loadSortPreferences('alice', mockStorage), DEFAULT_SORT_PREFERENCES);
    saveSortPreferences('Alice', { dcSort: 'created_desc', childSort: 'name_desc' }, mockStorage);
    assert.equal(getSortStorageKey('Alice'), 'infravault:sort:alice');
    assert.deepEqual(loadSortPreferences('alice', mockStorage), {
      dcSort: 'created_desc',
      childSort: 'name_desc',
    });

    store.set(getSortStorageKey('bob'), '{bad json');
    assert.deepEqual(loadSortPreferences('bob', mockStorage), DEFAULT_SORT_PREFERENCES);
  });
});
